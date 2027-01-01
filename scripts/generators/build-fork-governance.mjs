#!/usr/bin/env node
// build-fork-governance.mjs — C-prime fork-mode governance corpus 生成器(SSOT-driven)
//
// 讀 scripts/data/fork-hook-classification.json → 從 provider-neutral ds-canonical SSOT 生成一套
// 「專給 consumer fork 用」的治理 corpus,輸出到 packages/design-system/ds-canonical/fork/。
// 該目錄隨 npm package ship(rides node_modules → committed exact lock install 覆蓋；不可手改)。
//
// fork 端只 commit 一個極穩定的 per-event dispatcher(讀本生成的 fork/manifest.json),
// 故 DS 未來治理增刪改 → 重生此 corpus → 發 immutable exact version；consumer 由受保護的
// exact-version upgrade PR 接收，fresh checkout 跑 `npm run setup:all`。禁止以 mutable
// dist-tag 或 SessionStart install 取代 lock/PR 邊界。
//
// 四桶處理(per classification SSOT):
//   SHIP_AS_IS     → 照抄(只有訊息裡的 DS repo 路徑改指已安裝的套件,見 rewriteForkHookMessagePaths)
//   SHIP_REWRITTEN → override 檔優先(scripts/fork-hook-overrides/<name>),否則套 path transform
//   REPLACE        → 用 override(scripts/fork-hook-overrides/<replaceWith>)
//   DROP           → 不生成、不註冊
//
// 用法:
//   node scripts/generators/build-fork-governance.mjs            # 生成 ds-canonical/fork/
//   node scripts/generators/build-fork-governance.mjs --check    # 驗:(1) 全 hook 已分類(漏接=FAIL)(2) 生成物與 SSOT 無 drift

import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readlinkSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { join, dirname, relative, resolve, sep, isAbsolute, posix } from 'node:path'
import { tmpdir } from 'node:os'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import Ajv2020 from 'ajv/dist/2020.js'
// Agent Skills semantics / binding / projection 由 root adapter 與 fork adapter 共用。
import {
  buildProviderDiscoveryPolicy,
  buildSharedSkillTargets,
  materializeProductInstruction,
  materializeProviderHookConfig,
  projectMatcherForProvider,
  projectProviderNativeEvent,
  PROVIDER_REGISTRY,
  PROVIDER_SKILL_SEMANTICS,
  resolveProviderMaterializer,
  scanCanonicalSkillSemantics,
  validateProviderRegistry,
  validateProviderSkillSemantics,
} from '../tools/gen-codex-adapter.mjs'
import {
  buildAuthenticatedProviderLifecycle,
  compareUtf8Bytes,
  deriveProviderProductManagedInventory,
  repositoryPathsOverlap,
} from '../lib/provider-lifecycle.mjs'
import { assertRuntimeDependencyClosureEntries } from '../lib/runtime-dependency-closure.mjs'
import { parseReplayPathScope } from '../lib/replay-path-scope.mjs'
import {
  CLAUDE_PERMISSION_POLICY_SOURCE,
  materializeClaudeGovernanceSettings,
  readClaudePermissionPolicy,
} from '../lib/claude-permission-policy.mjs'
import { TRUSTED_UPGRADE_POLICY } from '../verify-upgrade-provenance.mjs'
import { LEDGER_REPO_PATH, removedNamesDocument } from '../../packages/design-system/tools/changes/ledger.mjs'
import {
  assertNoSymlinkPath,
  assertSafeTree,
  canonicalRepositoryRoot,
  CONSUMER_CONTROL_PLANE_PATHS,
  projectConsumerMaterializers,
  consumerControlPlaneAuthority,
  normalizeRepositoryRelative,
  pathEntryExists,
  providerSurfaceDigest,
  validateForkManifestProviderSurfaces,
} from '../refresh-fork-launchers.mjs'
import { productProviderManagedTreeDeclarations } from '../lib/provider-projection-contract.mjs'
import { projectProviderReviewBindings } from '../../packages/governance/src/provider-review-binding.mjs'
import {
  loadConsumerUpgradeProtocol,
  protocolLockProjection,
  protocolSourceDigests,
} from '../../infra/governance/lib/consumer-upgrade-protocol.mjs'
import {
  resolveInventoryOwnershipPolicy,
  resolveOwnership,
} from '../../infra/governance/lib/managed-repository-ownership.mjs'
import { buildRepositoryHookLaunchArgv, providerHookCommandLine } from '../lib/provider-hook-output-transport.mjs'
import { isDirectRun } from '../lib/direct-run.mjs'
import { isManagedScriptPath } from '../lib/script-placement.mjs'
import { npmShippedDirectoryMatcher, npmShippedPathMatcher } from '../lib/npm-shipped-paths.mjs'
import { markdownRange } from '../lib/implements-trace.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const CANONICAL_ROOT = join(ROOT, 'packages/design-system/ds-canonical')
const CANONICAL_DECISION_AUTHORITY_SOURCE = 'AGENTS.md'
const CANONICAL_DECISION_AUTHORITY_START = '<!-- canonical-decision-authority:start -->'
const CANONICAL_DECISION_AUTHORITY_END = '<!-- canonical-decision-authority:end -->'
const PRODUCT_DECISION_AUTHORITY_PLACEHOLDER = '<!-- canonical-decision-authority:inject -->'
const CLS_PATH = join(ROOT, 'scripts/data/fork-hook-classification.json')
const GOV_PATH = join(ROOT, 'scripts/data/fork-governance-classification.json')
const OVERRIDE_DIR = join(ROOT, 'scripts/fork-hook-overrides')
const OUT_DIR = join(ROOT, 'packages/design-system/ds-canonical/fork')
// Template paths are generated outputs. Product-role instructions, wiring and launchers are owned
// by non-generated canonical sources below; generated template files must never feed this build.
const TPL_CLAUDE = join(ROOT, 'template/ds-product-template/.claude')
const PRODUCT_WIRING_PATH = join(CANONICAL_ROOT, 'templates/product-provider-wiring.json')
const PRODUCT_WIRING_SCHEMA_PATH = join(CANONICAL_ROOT, 'templates/product-provider-wiring.schema.json')
const PRODUCT_LAUNCHER_DIR = join(CANONICAL_ROOT, 'templates/product-launchers')
const PROVIDER_LIFECYCLE_PATH = join(ROOT, 'packages/governance/canonical/provider-lifecycle.json')
const PROVIDER_LIFECYCLE_SCHEMA_PATH = join(ROOT, 'packages/governance/canonical/schemas/provider-lifecycle.schema.json')
const GOVERNANCE_CANONICAL_ORDER_SOURCE_PATH = join(ROOT, 'packages/governance/src/canonical-order.mjs')
const REVIEW_BINDING_SOURCE_PATH = join(ROOT, 'packages/governance/src/provider-review-binding.mjs')
const PROVIDER_COMPATIBILITY_PATH = join(ROOT, 'infra/governance/providers/compatibility-matrix.json')
const PROVIDER_CERTIFICATIONS_PATH = join(ROOT, 'infra/governance/providers/certifications.json')
const CONSUMER_UPGRADE_PROTOCOL_PATH = join(ROOT, 'infra/governance/consumer-upgrade-protocol.json')
const CONSUMER_UPGRADE_PROTOCOL_SCHEMA_PATH = join(ROOT, 'infra/governance/schemas/consumer-upgrade-protocol.schema.json')
const CONSUMER_UPGRADE_PROTOCOL_IMPLEMENTATION_PATH = join(ROOT, 'infra/governance/lib/consumer-upgrade-protocol.mjs')
const MANAGED_REPOSITORY_INVENTORY_PATH = join(ROOT, 'infra/governance/inventory/managed-repos.json')
const MANAGED_REPOSITORY_INVENTORY_SCHEMA_PATH = join(ROOT, 'infra/governance/schemas/managed-repos.schema.json')
const DS_PACKAGE_PATH = join(ROOT, 'packages/design-system/package.json')
const STORYBOOK_PACKAGE_PATH = join(ROOT, 'packages/storybook-config/package.json')
const UTILITY_REGISTRY_PATH = join(ROOT, 'packages/design-system/src/tokens/utility-registry.json')
const DS_CHANGES_LEDGER_PATH = join(ROOT, 'packages/design-system/ds-changes.json')
const UTILITY_REGISTRY_SCHEMA_PATH = join(ROOT, 'packages/design-system/src/tokens/utility-registry.schema.json')
const STORY_BASELINE_REGISTRY_PATH = join(CANONICAL_ROOT, 'references/story-baseline-registry.json')
const STORY_BASELINE_REGISTRY_SCHEMA_PATH = join(CANONICAL_ROOT, 'references/story-baseline-registry.schema.json')
// 消費端 manifest 的 materializers = providers.json 的投影:五組每一項只留 refresh-fork-launchers.mjs CONSUMER_MATERIALIZER_KEYS 列的欄位
// (每一個已發布版本的 refresh-fork-launchers.mjs 都收的形狀;理由寫在該表上方)。DS 自己的產生器才讀的欄位
// (例 hookViews 的 asyncHandlerField,BL-498)留在 providers.json,不進消費端。組或 engine 沒列在表上 = 消費端讀不懂,停。
// 0.1.0-beta.165(BL-532)只投影 hookViews;166 起五組都投影(BL-533 upcompat 非必修)。
// 退役 mutable SessionStart bootstrap；現行相容 launcher 只做唯讀驗證與短狀態輸出。
const LAUNCHER_NAMES =['fork-governance-dispatcher.sh', 'inject_fork_governance_preamble.sh']
const LAUNCHER_SOURCE_BY_NAME = Object.freeze({
  'approval-evidence.mjs': join(CANONICAL_ROOT, 'hooks/lib/approval-evidence.mjs'),
  'authority-decision-evidence.mjs': join(ROOT, 'packages/governance/src/authority-decision-evidence.mjs'),
  'canonical-order.mjs': GOVERNANCE_CANONICAL_ORDER_SOURCE_PATH,
  'fork-governance-dispatcher.sh': join(PRODUCT_LAUNCHER_DIR, 'fork-governance-dispatcher.sh'),
  'format-provider-hook-output.mjs': join(PRODUCT_LAUNCHER_DIR, 'format-provider-hook-output.mjs'),
  'independent-review.mjs': join(PRODUCT_LAUNCHER_DIR, 'independent-review.mjs'),
  'inject_fork_governance_preamble.sh': join(PRODUCT_LAUNCHER_DIR, 'inject_fork_governance_preamble.sh'),
  'normalize-provider-event.mjs': join(PRODUCT_LAUNCHER_DIR, 'normalize-provider-event.mjs'),
  'product-hook-dispatch-runtime.mjs': join(PRODUCT_LAUNCHER_DIR, 'product-hook-dispatch-runtime.mjs'),
  'provider-hook-normalization.mjs': join(ROOT, 'packages/governance/src/provider-hook-normalization.mjs'),
  'provider-hook-output-transport.mjs': join(ROOT, 'scripts/lib/provider-hook-output-transport.mjs'),
})
const LAUNCHER_FILES = Object.keys(LAUNCHER_SOURCE_BY_NAME).sort()

const CHECK = process.argv.includes('--check')

// The control-plane genesis transition closed and its machinery retired
// 2026-08-04 (baton §8.5); the surviving invariant is that the legacy
// `packages/design-system/scripts` alias must never rematerialize.
const RETIRED_SCRIPTS_ALIAS = 'packages/design-system/scripts'

function assertRetiredScriptsAliasAbsent() {
  if (pathEntryExists(join(ROOT, RETIRED_SCRIPTS_ALIAS))) {
    throw new Error(`retired control-plane output must remain absent:${RETIRED_SCRIPTS_ALIAS}`)
  }
}

function removeRetiredScriptsAlias() {
  const absolute = join(ROOT, RETIRED_SCRIPTS_ALIAS)
  assertNoSymlinkPath(ROOT, dirname(absolute), 'retired scripts alias parent', { allowMissing: false })
  if (pathEntryExists(absolute)) rmSync(absolute, { recursive: true, force: true })
}

function assertRegularSource(path, label) {
  assertNoSymlinkPath(ROOT, path, label, { allowMissing: false })
  const info = lstatSync(path)
  if (!info.isFile() || info.isSymbolicLink() || info.nlink !== 1) {
    throw new Error(`${label} must be a single-link regular non-symlink file:${relative(ROOT, path)}`)
  }
  return path
}

export function assertCanonicalInventoryClean(registry = PROVIDER_REGISTRY, { canonicalRoot = CANONICAL_ROOT } = {}) {
  const discoveredRoots = new Set([
    ...(registry?.canonical?.reservedDiscovery?.providerRootNames || []),
    ...(registry?.canonical?.reservedDiscovery?.pluginRootNames || []),
    ...(registry?.providers || []).flatMap((provider) => [
      ...(provider?.adapter?.discovery?.providerRootNames || []),
      ...(provider?.adapter?.discovery?.pluginRootNames || []),
    ]),
  ])
  for (const name of [...discoveredRoots, 'logs', 'node_modules', 'temp', 'tmp'].sort()) {
    const path = join(canonicalRoot, name)
    if (pathEntryExists(path)) throw new Error(`canonical source inventory contains forbidden runtime/provider artifact:${relative(ROOT, path)}`)
  }
}

function commonOutputBoundary(paths) {
  const absolute = paths.map((path) => resolve(path))
  if (absolute.every((path) => path === resolve(ROOT) || path.startsWith(`${resolve(ROOT)}${sep}`))) return canonicalRepositoryRoot(ROOT)
  let cursor = dirname(absolute[0])
  while (!absolute.every((path) => path === cursor || path.startsWith(`${cursor}${sep}`))) {
    const parent = dirname(cursor)
    if (parent === cursor) throw new Error('managed outputs do not share a safe non-root boundary')
    cursor = parent
  }
  if (cursor === sep) throw new Error('managed output boundary may not be the filesystem root')
  return canonicalRepositoryRoot(cursor)
}

function assertSafeManagedTarget(boundary, target, label, { tree = false } = {}) {
  assertNoSymlinkPath(boundary, target, label)
  if (!pathEntryExists(target)) return
  const info = lstatSync(target)
  if (info.isSymbolicLink()) throw new Error(`${label} may not be a symbolic link`)
  if (tree) assertSafeTree(boundary, target, label)
  else if (!info.isFile()) throw new Error(`${label} must be a regular file`)
}

function validateProductManagedTreeSource(registry, declaration, { forbiddenOutputRoots = [] } = {}) {
  const label = `${declaration.provider}.adapter.productManagedTrees.${declaration.name}`
  if (!/^[a-z][a-z0-9-]*$/.test(declaration.name)) throw new Error(`${label} name is unsafe => ADAPTER-BLOCKED`)
  const materializer = resolveProviderMaterializer(registry, 'treeViews', declaration.materializerId, `${label}.materializerId`)
  if (
    materializer.engine !== 'closed-tree-copy-v1'
    || !materializer.transformPolicies.includes(declaration.transformPolicy)
    || declaration.transformPolicy !== 'byte-exact'
  ) throw new Error(`${label} has no supported deterministic tree materializer => ADAPTER-BLOCKED`)
  const sourceRoot = normalizeRepositoryRelative(declaration.sourceRoot, `${label}.sourceRoot`)
  const destination = normalizeRepositoryRelative(declaration.destination, `${label}.destination`)
  const source = join(ROOT, sourceRoot)
  for (const generatedRoot of [...new Set([OUT_DIR, dirname(TPL_CLAUDE), ...forbiddenOutputRoots].map((root) => resolve(root)))]) {
    const relativeToGenerated = relative(resolve(generatedRoot), resolve(source))
    if (!relativeToGenerated || (!relativeToGenerated.startsWith(`..${sep}`) && relativeToGenerated !== '..' && !isAbsolute(relativeToGenerated))) {
      throw new Error(`${label}.sourceRoot may not read a generated output:${sourceRoot} => ADAPTER-BLOCKED`)
    }
  }
  assertSafeTree(ROOT, source, `${label}.sourceRoot`, { allowMissing: false })
  if (!lstatSync(source).isDirectory()) throw new Error(`${label}.sourceRoot must be a nonempty directory => ADAPTER-BLOCKED`)
  let files = 0
  const visit = (directory) => {
    const names = readdirSync(directory).sort()
    if (!names.length) throw new Error(`${label}.sourceRoot contains an unshippable empty directory:${relative(source, directory) || '.'} => ADAPTER-BLOCKED`)
    for (const name of names) {
      const child = join(directory, name)
      const info = lstatSync(child)
      if (info.isDirectory()) visit(child)
      else if (info.isFile() && info.nlink === 1) files += 1
      else throw new Error(`${label}.sourceRoot contains an unsafe filesystem entry:${relative(source, child)} => ADAPTER-BLOCKED`)
    }
  }
  visit(source)
  if (!files) throw new Error(`${label}.sourceRoot must contain at least one regular file => ADAPTER-BLOCKED`)
  return { ...declaration, sourceRoot, destination, source }
}

assertNoSymlinkPath(ROOT, CANONICAL_ROOT, 'canonical governance source root', { allowMissing: false })
if (!lstatSync(CANONICAL_ROOT).isDirectory()) throw new Error('canonical governance source root must be a real directory')
assertSafeTree(ROOT, OVERRIDE_DIR, 'fork hook override source tree')
assertRegularSource(CLS_PATH, 'fork hook classification')
assertRegularSource(GOV_PATH, 'fork governance classification')
assertRegularSource(PRODUCT_WIRING_PATH, 'product provider wiring')
assertRegularSource(PRODUCT_WIRING_SCHEMA_PATH, 'product provider wiring schema')
assertRegularSource(PROVIDER_LIFECYCLE_PATH, 'provider lifecycle ledger')
assertRegularSource(PROVIDER_LIFECYCLE_SCHEMA_PATH, 'provider lifecycle schema')
assertRegularSource(REVIEW_BINDING_SOURCE_PATH, 'provider review binding resolver')
assertRegularSource(PROVIDER_COMPATIBILITY_PATH, 'provider compatibility matrix')
assertRegularSource(PROVIDER_CERTIFICATIONS_PATH, 'provider certification ledger')
assertRegularSource(MANAGED_REPOSITORY_INVENTORY_PATH, 'managed repository inventory')
assertRegularSource(MANAGED_REPOSITORY_INVENTORY_SCHEMA_PATH, 'managed repository inventory schema')
for (const launcher of LAUNCHER_FILES) assertRegularSource(LAUNCHER_SOURCE_BY_NAME[launcher], `canonical product launcher ${launcher}`)
assertRegularSource(join(ROOT, 'scripts/governance-check.mjs'), 'consumer governance checker source')
assertRegularSource(DS_PACKAGE_PATH, 'design-system package manifest')
assertRegularSource(STORYBOOK_PACKAGE_PATH, 'storybook-config package manifest')
assertCanonicalInventoryClean(PROVIDER_REGISTRY)

const productWiring = JSON.parse(readFileSync(PRODUCT_WIRING_PATH, 'utf8'))
const productWiringSchema = JSON.parse(readFileSync(PRODUCT_WIRING_SCHEMA_PATH, 'utf8'))
const validateProductWiring = new Ajv2020({ allErrors: true, strict: true }).compile(productWiringSchema)
if (!validateProductWiring(productWiring)) {
  throw new Error(`product provider wiring violates committed schema:${(validateProductWiring.errors || []).map((item) => `${item.instancePath || '/'} ${item.message}`).join('; ')}`)
}
if (productWiring.settings.permissionPolicy !== CLAUDE_PERMISSION_POLICY_SOURCE) {
  throw new Error(`product provider wiring must derive Claude privileged controls from ${CLAUDE_PERMISSION_POLICY_SOURCE}`)
}
const claudePermissionPolicy = readClaudePermissionPolicy({ sourceRoot: ROOT })
const productClaudeGovernanceSettings = materializeClaudeGovernanceSettings({
  permissions: productWiring.settings.permissions,
}, claudePermissionPolicy, {
  label: 'product provider wiring governance profile',
})
const PRODUCT_LAUNCHER_DESTINATION = normalizeRepositoryRelative(productWiring.launcherDirectory, 'product launcher directory')
const PRODUCT_WIRING_EVENTS = Object.freeze(Object.keys(productWiring.hooks).sort())
const PRODUCT_HARD_GATE_FALLBACK = 'immutable-governance-check-and-protected-ci'

function extractCanonicalDecisionAuthority(sourceBody) {
  const firstStart = sourceBody.indexOf(CANONICAL_DECISION_AUTHORITY_START)
  const lastStart = sourceBody.lastIndexOf(CANONICAL_DECISION_AUTHORITY_START)
  const firstEnd = sourceBody.indexOf(CANONICAL_DECISION_AUTHORITY_END)
  const lastEnd = sourceBody.lastIndexOf(CANONICAL_DECISION_AUTHORITY_END)
  if (
    firstStart < 0
    || firstStart !== lastStart
    || firstEnd < 0
    || firstEnd !== lastEnd
    || firstEnd <= firstStart
  ) {
    throw new Error('root AGENTS.md must contain one ordered canonical Decision Authority projection block')
  }
  const end = firstEnd + CANONICAL_DECISION_AUTHORITY_END.length
  const projection = sourceBody.slice(firstStart, end)
  if (
    !projection.includes('Standing Authorization')
    || !projection.includes('Human-only boundaries')
    || !projection.includes('產品／UI／UX SSOT 真取捨')
    || !projection.includes('external writes')
  ) {
    throw new Error('root AGENTS.md canonical Decision Authority projection is incomplete')
  }
  return projection
}

function materializeProductSharedInstruction(roleBody, authorityProjection) {
  const first = roleBody.indexOf(PRODUCT_DECISION_AUTHORITY_PLACEHOLDER)
  if (first < 0 || first !== roleBody.lastIndexOf(PRODUCT_DECISION_AUTHORITY_PLACEHOLDER)) {
    throw new Error('product-role instruction must contain one canonical Decision Authority placeholder')
  }
  return Buffer.from(roleBody.replace(PRODUCT_DECISION_AUTHORITY_PLACEHOLDER, authorityProjection))
}

function buildProductNativeHookCoverage(provider) {
  const nativeHooks = provider.capabilities.nativeHooks === true && Boolean(provider.adapter.hookView)
  const supported = new Set(nativeHooks ? provider.adapter.hookView.supportedEvents : [])
  const projectedEvents = PRODUCT_WIRING_EVENTS.filter((event) => supported.has(event))
  const projectedNativeEvents = projectedEvents.map((canonicalEvent) => ({
    canonicalEvent,
    nativeEvent: projectProviderNativeEvent(provider, canonicalEvent),
  }))
  const excludedEvents = PRODUCT_WIRING_EVENTS.filter((event) => !supported.has(event)).map((event) => ({
    event,
    reasonCode: nativeHooks ? 'EVENT_NOT_SUPPORTED' : 'NATIVE_HOOK_API_UNAVAILABLE',
    authoritativeFallback: PRODUCT_HARD_GATE_FALLBACK,
  }))
  return {
    schemaVersion: 2,
    canonicalEvents: [...PRODUCT_WIRING_EVENTS],
    projectedEvents,
    projectedNativeEvents,
    excludedEvents,
  }
}
const providerLifecycleLedger = JSON.parse(readFileSync(PROVIDER_LIFECYCLE_PATH, 'utf8'))
const providerLifecycleSchema = JSON.parse(readFileSync(PROVIDER_LIFECYCLE_SCHEMA_PATH, 'utf8'))
const validateProviderLifecycleSchema = new Ajv2020({ allErrors: true, strict: true }).compile(providerLifecycleSchema)
if (!validateProviderLifecycleSchema(providerLifecycleLedger)) {
  throw new Error(`provider lifecycle ledger violates committed schema:${(validateProviderLifecycleSchema.errors || []).map((item) => `${item.instancePath || '/'} ${item.message}`).join('; ')}`)
}
const declaredDesignSystemVersion = JSON.parse(readFileSync(DS_PACKAGE_PATH, 'utf8')).version
const declaredStorybookVersion = JSON.parse(readFileSync(STORYBOOK_PACKAGE_PATH, 'utf8')).version
for (const provider of PROVIDER_REGISTRY.providers.filter((item) => item.adapter.generate)) {
  assertRegularSource(join(ROOT, provider.adapter.productInstructionSource), `${provider.id} product instruction source`)
  if (!provider.capabilities.nativeHooks) continue
  if (!provider.adapter.hookView) throw new Error(`${provider.id}:generated native-hook product adapter requires a hookView`)
}

const MANAGED_FILE_SOURCES = {
  '.github/workflows/audit.yml': join(ROOT, 'template/ds-product-template/.github/workflows/audit.yml'),
  // 產品 repo 的接收升級 workflow(repository_dispatch → sync-all → 推 automation 分支;PR 由 release orchestrator 開)。
  // 0.1.0-beta.152 起受管出貨(TRACKER R22 第二段;151 先發 audit-workflow-security 的例外)。
  '.github/workflows/sync-design-system.yml': join(ROOT, 'template/ds-product-template/.github/workflows/sync-design-system.yml'),
  '.npmrc': join(ROOT, 'template/ds-product-template/.npmrc'),
  '.devcontainer/devcontainer.json': join(ROOT, 'template/ds-product-template/.devcontainer/devcontainer.json'),
  '.devcontainer/devcontainer-lock.json': join(ROOT, 'template/ds-product-template/.devcontainer/devcontainer-lock.json'),
  '.devcontainer/onboard-banner.sh': join(ROOT, 'template/ds-product-template/.devcontainer/onboard-banner.sh'),
  '.devcontainer/post-create.mjs': join(ROOT, 'template/ds-product-template/.devcontainer/post-create.mjs'),
  'governance/consumer-governance.md': join(ROOT, 'packages/design-system/ds-canonical/templates/consumer-governance.md'),
  'governance/provider-cli-toolchain.json': join(ROOT, 'infra/governance/providers/provider-cli-toolchain.json'),
  'governance/provider-cli-toolchain.package-lock.json': join(ROOT, 'infra/governance/providers/provider-cli-toolchain.package-lock.json'),
  // 2026-11-26:產品內容欠債基準(governance/content-debt-baseline.json,產品自有)的 schema 由 DS 受管出貨。
  'governance/schemas/content-debt-baseline.schema.json': join(ROOT, 'infra/governance/schemas/content-debt-baseline.schema.json'),
  'governance/schemas/issuer-registry.schema.json': join(ROOT, 'infra/governance/schemas/issuer-registry.schema.json'),
  'governance/schemas/visual-baseline-review-policy.schema.json': join(ROOT, 'infra/governance/schemas/visual-baseline-review-policy.schema.json'),
  'governance/trust/issuers.json': join(ROOT, 'infra/governance/trust/issuers.json'),
  'governance/visual-baseline-review-policy.json': join(ROOT, 'infra/governance/visual-baseline-review-policy.json'),
  'schemas/provider-cli-toolchain.schema.json': join(ROOT, 'infra/governance/schemas/provider-cli-toolchain.schema.json'),
  'scripts/audit-consumer-a11y.mjs': join(ROOT, 'scripts/audit-consumer-a11y.mjs'),
  'scripts/check-plugin-installed.mjs': join(ROOT, 'scripts/check-plugin-installed.mjs'),
  // 雲端 Setup script 的實作(0.1.0-beta.153 起受管出貨):照 .node-version 裝確切 Node、驗 SHA-256、跑 setup:all;
  // 環境設定只留 README 那幾行(scripts/gates/static/node-version-ssot-invariant.mjs N7)。
  'scripts/cloud-setup.sh': join(ROOT, 'scripts/cloud-setup.sh'),
  // 產品端的 Node 版本唯一出處(0.1.0-beta.153 起受管出貨):audit.yml / sync-design-system.yml 的 setup-node 與 cloud-setup.sh 讀它、
  // dev container 映像對齊它。放 scripts/ 而不是 repo 根:產品升級時跑的是上一版的 sync-all,受管檔必須落在它的
  // TRANSACTION_PATHS 內(根目錄 .node-version 會被 GOV-UPGRADE-008 整筆中止;test-verify-upgrade-evidence.mjs 守)。
  'scripts/.node-version': join(ROOT, 'scripts/.node-version'),
  'scripts/consumer-source-harness.mjs': join(ROOT, 'scripts/consumer-source-harness.mjs'),
  'scripts/lint-ds-internal-imports.mjs': join(ROOT, 'scripts/lint-ds-internal-imports.mjs'),
  'scripts/lib/a11y-static-server.mjs': join(ROOT, 'scripts/lib/a11y-static-server.mjs'),
  'scripts/lib/canonical-path-containment.mjs': join(ROOT, 'scripts/lib/canonical-path-containment.mjs'),
  // 2026-11-27(上游判定 B4):lint-ds-internal-imports.mjs 與 consumer-source-harness.mjs 都 import 它(規範位置的建置輸出清單)。
  'scripts/lib/consumer-output-roots.mjs': join(ROOT, 'scripts/lib/consumer-output-roots.mjs'),
  // a11y-static-server.mjs 2026-09-24 起 import 它(Storybook 建置先凍結成快照再供檔)。
  'scripts/lib/storybook-static-snapshot.mjs': join(ROOT, 'scripts/lib/storybook-static-snapshot.mjs'),
  // audit-consumer-a11y.mjs 2026-09-25 起用共用的 openStory(document 模式)證明 app 真的渲染出來才跑 axe
  //(bundle 404 / 空白 #root 不再被讀成 0 個違規);openStory 住在 launch-browser,它再 import render-health。
  'scripts/lib/launch-browser.mjs': join(ROOT, 'scripts/lib/launch-browser.mjs'),
  // BL-021(0.1.0-beta.164):Playwright 瀏覽器的解析 / 安裝 / 啟動唯一住處;launch-browser、audit-consumer-a11y、setup-governance 都 import 它。
  'scripts/lib/playwright-runtime.mjs': join(ROOT, 'scripts/lib/playwright-runtime.mjs'),
  // BL-514(0.1.0-beta.164):共用安裝驗證。產品發版流程在 npm publish 前呼叫 `node scripts/verify-registry-install.mjs --candidate=<tgz>`
  //(governance-check GOV-NPM-PUBLISH-001 要求);入口是薄包裝,本體與它 import 的三支一起出貨。
  'scripts/verify-registry-install.mjs': join(ROOT, 'scripts/verify-registry-install.mjs'),
  'scripts/lib/registry-install-runner.mjs': join(ROOT, 'scripts/lib/registry-install-runner.mjs'),
  // 安裝驗證失敗時挑出失敗行印(registry-install-runner import 它)。
  'scripts/lib/failure-lines.mjs': join(ROOT, 'scripts/lib/failure-lines.mjs'),
  'scripts/lib/registry-install-verification.mjs': join(ROOT, 'scripts/lib/registry-install-verification.mjs'),
  'scripts/lib/registry-egress-gateway.mjs': join(ROOT, 'scripts/lib/registry-egress-gateway.mjs'),
  'scripts/lib/fake-npm-mirror.mjs': join(ROOT, 'scripts/lib/fake-npm-mirror.mjs'),
  // a11y-static-server.mjs 與 launch-browser.mjs 2026-12-13 起 import 它(本機開不了連接埠時改由瀏覽器請求攔截供檔,BL-464)。
  'scripts/lib/static-route-registry.mjs': join(ROOT, 'scripts/lib/static-route-registry.mjs'),
  'scripts/lib/browser-gate-markers.mjs': join(ROOT, 'scripts/lib/browser-gate-markers.mjs'),
  'scripts/lib/storybook-render-health.mjs': join(ROOT, 'scripts/lib/storybook-render-health.mjs'),
  // The product receives the complete implementation, not the monorepo-only re-export adapter.
  'scripts/lib/closed-tool-execution.mjs': join(ROOT, 'packages/governance/src/closed-tool-execution.mjs'),
  'scripts/lib/exact-workspace-dependencies.mjs': join(ROOT, 'scripts/lib/exact-workspace-dependencies.mjs'),
  'scripts/lib/provider-lifecycle.mjs': join(ROOT, 'scripts/lib/provider-lifecycle.mjs'),
  'scripts/lib/governance-dependency-bootstrap.mjs': join(ROOT, 'scripts/lib/governance-dependency-bootstrap.mjs'),
  // BL-217:下載來源(官方或產品 repo 提交的鏡像)唯一解析處;bootstrap / npm runtime / governance-check 都 import 它。
  'scripts/lib/npm-registry-mirror.mjs': join(ROOT, 'scripts/lib/npm-registry-mirror.mjs'),
  // BL-153:產品 workspace 版圖(登記過的共用層)與跨 app 匯入邊界唯一判定處;governance-check / consumer-source-harness 都 import 它。
  'scripts/lib/product-workspaces.mjs': join(ROOT, 'scripts/lib/product-workspaces.mjs'),
  // BL-817 同族:原始碼裡哪幾段是註解的唯一判法;governance-check import 它。
  'scripts/lib/source-comments.mjs': join(ROOT, 'scripts/lib/source-comments.mjs'),
  // BL-431:class 裡寫了主題產生不出樣式的 utility 唯一判定處;governance-check import 它,它再以 worker 執行緒載入 worker 檔(不是 import,
  // 所以 runtime 閉包看不到 worker,這裡明列)。ESLint 規則 no-undefined-tailwind-utility 引用套件裡出貨的同一份。
  'scripts/lib/tailwind-utility.cjs': join(ROOT, 'scripts/lib/tailwind-utility.cjs'),
  'scripts/lib/tailwind-utility-worker.cjs': join(ROOT, 'scripts/lib/tailwind-utility-worker.cjs'),
  'scripts/lib/verified-exact-npm-runtime.mjs': join(ROOT, 'scripts/lib/verified-exact-npm-runtime.mjs'),
  // BL-1608:名單裡的套件帶來的 AI 技能(指路檔);setup-governance、sync-all、governance-check 都 import 它。
  'scripts/lib/package-skills.mjs': join(ROOT, 'scripts/lib/package-skills.mjs'),
  // BL-576:推送前關卡(pre-push 跑 npm run verify:consumer);setup-governance 寫 hook、governance-check 判 GOV-PRE-PUSH-001 都 import 它。
  'scripts/lib/verify-consumer-gate.mjs': join(ROOT, 'scripts/lib/verify-consumer-gate.mjs'),
  'scripts/lib/worktree-fingerprint.mjs': join(ROOT, 'scripts/lib/worktree-fingerprint.mjs'),
  'scripts/lib/workspace-post-create.mjs': join(ROOT, 'scripts/lib/workspace-post-create.mjs'),
  'scripts/product-template-scaffold-lock.mjs': join(ROOT, 'scripts/product-template-scaffold-lock.mjs'),
  'scripts/refresh-fork-launchers.mjs': join(ROOT, 'scripts/refresh-fork-launchers.mjs'),
  'scripts/release-bom-contract.mjs': join(ROOT, 'scripts/release-bom-contract.mjs'),
  'scripts/schemas/product-template-scaffold-lock.schema.json': join(ROOT, 'scripts/schemas/product-template-scaffold-lock.schema.json'),
  'scripts/schemas/release-bom.schema.json': join(ROOT, 'scripts/schemas/release-bom.schema.json'),
  'scripts/schemas/upgrade-evidence-receipt.schema.json': join(ROOT, 'scripts/schemas/upgrade-evidence-receipt.schema.json'),
  'scripts/setup-governance.mjs': join(ROOT, 'scripts/setup-governance.mjs'),
  'scripts/setup-provider-cli-toolchain.mjs': join(ROOT, 'scripts/setup-provider-cli-toolchain.mjs'),
  'scripts/setup-workspace.mjs': join(ROOT, 'scripts/setup-workspace.mjs'),
  'scripts/workflow-static-validation.mjs': join(ROOT, 'scripts/workflow-static-validation.mjs'),
  'scripts/sync-exact-workspace-dependencies.mjs': join(ROOT, 'scripts/sync-exact-workspace-dependencies.mjs'),
  'scripts/sync-all.mjs': join(ROOT, 'scripts/sync-all.mjs'),
  'scripts/lib/consumer-control-plane-policy.mjs': join(ROOT, 'scripts/lib/consumer-control-plane-policy.mjs'),
  'scripts/verify-consumer-css-entry.mjs': join(ROOT, 'scripts/verify-consumer-css-entry.mjs'),
  'scripts/verify-upgrade-evidence.mjs': join(ROOT, 'scripts/verify-upgrade-evidence.mjs'),
  'scripts/verify-upgrade-provenance.mjs': join(ROOT, 'scripts/verify-upgrade-provenance.mjs'),
}
// Template schema projections are generated views just like template/governance. Keep their
// materialization and `--check` inventory on one path SSOT so a newly delivered schema cannot be
// written by the builder but silently omitted from drift detection.
const TEMPLATE_SCHEMA_PROJECTIONS = Object.freeze([
  'schemas/provider-cli-toolchain.schema.json',
])
const TEMPLATE_GOVERNANCE_PROJECTIONS = Object.freeze([
  'governance/consumer-governance.md',
  'governance/provider-cli-toolchain.json',
  'governance/provider-cli-toolchain.package-lock.json',
  'governance/schemas/content-debt-baseline.schema.json',
  'governance/schemas/issuer-registry.schema.json',
  'governance/schemas/visual-baseline-review-policy.schema.json',
  'governance/trust/issuers.json',
  'governance/visual-baseline-review-policy.json',
])
// 範本附的空 a11y 欠債清單(2026-11-30,BL-101):產品自有(managed-repos.json consumer-owned),不進受管 BOM、sync-all 不覆寫;
// 只在範本出生時給一份空的。內容 = audit-consumer-a11y.mjs emptyA11yDebtBaseline()(test-audit-consumer-a11y.mjs 逐位元組比對)。
const TEMPLATE_A11Y_DEBT_SEED = join(ROOT, 'packages/design-system/ds-canonical/templates/a11y-debt-baseline.json')
assertRegularSource(TEMPLATE_A11Y_DEBT_SEED, 'template a11y debt seed')
// 範本附的空待辦正本(2026-12-01,BL-066):產品自有(managed-repos.json consumer-owned),同上不進受管 BOM、sync-all 不覆寫,只在範本出生時給;
// 形狀與「等上游」的檢查在 consumer 檢查器 governance-check.mjs,規則在 consumer-governance.md「Backlog and handoff」。
const TEMPLATE_BACKLOG_SEED = join(ROOT, 'packages/design-system/ds-canonical/templates/backlog/items.json')
assertRegularSource(TEMPLATE_BACKLOG_SEED, 'template product backlog seed')
for (const [destination, source] of Object.entries(MANAGED_FILE_SOURCES)) assertRegularSource(source, `consumer managed source ${destination}`)
const managedRepositoryInventory = JSON.parse(readFileSync(MANAGED_REPOSITORY_INVENTORY_PATH, 'utf8'))
const managedRepositoryInventorySchema = JSON.parse(readFileSync(MANAGED_REPOSITORY_INVENTORY_SCHEMA_PATH, 'utf8'))
const validateManagedRepositoryInventory = new Ajv2020({ allErrors: true, strict: true }).compile(managedRepositoryInventorySchema)
if (!validateManagedRepositoryInventory(managedRepositoryInventory)) {
  throw new Error(`managed repository inventory violates committed schema:${(validateManagedRepositoryInventory.errors || []).map((item) => `${item.instancePath || '/'} ${item.message}`).join('; ')}`)
}
const productConsumerOwnershipPolicy = resolveInventoryOwnershipPolicy(managedRepositoryInventory, 'product-consumer')
for (const destination of Object.keys(MANAGED_FILE_SOURCES).sort()) {
  const ownership = resolveOwnership(productConsumerOwnershipPolicy, destination)
  if (
    ownership.pattern === '<default>'
    || !['generated', 'upstream-managed', 'three-way'].includes(ownership.mode)
  ) {
    throw new Error(`consumer managed delivery ownership is not explicitly closed:${destination}:${ownership.pattern}:${ownership.mode}`)
  }
}
assertRegularSource(UTILITY_REGISTRY_PATH, 'canonical consumer utility registry')
assertRegularSource(UTILITY_REGISTRY_SCHEMA_PATH, 'canonical consumer utility registry schema')
assertRegularSource(STORY_BASELINE_REGISTRY_PATH, 'canonical consumer story baseline registry')
assertRegularSource(STORY_BASELINE_REGISTRY_SCHEMA_PATH, 'canonical consumer story baseline registry schema')
const utilityRegistry = JSON.parse(readFileSync(UTILITY_REGISTRY_PATH, 'utf8'))
const utilityRegistrySchema = JSON.parse(readFileSync(UTILITY_REGISTRY_SCHEMA_PATH, 'utf8'))
const storyBaselineRegistry = JSON.parse(readFileSync(STORY_BASELINE_REGISTRY_PATH, 'utf8'))
const storyBaselineRegistrySchema = JSON.parse(readFileSync(STORY_BASELINE_REGISTRY_SCHEMA_PATH, 'utf8'))
const registryAjv = new Ajv2020({ allErrors: true, strict: true })
const validateUtilityRegistry = registryAjv.compile(utilityRegistrySchema)
if (!validateUtilityRegistry(utilityRegistry)) {
  throw new Error(`canonical utility registry violates committed schema:${(validateUtilityRegistry.errors || []).map((item) => `${item.instancePath || '/'} ${item.message}`).join('; ')}`)
}
const validateStoryBaselineRegistry = registryAjv.compile(storyBaselineRegistrySchema)
if (!validateStoryBaselineRegistry(storyBaselineRegistry)) {
  throw new Error(`canonical story baseline registry violates committed schema:${(validateStoryBaselineRegistry.errors || []).map((item) => `${item.instancePath || '/'} ${item.message}`).join('; ')}`)
}
const resolveRegistryPointer = (document, pointer, label) => {
  if (typeof pointer !== 'string' || !pointer.startsWith('/') || pointer.includes('~')) {
    throw new Error(`${label} must use one simple absolute JSON pointer`)
  }
  let value = document
  for (const segment of pointer.slice(1).split('/')) {
    if (!segment || !value || typeof value !== 'object' || !Object.hasOwn(value, segment)) {
      throw new Error(`${label} does not resolve:${pointer}`)
    }
    value = value[segment]
  }
  return value
}
const expectedBlockTokenPointers = new Set([
  '/typography/block/size_raw',
  '/typography/block/weight_raw',
  '/typography/block/tracking_raw',
  '/radius/block/out_of_range',
  '/radius/block/ambiguous_default',
  '/radius/block/arbitrary_value',
  '/opacity/block/numeric_tier',
  '/elevation/block/tailwind_size',
  '/shadcn_alias/block/color_alias',
  '/primitive_color_as_utility/block/primitive_class',
])
const expectedWarnTokenPointers = new Set([
  '/spacing/warn/micro_gap',
  '/sizing/warn/fraction',
])
const registryRuleIds = new Set()
for (const [level, expectedPointers] of [
  ['block', expectedBlockTokenPointers],
  ['warn', expectedWarnTokenPointers],
]) {
  const rules = utilityRegistry.enforcement[level]
  const actualPointers = new Set()
  for (const rule of rules) {
    if (registryRuleIds.has(rule.id)) throw new Error(`canonical utility enforcement rule id is duplicated:${rule.id}`)
    registryRuleIds.add(rule.id)
    if (rule.tokenListPointer) {
      if (actualPointers.has(rule.tokenListPointer)) {
        throw new Error(`canonical utility ${level} token list is consumed more than once:${rule.tokenListPointer}`)
      }
      actualPointers.add(rule.tokenListPointer)
      const tokens = resolveRegistryPointer(utilityRegistry, rule.tokenListPointer, `utility enforcement ${rule.id}.tokenListPointer`)
      if (!Array.isArray(tokens) || !tokens.length || new Set(tokens).size !== tokens.length) {
        throw new Error(`canonical utility enforcement token list must be non-empty and unique:${rule.tokenListPointer}`)
      }
    }
    if (rule.excludeTokenListPointer) {
      const exclusions = resolveRegistryPointer(utilityRegistry, rule.excludeTokenListPointer, `utility enforcement ${rule.id}.excludeTokenListPointer`)
      if (!Array.isArray(exclusions) || !exclusions.length || new Set(exclusions).size !== exclusions.length) {
        throw new Error(`canonical utility enforcement exclusion list must be non-empty and unique:${rule.excludeTokenListPointer}`)
      }
    }
    if (rule.pattern) {
      try { new RegExp(rule.pattern, 'gu') } catch (error) {
        throw new Error(`canonical utility enforcement pattern cannot compile:${rule.id}:${error.message}`)
      }
    }
  }
  if (
    actualPointers.size !== expectedPointers.size
    || [...expectedPointers].some((pointer) => !actualPointers.has(pointer))
  ) {
    throw new Error(`canonical utility ${level} token lists are not in exact behavioral closure`)
  }
}
const storyPatternIds = new Set()
for (const [component, contract] of Object.entries(storyBaselineRegistry.components)) {
  for (const pattern of contract.antiPatterns) {
    if (storyPatternIds.has(pattern.id)) throw new Error(`canonical story anti-pattern id is duplicated:${pattern.id}`)
    storyPatternIds.add(pattern.id)
    if (!pattern.regex.trim() || (pattern.unlessRegex !== undefined && !pattern.unlessRegex.trim())) {
      throw new Error(`canonical story anti-pattern is empty:${component}:${pattern.id}`)
    }
  }
}
const consumerRuntimeDelivery = new Map(
  Object.entries(MANAGED_FILE_SOURCES).map(([destination, source]) => [destination, readFileSync(source)]),
)
consumerRuntimeDelivery.set('scripts/governance-check.mjs', readFileSync(join(ROOT, 'scripts/governance-check.mjs')))
for (const launcher of LAUNCHER_FILES) {
  consumerRuntimeDelivery.set(`${PRODUCT_LAUNCHER_DESTINATION}/${launcher}`, readFileSync(LAUNCHER_SOURCE_BY_NAME[launcher]))
}
assertRuntimeDependencyClosureEntries(consumerRuntimeDelivery, {
  label: 'fork authenticated consumer runtime delivery',
})

function snapshotTree(root) {
  const entries = new Map()
  // Git 只保存 100644/100755/120000 三種 mode——寫入時的 read-only(444)位在任何
  // fresh clone 都會還原成 umask 結果(644),因此 mode 比對只能取「git 可傳輸語意」
  // = executable bit;比對完整 0o777 會讓本 gate 在所有全新 checkout 上永遠不可滿足
  // (2026-07-28 CI 錨例:fork/common/closed-tool-execution.mjs mode 644 != 444)。
  const gitMode = (mode) => ((mode & 0o111) !== 0 ? 0o755 : 0o644)
  const walk = (absolute, rel = '') => {
    if (!existsSync(absolute)) return
    const stat = lstatSync(absolute)
    if (stat.isSymbolicLink()) {
      entries.set(rel || '.', { kind: 'symlink', target: readlinkSync(absolute), mode: gitMode(stat.mode) })
      return
    }
    if (stat.isDirectory()) {
      for (const name of readdirSync(absolute).sort()) walk(join(absolute, name), rel ? `${rel}/${name}` : name)
      return
    }
    if (!stat.isFile()) {
      entries.set(rel || '.', { kind: 'unsupported', mode: gitMode(stat.mode) })
      return
    }
    entries.set(rel, {
      kind: 'file',
      mode: gitMode(stat.mode),
      sha256: createHash('sha256').update(readFileSync(absolute)).digest('hex'),
    })
  }
  walk(root)
  return entries
}

function compareTrees(label, actualRoot, expectedRoot) {
  const actual = snapshotTree(actualRoot)
  const expected = snapshotTree(expectedRoot)
  const names = [...new Set([...actual.keys(), ...expected.keys()])].sort()
  const drift = []
  for (const name of names) {
    const path = name ? `${label}/${name}` : label
    if (!actual.has(name)) drift.push(`${path}: missing`)
    else if (!expected.has(name)) drift.push(`${path}: extra`)
    else if (actual.get(name).kind !== expected.get(name).kind) drift.push(`${path}: unsafe-kind ${actual.get(name).kind} != ${expected.get(name).kind}`)
    else if (actual.get(name).kind === 'symlink') drift.push(`${path}: symlink forbidden -> ${actual.get(name).target}`)
    else if (actual.get(name).kind !== 'file') drift.push(`${path}: unsupported filesystem entry`)
    else if (actual.get(name).sha256 !== expected.get(name).sha256) drift.push(`${path}: content`)
    else if (actual.get(name).mode !== expected.get(name).mode) drift.push(`${path}: mode ${actual.get(name).mode.toString(8)} != ${expected.get(name).mode.toString(8)}`)
  }
  return drift
}

const cls = JSON.parse(readFileSync(CLS_PATH, 'utf8'))
const gov = JSON.parse(readFileSync(GOV_PATH, 'utf8'))
// ── classification helpers(items 支援 name 字串 或 names 陣列)──
function classifiedNames(home, buckets) {
  const items = (gov.homes[home] && gov.homes[home].items) || []
  const out = []
  for (const it of items) {
    if (buckets && !buckets.includes(it.bucket)) continue
    const names = it.names || (it.name != null ? [it.name] : [])
    out.push(...names)
  }
  return out
}

function resolveCanonicalBuildSources(registry) {
  const roots = Object.fromEntries(Object.entries(registry.canonical.roots).map(([name, path]) => {
    const relativePath = normalizeRepositoryRelative(path, `canonical.roots.${name}`)
    const absolute = join(ROOT, relativePath)
    assertSafeTree(ROOT, absolute, `canonical.roots.${name}`, { allowMissing: false })
    if (!lstatSync(absolute).isDirectory()) throw new Error(`canonical.roots.${name} must be a real directory:${relativePath}`)
    return [name, { relative: relativePath, absolute }]
  }))
  const hookRegistrationsRelative = normalizeRepositoryRelative(registry.canonical.hookRegistrations, 'canonical.hookRegistrations')
  const hookRegistrationsPath = assertRegularSource(join(ROOT, hookRegistrationsRelative), 'canonical hook registrations')
  const legacyDiscoveryCategories = registry.canonical.compatibilityProjections.legacyClaudeInstruction.discoveryCategories.map((category) => ({
    ...category,
    sourceRoot: normalizeRepositoryRelative(category.sourceRoot, `compatibility category ${category.name}.sourceRoot`),
    artifactRoot: normalizeRepositoryRelative(category.artifactRoot, `compatibility category ${category.name}.artifactRoot`),
    destinationRoot: normalizeRepositoryRelative(category.destinationRoot, `compatibility category ${category.name}.destinationRoot`),
  }))
  return {
    roots,
    hooksDir: roots.hooks.absolute,
    rulesDir: roots.rules.absolute,
    referencesDir: roots.references.absolute,
    committedCategories: [
      { home: 'skills', dir: roots.skills.absolute, kind: 'dir' },
      { home: 'commands', dir: roots.commands.absolute, kind: 'file' },
    ],
    providerOnlyCategories: [{ home: 'agents', dir: roots.contextForkAgents.absolute, kind: 'file' }],
    legacyDiscoveryCategories,
    hookRegistrations: JSON.parse(readFileSync(hookRegistrationsPath, 'utf8')),
  }
}

function validateCanonicalClassifications({ hooksDir, committedCategories, providerOnlyCategories, hookRegistrations }) {
  const realHooks = readdirSync(hooksDir).filter((file) => file.endsWith('.sh') || file.endsWith('.py'))
  const classified = new Set(['SHIP_AS_IS', 'SHIP_REWRITTEN', 'REPLACE', 'DROP'].flatMap((bucket) => cls[bucket].map((entry) => entry.hook)))
  const unclassified = realHooks.filter((hook) => !classified.has(hook))
  if (unclassified.length) throw new Error(`FORK-GOVERNANCE COVERAGE FAIL:unclassified hooks:${unclassified.join(',')}`)
  const ghost = [...classified].filter((hook) => !realHooks.includes(hook))
  if (ghost.length) throw new Error(`FORK-GOVERNANCE GHOST FAIL:classified hooks missing from canonical.roots.hooks:${ghost.join(',')}`)

  for (const { home, dir, kind } of committedCategories) {
    const actual = readdirSync(dir).filter((file) => kind === 'dir' ? statSync(join(dir, file)).isDirectory() : (file.endsWith('.md') && file !== 'README.md'))
    const allClassified = new Set(classifiedNames(home))
    const missing = actual.filter((name) => !allClassified.has(name))
    const stale = [...allClassified].filter((name) => name !== 'README.md' && !actual.includes(name))
    if (missing.length || stale.length) throw new Error(`FORK-GOVERNANCE COVERAGE FAIL(${home}):unclassified=${missing.join(',') || '<none>'};stale=${stale.join(',') || '<none>'}`)
  }
  for (const { home, dir, kind } of providerOnlyCategories) {
    const actual = readdirSync(dir).filter((name) => kind === 'dir' ? statSync(join(dir, name)).isDirectory() : name.endsWith('.md'))
    const items = (gov.homes[home]?.items || []).flatMap((item) => (item.names || (item.name ? [item.name] : [])).map((name) => ({ name, bucket: item.bucket })))
    const classifiedByName = new Map(items.map((item) => [item.name, item.bucket]))
    const missing = actual.filter((name) => !classifiedByName.has(name))
    const nonDrop = items.filter((item) => item.bucket !== 'DROP')
    const stale = items.filter((item) => !actual.includes(item.name))
    if (missing.length || nonDrop.length || stale.length) throw new Error(`FORK-GOVERNANCE PROVIDER-ONLY CLASSIFICATION FAIL(${home}):provider adapter entries must be explicit DROP and exact`)
  }
  const shippedEventsByHook = new Map(['SHIP_AS_IS', 'SHIP_REWRITTEN'].flatMap((bucket) => cls[bucket])
    .filter((entry) => 'events' in entry).map((entry) => [entry.hook, entry.events]))
  return (hookName) => {
    const contracts = []
    for (const [event, groups] of Object.entries(hookRegistrations.hooks || {})) for (const group of groups) for (const descriptor of group.hooks || []) {
      if (descriptor.hook !== hookName && !(descriptor.command || '').includes(hookName)) continue
      const runtime = descriptor.runtime
      const outputMode = descriptor.outputMode || 'diagnostic'
      const inputContract = descriptor.inputContract || 'event-v1'
      const matcher = typeof group.matcher === 'string' ? group.matcher : ''
      const transcriptRequirement = descriptor.transcript || 'none'
      if (!['bash', 'python3'].includes(runtime)) {
        throw new Error(`fork hook runtime contract is unsupported:${event}:${hookName}:${runtime || '<missing>'}`)
      }
      if (!['diagnostic', 'blocking', 'governance-context', 'governance-decision', 'governance-context-or-block'].includes(outputMode)) {
        throw new Error(`fork hook output contract is unsupported:${event}:${hookName}:${outputMode}`)
      }
      if (!['event-v1', 'proposed-text-v1'].includes(inputContract)) {
        throw new Error(`fork hook input contract is unsupported:${event}:${hookName}:${inputContract}`)
      }
      if (!['none', 'optional', 'stable-required'].includes(transcriptRequirement)) {
        throw new Error(`fork hook transcript contract is unsupported:${event}:${hookName}:${transcriptRequirement}`)
      }
      contracts.push({ event, matcher, runtime, outputMode, inputContract, transcriptRequirement })
    }
    // 出貨版只在部分時機有規則時,分類表那一筆寫 `events`(2026-12-22:check_story_invariants.sh 的產品版在 PostToolUse 一進去就結束,
    // 132 個 app 的重播白白啟動 281 次)。只能從 DS 登記的時機裡挑、而且要真的少一個;寫錯就擋建置。
    const events = shippedEventsByHook.get(hookName)
    if (events === undefined) return contracts
    const registered = new Set(contracts.map((contract) => contract.event))
    if (!Array.isArray(events) || !events.length || new Set(events).size !== events.length
      || events.some((event) => !registered.has(event)) || events.length >= registered.size) {
      throw new Error(`fork hook classification events must be a proper non-empty subset of the registered events:${hookName}:${JSON.stringify(events)}`)
    }
    return contracts.filter((contract) => events.includes(contract.event))
  }
}

// ── SHIP_REWRITTEN 的 path transform(simple 機械改寫;複雜者用 override 檔)──
function applyTransform(content) {
  return content
    // Fork hooks run from a runner-authenticated private corpus snapshot. Runtime policy data must
    // therefore resolve inside that snapshot, not through the consumer's mutable node_modules tree.
    .replaceAll(
      '$CORPUS_ROOT/packages/design-system/src/tokens/utility-registry.json',
      '$CORPUS_ROOT/references/utility-registry.json',
    )
    // lib/_ds_removed_names.sh:canonical 由 corpus 帳本經 ledger.mjs 當場投影;fork 不帶帳本工具,改讀預先投影的名單檔
    .replaceAll(
      'local source="$CORPUS_ROOT/packages/design-system/ds-changes.json"',
      'local source="$CORPUS_ROOT/references/ds-removed-names.json"',
    )
    .replaceAll(
      'node "$CORPUS_ROOT/packages/design-system/tools/changes/ledger.mjs" removed-names "$source"',
      'cat "$source"',
    )
    // DS src spec/story/token 路徑 → node_modules(fork 佈局)
    .replace(/packages\/design-system\/src/g, 'node_modules/@qijenchen/design-system/src')
    .replace(/\.\.\/\.\.\/packages\/design-system\/src/g, 'node_modules/@qijenchen/design-system/src')
}

/**
 * 出貨 hook 印給使用端看的檔案路徑:`packages/design-system/…` 在產品 repo 不存在,改指已安裝的套件(所有 bucket 都套)。
 * 只動訊息裡的路徑 —— 整行註解不動(產品端看不到),前面接著引號 / 斜線 / 變數的是程式在比對或組路徑,也不動。
 * 指到套件沒出貨的檔 → 丟錯擋建置(BL-562 同一條「使用端讀得到」,延伸到 hook 訊息)。
 */
const HOOK_MESSAGE_PATH = /(?<![\w./"'$@*-])packages\/design-system\/([\w./-]+\.(?:md|json|tsx|ts|css))(?![\w*])/g
export function rewriteForkHookMessagePaths(content, { file = 'hook', ships = designSystemShips } = {}) {
  return content.split('\n').map((line, index) => (/^\s*#/.test(line) ? line : line.replace(HOOK_MESSAGE_PATH, (_, path) => {
    if (!ships(path)) throw new Error(`${file}:${index + 1} 訊息指到 packages/design-system/${path},套件沒有出貨這個檔 —— 使用端讀不到`)
    return `node_modules/@qijenchen/design-system/${path}`
  }))).join('\n')
}
const designSystemShips = (path) => npmShippedPathMatcher(JSON.parse(readFileSync(DS_PACKAGE_PATH, 'utf8')).files)(path)
  && existsSync(join(ROOT, 'packages/design-system', path))

// fork skill 自動加註(2026-06-18 beta.74 adversarial-audit 補):fork-shipped skill 若引用 DS-author 機械工具
// (`scripts/*.mjs` 或非 fork-template 的 `npm run <audit>`),fork 套件未隨附那些 executor(Claude Code 不掃
// node_modules + 那些 script 有 DS-author dep / 路徑假設,不適合 ship)→ 自動在 frontmatter 後 prepend 誠實註記,
// 避免 fork user 照 skill 跑到 ERR_MODULE_NOT_FOUND。build 一律加 = recurrence-proof(未來新 skill 自動涵蓋)。
const FORK_TPL_PACKAGE_PATH = assertRegularSource(join(ROOT, 'template/ds-product-template/package.json'), 'product template package manifest')
const FORK_TPL_PACKAGE = JSON.parse(readFileSync(FORK_TPL_PACKAGE_PATH, 'utf8'))
const FORK_TPL_NPM = new Set(Object.keys(FORK_TPL_PACKAGE.scripts || {}))
const FORK_SKILL_NOTE = '> **Product-role projection(build 自動)**:本 skill 的執行步驟已只保留本 product repo 實際存在的指令。DS-author-only executor 會被改寫為 browser/manual/product-CI 等價驗證,不得在 product 中嘗試不存在的腳本。\n'
const FORK_SCRIPT_FILES = new Set([
  'create-app.mjs', 'setup-netlify-access.mjs', 'check-plugin-installed.mjs',
  'audit-consumer-a11y.mjs', 'deploy-url.mjs', 'lint-ds-internal-imports.mjs',
  'setup-governance.mjs', 'setup-provider-cli-toolchain.mjs', 'setup-workspace.mjs', 'workflow-static-validation.mjs', 'sync-exact-workspace-dependencies.mjs', 'sync-all.mjs', 'refresh-fork-launchers.mjs', 'governance-check.mjs',
  'verify-consumer-css-entry.mjs', 'verify-upgrade-evidence.mjs', 'verify-upgrade-provenance.mjs', 'release-bom-contract.mjs',
  'product-template-scaffold-lock.mjs',
])
const FORK_HOOK_FILE_PATTERN = '[a-z0-9_*<>.-]+\\.sh'
const FORK_HOOK_ROOT_PATTERN = '(?:node_modules\\/@qijenchen\\/design-system\\/ds-canonical\\/hooks\\/|packages\\/design-system\\/ds-canonical\\/hooks\\/|\\.claude\\/hooks\\/)'
const FORK_HOOK_SUBDIR_PATTERN = '(?:(?:retired(?:\\/[a-z0-9_.-]+)*|lib)\\/)?'
const FORK_HOOK_PATH_PATTERN = `${FORK_HOOK_ROOT_PATTERN}${FORK_HOOK_SUBDIR_PATTERN}${FORK_HOOK_FILE_PATTERN}`
const FORK_LOCAL_HOOK_PATH_PATTERN = `lib\\/${FORK_HOOK_FILE_PATTERN}`
const FORK_HOOK_TOKEN_PATTERN = new RegExp(
  '`(?:' + FORK_HOOK_PATH_PATTERN + '|' + FORK_LOCAL_HOOK_PATH_PATTERN + '|' + FORK_HOOK_FILE_PATTERN + ')`'
    + '|(?<![A-Za-z0-9@._/-])(?:' + FORK_HOOK_PATH_PATTERN + '|' + FORK_LOCAL_HOOK_PATH_PATTERN + ')(?![A-Za-z0-9.-])',
  'gi',
)
const FORK_HOOK_DIRECTORY_PATTERN = new RegExp(
  '`(?:' + FORK_HOOK_ROOT_PATTERN + '(?:(?:retired(?:\\/[a-z0-9_.-]+)*|lib)\\/)?|hooks\\/retired\\/)`'
    + '|(?<![A-Za-z0-9@._/-])' + FORK_HOOK_ROOT_PATTERN + '(?:(?:retired(?:\\/[a-z0-9_.-]+)*|lib)\\/)?(?=$|[\\s),;:，。；：—])',
  'gi',
)

function markdownFence(line) {
  const match = line.match(/^ {0,3}(`{3,}|~{3,})/)
  return match ? { marker: match[1][0], length: match[1].length } : null
}

export function validateProductRoleSkillMarkdown(content) {
  const failures = []
  let fence = null
  let inlineTicks = null

  for (const line of content.split('\n')) {
    const candidateFence = inlineTicks == null ? markdownFence(line) : null
    if (fence) {
      if (candidateFence && candidateFence.marker === fence.marker && candidateFence.length >= fence.length) fence = null
      continue
    }
    if (candidateFence) {
      fence = candidateFence
      continue
    }

    for (let index = 0; index < line.length;) {
      if (line[index] !== '`') {
        index += 1
        continue
      }
      let slashCount = 0
      for (let cursor = index - 1; cursor >= 0 && line[cursor] === '\\'; cursor -= 1) slashCount += 1
      let end = index + 1
      while (line[end] === '`') end += 1
      if (slashCount % 2 === 0) {
        const length = end - index
        if (inlineTicks == null) inlineTicks = length
        else if (inlineTicks === length) inlineTicks = null
      }
      index = end
    }
  }

  if (inlineTicks != null) failures.push(`unbalanced inline-code delimiter:${inlineTicks} backtick(s)`)
  if (fence) failures.push(`unclosed fenced-code delimiter:${fence.marker.repeat(fence.length)}`)

  for (const [label, pattern] of [
    ['residual canonical hook prefix', /(?:node_modules\/@qijenchen\/design-system\/ds-canonical\/hooks\/|packages\/design-system\/ds-canonical\/hooks\/|\.claude\/hooks\/)/i],
    ['residual canonical hook directory', /`hooks\/retired\/`/i],
    ['residual canonical hook file', /(?:^|[^A-Za-z0-9@._/-])lib\/[a-z0-9_*<>.-]+\.sh(?![A-Za-z0-9.-])/i],
    ['malformed hook pseudo-path', /(?:ds-canonical\/hooks\/|\.claude\/hooks\/|lib\/)the installed immutable governance checker/i],
    ['DS-author release command', /(?:npm publish|release:preflight|scripts\/tools\/codex-run-guarded\.mjs|sync-governance-counters\.mjs)/i],
  ]) if (pattern.test(content)) failures.push(label)

  return failures
}

// 技能裡指到 DS 自己 scripts/ 的指標(消費端沒有這些檔,要改寫或擋)。BL-315 之後 DS 的腳本住分類子資料夾
// (scripts/lib/script-placement.mjs):第一層照舊一律算;子資料夾只算本 repo 分類樹裡真的存在的那支 ——
// scripts/lib/ 與技能自帶的 scripts/(例:product-story-film 的 scripts/tests/*.mjs)跟搬檔前一樣不算。
const DS_SCRIPT_POINTER = /scripts\/((?:[a-z0-9_-]+\/)*)([a-z0-9_*<>.-]+\.mjs)/gi
export function isDsScriptPointer(dir, file) {
  if (!dir) return true
  const rel = `scripts/${dir}${file}`
  return isManagedScriptPath(rel) && existsSync(join(ROOT, rel))
}

// ── 出貨面指到的 DS 文件，使用端要跑得起來(0.1.0-beta.167 全盤稽核 S1)──
// 出貨的技能(範本 .claude/skills 與 .agents/skills、fork skills、fork codex)指到
// `node_modules/@qijenchen/design-system/ds-canonical/<檔>` 的地方，使用端的 AI 會照著去讀。那份檔裡寫的 DS repo 路徑
// 或 `npm run <名稱>`,範本沒有、套件也沒出貨，而同一行沒寫「DS repo 專用」→ 紅，指名 檔:行(規則:w3 共同規則第 3 節
// 「真的只在 DS repo 成立的句子，同一行要寫「DS repo 專用」,同一段要給使用端的替代做法」)。
// - 指標緊接著點名段落(「段名」、` M<n>`、`#錨點`、`` `# 標題` ``)→ 只看那一段(使用端被叫去讀的就是那一段);
//   沒點名或段落找不到 → 整份檔。段落定位與 @implements 同一支(implements-trace.mjs 的 markdownRange)。
// - 「DS repo 專用」只放過它所在的那一段指令(BL-564,0.1.0-beta.168;markedSpans 檔頭寫怎麼切):同一行另一段的指令照判 ——
//   「跑 `npm run a`(DS repo 專用)再跑 `npm run b`」→ b 紅、「跑 `npm run a` 再跑 `npm run b`(DS repo 專用)」→ a 紅;
//   記號後同一段的 DS 說明(「DS repo 專用:DS repo 自家的 `apps/template` 也算」)放過,分號後給使用端的替代做法照判。
//   指標那一行寫了記號 = 那一行的指標不跟(清單項一行一個指標、說明接在後面);`@implements` 註解是 DS repo 的追溯資料，不跟。
// - DS repo 路徑 = 從 DS repo 頂層資料夾起算、在 DS repo 真的存在的路徑;開頭可帶 `./`(BL-564)。至少兩段;只有一段時,
//   後面接的萬用字元要點名檔案(`scripts/*.mjs`、`scripts/**/test-*.mjs`)才算 —— 只寫資料夾(`apps/**`、`apps/`)是版面描述,
//   外部 repo 的引文也不算。萬用字元照整串比對檔案(dsRepoMatches / consumerMatches:DS repo 有符合的檔、使用端一個都沒有才算缺;
//   不是只看萬用字元前的資料夾在不在)。
//   `packages/<套件>/<檔>` 落在該套件 package.json `files` 出貨範圍內 = 使用端在 node_modules 有，不算缺;
//   受管檔(MANAGED_FILE_SOURCES 的目的路徑與它的上層資料夾)= 使用端 repo 有，不算缺。
// - 套件指標可以不帶 `node_modules/`(`@qijenchen/design-system/ds-canonical/…`,BL-564);副檔名認 md / mjs / cjs / json / sh / ts / py。
// - `npm run <名稱>` 與 `npm run-script <名稱>` 同一套判(BL-564)。
// - 指標指到套件裡沒有的檔也紅(使用端讀不到)。
// - 出貨技能本身的每一行也照同一套判(BL-563:使用端照技能本身做也不能壞),另排除兩種不是給使用端照做的行:
//   產生器寫的出處檔頭註解(GENERATED_HEADER:`<!-- _generated: … -->` / `<!-- provider-binding: … -->` 整行),
//   以及指到技能自己資料夾裡的相對路徑(例 product-story-film 的 `scripts/tests/`;surfaceHas 在該技能資料夾找得到 = 使用端也有)。
// - 出貨面上以 `./`、`../` 開頭的 .md 相對指標必須在出貨面上真的存在(relativeHas;例:provider 的技能入口檔不叫 SKILL.md 時,
//   `../visual-audit/SKILL.md` 要跟著改成那個 provider 的入口檔,沒改 = 使用端讀不到)。
// - 待別包修的名單(PENDING_CONSUMER_POINTERS)以技能身分比對(surface.skillFile = <技能>/<技能內路徑>,入口檔一律寫成 SKILL.md),
//   不綁 provider 的資料夾或入口檔名(M37:檔名 ≠ 身分;future provider 的入口檔叫 WORKFLOW.md 也是同一支技能)。
export const DS_REPO_ONLY_MARK = 'DS repo 專用'
export const GENERATED_HEADER = /^\s*<!--\s*(?:_generated|provider-binding):[^\n]*-->\s*$/
const CONSUMER_POINTER = /(?:node_modules\/|(?<![A-Za-z0-9_./@~-]))@qijenchen\/design-system\/(ds-canonical\/[A-Za-z0-9_./-]+?\.(?:md|mjs|cjs|json|sh|ts|py))(?:#([^\s`)」]+))?`?[ \t]*(?:「([^」\n]+)」|(M\d+)(?![\w])|`#\s*([^`]+)`)?/g
// DS repo 的頂層資料夾(git ls-tree -d HEAD 去掉 src:`src/app/**` 這類寫法多半在描述使用端自己的 src,與 DS repo 同名,判不出是哪一邊)
const DS_REPO_PATH = /(?<![A-Za-z0-9_./@~-])(?:\.\/)?((?:scripts|governance|infra|packages|apps|template|docs|tools|generated|hooks|\.github|\.claude|\.claude-plugin|\.codex|\.agents|\.storybook|\.changeset|\.husky|\.devcontainer)\/[A-Za-z0-9_./*<>{}@-]*[A-Za-z0-9_*>}/-])/g
export const NPM_RUN = /npm run(?:-script)? ([\w:-]+)/g
const RELATIVE_MD = /(?<![A-Za-z0-9_./-])((?:\.\.?\/)+[A-Za-z0-9_./-]*?\.md)(?![A-Za-z0-9_-])/g
const cleanToken = (token) => token.replace(/#.*$/, '').replace(/:\d.*$/, '')
const pathBase = (token) => {
  const clean = cleanToken(token).replace(/\/+$/, '')
  const glob = clean.search(/[*<>{}]/)
  return glob >= 0 ? clean.slice(0, Math.max(0, clean.lastIndexOf('/', glob))) : clean
}
const isGlob = (token) => /[*{]/.test(cleanToken(token))
// 只有一段(`scripts/*.mjs`)時,萬用字元後要點名檔案(最後一段有副檔名)才算路徑;`apps/**`、`apps/` 是版面描述
const judgedPath = (token) => pathBase(token).includes('/') || (isGlob(token) && /\.[A-Za-z0-9]+$/.test(cleanToken(token).split('/').pop()))
/** 萬用字元 → 整串比對的正規式(`**` 可跨資料夾、收尾的 `**` = 底下每一支檔、`*` 不跨、`{a,b}` 擇一;`<x>` 這類佔位當成一段任意名)。 */
export function pathGlobRegExp(glob) {
  return new RegExp(`^${cleanToken(glob).replace(/\/+$/, '')
    .replace(/[.+^$()|[\]\\]/g, '\\$&')
    .replace(/\{([^}]+)\}/g, (_, alts) => `(?:${alts.split(',').join('|')})`)
    .replace(/<[^>/]*>/g, '[^/]+')
    .replace(/\*\*$/, '\u0001')
    .replace(/\*\*\/?/g, '\u0000')
    .replace(/\*/g, '[^/]*')
    .replace(/\u0000/g, '(?:.*/)?')
    .replace(/\u0001/g, '.*')}(?:/.*)?$`)
}
/**
 * 「DS repo 專用」放過的範圍(BL-564;純函式):每個記號一段 [起, 迄)。tokenStarts = 這一行每個 DS 路徑 / npm run / 套件指標的起點。
 * - 子句 = 括號外的 `;` `;` `。` 切開的一段。
 * - 起 = 同一子句裡、記號前最近的那個指令 / 路徑的起點(只放過它,不放過更前面的);記號前沒有 → 子句開頭。
 * - 迄:記號在括號裡、前面有指令 → 括號裡記號後第一個 `;` `;`(後面是給使用端的替代做法,照判)或括號收起;
 *        記號前沒有指令(標在主詞上:「(DS repo 專用) are `x` and `y`」「機械觸發(DS repo 專用;…)= …」)或不在括號裡 → 子句結尾。
 * - 記號那個子句前後都沒有指令(回指:「…`a`、`b`。這些閘是 DS repo 專用;使用端…」)→ 放過同一行從開頭到這個子句結尾。
 */
export function markedSpans(line, tokenStarts = []) {
  const OPEN = new Set(['(', '(']); const CLOSE = new Set([')', ')']); const BREAK = new Set([';', ';', '。'])
  const depth = []
  let level = 0
  for (let index = 0; index < line.length; index += 1) {
    if (CLOSE.has(line[index])) level = Math.max(0, level - 1)
    depth[index] = level
    if (OPEN.has(line[index])) level += 1
  }
  const spans = []
  for (let at = line.indexOf(DS_REPO_ONLY_MARK); at >= 0; at = line.indexOf(DS_REPO_ONLY_MARK, at + 1)) {
    let clauseStart = 0
    for (let index = at - 1; index >= 0; index -= 1) if (depth[index] === 0 && BREAK.has(line[index])) { clauseStart = index + 1; break }
    let clauseEnd = line.length
    for (let index = at + DS_REPO_ONLY_MARK.length; index < line.length; index += 1) if (depth[index] === 0 && BREAK.has(line[index])) { clauseEnd = index + 1; break }
    const preceding = tokenStarts.filter((start) => start >= clauseStart && start < at)
    if (!tokenStarts.some((start) => start >= clauseStart && start < clauseEnd)) { spans.push([0, clauseEnd]); continue }
    let end = clauseEnd
    if (depth[at] > 0 && preceding.length) {
      end = line.length
      for (let index = at + DS_REPO_ONLY_MARK.length; index < line.length; index += 1) {
        if ((depth[index] === depth[at] && BREAK.has(line[index])) || (CLOSE.has(line[index]) && depth[index] < depth[at])) { end = index + 1; break }
      }
    }
    spans.push([preceding.length ? Math.max(...preceding) : clauseStart, end])
  }
  return spans
}
const inMarkedSpan = (spans, index) => spans.some(([start, end]) => index >= start && index < end)

/**
 * 純函式(測試直接餵夾具):出貨面 → 指到的 DS 文件 → 使用端跑不起來的行。
 * @param {object} input
 * @param {{ rel: string, body: string, skillRoot?: string }[]} input.surfaces  出貨面的 .md(rel = 出貨面上的路徑;skillRoot = 它所屬技能資料夾)
 * @param {(target: string) => string | null} input.readTarget       'ds-canonical/…' → 內容;套件裡沒有 → null
 * @param {(path: string) => boolean} input.dsRepoHas                DS repo 有這個路徑
 * @param {(path: string) => boolean} input.consumerHas              範本有，或套件出貨(使用端 node_modules 有)
 * @param {Set<string>} input.templateScripts                        範本 package.json 的 scripts 名
 * @param {{ surface: string, target: string, owner: string }[]} [input.pending]  別包正在改、協調者合回時收的指標(只准縮)
 * @param {(text: string, anchor: string) => { start: number, end: number } | null} input.sectionRange
 * @param {(surface: { rel: string, skillRoot?: string }, path: string) => boolean} [input.surfaceHas]  技能自己資料夾裡有這個相對路徑
 * @param {(surface: { rel: string, abs?: string }, link: string) => boolean} [input.relativeHas]  出貨面上以 ./ ../ 開頭的 .md 指標指得到檔
 */
export function findConsumerUnrunnableLines({ surfaces, readTarget, dsRepoHas, consumerHas, templateScripts, pending = [], sectionRange, surfaceHas = () => false, relativeHas = () => true, dsRepoMatches = null, consumerMatches = null }) {
  const failures = []
  const follow = new Map()
  const pendingSeen = new Set()
  // 萬用字元整串比對(沒接線的夾具退回只看萬用字元前的資料夾)
  const dsHasToken = (token) => (isGlob(token) && dsRepoMatches ? dsRepoMatches(token) : dsRepoHas(pathBase(token)))
  const consumerHasToken = (token) => (isGlob(token) && consumerMatches ? consumerMatches(token) : consumerHas(pathBase(token)))
  // 一行裡使用端沒有的 DS repo 路徑與 npm run(出貨面本身與它指到的 DS 文件同一套;ownHas = 技能自己資料夾裡有;
  // 落在「DS repo 專用」那一段的不算,BL-564)
  const missingIn = (line, ownHas = () => false) => {
    const missing = []
    const starts = [...line.matchAll(DS_REPO_PATH), ...line.matchAll(NPM_RUN), ...line.matchAll(CONSUMER_POINTER)].map((match) => match.index)
    const spans = markedSpans(line, starts)
    for (const match of line.matchAll(DS_REPO_PATH)) {
      if (inMarkedSpan(spans, match.index)) continue
      const token = match[1]
      if (judgedPath(token) && dsHasToken(token) && !consumerHasToken(token) && !ownHas(pathBase(token))) missing.push(token)
    }
    for (const match of line.matchAll(NPM_RUN)) if (!inMarkedSpan(spans, match.index) && !templateScripts.has(match[1])) missing.push(`npm run ${match[1]}`)
    return [...new Set(missing)]
  }
  for (const surface of surfaces) {
    const { rel, body } = surface
    const identity = surface.skillFile ?? rel
    body.split('\n').forEach((line, index) => {
      for (const match of line.matchAll(RELATIVE_MD)) {
        if (!relativeHas(surface, match[1])) failures.push(`${rel}:${index + 1} 指到 ${match[1]},出貨面上沒有這個檔(使用端讀不到)`)
      }
      // 指標那一行寫了記號 = 那一行的指標使用端別去(指標多半一行一個清單項,說明接在後面);指令照段判(missingIn)
      if (line.includes('@implements')) return
      for (const match of line.includes(DS_REPO_ONLY_MARK) ? [] : line.matchAll(CONSUMER_POINTER)) {
        const target = match[1]
        const held = pending.find((item) => item.target === target && (identity === item.surface || identity.endsWith(`/${item.surface}`)))
        if (held) { pendingSeen.add(held); continue }
        const anchor = match[2] ? match[2].replace(/-/g, ' ') : (match[3] || match[4] || match[5] || '').trim()
        const key = `${target}\u0000${anchor}`
        if (!follow.has(key)) follow.set(key, { target, anchor, from: `${rel}:${index + 1}` })
      }
      // 出貨技能本身這一行(BL-563):產生器寫的出處檔頭不算照做的指示
      if (GENERATED_HEADER.test(line)) return
      const own = missingIn(line, (path) => surfaceHas(surface, path))
      if (own.length) failures.push(`${rel}:${index + 1} 寫了使用端沒有的 ${own.join('、')},所在那一段沒標「${DS_REPO_ONLY_MARK}」(出貨技能本身這一行)`)
    })
  }
  for (const item of pending) {
    if (!pendingSeen.has(item)) failures.push(`待別包修的指標已不存在(${item.surface} → ${item.target},${item.owner}):從 PENDING_CONSUMER_POINTERS 刪掉這一筆`)
  }
  const reported = new Set()
  for (const { target, anchor, from } of follow.values()) {
    const text = readTarget(target)
    if (text == null) { failures.push(`${from} 指到 node_modules/@qijenchen/design-system/${target},套件裡沒有這個檔`); continue }
    const lines = text.split('\n')
    const range = anchor ? sectionRange(text, anchor) : null
    const [start, end] = range ? [range.start, range.end] : [0, lines.length]
    for (let index = start; index < end; index += 1) {
      const line = lines[index]
      const missing = missingIn(line)
      const where = `packages/design-system/${target}:${index + 1}`
      if (!missing.length || reported.has(where)) continue
      reported.add(where)
      failures.push(`${where} 寫了使用端沒有的 ${missing.join('、')},所在那一段沒標「${DS_REPO_ONLY_MARK}」(使用端經 ${from} 被指到這裡)`)
    }
  }
  return failures
}

// 別包正在改的出貨面(協調者 2026-12-15:「下面這些檔別包正在改，不要動，把你的檢查掃出來的清單傳給我」);
// 那一包把指標那行標成「DS repo 專用」並給替代做法後，這裡的那一筆變成「已不存在」而紅 —— 合回時刪掉。只准縮。
export const PENDING_CONSUMER_POINTERS = Object.freeze([
  { surface: 'performance-audit/SKILL.md', target: 'ds-canonical/skills/design-system-audit/SKILL.md', owner: 'govdocs 包' },
  { surface: 'performance-audit/SKILL.md', target: 'ds-canonical/skills/component-quality-gate/SKILL.md', owner: 'govdocs 包' },
])

/**
 * 出貨技能叫使用端去「讀」另一支也有出貨的技能文件(.md)時，改指出貨面自己那一份(使用端讀到的是改寫過指令的版本，不是 DS 原檔)。
 * 只改 .md:`node node_modules/…/x.mjs`、`bash node_modules/…/x.sh` 是在 repo 根目錄執行的指令，路徑要照舊從根目錄算。
 */
export function localizeForkSkillPointers(content, outRel, shippedSkills) {
  return content.replace(/node_modules\/@qijenchen\/design-system\/ds-canonical\/skills\/([a-z0-9-]+)\/([A-Za-z0-9_./-]*\.md)(?![A-Za-z0-9_-])/g, (whole, skill, rest) => {
    if (!shippedSkills.has(skill)) return whole
    const local = posix.relative(posix.dirname(outRel), `skills/${skill}/${rest}`)
    return local.startsWith('.') ? local : `./${local}`
  })
}

export function annotateForkSkill(content) {
  let changed = false
  content = content.replace(/(?:node\s+)?scripts\/((?:[a-z0-9_-]+\/)*)([a-z0-9_-]+\.mjs)(?:\s+[^\n`]*)?/g, (whole, dir, file) => {
    if (!isDsScriptPointer(dir, file)) return whole
    if (!dir && FORK_SCRIPT_FILES.has(file)) return whole
    changed = true
    if (file === 'visual-audit.mjs' || file === 'scan-asymmetric-icons.mjs') return 'use the active browser/Storybook screenshot workflow and preserve visual evidence'
    if (file === 'code-quality-audit.mjs') return 'npm run typecheck && npm run build && npm run governance:check'
    if (file === 'gen-ds-story-manifest.mjs') return 'inspect the installed package public exports and shipped stories'
    if (file === 'audit-orphan-tokens.mjs') return 'search product token usage and compare it with the installed token documentation'
    return `perform the equivalent check described in the common product instruction (${file} is DS-author-only)`
  })
  content = content.replace(/npm run ([\w:-]+)([^\n`]*)/g, (whole, command) => {
    if (FORK_TPL_NPM.has(command)) return whole
    changed = true
    if (command === 'visual-audit' || command === 'icons:scan') return 'use the active browser/Storybook screenshot workflow and preserve visual evidence'
    if (command === 'hooks:test') return 'npm run governance:check'
    if (command === 'build:lib' || command === 'check:bundle-size') return 'npm run build'
    if (command === 'release:preflight') return 'npm run governance:check and rely on protected product CI'
    return `run the product-specific ${command} check only when package.json defines it`
  })
  content = content.replace(/scripts\/data\/visual-assertions\.json/g, () => {
    changed = true
    return 'the product visual acceptance criteria'
  })
  content = content.replace(/npm run governance:check:\d+(?:-\d+)?/g, () => {
    changed = true
    return 'npm run governance:check'
  })
  // Rewrite a complete canonical hook token, including paired inline-code delimiters. Never match
  // a filename suffix inside a longer path/hostname:partial replacement previously produced both
  // `.../hooks/the installed ...` pseudo-paths and unmatched backticks, while `polaris.shopify.com`
  // was corruptible when the filename prefix was optional.
  content = content.replace(FORK_HOOK_TOKEN_PATTERN, () => {
    changed = true
    return 'the installed immutable governance checker'
  })
  content = content.replace(FORK_HOOK_DIRECTORY_PATTERN, () => {
    changed = true
    return 'the installed immutable governance checker history'
  })
  content = content.replace(/`?scripts\/((?:[a-z0-9_-]+\/)*)([a-z0-9_*<>.-]+\.mjs)`?/gi, (whole, dir, file) => {
    if (!isDsScriptPointer(dir, file)) return whole
    changed = true
    return 'the product-specific verification workflow (when configured)'
  })
  content = content.replace(/`?packages\/design-system\/bundle-budget\.json`?/g, () => {
    changed = true
    return 'the product build/bundle budget configuration'
  })
  content = content.replace(/release-preflight/g, () => {
    changed = true
    return 'governance check and protected product CI'
  })
  if (!changed) return content
  const fm = content.match(/^---\n[\s\S]*?\n---\n/)
  return fm ? fm[0] + '\n' + FORK_SKILL_NOTE + content.slice(fm[0].length) : FORK_SKILL_NOTE + content
}

function assertConsumerRoleSurface(templateRoot, corpusRoot, manifest) {
  const failures = []
  const generatedSurfaces = Object.entries(manifest?.providerSurfaces || {})
    .filter(([, surface]) => surface?.generated)
  if (!generatedSurfaces.length) failures.push('manifest has no generated product provider surface')

  for (const [providerId, surface] of generatedSurfaces) {
    const instruction = join(templateRoot, surface.instructionDestination || '')
    if (!surface.instructionDestination || !existsSync(instruction) || !lstatSync(instruction).isFile()) {
      failures.push(`${providerId} product instruction is missing`)
      continue
    }
    const body = readFileSync(instruction, 'utf8')
    for (const pattern of [
      /release:preflight/, /npm publish/, /scripts\/tools\/codex-run-guarded\.mjs/,
      /sync-governance-counters\.mjs/, /check_file_size_budget\.sh/,
    ]) if (pattern.test(body)) failures.push(`${surface.instructionDestination} DS-author leakage: ${pattern}`)
    if (surface.hookDestination) {
      const hook = join(templateRoot, surface.hookDestination)
      if (!existsSync(hook) || !lstatSync(hook).isFile()) failures.push(`${providerId} product hook view is missing`)
    }
    for (const tree of surface.trees || []) {
      const destination = join(templateRoot, tree.destination || '')
      const artifact = join(corpusRoot, tree.artifactRoot || '')
      if (!tree.destination || !tree.artifactRoot || !existsSync(destination) || !lstatSync(destination).isDirectory()) {
        failures.push(`${providerId} product managed tree is missing:${tree.destination || '<missing>'}`)
        continue
      }
      for (const drift of compareTrees(`${providerId}:${tree.destination}`, destination, artifact)) failures.push(`managed tree is not byte-exact:${drift}`)
    }
  }

  // `--check` intentionally generates only managed outputs in an isolated temp tree. The canonical
  // product script surface was already read from the real template into FORK_TPL_NPM above; do not
  // make the pure checker depend on an unrelated package.json copy in its temp output.
  const scripts = FORK_TPL_NPM
  const shippedSurfaces = []
  const walk = (dir, base = dir, entryFile = 'SKILL.md') => {
    if (!existsSync(dir)) return
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name)
      if (entry.isDirectory()) walk(path, base, entryFile)
      else if (entry.isFile() && entry.name.endsWith('.md')) {
        const body = readFileSync(path, 'utf8')
        const rel = relative(templateRoot, path)
        const skillRoot = skillRootOf(base, path)
        shippedSurfaces.push({ rel, body, abs: path, skillRoot, skillFile: skillFileOf(skillRoot, path, entryFile) })
        for (const violation of validateProductRoleSkillMarkdown(body)) failures.push(`${rel} ${violation}`)
        if (/the installed immutable governance checker[A-Za-z0-9]/.test(body)) {
          failures.push(`${rel} hook rewrite corrupted adjacent prose or a hostname`)
        }
        for (const match of body.matchAll(NPM_RUN)) if (!scripts.has(match[1])) failures.push(`${rel} missing npm script: ${match[1]}`)
        if ([...body.matchAll(DS_SCRIPT_POINTER)].some((m) => isDsScriptPointer(m[1], m[2]))) failures.push(`${rel} unresolved DS-author executable pointer: ${DS_SCRIPT_POINTER}`)
        for (const pattern of [/(?:\.claude\/hooks\/(?:retired\/)?|lib\/)[a-z0-9_*<>.-]+\.sh/i]) {
          if (pattern.test(body)) failures.push(`${rel} unresolved DS-author executable pointer: ${pattern}`)
        }
      }
    }
  }
  for (const [providerId, surface] of generatedSurfaces) {
    if (!surface.skillDestination) {
      failures.push(`${providerId} has no product skill destination`)
      continue
    }
    walk(join(templateRoot, surface.skillDestination), undefined, surface.skillEntryFile || 'SKILL.md')
  }
  // fork skills / fork codex 與範本出貨面同一份產物(上面 compareTrees 已逐位元比過),一起列進來只為了指名時寫得出是哪一面
  const collect = (dir, label) => {
    if (!existsSync(dir)) return
    for (const entry of readdirSync(dir, { withFileTypes: true, recursive: true })) {
      if (!entry.isFile() || !entry.name.endsWith('.md')) continue
      const path = join(entry.parentPath ?? entry.path, entry.name)
      const skillRoot = skillRootOf(dir, path)
      shippedSurfaces.push({ rel: `${label}/${relative(dir, path).split(sep).join('/')}`, body: readFileSync(path, 'utf8'), abs: path, skillRoot, skillFile: skillFileOf(skillRoot, path) })
    }
  }
  collect(join(corpusRoot, 'skills'), 'packages/design-system/ds-canonical/fork/skills')
  collect(join(corpusRoot, 'codex'), 'packages/design-system/ds-canonical/fork/codex')
  shippedSurfaces.push(...managedMarkdownSurfaces())
  failures.push(...checkShippedDsDocuments(shippedSurfaces))
  if (failures.length) throw new Error(`consumer role projection is not executable:\n${failures.join('\n')}`)
}

/**
 * 受管的 .md(MANAGED_FILE_SOURCES 鏡像到產品 repo 的檔,例 governance/consumer-governance.md)也是出貨面(BL-564):
 * 產品 repo 的 AI 照它做,跟出貨技能一樣要跑得起來。rel = 產品 repo 裡的目的路徑;相對指標照範本裡同一個目的路徑解(abs)。
 */
export function managedMarkdownSurfaces({ sources = MANAGED_FILE_SOURCES, templateDir = join(ROOT, 'template/ds-product-template') } = {}) {
  return Object.entries(sources)
    .filter(([destination]) => destination.endsWith('.md'))
    .map(([destination, source]) => ({ rel: destination, body: readFileSync(source, 'utf8'), abs: join(templateDir, destination) }))
}

/**
 * 出貨面檔案所屬的技能資料夾(絕對路徑):base 底下第一個 `skills/<名>`(fork codex 是 agents/skills/<名>),
 * base 本身就是技能集合(範本 .claude/skills、fork skills)時是第一層資料夾;直接放在 base 的檔 → null。
 */
export function skillRootOf(base, path) {
  const rel = relative(base, path).split(sep).join('/')
  if (!rel.includes('/')) return null
  const nested = /^(.*?(?:^|\/)skills\/[^/]+)\//.exec(rel)
  return join(base, nested ? nested[1] : rel.split('/')[0])
}

/**
 * 出貨面檔案的技能身分:<技能名>/<技能內路徑>,技能入口檔(provider 的 skillEntryFile,例 WORKFLOW.md)一律寫成 SKILL.md;
 * 不在技能資料夾裡 → null。PENDING_CONSUMER_POINTERS 用它比對,不綁 provider 的資料夾與入口檔名。
 */
export function skillFileOf(skillRoot, path, entryFile = 'SKILL.md') {
  if (!skillRoot) return null
  const inside = relative(skillRoot, path).split(sep).join('/')
  const name = skillRoot.split(sep).pop()
  return `${name}/${inside === entryFile ? 'SKILL.md' : inside}`
}

/**
 * provider 的技能入口檔不叫 SKILL.md 時(例 WORKFLOW.md),出貨技能互指的相對指標(`../visual-audit/SKILL.md`,localizeForkSkillPointers 寫的)
 * 跟著改成那個 provider 的入口檔;指到的不是這次投影出來的技能 → 不動。relativeSkillPath 從投影技能根目錄算。
 */
export function retargetSkillEntryPointers(content, relativeSkillPath, entryFile, projectedSkills) {
  if (!entryFile || entryFile === 'SKILL.md') return content
  const dir = posix.dirname(relativeSkillPath)
  return content.replace(RELATIVE_MD, (whole, link) => {
    const resolved = posix.normalize(posix.join(dir, link))
    const m = /^([a-z0-9-]+)\/SKILL\.md$/.exec(resolved)
    return m && projectedSkills.has(m[1]) ? `${link.slice(0, -'SKILL.md'.length)}${entryFile}` : whole
  })
}

// 萬用字元比對時不走進去的資料夾(建置輸出與相依套件,不是 DS repo 寫給人讀的路徑)
const GLOB_WALK_SKIP = new Set(['node_modules', '.git', 'dist', 'storybook-static', 'coverage'])
// DS repo 這一側只在 fork-template 階段宣告的來源樹裡列檔(build graph 正本 scripts/data/governance-build-graph.json:
// 該階段 sources 裡以 / 結尾的樹,扣掉 sourceExcludes 與每個階段的產出)。0.1.0-beta.168 sched 包修 BL-564 的回歸:
// 原本從萬用字元前的資料夾一路往下列,列到 graph 沒宣告的 apps/、packages/design-system/src/,以及 ds-canonical 根
// (含本階段自己的產出 fork/)—— 暫存工作區只放宣告的來源,宣告外的列檔在工作區與 live 結果不同,增量重產也不會因
// 它們改動而重跑(test-governance-build-graph「build-fork runtime reads escaped graph sources」紅)。
// 宣告外的底回 null,呼叫端退回 BL-564 之前的判法(只看萬用字元前的資料夾)。
let declaredForkTreesMemo = null
function declaredForkTrees() {
  if (!declaredForkTreesMemo) {
    const graph = JSON.parse(readFileSync(join(ROOT, 'scripts/data/governance-build-graph.json'), 'utf8'))
    const stage = graph.stages.find((candidate) => candidate.id === 'fork-template')
    if (!stage) throw new Error('governance build graph has no fork-template stage(build-fork-governance 讀不到自己的來源宣告)')
    declaredForkTreesMemo = {
      trees: stage.sources.filter((source) => source.endsWith('/')),
      blocked: [...(stage.sourceExcludes || []), ...graph.stages.flatMap((candidate) => candidate.outputs || [])]
        .map((path) => path.replace(/\/+$/, '')),
    }
  }
  return declaredForkTreesMemo
}
const isBlockedPath = (rel, blocked) => blocked.some((path) => rel === path || rel.startsWith(`${path}/`))
export function declaredForkListable(baseRel, { trees, blocked } = declaredForkTrees()) {
  const base = baseRel.replace(/\/+$/, '')
  return trees.some((tree) => `${base}/`.startsWith(tree)) && !isBlockedPath(base, blocked)
}
function filesUnder(rootDir, baseRel, { declaredOnly = false } = {}) {
  const declared = declaredOnly ? declaredForkTrees() : null
  if (declared && !declaredForkListable(baseRel, declared)) return null
  const start = join(rootDir, baseRel)
  if (!existsSync(start) || !lstatSync(start).isDirectory()) return []
  const out = []
  const visit = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (GLOB_WALK_SKIP.has(entry.name)) continue
      const path = join(dir, entry.name)
      const rel = relative(rootDir, path).split(sep).join('/')
      if (declared && isBlockedPath(rel, declared.blocked)) continue
      if (entry.isDirectory()) visit(path)
      else if (entry.isFile()) out.push(rel)
    }
  }
  visit(start)
  return out
}

/** 使用端 repo 會有的受管檔(目的路徑)與它們的上層資料夾。 */
export const MANAGED_DESTINATIONS = Object.freeze(Object.keys(MANAGED_FILE_SOURCES))
const managedHas = (path) => MANAGED_DESTINATIONS.some((destination) => destination === path || destination.startsWith(`${path.replace(/\/+$/, '')}/`))

/** 真實 repo 版:讀套件裡的 DS 文件、範本與 DS repo 的檔案樹(findConsumerUnrunnableLines 的接線)。 */
export function checkShippedDsDocuments(surfaces, { root = ROOT, templateDir = join(ROOT, 'template/ds-product-template'), pending = PENDING_CONSUMER_POINTERS } = {}) {
  const packageDir = join(root, 'packages/design-system')
  const packageFiles = (dir) => JSON.parse(readFileSync(join(root, dir, 'package.json'), 'utf8')).files
  const shippedPackages = Object.fromEntries(['packages/design-system', 'packages/storybook-config']
    .filter((dir) => existsSync(join(root, dir, 'package.json'))).map((dir) => [dir, packageFiles(dir)]))
  const templateScripts = new Set(Object.keys(JSON.parse(readFileSync(join(templateDir, 'package.json'), 'utf8')).scripts || {}))
  const isDirectory = (path) => lstatSync(join(root, path), { throwIfNoEntry: false })?.isDirectory() ?? path.endsWith('/')
  const shippedHas = (path) => Object.entries(shippedPackages)
    .some(([dir, files]) => path.startsWith(`${dir}/`) && (isDirectory(path) ? npmShippedDirectoryMatcher : npmShippedPathMatcher)(files)(path.slice(dir.length + 1)))
  const globCache = new Map()
  // 使用端用範本的 `npm run create-app` 自己建 apps/<名>:`apps/*/package.json` 這類「apps 底下任一個」的萬用字元是使用端自己的版面;
  // 寫死名字的 `apps/template` 照判(那是 DS repo 自家的那一個)
  const consumerLayout = (glob) => templateScripts.has('create-app') && /^apps\/(?:\*|\{|<)/.test(cleanToken(glob))
  const matchesIn = (side, glob) => {
    const key = `${side}\u0000${glob}`
    if (side === 'consumer' && consumerLayout(glob)) return true
    if (!globCache.has(key)) {
      const regex = pathGlobRegExp(glob)
      const base = pathBase(glob)
      // DS repo 這一側只在 fork-template 階段宣告的來源樹裡列檔;宣告外(null)退回只看萬用字元前的資料夾(DS 有沒有 / 套件出不出貨)
      const dsFiles = filesUnder(root, base, { declaredOnly: true })
      const hit = side === 'ds'
        ? (dsFiles === null ? existsSync(join(root, base)) : dsFiles.some((path) => regex.test(path)))
        : [...filesUnder(templateDir, base), ...MANAGED_DESTINATIONS].some((path) => regex.test(path))
          || (dsFiles === null ? shippedHas(base) : dsFiles.some((path) => shippedHas(path) && regex.test(path)))
      globCache.set(key, hit)
    }
    return globCache.get(key)
  }
  return findConsumerUnrunnableLines({
    surfaces,
    readTarget: (target) => {
      const file = join(packageDir, target)
      return npmShippedPathMatcher(shippedPackages['packages/design-system'])(target) && existsSync(file) && lstatSync(file).isFile() ? readFileSync(file, 'utf8') : null
    },
    dsRepoHas: (path) => existsSync(join(root, path)),
    consumerHas: (path) => existsSync(join(templateDir, path)) || managedHas(path) || shippedHas(path),
    dsRepoMatches: (glob) => matchesIn('ds', glob),
    consumerMatches: (glob) => matchesIn('consumer', glob),
    templateScripts,
    pending,
    sectionRange: markdownRange,
    surfaceHas: (surface, path) => Boolean(surface.skillRoot) && existsSync(join(surface.skillRoot, path)),
    relativeHas: (surface, link) => !surface.abs || existsSync(join(dirname(surface.abs), link)),
  })
}

// ── 生成 ──
export function buildCorpus({
  outDir = OUT_DIR,
  templateRoot = dirname(TPL_CLAUDE),
  providerRegistry = PROVIDER_REGISTRY,
  providerSkillSemantics = PROVIDER_SKILL_SEMANTICS,
  providerLifecycle = providerLifecycleLedger,
  providerCompatibility = JSON.parse(readFileSync(PROVIDER_COMPATIBILITY_PATH, 'utf8')),
  providerCertifications = JSON.parse(readFileSync(PROVIDER_CERTIFICATIONS_PATH, 'utf8')),
  releaseVersion = declaredDesignSystemVersion,
} = {}) {
  validateProviderRegistry(providerRegistry)
  assertCanonicalInventoryClean(providerRegistry)
  validateProviderSkillSemantics(providerSkillSemantics)
  const canonicalSources = resolveCanonicalBuildSources(providerRegistry)
  const runtimeContractsOf = validateCanonicalClassifications(canonicalSources)
  const rewriteForkInstalledPointers = (content) => {
    const installRoots = Object.fromEntries(['commands', 'references', 'rules', 'skills'].map((name) => [
      name,
      `node_modules/@qijenchen/design-system/${relative(join(ROOT, 'packages/design-system'), canonicalSources.roots[name].absolute).split(sep).join('/')}`,
    ]))
    return applyTransform(content)
      .replace(/packages\/design-system\/ds-canonical\//g, 'node_modules/@qijenchen/design-system/ds-canonical/')
      .replace(/\.claude\/(rules|references|skills|commands)\//g, (_, name) => `${installRoots[name]}/`)
  }
  if (!validateProviderLifecycleSchema(providerLifecycle)) {
    throw new Error(`provider lifecycle ledger violates committed schema:${(validateProviderLifecycleSchema.errors || []).map((item) => `${item.instancePath || '/'} ${item.message}`).join('; ')}`)
  }
  const authenticatedProviderLifecycle = buildAuthenticatedProviderLifecycle({
    ledger: providerLifecycle,
    registry: providerRegistry,
    releaseVersion,
  })
  const managedProviderInventory = new Map(
    deriveProviderProductManagedInventory(providerRegistry).map((provider) => [provider.id, provider.surfaces]),
  )
  const productManagedTrees = productProviderManagedTreeDeclarations(providerRegistry)
    .map((declaration) => validateProductManagedTreeSource(providerRegistry, declaration, {
      forbiddenOutputRoots: [outDir, templateRoot],
    }))
  const productManagedTreesByProvider = new Map(providerRegistry.providers.map((provider) => [
    provider.id,
    productManagedTrees.filter((tree) => tree.provider === provider.id),
  ]))
  const generatedProviders = providerRegistry.providers.filter((provider) => provider.adapter.generate)
  const compatibilityProjections = providerRegistry.canonical.compatibilityProjections
  const legacyInstructionProviderId = compatibilityProjections.legacyClaudeInstruction.providerId
  const legacyInstructionProviderActive = generatedProviders.some((provider) => provider.id === legacyInstructionProviderId)
  const legacyDiscoveryCategories = canonicalSources.legacyDiscoveryCategories
  if (legacyInstructionProviderActive) {
    for (const category of legacyDiscoveryCategories) {
      const source = join(ROOT, category.sourceRoot)
      assertSafeTree(ROOT, source, `compatibility category ${category.name}.sourceRoot`, { allowMissing: false })
      if (!lstatSync(source).isDirectory()) throw new Error(`compatibility category ${category.name}.sourceRoot must be a real directory`)
      for (const entry of category.entries) assertRegularSource(join(source, entry), `compatibility category ${category.name}/${entry}`)
    }
  }
  const sharedInstructionDestinations = [...new Set(generatedProviders.map((provider) => (
    normalizeRepositoryRelative(provider.sharedInstructionEntry, `${provider.id}.sharedInstructionEntry`)
  )))]
  if (sharedInstructionDestinations.length !== 1) {
    throw new Error(`generated providers must agree on exactly one shared instruction destination:${sharedInstructionDestinations.join(',') || '<none>'} => ADAPTER-BLOCKED`)
  }
  const commonInstructionDestination = sharedInstructionDestinations[0]
  const sharedInstructionMaterializers = Object.entries(providerRegistry.canonical.materializers.instructionViews)
    .filter(([, materializer]) => (
      materializer.engine === 'shared-instruction-v1'
      && materializer.ownershipPolicy === 'common-authority-consumer'
    ))
  if (sharedInstructionMaterializers.length !== 1) {
    throw new Error('provider registry must declare exactly one common-authority shared instruction materializer => ADAPTER-BLOCKED')
  }
  const [sharedInstructionMaterializerId] = sharedInstructionMaterializers[0]
  for (const provider of generatedProviders) {
    const materializer = resolveProviderMaterializer(
      providerRegistry,
      'instructionViews',
      provider.adapter.instructionView.materializerId,
      `${provider.id}.adapter.instructionView.materializerId`,
    )
    if (materializer.engine === 'shared-instruction-v1' && provider.instructionEntry !== commonInstructionDestination) {
      throw new Error(`${provider.id}:shared instruction provider must discover the common destination ${commonInstructionDestination} => ADAPTER-BLOCKED`)
    }
  }
  const retiredTemplateSurfaces = authenticatedProviderLifecycle.retiredProviders.flatMap((retirement) => (
    retirement.surfaces.map((surface) => ({ ...surface, providerId: retirement.id }))
  ))
  for (const surface of retiredTemplateSurfaces) {
    if (repositoryPathsOverlap(surface.path, commonInstructionDestination)) {
      throw new Error(`${surface.providerId}:provider tombstone may not delete the common instruction authority`)
    }
  }
  const nonProviderAuthorities = [
    { path: commonInstructionDestination, owner: 'common-instruction' },
    { path: PRODUCT_LAUNCHER_DESTINATION, owner: 'shared-launchers' },
    ...Object.keys(MANAGED_FILE_SOURCES).map((path) => ({ path, owner: 'consumer-managed-file' })),
  ]
  for (const [providerId, surfaces] of managedProviderInventory) for (const surface of surfaces) {
    const controlPlaneAuthority = consumerControlPlaneAuthority(surface.path)
    if (controlPlaneAuthority) {
      throw new Error(
        `${providerId}:provider lifecycle surface overlaps non-provider authority:`
        + `${surface.path} <> consumer-control-plane:${controlPlaneAuthority}`,
      )
    }
    for (const reserved of nonProviderAuthorities) {
      if (repositoryPathsOverlap(surface.path, reserved.path)) {
        throw new Error(
          `${providerId}:provider lifecycle surface overlaps non-provider authority:`
          + `${surface.path} <> ${reserved.owner}:${reserved.path}`,
        )
      }
    }
  }
  // Fork product projections consume the exact same canonical classification and assumption
  // inventory as repository-native views. A transformed product tree is not permission to bypass
  // canonical semantic scanning or to infer compatibility for a newly registered provider.
  scanCanonicalSkillSemantics({ registry: providerRegistry, semantics: providerSkillSemantics, sourceRoot: ROOT })
  for (const provider of providerRegistry.providers.filter((item) => item.adapter.generate)) {
    assertRegularSource(join(ROOT, provider.adapter.productInstructionSource), `${provider.id} product instruction source`)
    if (!provider.capabilities.nativeHooks) continue
    if (!provider.adapter.hookView) throw new Error(`${provider.id}:generated native-hook product adapter requires a hookView`)
  }
  const sharedInstructionArtifact = 'common/instruction.md'
  const sharedInstructionDestination = commonInstructionDestination
  const sharedInstructionSource = normalizeRepositoryRelative(
    providerRegistry.canonical.productSharedInstructionSource,
    'canonical product shared instruction source',
  )
  const sharedInstructionRoleBody = readFileSync(assertRegularSource(
    join(ROOT, sharedInstructionSource),
    'canonical product shared instruction source',
  ), 'utf8')
  const canonicalDecisionAuthoritySource = assertRegularSource(
    join(ROOT, CANONICAL_DECISION_AUTHORITY_SOURCE),
    'canonical Decision Authority source',
  )
  const canonicalDecisionAuthorityProjection = extractCanonicalDecisionAuthority(
    readFileSync(canonicalDecisionAuthoritySource, 'utf8'),
  )
  const sharedInstructionBody = materializeProductSharedInstruction(
    sharedInstructionRoleBody,
    canonicalDecisionAuthorityProjection,
  )
  const sharedInstructionSourceLabel =
    `${sharedInstructionSource} + ${CANONICAL_DECISION_AUTHORITY_SOURCE}#canonical-decision-authority`
  const outputBoundary = commonOutputBoundary([outDir, templateRoot])
  const activeManagedSurfacePaths = generatedProviders.flatMap((provider) => (
    (managedProviderInventory.get(provider.id) || []).map((surface) => surface.path)
  ))
  const compatibilityTreeTombstones = compatibilityProjections.legacyClaudeInstruction.legacyProductTreeTombstones
    .map((path) => normalizeRepositoryRelative(path, 'legacy product tree tombstone'))
    .filter((path) => !activeManagedSurfacePaths.some((surface) => repositoryPathsOverlap(surface, path)))
  const managedTrees = new Map([
    [outDir, 'fork corpus output'],
    ...compatibilityTreeTombstones.map((path) => [join(templateRoot, path), `legacy compatibility tree tombstone ${path}`]),
    [join(templateRoot, PRODUCT_LAUNCHER_DESTINATION), 'template provider-neutral launcher view'],
    [join(templateRoot, 'governance'), 'template governance lock view'],
    ...providerRegistry.providers.filter((provider) => provider.adapter.generate && provider.adapter.skillView).map((provider) => [
      join(templateRoot, provider.skillDirectory), `${provider.id} template skill view`,
    ]),
    ...productManagedTrees.map((tree) => [
      join(templateRoot, tree.destination), `${tree.provider} product managed tree ${tree.name}`,
    ]),
    ...retiredTemplateSurfaces.filter((surface) => surface.kind === 'tree').map((surface) => [
      join(templateRoot, surface.path), `${surface.providerId} retired template tree`,
    ]),
  ])
  const managedTargetFiles = new Map([
    [join(templateRoot, sharedInstructionDestination), 'template common instruction view'],
    ...providerRegistry.providers.filter((provider) => provider.adapter.generate).flatMap((provider) => [
      [join(templateRoot, provider.instructionEntry), `${provider.id} template instruction view`],
      ...(provider.hookConfig ? [[join(templateRoot, provider.hookConfig), `${provider.id} template hook view`]] : []),
    ]),
    ...(legacyInstructionProviderActive ? legacyDiscoveryCategories.flatMap((category) => category.entries.map((entry) => [
      join(templateRoot, category.destinationRoot, entry),
      `${legacyInstructionProviderId} compatibility category ${category.name}/${entry}`,
    ])) : []),
    ...retiredTemplateSurfaces.filter((surface) => surface.kind === 'file').map((surface) => [
      join(templateRoot, surface.path), `${surface.providerId} retired template file`,
    ]),
  ])
  // Validate every destructive/read-write target before the first rm/mkdir/write. This makes an
  // existing parent/file/tree symlink a fail-closed error and preserves any external sentinel.
  for (const [target, label] of managedTrees) assertSafeManagedTarget(outputBoundary, target, label, { tree: true })
  for (const [target, label] of managedTargetFiles) assertSafeManagedTarget(outputBoundary, target, label)
  // Retired provider paths are removed only when their current bytes still equal the immutable
  // prior artifact digest. This makes builder convergence use the same authenticated tombstones as
  // refresh and prevents a provider retirement from deleting user-owned divergence.
  for (const surface of retiredTemplateSurfaces) {
    const target = join(templateRoot, surface.path)
    if (!pathEntryExists(target)) continue
    if (providerSurfaceDigest(templateRoot, surface) !== surface.sha256) {
      throw new Error(`${surface.providerId}:retired template surface differs from immutable prior artifact:${surface.path}`)
    }
    rmSync(target, { recursive: surface.kind === 'tree', force: false })
  }
  if (existsSync(outDir)) rmSync(outDir, { recursive: true, force: true })
  mkdirSync(join(outDir, 'hooks'), { recursive: true })

  const providerAdapters = Object.fromEntries(providerRegistry.providers.map((provider) => [provider.id, {
    schemaVersion: 1,
    capabilities: {
      nativeHooks: provider.capabilities.nativeHooks,
      hookEnforcement: provider.capabilities.hookEnforcement,
      hardGate: 'provider-neutral-ci-required',
    },
    environmentMap: provider.adapter.environmentMap || {},
    normalization: provider.normalization,
    blockingExitCode: provider.blockingExitCode,
    contextOutputTransport: provider.runtime?.contextOutputTransport || 'stderr',
    stopDecisionTransport: provider.runtime?.stopDecisionTransport || 'blocking-exit',
  }]))
  const manifest = {
    _generated: 'build-fork-governance.mjs',
    schemaVersion: 2,
    kind: 'provider-neutral-fork-manifest',
    providerRegistrySchemaVersion: providerRegistry.schemaVersion,
    materializers: projectConsumerMaterializers(providerRegistry.canonical.materializers),
    discoveryPolicy: buildProviderDiscoveryPolicy(providerRegistry),
    providerLifecycle: authenticatedProviderLifecycle,
    providerAdapters,
    authorityDecision: {
      schemaVersion: 1,
      policySource: 'AGENTS.md#canonical-decision-authority',
      classifierSource: 'launchers/approval-evidence.mjs',
      receiptContractSource: 'launchers/authority-decision-evidence.mjs',
      runner: 'launchers/product-hook-dispatch-runtime.mjs',
      prepareArgv: ['--authority-decision', 'prepare'],
      verifyArgv: ['--authority-decision', 'verify'],
      certificationClaim: 'structural-only-not-runtime-certified',
    },
    independentReview: null,
    launchers: [...LAUNCHER_FILES],
    hooks: {},
    ciReplay: [],
    skills: [],
    commands: [],
    agents: [],
  } // hooks: event → [{file, source-hook}];skills/commands/agents: 名單(sync clobber scope 權威)
  const lockEntries = []

  const emit = (outName, content, sourceHook, bucket, runtimeContracts) => {
    // fork path 適配(所有 bucket 都套):DS-author repo dir 名 `my-project` 的 display-path strip
    // 在 fork 永不命中 → 顯示絕對路徑。改 `$GOVERNANCE_PROJECT_DIR`(provider-neutral,strip 出 repo-relative)。
    // 純 display(soft warn message),不動 exit code / BLOCKER 邏輯。
    content = content.replace(/#\*\/my-project\//g, '#"$$GOVERNANCE_PROJECT_DIR"/')
    content = rewriteForkHookMessagePaths(content, { file: sourceHook })
    const outPath = join(outDir, 'hooks', outName)
    writeFileSync(outPath, content)
    const sha = createHash('sha256').update(content).digest('hex')
    // 一支取代版可以接好幾支 DS hook(2026-12-24:check_fork_user_question.sh 接 stop_self_audit.sh 與 check_user_question.sh):檔只有一份,鎖檔只列一次
    const locked = lockEntries.find((entry) => entry.file === `hooks/${outName}`)
    if (!locked) lockEntries.push({ file: `hooks/${outName}`, sha256: sha, sourceHook, bucket })
    else if (locked.sha256 !== sha) throw new Error(`fork hook ${outName} is emitted twice with different bytes:${locked.sourceHook},${sourceHook}`)
    if (!runtimeContracts.length) {
      throw new Error(`shipped fork hook has no canonical runtime contract:${sourceHook}`)
    }
    const contracts = runtimeContracts
    for (const contract of contracts) {
      const { event, matcher, runtime, outputMode, inputContract, transcriptRequirement } = contract
      manifest.hooks[event] = manifest.hooks[event] || []
      manifest.hooks[event].push({
        file: `hooks/${outName}`,
        sourceHook,
        bucket,
        matcher,
        runtime,
        outputMode,
        inputContract,
        transcriptRequirement,
      })
      // Static CI replays every enforceable shared hook directly. Soft context injectors/replacements
      // stay native-feedback only and cannot make the hard checker slow or environment-dependent.
      if (bucket !== 'REPLACE' && sourceHook !== 'inject_deploy_url_after_push.sh') {
        // BL-152 第 3 步:hook 自己宣告看哪些副檔名(宣告的下一行就是照宣告產生的提早結束條件),checker 只對相符的檔啟動。
        // 讀不到 / 宣告與提早結束條件不一致 → 丟錯(build 失敗),不退回「全部都看」。格式與檢查住 scripts/lib/replay-path-scope.mjs。
        if (runtime !== 'bash' && runtime !== 'python3') {
          throw new Error(`CI replay hook ${sourceHook} uses ${runtime}; replay path scope parsing supports bash / python3 only`)
        }
        const { suffixes: pathSuffixes, contentAny } = parseReplayPathScope(content, { file: `hooks/${outName}`, kind: runtime === 'python3' ? 'python' : 'bash' })
        manifest.ciReplay.push({
          event,
          file: `hooks/${outName}`,
          sourceHook,
          interpreter: runtime,
          matcher,
          outputMode,
          inputContract,
          transcriptRequirement,
          pathSuffixes,
          contentAny,
        })
      }
    }
  }

  for (const e of cls.SHIP_AS_IS) {
    const content = readFileSync(join(canonicalSources.hooksDir, e.hook), 'utf8')
    emit(e.hook, content, e.hook, 'SHIP_AS_IS', runtimeContractsOf(e.hook))
  }
  // 2026-07-08 WM 戰役 R4:_log-fire.sh helper 隨 corpus 附帶(非 hook 註冊,純檔案存在)。
  // 原本 DROP 未 ship → 14 支 shipped hook 的 `source _log-fire.sh` 靜默失敗(2>/dev/null 吞掉)
  // = fork 端防線 telemetry 全盲(WM fire log 只有 python hook 一支有紀錄實證)。
  {
    const helper = '_log-fire.sh'
    const helperPath = join(canonicalSources.hooksDir, helper)
    if (existsSync(helperPath)) {
      const helperBody = readFileSync(helperPath)
      writeFileSync(join(outDir, 'hooks', helper), helperBody)
      lockEntries.push({ file: `hooks/${helper}`, sha256: createHash('sha256').update(helperBody).digest('hex'), sourceHook: helper, bucket: 'HELPER' })
      // 不進 manifest.hooks(不是 hook,不註冊 event);僅檔案隨行供 source。
    }
  }
  // Shipped hooks keep their provider-neutral path and integrity helpers as real sibling files.
  // These are authenticated corpus dependencies, not hook registrations; omitting them turns a
  // valid policy replay into reserved integrity exit 70 on every provider and in hooks-off CI.
  // tsx-governance-analysis.mjs:check_item_list_gap.sh(SHIP_AS_IS)的 TypeScript AST 量法(2026-11-22 WP-USER)。
  mkdirSync(join(outDir, 'hooks/lib'), { recursive: true })
  // _comment_mask.sh(2026-11-27 上游判定 E16 + E14):opacity / layout-space / consumer 品質三支出貨 hook 共用的註解遮罩。
  // _css_utility_view.sh / _story_baseline_target.sh(2026-12-19 BL-713 / BL-715):.css 換算成等價 utility、@story-baseline 目標存在。
  // ask-route.mjs / request-exclusion.mjs(2026-12-24):check_fork_user_question.sh 只用 ask-route.mjs 的 --items。
  for (const helper of ['_hook_integrity.sh', '_provider_paths.sh', '_micro_geometry.sh', '_comment_mask.sh', '_ds_removed_names.sh', '_css_utility_view.sh', '_story_baseline_target.sh', 'tsx-governance-analysis.mjs', 'ask-route.mjs', 'request-exclusion.mjs']) {
    const helperPath = assertRegularSource(
      join(canonicalSources.hooksDir, 'lib', helper),
      `canonical fork hook helper ${helper}`,
    )
    let helperBody = readFileSync(helperPath)
    if (helper === '_ds_removed_names.sh') {
      // 名單來源改寫(帳本投影 → corpus 的 references/ds-removed-names.json);沒改到 = fork 會去找不存在的帳本工具,直接擋建置
      const rewritten = applyTransform(helperBody.toString('utf8'))
      if (!rewritten.includes('cat "$source"') || !rewritten.includes('$CORPUS_ROOT/references/ds-removed-names.json')) {
        throw new Error('fork helper _ds_removed_names.sh: removed-names list path transform did not apply')
      }
      helperBody = Buffer.from(rewritten)
    }
    if (helper === 'ask-route.mjs') {
      // 它 import 的 approval-evidence.mjs 已經隨包放在 launchers/(同一份正本),不另放一份;沒改到 = 產品端一載入就失敗,直接擋建置
      const parts = helperBody.toString('utf8').split("'./approval-evidence.mjs'")
      if (parts.length !== 2) throw new Error('fork helper ask-route.mjs: approval-evidence.mjs import path transform did not apply')
      helperBody = Buffer.from(parts.join("'../../launchers/approval-evidence.mjs'"))
    }
    writeFileSync(join(outDir, 'hooks/lib', helper), helperBody)
    lockEntries.push({
      file: `hooks/lib/${helper}`,
      sha256: createHash('sha256').update(helperBody).digest('hex'),
      sourceHook: `lib/${helper}`,
      bucket: 'HELPER',
    })
  }
  for (const e of cls.SHIP_REWRITTEN) {
    const ov = join(OVERRIDE_DIR, e.hook)
    let content
    if (existsSync(ov)) content = readFileSync(ov, 'utf8')
    else content = applyTransform(readFileSync(join(canonicalSources.hooksDir, e.hook), 'utf8'))
    emit(e.hook, content, e.hook, 'SHIP_REWRITTEN', runtimeContractsOf(e.hook))
  }
  for (const e of cls.REPLACE) {
    const m = e.replaceWith.match(/([a-zA-Z0-9_-]+\.sh)/)
    const newName = m ? m[1] : ('replaced_' + e.hook)
    const ov = join(OVERRIDE_DIR, newName)
    if (!existsSync(ov)) {
      console.error(`❌ REPLACE override 缺檔:scripts/fork-hook-overrides/${newName}(${e.hook} 的取代版必須手寫)`)
      process.exit(1)
    }
    const sourceContracts = runtimeContractsOf(e.hook)
    const replacementContract = e.replacementRuntimeContract
    if (!replacementContract || typeof replacementContract !== 'object' || Array.isArray(replacementContract)) {
      throw new Error(`REPLACE entry requires an explicit replacementRuntimeContract:${e.hook}`)
    }
    // 取代版可以另掛 DS 原 hook 沒有的事件(2026-12-19 BL-714 (a):check_fork_product_quality.sh 加 Stop,結束前查
    // product-ui-audit 收據)。每一筆照 DS 登記表同一套允許值驗(事件 / runtime / 輸出 / 輸入 / 對話紀錄需求),寫錯就擋建置。
    const additionalContracts = e.additionalRuntimeContracts ?? []
    if (!Array.isArray(additionalContracts)) throw new Error(`REPLACE additionalRuntimeContracts must be an array:${e.hook}`)
    for (const contract of additionalContracts) {
      const { event, matcher, runtime, outputMode, inputContract, transcriptRequirement } = contract || {}
      if (!['SessionStart', 'PreToolUse', 'PostToolUse', 'Stop', 'UserPromptSubmit'].includes(event)
        || typeof matcher !== 'string'
        || !['bash', 'python3'].includes(runtime)
        || !['diagnostic', 'blocking', 'governance-context', 'governance-decision', 'governance-context-or-block'].includes(outputMode)
        || !['event-v1', 'proposed-text-v1'].includes(inputContract)
        || !['none', 'optional'].includes(transcriptRequirement)
        || (outputMode === 'governance-decision' && event !== 'Stop')
        || sourceContracts.some((source) => source.event === event)) {
        throw new Error(`REPLACE additionalRuntimeContracts entry is invalid:${e.hook}:${JSON.stringify(contract)}`)
      }
    }
    emit(
      newName,
      readFileSync(ov, 'utf8'),
      e.hook,
      'REPLACE',
      [
        ...sourceContracts.map(({ event, matcher }) => ({ event, matcher, ...replacementContract })),
        ...additionalContracts.map(({ event, matcher, runtime, outputMode, inputContract, transcriptRequirement }) =>
          ({ event, matcher, runtime, outputMode, inputContract, transcriptRequirement })),
      ],
    )
  }
  // DROP: 不生成

  // 出貨 hook source 的 lib 一定要隨 corpus 帶上(2026-12-19 BL-713 / BL-715):上面的 helper 清單是手寫的,新 lib 漏列 =
  // 產品端每次寫入 source 失敗 → GOVERNANCE_INTEGRITY exit 70(有 [ -f ] 守衛的則靜默放行 = false-green,
  // scripts/data/fork-hook-classification.json 那一列同一類)。判法:寫進 corpus 的每支 hook,非註解行裡
  // `source "$(dirname "$0")/lib/<檔>"` 指的檔都要在 hooks/lib/ 裡,少一個就擋建置。
  for (const name of readdirSync(join(outDir, 'hooks')).sort()) {
    if (!/\.(?:sh|py)$/.test(name)) continue
    for (const line of readFileSync(join(outDir, 'hooks', name), 'utf8').split('\n')) {
      if (/^\s*#/.test(line)) continue
      for (const m of line.matchAll(/(?:\bsource|^\s*\.)\s+"\$\(dirname "\$0"\)\/lib\/([A-Za-z0-9_.-]+)"/g)) {
        if (!existsSync(join(outDir, 'hooks/lib', m[1]))) {
          throw new Error(`fork hook ${name} sources lib/${m[1]}, but that helper is not shipped in the corpus —— add it to the helper list above`)
        }
      }
    }
  }

  // Runtime policy data is copied from its single canonical owner into the authenticated fork
  // corpus. These are projections, not new authorities; governance.lock binds their exact bytes
  // and records the canonical source path for provenance.
  mkdirSync(join(outDir, 'references'), { recursive: true })
  for (const [name, source] of [
    ['story-baseline-registry.json', STORY_BASELINE_REGISTRY_PATH],
    ['story-baseline-registry.schema.json', STORY_BASELINE_REGISTRY_SCHEMA_PATH],
    ['utility-registry.json', UTILITY_REGISTRY_PATH],
    ['utility-registry.schema.json', UTILITY_REGISTRY_SCHEMA_PATH],
  ]) {
    const body = readFileSync(source)
    writeFileSync(join(outDir, 'references', name), body)
    lockEntries.push({
      file: `references/${name}`,
      sha256: createHash('sha256').update(body).digest('hex'),
      source: relative(ROOT, source).split(sep).join('/'),
    })
  }
  // 消費端寫入檢查(check_consumer_code_quality.sh 經 hooks/lib/_ds_removed_names.sh)的名單:變更帳本(唯一來源)→「曾刪除或改名、目前不存在」的名字。
  // 是帳本的投影(generated),不是第二份規則;governance.lock 綁住 bytes 並記下來源路徑。
  {
    const ledger = JSON.parse(readFileSync(DS_CHANGES_LEDGER_PATH, 'utf8'))
    const body = Buffer.from(`${JSON.stringify(removedNamesDocument(ledger), null, 2)}\n`)
    writeFileSync(join(outDir, 'references', 'ds-removed-names.json'), body)
    lockEntries.push({ file: 'references/ds-removed-names.json', sha256: createHash('sha256').update(body).digest('hex'), source: LEDGER_REPO_PATH })
  }

  // ── 必-committed 類別(skills / commands):canonical 整目錄投影進 ds-canonical/fork/<cat>/ ──
  // Provider 只從 committed discovery home 載入，fork 必有 generated 實檔才能叫用(尤 prototype)。
  // 全部改寫 provider/DS-author 指標(.claude/... / packages/design-system/src → node_modules/...);
  // skill/command/agent 是「docs-with-pointers」,即使 SHIP_AS_IS 也須改 path(與 hook 的 self-contained shell verbatim 不同)。
  const shippedSkillNames = new Set(canonicalSources.committedCategories
    .filter((item) => item.home === 'skills')
    .flatMap(({ home, dir }) => classifiedNames(home, ['SHIP_AS_IS', 'SHIP_REWRITTEN']).filter((name) => existsSync(join(dir, name)))))
  const emitFile = (srcFile, outRel) => {
    let buf = readFileSync(srcFile)
    if (srcFile.endsWith('.md')) {
      let txt = rewriteForkInstalledPointers(buf.toString('utf8'))
      if (outRel.startsWith('skills/')) txt = localizeForkSkillPointers(txt, outRel, shippedSkillNames) // 指到也出貨的技能 → 出貨面自己那一份
      if (outRel.startsWith('skills/')) txt = annotateForkSkill(txt) // 引用 DS-author 機械工具的 skill 自動加 fork 註記
      buf = Buffer.from(txt)
    }
    const outPath = join(outDir, outRel)
    mkdirSync(dirname(outPath), { recursive: true })
    // keep the source's mode: a skill's shell scripts stay executable in every fork / template / npm copy
    // (2026-12-01 BL-117: product-story-film's .sh files reached products as 644; outDir is rebuilt, so this creates)
    writeFileSync(outPath, buf, { mode: statSync(srcFile).mode & 0o777 })
    lockEntries.push({ file: outRel, sha256: createHash('sha256').update(buf).digest('hex') })
  }
  const emitTree = (srcPath, outRel) => {
    if (statSync(srcPath).isDirectory()) {
      for (const ent of readdirSync(srcPath).sort()) emitTree(join(srcPath, ent), `${outRel}/${ent}`)
    } else {
      emitFile(srcPath, outRel)
    }
  }
  for (const { home, dir } of canonicalSources.committedCategories.filter((item) => item.home === 'skills')) {
    for (const name of classifiedNames(home, ['SHIP_AS_IS', 'SHIP_REWRITTEN'])) {
      const src = join(dir, name)
      if (!existsSync(src)) continue
      emitTree(src, `${home}/${name}`)
      manifest[home].push(name)
    }
    manifest[home].sort()
  }
  if (legacyInstructionProviderActive) {
    for (const category of legacyDiscoveryCategories) {
      for (const name of category.entries) {
        emitFile(join(ROOT, category.sourceRoot, name), `${category.artifactRoot}/${name}`)
        manifest[category.name].push(name)
      }
      manifest[category.name].sort()
    }
  }

  // ── Product provider surfaces ──
  // The registry is the inventory and this canonical product wiring is the only event map. Every
  // enabled provider receives an authenticated instruction/hook/skill artifact under a neutral npm
  // path; destination paths and exclusions live in manifest.providerSurfaces. Legacy Codex corpus
  // paths are byte-identical compatibility aliases, never a second source.
  const emitRaw = (outRel, content, source, { mode = null } = {}) => {
    const outPath = join(outDir, outRel)
    mkdirSync(dirname(outPath), { recursive: true })
    writeFileSync(outPath, content, Number.isInteger(mode) ? { mode } : undefined)
    lockEntries.push({ file: outRel, sha256: createHash('sha256').update(content).digest('hex'), source })
  }
  const emitRawTree = (srcPath, outRel, source) => {
    const info = lstatSync(srcPath)
    if (info.isSymbolicLink()) throw new Error(`provider surface source contains symlink:${relative(outDir, srcPath)}`)
    if (info.isDirectory()) {
      for (const ent of readdirSync(srcPath).sort()) emitRawTree(join(srcPath, ent), `${outRel}/${ent}`, source)
    } else if (info.isFile()) {
      if (info.nlink !== 1) throw new Error(`provider surface source contains hard-link alias:${srcPath}`)
      emitRaw(outRel, readFileSync(srcPath), source, { mode: info.mode & 0o777 })
    } else throw new Error(`provider surface source contains unsupported entry:${relative(outDir, srcPath)}`)
  }
  const providerWiringDigest = createHash('sha256')
    .update(JSON.stringify(productWiring))
    .update(claudePermissionPolicy.sha256)
    .update(JSON.stringify({ hooks: manifest.hooks, skills: manifest.skills }))
    .digest('hex')
  const instructionBodies = new Map()
  const hookConfigBodies = new Map()
  manifest.providerSurfaces = {}

  // The common product instruction is a consumer-owned authority, not a provider projection.
  // Providers using shared-instruction-v1 may reference this one locked artifact, but neither their
  // managed inventory nor a future retirement tombstone may claim its destination.
  emitRaw(sharedInstructionArtifact, sharedInstructionBody, sharedInstructionSourceLabel)
  const closedToolExecutionSource = assertRegularSource(
    join(ROOT, 'packages/governance/src/closed-tool-execution.mjs'),
    'closed external-tool execution authority',
  )
  const closedToolExecutionBody = readFileSync(closedToolExecutionSource)
  emitRaw(
    'common/closed-tool-execution.mjs',
    closedToolExecutionBody,
    'packages/governance/src/closed-tool-execution.mjs',
    { mode: 0o444 },
  )

  const buildProductHookConfig = (provider) => {
    const view = provider.adapter.hookView
    const materializer = resolveProviderMaterializer(
      providerRegistry,
      'hookViews',
      view.materializerId,
      `${provider.id}.adapter.hookView.materializerId`,
    )
    const supportedEvents = new Set(provider.adapter.hookView.supportedEvents)
    const hooks = Object.fromEntries(Object.entries(productWiring.hooks)
      .filter(([event]) => supportedEvents.has(event))
      .map(([event, entries]) => [
      projectProviderNativeEvent(provider, event),
      entries.map((entry) => ({
        ...(entry.matcher ? { matcher: projectMatcherForProvider(entry.matcher, provider.id, providerRegistry) } : {}),
        hooks: [(() => {
          const launcher = `${PRODUCT_LAUNCHER_DESTINATION}/${entry.launcher}`
          const argv = buildRepositoryHookLaunchArgv({
            provider,
            event,
            entry: launcher,
            argv: ['/bin/bash', '--', launcher, provider.id],
          })
          return { type: 'command', command: providerHookCommandLine(argv), argv }
        })()],
      })),
    ]))
    const description = `_generated: build-fork-governance.mjs; provider=${provider.id}; sourceDigest=${providerWiringDigest}; exact npm corpus; native hooks are feedback only, provider-neutral check + protected CI are authoritative.`
    const baseTemplateContract = materializer.baseTemplateContract === null
      ? null
      : resolveProviderMaterializer(
          providerRegistry,
          'hookBaseTemplateContracts',
          materializer.baseTemplateContract,
          `${provider.id}.adapter.hookView.baseTemplateContract`,
        )
    const baseConfig = baseTemplateContract?.engine === 'claude-permission-policy-v1'
      ? {
          _comment_governance: productWiring.settings.comment,
          permissions: productClaudeGovernanceSettings.permissions,
          sandbox: productClaudeGovernanceSettings.sandbox,
        }
      : null
    return materializeProviderHookConfig({
      providerId: provider.id,
      hooks,
      description,
      registry: providerRegistry,
      sourceRoot: ROOT,
      baseConfig,
    })
  }

  for (const provider of providerRegistry.providers) {
    if (!provider.adapter.generate) {
      manifest.providerSurfaces[provider.id] = {
        schemaVersion: 3,
        generated: false,
        capabilities: {
          nativeHooks: provider.capabilities.nativeHooks,
          hookEnforcement: provider.capabilities.hookEnforcement,
          hardGate: 'provider-neutral-ci-required',
        },
        instructionArtifact: null,
        instructionDestination: provider.instructionEntry,
        instructionMaterializerId: null,
        hookArtifact: null,
        hookDestination: provider.hookConfig,
        hookMaterializerId: null,
        skillArtifactRoot: null,
        skillDestination: provider.skillDirectory,
        skillMaterializerId: null,
        skillEntryFile: null,
        skills: [],
        trees: [],
        managedSurfaces: [],
        nativeHookCoverage: null,
        environmentMap: {},
        exclusions: provider.adapter.exclusions || [],
      }
      continue
    }
    const instructionMaterializerId = provider.adapter.instructionView.materializerId
    const instructionMaterializer = resolveProviderMaterializer(
      providerRegistry,
      'instructionViews',
      instructionMaterializerId,
      `${provider.id}.adapter.instructionView.materializerId`,
    )
    const instructionBody = materializeProductInstruction({
      provider,
      registry: providerRegistry,
      sourceRoot: ROOT,
      sharedBody: sharedInstructionBody,
    })
    const usesCommonInstruction = instructionMaterializerId === sharedInstructionMaterializerId
    const instructionArtifact = usesCommonInstruction
      ? sharedInstructionArtifact
      : `providers/${provider.id}/instruction.md`
    if (!usesCommonInstruction) {
      emitRaw(instructionArtifact, instructionBody, provider.adapter.productInstructionSource)
    }
    const priorInstruction = instructionBodies.get(provider.instructionEntry)
    if (priorInstruction && !priorInstruction.equals(instructionBody)) {
      throw new Error(`provider instruction destination collision:${provider.instructionEntry}`)
    }
    instructionBodies.set(provider.instructionEntry, instructionBody)

    let hookArtifact = null
    if (provider.capabilities.nativeHooks) {
      const hookConfig = buildProductHookConfig(provider)
      const hookBody = Buffer.from(JSON.stringify(hookConfig, null, 2) + '\n')
      hookArtifact = `providers/${provider.id}/hook-config.json`
      emitRaw(hookArtifact, hookBody, `${relative(ROOT, PRODUCT_WIRING_PATH)} + providers.json:${provider.id}`)
      hookConfigBodies.set(provider.id, hookBody)
    }

    const skillArtifactRoot = `providers/${provider.id}/skills`
    const skillMaterializer = provider.adapter.skillView
      ? resolveProviderMaterializer(
          providerRegistry,
          'skillViews',
          provider.adapter.skillView.materializerId,
          `${provider.id}.adapter.skillView.materializerId`,
        )
      : null
    if (manifest.skills.length && skillMaterializer?.engine !== 'skill-directory-v1') {
      throw new Error(`${provider.id}:generated product skills require an explicit skill-directory-v1 discovery capability => ADAPTER-BLOCKED`)
    }
    const roleApprovedProductSkills = new Set(manifest.skills)
    for (const alias of provider.adapter.skillAliases || []) {
      if (!roleApprovedProductSkills.has(alias.sourceSkill)) {
        throw new Error(
          `${provider.id}:product skill alias ${alias.name} sources ${alias.sourceSkill}, which is not role-approved in manifest.skills => ADAPTER-BLOCKED`,
        )
      }
    }
    const projectedSkillRoot = join(outDir, skillArtifactRoot)
    const projectedSkillTargets = buildSharedSkillTargets({
      sourceRoot: outDir,
      outputRoot: outDir,
      sourceDir: join(outDir, 'skills'),
      destinationDir: projectedSkillRoot,
      targetProvider: provider.id,
      registry: providerRegistry,
      semantics: providerSkillSemantics,
    })
    const projectedSkillNames = new Set(projectedSkillTargets.map((target) => relative(projectedSkillRoot, target.path).split(sep)[0]))
    for (const target of projectedSkillTargets) {
      const relativeSkillPath = relative(projectedSkillRoot, target.path).split(sep).join('/')
      // 入口檔不叫 SKILL.md 的 provider:技能互指跟著改成它的入口檔(BL-563 同族;使用端讀得到才算數)
      if (relativeSkillPath.endsWith('.md')) target.content = Buffer.from(retargetSkillEntryPointers(target.content.toString('utf8'), relativeSkillPath, skillMaterializer.entryFile, projectedSkillNames))
      const content = relativeSkillPath.endsWith(`/${skillMaterializer.entryFile}`)
        ? Buffer.from(rewriteForkInstalledPointers(target.content.toString('utf8'))
            // The shared projector keeps its legacy implementation filename for repository
            // provenance. Product-role prose must not expose that DS-author-only executable as an
            // actionable pointer or a foreign-provider path.
            .replaceAll('scripts/tools/gen-codex-adapter.mjs', 'canonical provider skill projection')
            // 相容紀錄的出處是 DS repo 的 providers.json,使用端沒有;同一行標明,使用端照上面列的 binding 值做(BL-563)
            .replace(/^(- `compatibilityEvidence: packages\/governance\/[^`\n]+`)$/gm, `$1(${DS_REPO_ONLY_MARK}:這份相容紀錄只在設計系統 repo;使用端照上面列的 binding 值做)`))
        : target.content
      emitRaw(`${skillArtifactRoot}/${relativeSkillPath}`, content, target.source, { mode: target.mode })
    }
    const providerSkills = [
      ...manifest.skills,
      ...(provider.adapter.skillAliases || []).map((alias) => alias.name),
    ]
    const providerTrees = (productManagedTreesByProvider.get(provider.id) || []).map((tree) => {
      const artifactRoot = `providers/${provider.id}/trees/${tree.name}`
      emitRawTree(tree.source, artifactRoot, tree.sourceRoot)
      return {
        schemaVersion: 1,
        name: tree.name,
        artifactRoot,
        destination: tree.destination,
        materializerId: tree.materializerId,
        transformPolicy: tree.transformPolicy,
      }
    })
    manifest.providerSurfaces[provider.id] = {
      schemaVersion: 3,
      generated: true,
      capabilities: {
        nativeHooks: provider.capabilities.nativeHooks,
        hookEnforcement: provider.capabilities.hookEnforcement,
        hardGate: 'provider-neutral-ci-required',
      },
      instructionArtifact,
      instructionDestination: provider.instructionEntry,
      instructionMaterializerId,
      hookArtifact,
      hookDestination: provider.hookConfig,
      hookMaterializerId: provider.adapter.hookView?.materializerId || null,
      skillArtifactRoot,
      skillDestination: provider.skillDirectory,
      skillMaterializerId: provider.adapter.skillView?.materializerId || null,
      skillEntryFile: skillMaterializer?.entryFile || null,
      skills: [...new Set(providerSkills)].sort(),
      trees: providerTrees,
      managedSurfaces: structuredClone(managedProviderInventory.get(provider.id) || []),
      nativeHookCoverage: buildProductNativeHookCoverage(provider),
      environmentMap: provider.adapter.environmentMap || {},
      exclusions: provider.adapter.exclusions || [],
    }
  }

  // Project only after provider skill drivers have passed their binding-profile checks, preserving
  // the canonical fail-closed diagnostic ordering for a newly registered provider.
  manifest.independentReview = projectProviderReviewBindings({
    registry: providerRegistry,
    compatibilityMatrix: providerCompatibility,
    certificationLedger: providerCertifications,
    skill: 'independent-review',
    repositoryRole: 'product-consumer',
  })

  const forkCommonInstruction = sharedInstructionBody
  const legacyInstructionSurface = manifest.providerSurfaces[legacyInstructionProviderId]?.generated
    ? manifest.providerSurfaces[legacyInstructionProviderId]
    : null
  const legacyInstructionBody = legacyInstructionSurface
    ? instructionBodies.get(legacyInstructionSurface.instructionDestination) || null
    : null
  // These root aliases exist only for older refresh tooling. The common alias is always available;
  // a provider-specific alias is emitted only while an active provider actually supplies it.
  emitRaw(sharedInstructionDestination, forkCommonInstruction, 'common instruction compatibility alias')
  if (legacyInstructionBody && legacyInstructionSurface.instructionDestination !== sharedInstructionDestination) {
    emitRaw(legacyInstructionSurface.instructionDestination, legacyInstructionBody, 'provider instruction compatibility alias')
  }

  // Published compatibility aliases for consumers on older refresh tooling. Their bytes are copied
  // from providerSurfaces and checked against the same lock, so they cannot become a second SSOT.
  const legacyCorpusProjection = compatibilityProjections.legacyCodexCorpus
  const legacyCorpusSurface = manifest.providerSurfaces[legacyCorpusProjection.providerId]
  if (legacyCorpusSurface?.generated) {
    const legacyHookBody = hookConfigBodies.get(legacyCorpusProjection.providerId)?.toString('utf8')
    if (legacyHookBody) emitRaw(legacyCorpusProjection.hookArtifact, legacyHookBody, legacyCorpusSurface.hookArtifact)
    for (const skill of legacyCorpusSurface.skills) {
      emitRawTree(
        join(outDir, legacyCorpusSurface.skillArtifactRoot, skill),
        `${legacyCorpusProjection.skillArtifactRoot}/${skill}`,
        `${legacyCorpusSurface.skillArtifactRoot}/${skill}`,
      )
    }
    manifest.codex = {
      agentsMd: legacyCorpusSurface.instructionArtifact,
      instructionDestination: legacyCorpusSurface.instructionDestination,
      hooksJson: LAUNCHER_NAMES,
      hookArtifact: legacyHookBody ? legacyCorpusProjection.hookArtifact : null,
      hookDestination: legacyCorpusSurface.hookDestination,
      agentsSkills: legacyCorpusSurface.skills,
      skillArtifactRoot: legacyCorpusProjection.skillArtifactRoot,
      skillDestination: legacyCorpusSurface.skillDestination,
      compatibilityOnly: true,
    }
  } else {
    manifest.codex = null
  }

  // ── launchers/(接線骨架 + shared provider transport + settings hooks,隨 npm ship 供 sync-all 刷新既有 fork)──
  // SSOT = ds-canonical/templates/{product-launchers,product-provider-wiring.json}
  // plus scripts/lib/provider-hook-output-transport.mjs for the shared stdin/output transport.
  mkdirSync(join(outDir, 'launchers'), { recursive: true })
  for (const ln of LAUNCHER_FILES) {
    const src = LAUNCHER_SOURCE_BY_NAME[ln]
    const content = readFileSync(src, 'utf8')
    writeFileSync(join(outDir, 'launchers', ln), content)
    lockEntries.push({ file: `launchers/${ln}`, sha256: createHash('sha256').update(content).digest('hex'), source: relative(ROOT, src) })
  }
  mkdirSync(join(outDir, 'review'), { recursive: true })
  const reviewCanonicalOrderBody = readFileSync(GOVERNANCE_CANONICAL_ORDER_SOURCE_PATH)
  writeFileSync(join(outDir, 'review/canonical-order.mjs'), reviewCanonicalOrderBody)
  lockEntries.push({
    file: 'review/canonical-order.mjs',
    sha256: createHash('sha256').update(reviewCanonicalOrderBody).digest('hex'),
    source: relative(ROOT, GOVERNANCE_CANONICAL_ORDER_SOURCE_PATH),
  })
  const reviewBindingBody = readFileSync(REVIEW_BINDING_SOURCE_PATH)
  writeFileSync(join(outDir, 'review/provider-review-binding.mjs'), reviewBindingBody)
  lockEntries.push({
    file: 'review/provider-review-binding.mjs',
    sha256: createHash('sha256').update(reviewBindingBody).digest('hex'),
    source: relative(ROOT, REVIEW_BINDING_SOURCE_PATH),
  })
  const templateMergeProviders = providerRegistry.providers.filter((provider) => provider.adapter.generate && provider.adapter.hookView)
    .map((provider) => ({
      provider,
      materializer: resolveProviderMaterializer(
        providerRegistry,
        'hookViews',
        provider.adapter.hookView.materializerId,
        `${provider.id}.adapter.hookView.materializerId`,
      ),
    }))
    .filter(({ materializer }) => materializer.mergeStrategy === 'merge-hook-map-into-base-v1')
  const hookMergeSurfaces = Object.fromEntries(templateMergeProviders.map(({ provider, materializer }) => {
    const baseTemplateContract = resolveProviderMaterializer(
      providerRegistry,
      'hookBaseTemplateContracts',
      materializer.baseTemplateContract,
      `${provider.id}.adapter.hookView.baseTemplateContract`,
    )
    const permissionPolicy = baseTemplateContract.engine === 'claude-permission-policy-v1'
      ? {
          source: claudePermissionPolicy.source,
          sha256: claudePermissionPolicy.sha256,
          retiredPermissionAllow: [...productWiring.settings.retiredPermissionAllow],
        }
      : null
    return [provider.id, {
      schemaVersion: 1,
      hookArtifact: manifest.providerSurfaces[provider.id].hookArtifact,
      hookDestination: manifest.providerSurfaces[provider.id].hookDestination,
      hookMaterializerId: provider.adapter.hookView.materializerId,
      mergeStrategy: materializer.mergeStrategy,
      baseTemplateContract: materializer.baseTemplateContract,
      permissionPolicy,
      retiredHookRegistrations: productWiring.retiredHookRegistrations
        .filter((record) => record.provider === provider.id)
        .sort((left, right) => compareUtf8Bytes(left.id, right.id)),
    }]
  }))
  const settingsHooksStr = JSON.stringify({
    _generated: 'build-fork-governance.mjs',
    kind: 'provider-hook-merge-policies',
    schemaVersion: 1,
    sourceDigest: providerWiringDigest,
    surfaces: hookMergeSurfaces,
  }, null, 2) + '\n'
  writeFileSync(join(outDir, 'launchers', 'settings-hooks.json'), settingsHooksStr)
  lockEntries.push({
    file: 'launchers/settings-hooks.json',
    sha256: createHash('sha256').update(settingsHooksStr).digest('hex'),
    source: `${relative(ROOT, PRODUCT_WIRING_PATH)} + packages/governance/canonical/providers.json`,
  })

  // Ship the provider-neutral hard checker with the npm corpus so an existing product can receive
  // the same authority as a newly scaffolded template. This file is executable policy plumbing,
  // not rule prose; every provider and CI calls the same byte-identical implementation.
  const corpusConsumerDir = join(outDir, 'consumer')
  mkdirSync(corpusConsumerDir, { recursive: true })
  const governanceCheckSource = assertRegularSource(join(ROOT, 'scripts/governance-check.mjs'), 'consumer governance checker source')
  const governanceCheckBody = readFileSync(governanceCheckSource, 'utf8')
  writeFileSync(join(corpusConsumerDir, 'governance-check.mjs'), governanceCheckBody, { mode: 0o755 })
  lockEntries.push({
    file: 'consumer/governance-check.mjs',
    sha256: createHash('sha256').update(governanceCheckBody).digest('hex'),
    source: 'scripts/governance-check.mjs',
  })
  // 內容欠債基準的唯一寫入口(npm run governance:debt):與 checker 同目錄出貨,向同一支 checker 要提案再寫檔。
  const contentDebtWriterSource = assertRegularSource(join(ROOT, 'scripts/tools/governance-content-debt.mjs'), 'consumer content-debt writer source')
  const contentDebtWriterBody = readFileSync(contentDebtWriterSource, 'utf8')
  writeFileSync(join(corpusConsumerDir, 'governance-content-debt.mjs'), contentDebtWriterBody, { mode: 0o755 })
  lockEntries.push({
    file: 'consumer/governance-content-debt.mjs',
    sha256: createHash('sha256').update(contentDebtWriterBody).digest('hex'),
    source: 'scripts/tools/governance-content-debt.mjs',
  })
  mkdirSync(join(corpusConsumerDir, 'lib'), { recursive: true })
  writeFileSync(
    join(corpusConsumerDir, 'lib/closed-tool-execution.mjs'),
    closedToolExecutionBody,
    { mode: 0o444 },
  )
  lockEntries.push({
    file: 'consumer/lib/closed-tool-execution.mjs',
    sha256: createHash('sha256').update(closedToolExecutionBody).digest('hex'),
    source: 'packages/governance/src/closed-tool-execution.mjs',
  })
  // 已安裝的 checker(consumer/governance-check.mjs)同樣 import ./lib/npm-registry-mirror.mjs(BL-217:lock 的 resolved
  // 可以落在產品 repo 設定的鏡像底下),所以這支也隨 corpus 出貨、進 lock。
  const npmRegistryMirrorBody = readFileSync(assertRegularSource(
    join(ROOT, 'scripts/lib/npm-registry-mirror.mjs'),
    'npm registry mirror policy',
  ))
  writeFileSync(join(corpusConsumerDir, 'lib/npm-registry-mirror.mjs'), npmRegistryMirrorBody, { mode: 0o444 })
  lockEntries.push({
    file: 'consumer/lib/npm-registry-mirror.mjs',
    sha256: createHash('sha256').update(npmRegistryMirrorBody).digest('hex'),
    source: 'scripts/lib/npm-registry-mirror.mjs',
  })
  // 已安裝的 checker 同樣 import ./lib/product-workspaces.mjs(BL-153:登記過的共用層 packages/<名稱> 與跨 app 匯入邊界),
  // 所以這支也隨 corpus 出貨、進 lock;漏了它,已安裝的 checker 在 import 階段就壞。
  const productWorkspacesBody = readFileSync(assertRegularSource(
    join(ROOT, 'scripts/lib/product-workspaces.mjs'),
    'product workspace layout policy',
  ))
  writeFileSync(join(corpusConsumerDir, 'lib/product-workspaces.mjs'), productWorkspacesBody, { mode: 0o444 })
  lockEntries.push({
    file: 'consumer/lib/product-workspaces.mjs',
    sha256: createHash('sha256').update(productWorkspacesBody).digest('hex'),
    source: 'scripts/lib/product-workspaces.mjs',
  })
  // 已安裝的 checker 同樣 import ./lib/package-skills.mjs(BL-1608:名單裡的套件帶來的技能),所以這支也隨 corpus 出貨、進 lock。
  const packageSkillsBody = readFileSync(assertRegularSource(
    join(ROOT, 'scripts/lib/package-skills.mjs'),
    'package skill pointers',
  ))
  writeFileSync(join(corpusConsumerDir, 'lib/package-skills.mjs'), packageSkillsBody, { mode: 0o444 })
  lockEntries.push({
    file: 'consumer/lib/package-skills.mjs',
    sha256: createHash('sha256').update(packageSkillsBody).digest('hex'),
    source: 'scripts/lib/package-skills.mjs',
  })
  // 已安裝的 checker 同樣 import ./lib/verify-consumer-gate.mjs(BL-576:推送前關卡 GOV-PRE-PUSH-001 的判定),所以這支也隨 corpus 出貨、進 lock。
  const verifyConsumerGateBody = readFileSync(assertRegularSource(
    join(ROOT, 'scripts/lib/verify-consumer-gate.mjs'),
    'verify:consumer pre-push gate',
  ))
  writeFileSync(join(corpusConsumerDir, 'lib/verify-consumer-gate.mjs'), verifyConsumerGateBody, { mode: 0o444 })
  lockEntries.push({
    file: 'consumer/lib/verify-consumer-gate.mjs',
    sha256: createHash('sha256').update(verifyConsumerGateBody).digest('hex'),
    source: 'scripts/lib/verify-consumer-gate.mjs',
  })
  // 已安裝的 checker 同樣 import ./lib/source-comments.mjs(BL-817 同族:判「node 執行的檔有沒有發布到 npm」前先拿掉註解),所以這支也隨 corpus 出貨、進 lock。
  const sourceCommentsBody = readFileSync(assertRegularSource(
    join(ROOT, 'scripts/lib/source-comments.mjs'),
    'source comment judgment',
  ))
  writeFileSync(join(corpusConsumerDir, 'lib/source-comments.mjs'), sourceCommentsBody, { mode: 0o444 })
  lockEntries.push({
    file: 'consumer/lib/source-comments.mjs',
    sha256: createHash('sha256').update(sourceCommentsBody).digest('hex'),
    source: 'scripts/lib/source-comments.mjs',
  })
  // 已安裝的 checker 同樣 import ./lib/tailwind-utility.cjs(BL-431:class 裡寫了 DS 主題產生不出樣式的 utility = GOV-UNDEFINED-UTILITY-001),
  // 它再以 worker 執行緒載 tailwind-utility-worker.cjs;兩支都隨 corpus 出貨、進 lock。ESLint 規則 no-undefined-tailwind-utility
  // 也引用套件裡出貨的這一份(packages/design-system/tools/eslint-plugin/lib/ds-tailwind-utility.js),判定只有一份。
  for (const name of ['tailwind-utility.cjs', 'tailwind-utility-worker.cjs']) {
    const body = readFileSync(assertRegularSource(join(ROOT, 'scripts/lib', name), `undefined Tailwind utility judgment ${name}`))
    writeFileSync(join(corpusConsumerDir, 'lib', name), body, { mode: 0o444 })
    lockEntries.push({
      file: `consumer/lib/${name}`,
      sha256: createHash('sha256').update(body).digest('hex'),
      source: `scripts/lib/${name}`,
    })
  }

  // Every file whose digest is enforced by the immutable consumer BOM must also be shipped as an
  // authenticated body. A digest-only BOM can validate day-0 scaffolds but cannot materialize a
  // cross-version delta in an existing consumer. Artifact names are hex-only so npm cannot omit
  // dot-prefixed destinations such as .github/.npmrc while packing the corpus.
  const sha256 = (content) => createHash('sha256').update(content).digest('hex')
  const managedFileArtifactRoot = 'consumer/managed-files/'
  const managedFiles = {}
  const managedFileArtifacts = {}
  for (const [destination, source] of Object.entries(MANAGED_FILE_SOURCES).sort(([a], [b]) => compareUtf8Bytes(a, b))) {
    if (!existsSync(source)) throw new Error(`consumer managed file missing:${relative(ROOT, source)}`)
    const body = readFileSync(source)
    const digest = sha256(body)
    const artifact = `${managedFileArtifactRoot}${sha256(destination)}.blob`
    const output = join(outDir, artifact)
    mkdirSync(dirname(output), { recursive: true })
    writeFileSync(output, body, { mode: statSync(source).mode & 0o777 })
    lockEntries.push({ file: artifact, sha256: digest, source: relative(ROOT, source), destination })
    // The native TSX analyzer imports only authenticated modules at their DS
    // paths. Keep their bytes identical to the managed, hooks-off CLI.
    if (destination === 'scripts/lint-ds-internal-imports.mjs' || destination === 'scripts/lib/consumer-output-roots.mjs' || destination === 'scripts/lib/source-comments.mjs') {
      const file = join(outDir, destination)
      mkdirSync(dirname(file), { recursive: true })
      writeFileSync(file, body, { mode: 0o444 })
      lockEntries.push({ file: destination, sha256: digest, source: relative(ROOT, source) })
    }
    managedFiles[destination] = digest
    managedFileArtifacts[destination] = artifact
  }

  // dispatcher manifest + lock
  manifest.consumer = {
    governanceLock: 'consumer/lock.json',
    governanceLockSchema: 'consumer/lock.schema.json',
    governanceCheck: 'consumer/governance-check.mjs',
    claudeMd: legacyInstructionBody && legacyInstructionSurface.instructionDestination !== sharedInstructionDestination
      ? legacyInstructionSurface.instructionDestination
      : null,
    compatibilityCategories: legacyInstructionProviderActive
      ? legacyDiscoveryCategories.map((category) => ({
          schemaVersion: 1,
          providerId: legacyInstructionProviderId,
          name: category.name,
          artifactRoot: category.artifactRoot,
          destinationRoot: category.destinationRoot,
          entries: [...category.entries],
        }))
      : [],
    commonInstruction: {
      schemaVersion: 1,
      artifact: sharedInstructionArtifact,
      destination: sharedInstructionDestination,
      materializerId: sharedInstructionMaterializerId,
    },
    launcherDestination: PRODUCT_LAUNCHER_DESTINATION,
    executionRuntime: structuredClone(productWiring.executionRuntime),
    managedFiles: managedFileArtifacts,
    materialization: {
      exactPaths: [...new Set([
        ...Object.keys(managedFileArtifacts),
        ...CONSUMER_CONTROL_PLANE_PATHS,
        sharedInstructionDestination,
        ...Object.values(manifest.providerSurfaces).filter((surface) => surface.generated).flatMap((surface) => [surface.instructionDestination, surface.hookDestination].filter(Boolean)),
        ...LAUNCHER_FILES.map((name) => `${PRODUCT_LAUNCHER_DESTINATION}/${name}`),
        ...(legacyInstructionProviderActive ? legacyDiscoveryCategories.flatMap((category) => (
          category.entries.map((name) => `${category.destinationRoot}/${name}`)
        )) : []),
      ])].sort(),
      pathPrefixes: [...new Set([
        ...Object.values(manifest.providerSurfaces).filter((surface) => surface.generated).flatMap((surface) => surface.skills.map((name) => `${surface.skillDestination}/${name}/`)),
        ...Object.values(manifest.providerSurfaces).filter((surface) => surface.generated).flatMap((surface) => surface.trees.map((tree) => `${tree.destination}/`)),
      ])].sort(),
    },
  }
  validateForkManifestProviderSurfaces(manifest, 'generated fork manifest')
  const manifestStr = JSON.stringify(manifest, null, 2) + '\n'
  writeFileSync(join(outDir, 'manifest.json'), manifestStr)
  lockEntries.push({ file: 'manifest.json', sha256: createHash('sha256').update(manifestStr).digest('hex') })
  const normalizedLockEntries = lockEntries.map((entry) => ({
    schemaVersion: 1,
    file: entry.file,
    sha256: entry.sha256,
    source: entry.source || entry.sourceHook || null,
    classification: entry.bucket || null,
    destination: entry.destination || null,
  })).sort((a, b) => compareUtf8Bytes(a.file, b.file))
  const lockStr = JSON.stringify({
    schemaVersion: 1,
    kind: 'fork-governance-corpus-lock',
    hashAlgorithm: 'sha256',
    _purpose: 'sha256 of every shipped fork governance body + manifest (tamper-detect baseline)',
    entries: normalizedLockEntries,
  }, null, 2) + '\n'
  writeFileSync(join(outDir, 'governance.lock'), lockStr)

  // ── consumer immutable BOM / governance lock ──
  // Day-0 committed lock binds exact package versions to the generated instruction, hook and skill
  // projections. It contains no timestamp or branch so regeneration is reproducible. Runtime check
  // additionally verifies package-lock + installed payload; SessionStart only reports presence.
  const dsVersion = releaseVersion
  const sbVersion = releaseVersion
  if (releaseVersion === declaredDesignSystemVersion && declaredStorybookVersion !== declaredDesignSystemVersion) {
    throw new Error(`design-system/storybook release versions must match:${declaredDesignSystemVersion}:${declaredStorybookVersion}`)
  }
  const sharedSkillEntries = normalizedLockEntries
    .filter((entry) => entry.file.startsWith('skills/'))
    .map((entry) => `${entry.file}:${entry.sha256}`)
    .sort()
  const lockedTreeDigest = (prefix) => sha256(normalizedLockEntries
    .filter((entry) => entry.file.startsWith(`${prefix}/`))
    .map((entry) => `${entry.file}:${entry.sha256}`)
    .join('\n') + '\n')
  const providerArtifactDigests = Object.fromEntries(Object.entries(manifest.providerSurfaces)
    .sort(([left], [right]) => compareUtf8Bytes(left, right))
    .map(([providerId, surface]) => [providerId, {
      instructionSha256: surface.instructionArtifact ? sha256(readFileSync(join(outDir, surface.instructionArtifact))) : null,
      hookSha256: surface.hookArtifact ? sha256(readFileSync(join(outDir, surface.hookArtifact))) : null,
      skillsSha256: surface.skillArtifactRoot ? lockedTreeDigest(surface.skillArtifactRoot) : null,
      treeDigests: Object.fromEntries(surface.trees.map((tree) => [tree.name, lockedTreeDigest(tree.artifactRoot)])),
    }]))
  const mergeSurfaceDigests = Object.fromEntries(Object.entries(hookMergeSurfaces)
    .sort(([left], [right]) => compareUtf8Bytes(left, right))
    .map(([providerId, policy]) => [providerId, sha256(readFileSync(join(outDir, policy.hookArtifact)))]))
  const requiredScripts = Object.fromEntries(productWiring.requiredPackageScripts.map((name) => {
    const command = FORK_TPL_PACKAGE.scripts?.[name]
    if (typeof command !== 'string' || !command.trim()) {
      throw new Error(`product provider wiring requires a missing template package script:${name}`)
    }
    return [name, command]
  }))
  const consumerLock = {
    $schema: './lock.schema.json',
    schemaVersion: 1,
    role: 'template-consumer',
    release: {
      designSystem: dsVersion,
      storybookConfig: sbVersion,
    },
    upgradeTrust: TRUSTED_UPGRADE_POLICY,
    upgradeProtocol: (() => {
      const loaded = loadConsumerUpgradeProtocol(
        CONSUMER_UPGRADE_PROTOCOL_PATH,
        CONSUMER_UPGRADE_PROTOCOL_SCHEMA_PATH,
        CONSUMER_UPGRADE_PROTOCOL_IMPLEMENTATION_PATH,
      )
      return protocolLockProjection(loaded.protocol, protocolSourceDigests(loaded))
    })(),
    payload: {
      forkCorpusLockSha256: sha256(lockStr),
      discoveryPolicySha256: sha256(JSON.stringify(manifest.discoveryPolicy)),
      providerMaterializersSha256: sha256(JSON.stringify(manifest.materializers)),
      providerLifecycleSha256: sha256(JSON.stringify(manifest.providerLifecycle)),
      providerInventorySha256: sha256(JSON.stringify(manifest.providerSurfaces)),
      executionRuntimeSha256: sha256(JSON.stringify(manifest.consumer.executionRuntime)),
      commonInstructionSha256: sha256(sharedInstructionBody),
      providerArtifactDigests,
      mergeSurfaceDigests,
      governanceCheckSha256: sha256(governanceCheckBody),
      utilityRegistrySha256: sha256(readFileSync(UTILITY_REGISTRY_PATH)),
      sharedSkillsSha256: sha256(sharedSkillEntries.join('\n') + '\n'),
      sharedSkillCount: manifest.skills.length,
      requiredScripts,
      managedFiles,
    },
    providers: Object.fromEntries(providerRegistry.providers.map((provider) => [provider.id, {
      schemaVersion: 1,
      generated: provider.adapter.generate,
      instruction: provider.instructionEntry,
      hooks: provider.hookConfig,
      skills: provider.skillDirectory,
      capabilities: {
        nativeHooks: provider.capabilities.nativeHooks,
        hookEnforcement: provider.capabilities.hookEnforcement,
        hardGate: 'provider-neutral-ci-required',
      },
      exclusions: provider.adapter.exclusions || [],
    }])),
    authority: 'provider-neutral governance check + protected CI',
    generatedBy: 'scripts/generators/build-fork-governance.mjs',
  }
  const consumerLockSchema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: 'Qijenchen consumer governance lock',
    type: 'object',
    additionalProperties: false,
    required: ['$schema', 'schemaVersion', 'role', 'release', 'upgradeTrust', 'upgradeProtocol', 'payload', 'providers', 'authority', 'generatedBy'],
    properties: {
      $schema: { const: './lock.schema.json' },
      schemaVersion: { const: 1 },
      role: { const: 'template-consumer' },
      release: {
        type: 'object', additionalProperties: false, required: ['designSystem', 'storybookConfig'],
        properties: { designSystem: { type: 'string' }, storybookConfig: { type: 'string' } },
      },
      upgradeTrust: { const: TRUSTED_UPGRADE_POLICY },
      upgradeProtocol: {
        type: 'object', additionalProperties: false,
        required: [
          'schemaVersion', 'protocolId', 'legacyEntryMode', 'bootstrapEvidenceContract',
          'controlPlaneUpdateMode', 'controlPlaneUpdateEvidenceContract', 'controlPlaneUpdatePlanner',
          'ordinaryUpgradeMode', 'protectedBaseVerifier', 'candidateCodeExecutionAllowed',
          'physicalPowerLossDurabilityClaimed', 'specificationSha256', 'schemaSha256',
          'implementationSha256',
        ],
        properties: {
          schemaVersion: { const: 2 },
          protocolId: { const: 'protected-base-reconstruction-v2' },
          legacyEntryMode: { const: 'one-time-reviewed-full-snapshot-pr' },
          bootstrapEvidenceContract: { const: 'consumer-governance-bootstrap-readback-v1' },
          controlPlaneUpdateMode: { const: 'recurring-reviewed-full-snapshot-pr' },
          controlPlaneUpdateEvidenceContract: { const: 'consumer-governance-control-plane-update-readback-v1' },
          controlPlaneUpdatePlanner: { const: 'infra/governance/bin/consumerctl.mjs' },
          ordinaryUpgradeMode: { const: 'protected-base-disposable-reconstruction' },
          protectedBaseVerifier: { const: 'scripts/verify-upgrade-evidence.mjs' },
          candidateCodeExecutionAllowed: { const: false },
          physicalPowerLossDurabilityClaimed: { const: false },
          specificationSha256: { type: 'string', pattern: '^[a-f0-9]{64}$' },
          schemaSha256: { type: 'string', pattern: '^[a-f0-9]{64}$' },
          implementationSha256: { type: 'string', pattern: '^[a-f0-9]{64}$' },
        },
      },
      payload: {
        type: 'object', additionalProperties: false,
        required: ['forkCorpusLockSha256', 'discoveryPolicySha256', 'providerMaterializersSha256', 'providerLifecycleSha256', 'providerInventorySha256', 'executionRuntimeSha256', 'commonInstructionSha256', 'providerArtifactDigests', 'mergeSurfaceDigests', 'governanceCheckSha256', 'utilityRegistrySha256', 'sharedSkillsSha256', 'sharedSkillCount', 'requiredScripts', 'managedFiles'],
        properties: {
          forkCorpusLockSha256: { type: 'string', pattern: '^[a-f0-9]{64}$' },
          discoveryPolicySha256: { type: 'string', pattern: '^[a-f0-9]{64}$' },
          providerMaterializersSha256: { type: 'string', pattern: '^[a-f0-9]{64}$' },
          providerLifecycleSha256: { type: 'string', pattern: '^[a-f0-9]{64}$' },
          providerInventorySha256: { type: 'string', pattern: '^[a-f0-9]{64}$' },
          executionRuntimeSha256: { type: 'string', pattern: '^[a-f0-9]{64}$' },
          commonInstructionSha256: { type: 'string', pattern: '^[a-f0-9]{64}$' },
          providerArtifactDigests: {
            type: 'object',
            minProperties: 1,
            additionalProperties: {
              type: 'object',
              additionalProperties: false,
              required: ['instructionSha256', 'hookSha256', 'skillsSha256', 'treeDigests'],
              properties: {
                instructionSha256: { type: ['string', 'null'], pattern: '^[a-f0-9]{64}$' },
                hookSha256: { type: ['string', 'null'], pattern: '^[a-f0-9]{64}$' },
                skillsSha256: { type: ['string', 'null'], pattern: '^[a-f0-9]{64}$' },
                treeDigests: {
                  type: 'object',
                  additionalProperties: { type: 'string', pattern: '^[a-f0-9]{64}$' },
                },
              },
            },
          },
          mergeSurfaceDigests: {
            type: 'object',
            additionalProperties: { type: 'string', pattern: '^[a-f0-9]{64}$' },
          },
          governanceCheckSha256: { type: 'string', pattern: '^[a-f0-9]{64}$' },
          utilityRegistrySha256: { type: 'string', pattern: '^[a-f0-9]{64}$' },
          sharedSkillsSha256: { type: 'string', pattern: '^[a-f0-9]{64}$' },
          sharedSkillCount: { type: 'integer', minimum: 0 },
          requiredScripts: { type: 'object', minProperties: 1, additionalProperties: { type: 'string', minLength: 1 } },
          managedFiles: { type: 'object', minProperties: 1, additionalProperties: { type: 'string', pattern: '^[a-f0-9]{64}$' } },
        },
      },
      providers: {
        type: 'object',
        minProperties: 1,
        additionalProperties: {
          type: 'object',
          additionalProperties: false,
          required: ['schemaVersion', 'generated', 'instruction', 'hooks', 'skills', 'capabilities', 'exclusions'],
          properties: {
            schemaVersion: { const: 1 },
            generated: { type: 'boolean' },
            instruction: { type: 'string', minLength: 1 },
            hooks: { type: ['string', 'null'] },
            skills: { type: 'string', minLength: 1 },
            capabilities: {
              type: 'object',
              additionalProperties: false,
              required: ['nativeHooks', 'hookEnforcement', 'hardGate'],
              properties: {
                nativeHooks: { type: 'boolean' },
                hookEnforcement: { enum: ['native-feedback-plus-ci', 'ci-only'] },
                hardGate: { const: 'provider-neutral-ci-required' },
              },
            },
            exclusions: { type: 'array' },
          },
        },
      },
      authority: { const: 'provider-neutral governance check + protected CI' },
      generatedBy: { const: 'scripts/generators/build-fork-governance.mjs' },
    },
  }
  const templateGovernanceDir = join(templateRoot, 'governance')
  mkdirSync(templateGovernanceDir, { recursive: true })
  const consumerLockStr = JSON.stringify(consumerLock, null, 2) + '\n'
  const consumerLockSchemaStr = JSON.stringify(consumerLockSchema, null, 2) + '\n'
  writeFileSync(join(corpusConsumerDir, 'lock.json'), consumerLockStr)
  writeFileSync(join(corpusConsumerDir, 'lock.schema.json'), consumerLockSchemaStr)
  writeFileSync(join(templateGovernanceDir, 'lock.json'), consumerLockStr)
  writeFileSync(join(templateGovernanceDir, 'lock.schema.json'), consumerLockSchemaStr)
  for (const destination of TEMPLATE_GOVERNANCE_PROJECTIONS) {
    const target = join(templateRoot, destination)
    mkdirSync(dirname(target), { recursive: true })
    cpSync(MANAGED_FILE_SOURCES[destination], target)
  }
  cpSync(TEMPLATE_A11Y_DEBT_SEED, join(templateGovernanceDir, 'a11y-debt-baseline.json'))
  mkdirSync(join(templateGovernanceDir, 'backlog'), { recursive: true })
  cpSync(TEMPLATE_BACKLOG_SEED, join(templateGovernanceDir, 'backlog/items.json'))
  for (const destination of TEMPLATE_SCHEMA_PROJECTIONS) {
    const target = join(templateRoot, destination)
    mkdirSync(dirname(target), { recursive: true })
    cpSync(MANAGED_FILE_SOURCES[destination], target)
  }

  // ── committed scaffold ──
  // Commands remain a Claude-specific discovery view. Skills, instructions and hook configs are
  // installed from manifest.providerSurfaces for every enabled provider, with no provider list in
  // this generator. Product-owned additions belong in governance/overlay.md.
  if (legacyInstructionProviderActive) {
    for (const category of legacyDiscoveryCategories) for (const entry of category.entries) {
      const destination = join(templateRoot, category.destinationRoot, entry)
      mkdirSync(dirname(destination), { recursive: true })
      cpSync(join(outDir, category.artifactRoot, entry), destination)
    }
  }
  mkdirSync(templateRoot, { recursive: true })
  cpSync(join(outDir, sharedInstructionArtifact), join(templateRoot, sharedInstructionDestination))
  for (const surface of Object.values(manifest.providerSurfaces).filter((item) => item.generated)) {
    if (surface.instructionMaterializerId !== sharedInstructionMaterializerId) {
      const instructionDest = join(templateRoot, surface.instructionDestination)
      mkdirSync(dirname(instructionDest), { recursive: true })
      cpSync(join(outDir, surface.instructionArtifact), instructionDest)
    }

    if (surface.hookDestination) {
      const hookDest = join(templateRoot, surface.hookDestination)
      mkdirSync(dirname(hookDest), { recursive: true })
      cpSync(join(outDir, surface.hookArtifact), hookDest)
    }

    const skillsSrc = join(outDir, surface.skillArtifactRoot)
    const skillsDest = join(templateRoot, surface.skillDestination)
    if (existsSync(skillsDest)) rmSync(skillsDest, { recursive: true, force: true })
    mkdirSync(dirname(skillsDest), { recursive: true })
    cpSync(skillsSrc, skillsDest, { recursive: true })

    for (const tree of surface.trees) {
      const treeSrc = join(outDir, tree.artifactRoot)
      const treeDest = join(templateRoot, tree.destination)
      if (existsSync(treeDest)) rmSync(treeDest, { recursive: true, force: true })
      mkdirSync(dirname(treeDest), { recursive: true })
      cpSync(treeSrc, treeDest, { recursive: true })
    }
  }

  for (const path of compatibilityTreeTombstones) {
    const tombstone = join(templateRoot, path)
    if (existsSync(tombstone)) rmSync(tombstone, { recursive: true, force: true })
  }
  const templateLaunchers = join(templateRoot, PRODUCT_LAUNCHER_DESTINATION)
  if (existsSync(templateLaunchers)) rmSync(templateLaunchers, { recursive: true, force: true })
  mkdirSync(templateLaunchers, { recursive: true })
  for (const launcher of LAUNCHER_FILES) cpSync(LAUNCHER_SOURCE_BY_NAME[launcher], join(templateLaunchers, launcher))

  assertConsumerRoleSurface(templateRoot, outDir, manifest)

  return { manifest, lockEntries: normalizedLockEntries, count: normalizedLockEntries.length - 1 }
}

export function collectForkGovernanceDrift({
  manifest,
  actualOut,
  expectedOut,
  actualTemplate,
  expectedTemplate,
  providerRegistry = PROVIDER_REGISTRY,
}) {
  const providerViewDrift = Object.values(manifest.providerSurfaces).filter((surface) => surface.generated).flatMap((surface) => [
    ...(manifest.materializers.instructionViews[surface.instructionMaterializerId].engine === 'shared-instruction-v1'
      ? []
      : compareTrees(`template/${surface.instructionDestination}`, join(actualTemplate, surface.instructionDestination), join(expectedTemplate, surface.instructionDestination))),
    ...(surface.hookDestination ? compareTrees(`template/${surface.hookDestination}`, join(actualTemplate, surface.hookDestination), join(expectedTemplate, surface.hookDestination)) : []),
    ...compareTrees(`template/${surface.skillDestination}`, join(actualTemplate, surface.skillDestination), join(expectedTemplate, surface.skillDestination)),
    ...surface.trees.flatMap((tree) => compareTrees(`template/${tree.destination}`, join(actualTemplate, tree.destination), join(expectedTemplate, tree.destination))),
  ])
  return [
    ...compareTrees('packages/design-system/ds-canonical/fork', actualOut, expectedOut),
    ...compareTrees(
      `template/${manifest.consumer.commonInstruction.destination}`,
      join(actualTemplate, manifest.consumer.commonInstruction.destination),
      join(expectedTemplate, manifest.consumer.commonInstruction.destination),
    ),
    ...providerViewDrift,
    ...manifest.consumer.compatibilityCategories.flatMap((category) => category.entries.flatMap((entry) => compareTrees(
      `template/${category.destinationRoot}/${entry}`,
      join(actualTemplate, category.destinationRoot, entry),
      join(expectedTemplate, category.destinationRoot, entry),
    ))),
    ...providerRegistry.canonical.compatibilityProjections.legacyClaudeInstruction.legacyProductTreeTombstones.flatMap((path) => compareTrees(
      `template/${path}`,
      join(actualTemplate, path),
      join(expectedTemplate, path),
    )),
    ...compareTrees('template/governance', join(actualTemplate, 'governance'), join(expectedTemplate, 'governance')),
    ...TEMPLATE_SCHEMA_PROJECTIONS.flatMap((path) => compareTrees(
      `template/${path}`,
      join(actualTemplate, path),
      join(expectedTemplate, path),
    )),
  ]
}

const IS_MAIN = isDirectRun(import.meta.url)
if (IS_MAIN && CHECK) {
  assertRetiredScriptsAliasAbsent()
  // Pure check:只在系統 temp tree 生成，絕不先覆寫真實 generated outputs。
  // 比對完整檔案集合、內容與 mode；missing / extra / tamper 任一都 fail。
  const tempRoot = canonicalRepositoryRoot(mkdtempSync(join(tmpdir(), 'fork-governance-check-')))
  const tempOut = join(tempRoot, 'fork')
  const tempTemplate = join(tempRoot, 'template')

  try {
    const r = buildCorpus({ outDir: tempOut, templateRoot: tempTemplate })
    const realTemplate = dirname(TPL_CLAUDE)
    const drift = collectForkGovernanceDrift({
      manifest: r.manifest,
      actualOut: OUT_DIR,
      expectedOut: tempOut,
      actualTemplate: realTemplate,
      expectedTemplate: tempTemplate,
    })
    if (drift.length) {
      console.error('❌ FORK-GOVERNANCE DRIFT:真實生成物與 temp 重生結果不一致；`--check` 未修改工作樹。')
      for (const item of drift) console.error(`   - ${item}`)
      process.exitCode = 1
    } else {
      console.log(`✅ fork-governance --check PASS(pure/read-only):完整 tree + mode/hash 一致（${r.count} 個 fork 治理檔）`)
    }
  } finally {
    rmSync(tempRoot, { recursive: true, force: true })
  }
} else if (IS_MAIN) {
  removeRetiredScriptsAlias()
  const r = buildCorpus()
  const tally = cls._meta.tally
  console.log(`✅ fork governance corpus 生成 → packages/design-system/ds-canonical/fork/`)
  console.log(`   hooks:ship-as-is ${tally.SHIP_AS_IS} / rewritten ${tally.SHIP_REWRITTEN} / replaced ${tally.REPLACE} / dropped ${tally.DROP}`)
  console.log(`   skills(${r.manifest.skills.length}): ${r.manifest.skills.join(', ') || '—'}`)
  console.log(`   commands(${r.manifest.commands.length}) / agents(${r.manifest.agents.length})`)
  console.log(`   → ${r.count} 個 fork 治理檔 + manifest.json + governance.lock(sha256 tamper baseline）`)
  const evs = Object.keys(r.manifest.hooks)
  console.log(`   hook events: ${evs.map((e) => `${e}(${r.manifest.hooks[e].length})`).join(' / ')}`)
}
