#!/usr/bin/env node
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { buildSync } from 'esbuild'
import fs, { readFileSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  DEEP_AUDIT_RUBRIC_SELF_GUARD,
  FORK_TEMPLATE_FORBIDDEN_EAGER_SOURCES,
  FORK_TEMPLATE_REQUIRED_EXACT_SOURCES,
  affectedStages,
  canCheckMetadataInPlace,
  graphSeedTargets,
  graphWorkspaceInputPaths,
  loadGovernanceBuildGraph,
  loadGovernanceBuildGraphSemanticDefinition,
  missingForkTemplateExactSources,
  pathMatches,
  productProviderOutputs,
  resolveDeepAuditRubricPaths,
  runChangeScopedStages,
  stageRunReason,
  stageScanMatches,
  stageSourceMatches,
  temporaryCommitIndex,
  validateDeepAuditScopes,
  validateForkTemplateRuntimeBoundary,
  validateGovernanceInfrastructureClosure,
  validateLiteralNodeSubprocessEntrypoints,
  validateRuntimeEntrypointClosure,
  validateRuntimeEntrypointExactSources,
  validateStageTopology,
} from '../../../gates/static/governance-build-graph.mjs'
import { resolvePluginAliasContracts } from '../../../lib/plugin-alias-contract.mjs'
import {
  productCommonProjectionDeclarations,
  productProviderProjectionDeclarations,
  repositoryProviderProjectionDeclarations,
} from '../../../lib/provider-projection-contract.mjs'
import {
  inspectContract,
  sourceRecords,
} from '../../../../packages/governance/src/contract.mjs'
import {
  AUTHORITY_GENERATION_JOURNAL,
  assertAuthorityGenerationIdle,
  recoverInterruptedAuthorityGeneration,
  runAtomicAuthorityGenerationTransaction,
} from '../../../lib/canonical-sync-transaction.mjs'
import { buildProviderRuntimeValidator } from '../../../tools/gen-provider-runtime-validator.mjs'

const graph = loadGovernanceBuildGraph()
const root = fileURLToPath(new URL('../../../..', import.meta.url))
assert.deepEqual(
  loadGovernanceBuildGraphSemanticDefinition(),
  graph,
  'semantic graph definition and fully protected live graph must agree on a current repository',
)

// The compiled standalone validator must be byte-identical when the same
// canonical source is generated from an isolated transaction workspace whose
// node_modules is a symlink to the live dependency cache.
{
  const isolatedRoot = fs.realpathSync(fs.mkdtempSync(join(tmpdir(), 'provider-validator-root-')))
  try {
    for (const path of [
      'packages/governance/canonical/schemas/providers.schema.json',
      'packages/design-system/ds-canonical/hooks/registrations.schema.json',
    ]) {
      const target = join(isolatedRoot, path)
      fs.mkdirSync(resolve(target, '..'), { recursive: true })
      fs.copyFileSync(join(root, path), target)
    }
    fs.symlinkSync(join(root, 'node_modules'), join(isolatedRoot, 'node_modules'), 'dir')
    assert.equal(
      buildProviderRuntimeValidator({ root: isolatedRoot }),
      buildProviderRuntimeValidator({ root }),
      'provider runtime validator must not encode the physical transaction/dependency path',
    )
  } finally {
    fs.rmSync(isolatedRoot, { recursive: true, force: true })
  }
}
const instructionMaterializerAuthority = {
  materializers: {
    instructionViews: {
      'markdown-relative-at-import-v1': {
        engine: 'markdown-relative-at-import-v1', ownershipPolicy: 'provider-generated-projection', supplementPolicy: 'optional',
      },
      'shared-instruction-v1': {
        engine: 'shared-instruction-v1', ownershipPolicy: 'common-authority-consumer', supplementPolicy: 'forbidden',
      },
    },
    treeViews: {
      'closed-tree-copy-v1': {
        engine: 'closed-tree-copy-v1', transformPolicies: ['byte-exact'],
      },
    },
  },
}
const allIds = (path) => affectedStages(graph, [path]).map((stage) => stage.id).sort()
// Preserve the focused producer/consumer assertions below; governance-metadata
// intentionally observes broad repository inputs and is asserted separately.
const ids = (path) => allIds(path).filter((id) => id !== 'governance-metadata')
assert.deepEqual(graph.stages.map((stage) => stage.id), ['release-version', 'provider-adapters', 'plugin-aliases', 'harness-authority-bindings', 'fork-template', 'baseline-mirrors', 'product-template-payload', 'governance-metadata', 'backlog', 'control-plane'])
assert.equal(graph.schemaVersion, 5)
assert.deepEqual(missingForkTemplateExactSources(graph.stages), [])
assert.deepEqual(validateForkTemplateRuntimeBoundary(graph.stages), { missing: [], forbidden: [], generated: [] })

// 清單檔逐檔記了雜湊的來源,都要列在 harness-authority-bindings 的 sources:漏列 → 提交前的增量產生不重算,推上去 governance:check 才紅
// (2026-12-22 改 hooks/lib/review-page-guard.mjs 時踩到,當時漏 14 個)。
const harnessHashedPaths = (value) => Array.isArray(value) ? value.flatMap(harnessHashedPaths)
  : value && typeof value === 'object' ? [...(value.path && value.sha256 ? [value.path] : []), ...Object.values(value).flatMap(harnessHashedPaths)] : []
const undeclaredHarnessSources = (sources) => harnessHashedPaths(JSON.parse(fs.readFileSync(new URL('../../../../infra/governance/providers/harness-source-inventory.json', import.meta.url), 'utf8')))
  .filter((path) => !sources.some((source) => source === path || (source.endsWith('/') && path.startsWith(source))))
const harnessSources = graph.stages.find((stage) => stage.id === 'harness-authority-bindings').sources
assert.deepEqual(undeclaredHarnessSources(harnessSources), [])
assert.ok(undeclaredHarnessSources(harnessSources.filter((source) => source !== 'packages/design-system/ds-canonical/hooks/lib/')).length > 0, '對照組:拿掉 hooks/lib/ 必須指名漏列的檔')
for (const path of FORK_TEMPLATE_REQUIRED_EXACT_SOURCES) {
  const poisoned = structuredClone(graph)
  const forkTemplate = poisoned.stages.find(stage => stage.id === 'fork-template')
  forkTemplate.sources = forkTemplate.sources.filter(source => source !== path)
  assert.deepEqual(
    missingForkTemplateExactSources(poisoned.stages),
    [path],
    `removing ${path} from a fresh graph clone must identify the complete sorted missing set`,
  )
  assert.throws(() => validateForkTemplateRuntimeBoundary(poisoned.stages), /fork-template exact runtime input closure is missing:/)
}
const forkTemplate = graph.stages.find(stage => stage.id === 'fork-template')
assert.deepEqual(FORK_TEMPLATE_FORBIDDEN_EAGER_SOURCES.filter(path => forkTemplate.sources.includes(path)), [])
assert.equal(forkTemplate.sources.some(path => path.startsWith('governance/generated/') || path.startsWith('generated/')), false)

const runtimeClosure = validateRuntimeEntrypointClosure(graph.stages, { repoRoot: root })
assert.equal(validateRuntimeEntrypointExactSources(graph.stages), true)
for (const stage of graph.stages) {
  for (const entrypoint of stage.runtimeEntrypoints) {
    const poisoned = structuredClone(graph.stages)
    const poisonedStage = poisoned.find(candidate => candidate.id === stage.id)
    poisonedStage.sources = poisonedStage.sources.filter(source => source !== entrypoint)
    assert.throws(
      () => validateRuntimeEntrypointExactSources(poisoned),
      new RegExp(`${stage.id}:${entrypoint.replaceAll('.', '\\.').replaceAll('/', '\\/')}`),
      `runtime entrypoint remained reviewable only through a broad directory source:${stage.id}:${entrypoint}`,
    )
  }
}
const runtimeClosureByStage = new Map(runtimeClosure.map(report => [report.stageId, report]))
// 某個 runtime 模組被哪些階段的 runtime import closure 走到(推導,不手抄;2026-12-06 BL-055 —— 見下方 consumer 控制面政策那段)
const runtimeConsumerStages = (path) => runtimeClosure.filter(report => report.runtimeModules.includes(path)).map(report => report.stageId)
const withRuntimeConsumers = (path, declared) => [...new Set([...declared, ...runtimeConsumerStages(path)])].sort()
assert.deepEqual(graph.stages.find(stage => stage.id === 'control-plane').runtimeEntrypoints, [
  'packages/governance/bin/governance.mjs',
  'scripts/tools/governance-snapshot.mjs',
  'scripts/tools/validate-memory-contract.mjs',
  'scripts/tools/validate-planning-registry.mjs',
])
assert.equal(runtimeClosureByStage.get('control-plane').runtimeModules.includes('packages/governance/src/cli.mjs'), true)
assert.equal(runtimeClosureByStage.get('fork-template').runtimeModules.includes('infra/governance/lib/managed-repository-ownership.mjs'), true)
for (const forbidden of FORK_TEMPLATE_FORBIDDEN_EAGER_SOURCES) {
  assert.equal(runtimeClosureByStage.get('fork-template').runtimeModules.includes(forbidden), false, `fork runtime closure must not import eager authority state:${forbidden}`)
}
const missingNpmEntrypoint = structuredClone(graph.stages)
missingNpmEntrypoint.find(stage => stage.id === 'control-plane').runtimeEntrypoints =
  missingNpmEntrypoint.find(stage => stage.id === 'control-plane').runtimeEntrypoints.filter(path => path !== 'scripts/tools/governance-snapshot.mjs')
assert.throws(
  () => validateRuntimeEntrypointClosure(missingNpmEntrypoint, { repoRoot: root }),
  /control-plane runtimeEntrypoints omits its build command entrypoint:scripts\/tools\/governance-snapshot\.mjs/,
)
const controlRuntimeEntrypoints = graph.stages.find(stage => stage.id === 'control-plane').runtimeEntrypoints
const governanceSnapshotSource = readFileSync(new URL('../../../tools/governance-snapshot.mjs', import.meta.url), 'utf8')
assert.deepEqual(
  validateLiteralNodeSubprocessEntrypoints({
    source: governanceSnapshotSource,
    importer: 'scripts/tools/governance-snapshot.mjs',
    declaredRuntimeEntrypoints: controlRuntimeEntrypoints,
  }),
  [
    'packages/governance/bin/governance.mjs',
    'scripts/tools/validate-memory-contract.mjs',
    'scripts/tools/validate-planning-registry.mjs',
  ],
)
const poisonedGovernanceSnapshotSource = governanceSnapshotSource.replace(
  "'scripts/tools/validate-memory-contract.mjs'",
  "'scripts/undeclared-memory-validator.mjs'",
)
assert.throws(
  () => validateLiteralNodeSubprocessEntrypoints({
    source: poisonedGovernanceSnapshotSource,
    importer: 'scripts/tools/governance-snapshot.mjs',
    declaredRuntimeEntrypoints: controlRuntimeEntrypoints,
  }),
  /literal Node subprocess roots are absent from runtimeEntrypoints:scripts\/undeclared-memory-validator\.mjs/,
  'changing a spawned Node target while retaining stale declarative roots must fail closed',
)
const hiddenEngineDependency = structuredClone(graph.stages)
hiddenEngineDependency.find(stage => stage.id === 'control-plane').sourceExcludes.push('packages/governance/src/cli.mjs')
assert.throws(
  () => validateRuntimeEntrypointClosure(hiddenEngineDependency, { repoRoot: root }),
  /control-plane runtime dependency is outside its declared sources:packages\/governance\/bin\/governance\.mjs -> packages\/governance\/src\/cli\.mjs/,
)

const zeroIoInventory = JSON.parse(fs.readFileSync(resolve(root, 'infra/governance/inventory/managed-repos.json'), 'utf8'))
const zeroIoMatrix = JSON.parse(fs.readFileSync(resolve(root, 'infra/governance/providers/compatibility-matrix.json'), 'utf8'))
const zeroIoConsumerLock = JSON.parse(fs.readFileSync(resolve(root, 'template/ds-product-template/governance/lock.json'), 'utf8'))
const zeroIoForkManifest = JSON.parse(fs.readFileSync(resolve(root, 'packages/design-system/ds-canonical/fork/manifest.json'), 'utf8'))
const zeroIoUpgradeModule = await import('../../../../infra/governance/lib/consumer-upgrade-protocol.mjs?zero-io-runtime-probe')
const zeroIoConsumerUpgradeProtocol = zeroIoUpgradeModule.loadConsumerUpgradeProtocol().protocol
const zeroIoConsumerUpgradeProfileFacts = zeroIoUpgradeModule.deriveConsumerUpgradeProfileFacts(zeroIoConsumerUpgradeProtocol)
const originalReadFileSync = fs.readFileSync
const zeroIoReads = []
try {
  fs.readFileSync = (...args) => {
    zeroIoReads.push(String(args[0]))
    return originalReadFileSync(...args)
  }
  syncBuiltinESMExports()
  const common = await import('../../../../infra/governance/lib/common.mjs?zero-io-runtime-probe')
  assert.deepEqual(zeroIoReads, [], `common import performed repository I/O:${zeroIoReads.join(',')}`)
  const facts = {
    ...common.deriveInventoryProviderFacts(zeroIoMatrix),
    consumerUpgradeProtocol: zeroIoConsumerUpgradeProtocol,
    consumerUpgradeProfileFacts: zeroIoConsumerUpgradeProfileFacts,
    consumerOwnershipFacts: common.deriveConsumerOwnershipFacts(zeroIoConsumerLock, zeroIoForkManifest),
  }
  common.validateInventory(zeroIoInventory, facts)
  assert.deepEqual(zeroIoReads, [], `injected inventory validation performed repository I/O:${zeroIoReads.join(',')}`)
} finally {
  fs.readFileSync = originalReadFileSync
  syncBuiltinESMExports()
}

const forkRuntimeRepo = fs.realpathSync(resolve(root))
const forkRuntimeStage = loadGovernanceBuildGraph().stages.find(candidate => candidate.id === 'fork-template')
const forkRuntimeTemp = fs.realpathSync(fs.mkdtempSync(join(tmpdir(), 'fork-runtime-read-closure-')))
const forkRuntimeReads = []
const forkRuntimeOriginals = {}
const recordForkRuntimeRead = (kind, value) => {
  if (typeof value !== 'string' && !(value instanceof URL)) return
  const raw = value instanceof URL ? fileURLToPath(value) : value
  const path = relative(forkRuntimeRepo, resolve(raw)).split(sep).join('/')
  if (path && path !== '..' && !path.startsWith('../')) forkRuntimeReads.push({ kind, path })
}
for (const name of ['readFileSync', 'readdirSync', 'readlinkSync']) {
  forkRuntimeOriginals[name] = fs[name]
  fs[name] = function (...args) {
    recordForkRuntimeRead(name, args[0])
    return forkRuntimeOriginals[name].apply(this, args)
  }
}
forkRuntimeOriginals.cpSync = fs.cpSync
fs.cpSync = function (...args) {
  recordForkRuntimeRead('cpSync', args[0])
  return forkRuntimeOriginals.cpSync.apply(this, args)
}
syncBuiltinESMExports()
try {
  const { buildCorpus } = await import('../../../generators/build-fork-governance.mjs?runtime-read-closure-probe')
  buildCorpus({ outDir: join(forkRuntimeTemp, 'fork'), templateRoot: join(forkRuntimeTemp, 'template') })
} finally {
  for (const [name, implementation] of Object.entries(forkRuntimeOriginals)) fs[name] = implementation
  syncBuiltinESMExports()
  fs.rmSync(forkRuntimeTemp, { recursive: true, force: true })
}
const uniqueForkRuntimeReads = [...new Map(
  forkRuntimeReads.map(item => [`${item.kind}:${item.path}`, item]),
).values()]
assert.ok(uniqueForkRuntimeReads.length >= 100, `fork runtime read probe was vacuous:${uniqueForkRuntimeReads.length}`)
const undeclaredForkRuntimeReads = uniqueForkRuntimeReads.filter(item => !stageSourceMatches(forkRuntimeStage, item.path))
assert.deepEqual(
  undeclaredForkRuntimeReads,
  [],
  `build-fork runtime reads escaped graph sources:${JSON.stringify(undeclaredForkRuntimeReads)}`,
)
const controlPlane = graph.stages.find((stage) => stage.id === 'control-plane')
assert.equal(validateDeepAuditScopes(graph.stages), controlPlane)
assert.equal(controlPlane.auditScope, 'deep-audit-rubric')
const rootProviderViewOutputs = graph.stages.find(
  (stage) => stage.id === 'provider-adapters',
).outputs
assert(
  rootProviderViewOutputs.length > 0
    && rootProviderViewOutputs.every((path) => controlPlane.sources.includes(path)),
  'control-plane must declare every generated root provider view as an upstream input',
)
assert.deepEqual(
  ids('.claude/settings.json'),
  ['control-plane', 'provider-adapters'],
  'Claude materialized hooks must be generated before and consumed by the control-plane',
)
assert.deepEqual(
  ids('.codex/hooks.json'),
  ['control-plane', 'provider-adapters'],
  'Codex materialized hooks must be generated before and consumed by the control-plane',
)
assert.deepEqual(graph.stages.filter(stage => stage !== controlPlane).map(stage => stage.auditScope), Array(graph.stages.length - 1).fill('none'))
assert.throws(() => validateDeepAuditScopes(graph.stages.map(stage => ({ ...stage, auditScope: 'none' }))), /exactly one deep-audit-rubric stage; found=0/)
assert.throws(() => validateDeepAuditScopes(graph.stages.map((stage, index) => ({ ...stage, auditScope: index < 2 ? 'deep-audit-rubric' : 'none' }))), /exactly one deep-audit-rubric stage; found=2/)
assert.deepEqual(controlPlane.generate, ['npm', 'run', '--silent', 'governance:snapshot:generate'])
assert.deepEqual(controlPlane.check, ['npm', 'run', '--silent', 'governance:snapshot:check'])
const canonicalManifest = JSON.parse(readFileSync(new URL('../../../../packages/governance/canonical/manifest.json', import.meta.url), 'utf8'))
const canonicalSources = new Map(canonicalManifest.sources.map(source => [source.id, source.path]))
assert.equal(canonicalSources.get('provider-neutral-benchmark-policy'), 'governance/benchmarks')
assert.equal(canonicalSources.get('repository-ignore-boundary'), '.gitignore')
assert.equal(canonicalSources.get('governance-runtime-ignore-policy'), 'infra/governance/runtime/.gitignore')
const canonicalContractInspection = await inspectContract({
  repoRoot: root,
  manifestPath: 'packages/governance/canonical/manifest.json',
  role: 'ds-author',
})
assert.deepEqual(canonicalContractInspection.diagnostics, [])
const canonicalSourceRecords = await sourceRecords(canonicalContractInspection.contract)
const runtimeClosureSourceRecord = canonicalSourceRecords.find(record => record.id === 'governance-runtime-dependency-closure-library')
assert.equal(runtimeClosureSourceRecord?.path, 'scripts/lib/runtime-dependency-closure.mjs')
assert.match(runtimeClosureSourceRecord?.hash || '', /^sha256:[a-f0-9]{64}$/)
assert.equal(runtimeClosureSourceRecord?.type, 'file')
const canonicalProviders = JSON.parse(readFileSync(new URL('../../../../packages/governance/canonical/providers.json', import.meta.url), 'utf8'))
const futureProviderRegistry = structuredClone(canonicalProviders)
const futureProvider = structuredClone(futureProviderRegistry.providers.find(provider => provider.id === 'codex'))
futureProvider.id = 'future'
futureProvider.instructionEntry = 'FUTURE.md'
futureProvider.hookConfig = '.future/hooks.json'
futureProvider.skillDirectory = '.future/skills'
futureProvider.adapter.repositoryInstructionSource = 'packages/design-system/ds-canonical/adapters/claude-root-instructions.md'
futureProvider.adapter.productInstructionSource = 'scripts/fork-role-sources/AGENTS.product.md'
futureProvider.adapter.instructionView = { materializerId: 'markdown-relative-at-import-v1' }
futureProvider.adapter.repositoryManagedTrees = {}
futureProvider.adapter.productManagedTrees = {
  rules: {
    sourceRoot: 'packages/design-system/ds-canonical/rules',
    destination: '.future/rules',
    materializerId: 'closed-tree-copy-v1',
    transformPolicy: 'byte-exact',
  },
}
futureProvider.adapter.skillView.directory = '.future/skills'
futureProvider.adapter.hookView.output = '.future/hooks.json'
futureProviderRegistry.providers.push(futureProvider)
const futureGraph = loadGovernanceBuildGraph({ providerRegistry: futureProviderRegistry })
const futureForkStage = futureGraph.stages.find(stage => stage.id === 'fork-template')
const futureControlPlaneStage = futureGraph.stages.find(stage => stage.id === 'control-plane')
assert.equal(futureForkStage.outputs.includes('template/ds-product-template/FUTURE.md'), true)
assert.equal(futureForkStage.outputs.includes('template/ds-product-template/.future/hooks.json'), true)
assert.equal(futureForkStage.outputs.includes('template/ds-product-template/.future/rules/'), true)
assert.equal(futureForkStage.outputs.includes('template/ds-product-template/.future/skills/'), true)
assert.equal(futureControlPlaneStage.sources.includes('.future/hooks.json'), true)
assert.equal(futureControlPlaneStage.sources.includes('.future/skills/'), true)
assert.equal(futureGraph.stages.find(stage => stage.id === 'governance-metadata').sourceExcludes.includes('template/ds-product-template/.future/'), true)
const fileBackedTreeRegistry = structuredClone(futureProviderRegistry)
fileBackedTreeRegistry.providers.find(provider => provider.id === 'future').adapter.productManagedTrees.rules.sourceRoot = 'AGENTS.md'
assert.throws(() => loadGovernanceBuildGraph({ providerRegistry: fileBackedTreeRegistry }), /product managed tree source must be a real directory:AGENTS\.md/)
const exactRubricSources = controlPlane.sources
  .filter((source) => !source.endsWith('/') && stageSourceMatches(controlPlane, source))
  .sort()
const rubricFixtureInventory = [...new Set([
  ...exactRubricSources,
  ...DEEP_AUDIT_RUBRIC_SELF_GUARD,
  'infra/governance/README.md',
  'scripts/generated/not-rubric.mjs',
])].sort().map(path => ({ path, kind: 'file' }))
const expectedRubricFixture = [...new Set([
  ...exactRubricSources,
  'infra/governance/README.md',
  ...DEEP_AUDIT_RUBRIC_SELF_GUARD,
])].sort()
assert.deepEqual(resolveDeepAuditRubricPaths({ repoRoot: root, inventory: rubricFixtureInventory }), expectedRubricFixture,
  'deep-audit rubric must resolve the designated stage plus governance-manifest sources and exclusions')
assert.deepEqual(resolveDeepAuditRubricPaths({
  repoRoot: root,
  inventory: [...rubricFixtureInventory, { path: 'infra/governance/retired-input.md', kind: 'missing' }],
}), expectedRubricFixture, 'tracked deletions under a rubric tree remain frozen inventory tombstones but are not readable rubric files')
for (const exactSource of exactRubricSources) {
  for (const kind of ['missing', 'symlink']) {
    assert.throws(
      () => resolveDeepAuditRubricPaths({
        repoRoot: root,
        inventory: rubricFixtureInventory.map((row) => row.path === exactSource ? { ...row, kind } : row),
      }),
      new RegExp(`deep-audit rubric (?:exact source is missing or unsafe|self-guard is missing or unsafe|contains symbolic-link or unsupported inputs):${exactSource.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`),
      `exact rubric source ${exactSource} must reject ${kind}`,
    )
  }
}
assert.throws(
  () => resolveDeepAuditRubricPaths({ repoRoot: root, inventory: rubricFixtureInventory.filter(row => row.path !== 'packages/governance/canonical/manifest.json') }),
  /deep-audit rubric self-guard is missing or unsafe:packages\/governance\/canonical\/manifest.json/,
)
assert.throws(
  () => resolveDeepAuditRubricPaths({
    repoRoot: root,
    inventory: rubricFixtureInventory.map(row => row.path === 'infra/governance/README.md' ? { ...row, kind: 'symlink' } : row),
  }),
  /deep-audit rubric contains symbolic-link or unsupported inputs:infra\/governance\/README.md:symlink/,
)
const explicitEvidenceControlPlaneSources = {
  'audit-coverage-matrix-source': 'scripts/tools/audit-coverage-matrix.mjs',
  'consumer-upgrade-protocol': 'infra/governance/consumer-upgrade-protocol.json',
  'consumer-upgrade-protocol-schema': 'infra/governance/schemas/consumer-upgrade-protocol.schema.json',
  'consumer-upgrade-protocol-library': 'infra/governance/lib/consumer-upgrade-protocol.mjs',
  'governance-runtime-dependency-closure-library': 'scripts/lib/runtime-dependency-closure.mjs',
  'consumer-control-plane-policy-library': 'scripts/lib/consumer-control-plane-policy.mjs',
  'consumer-control-plane-cli': 'infra/governance/bin/consumerctl.mjs',
  'consumer-control-plane-tests': 'infra/governance/test/consumerctl.test.mjs',
  'consumer-control-plane-baseline-receipt-schema': 'infra/governance/schemas/consumer-control-plane-baseline-receipt.schema.json',
  'consumer-control-plane-update-plan-schema': 'infra/governance/schemas/consumer-control-plane-update-plan.schema.json',
  'consumer-control-plane-update-snapshot-verification-schema': 'infra/governance/schemas/consumer-control-plane-update-snapshot-verification.schema.json',
  'consumer-control-plane-update-readback-schema': 'infra/governance/schemas/consumer-control-plane-update-readback.schema.json',
  'consumer-control-plane-update-readback-verification-schema': 'infra/governance/schemas/consumer-control-plane-update-readback-verification.schema.json',
  'consumer-control-plane-update-acceptance-proposal-schema': 'infra/governance/schemas/consumer-control-plane-update-acceptance-proposal.schema.json',
  'consumer-managed-repos-inventory': 'infra/governance/inventory/managed-repos.json',
  'consumer-managed-repository-ownership-library': 'infra/governance/lib/managed-repository-ownership.mjs',
  'provider-review-binding-library': 'packages/governance/src/provider-review-binding.mjs',
  'provider-review-binding-tests': 'scripts/tests/test-provider-review-binding.mjs',
  'provider-hook-output-transport': 'scripts/lib/provider-hook-output-transport.mjs',
  'provider-hook-output-transport-tests': 'scripts/tests/lib/test-provider-hook-output-transport.mjs',
  'deep-audit-evidence-contract': 'scripts/lib/deep-audit-evidence-contract.mjs',
  'deep-audit-evidence-contract-schema': 'scripts/schemas/deep-audit-evidence-contract.schema.json',
  'deep-audit-run-preparer': 'scripts/tools/prepare-deep-audit-run.mjs',
  'deep-audit-waived-self-review-library': 'scripts/lib/waived-self-review.mjs',
  'deep-audit-waived-self-review-importer': 'scripts/tools/import-waived-self-review.mjs',
  'deep-audit-waived-self-review-tests': 'scripts/tests/tools/test-import-waived-self-review.mjs',
  'deep-audit-coverage-verifier': 'scripts/tools/verify-deep-audit-coverage.mjs',
  'deep-audit-coverage-tests': 'scripts/tests/tools/test-verify-deep-audit-coverage.mjs',
  'deep-audit-deterministic-plan': 'scripts/data/deep-audit-deterministic-plan.json',
  'deep-audit-deterministic-plan-schema': 'scripts/schemas/deep-audit-deterministic-plan.schema.json',
  'deep-audit-deterministic-plan-library': 'scripts/lib/deep-audit-deterministic-plan.mjs',
  'deep-audit-deterministic-runner': 'scripts/tools/run-deterministic-deep-audit.mjs',
  'deep-audit-deterministic-tests': 'scripts/tests/tools/test-run-deterministic-deep-audit.mjs',
  'deep-audit-hook-evidence-plan': 'infra/governance/hook-evidence-plan.json',
  'deep-audit-hook-evidence-plan-schema': 'infra/governance/schemas/hook-evidence-plan.schema.json',
  'deep-audit-hook-evidence-plan-library': 'scripts/lib/hook-evidence-plan.mjs',
  'deep-audit-hook-evidence-producer': 'scripts/tools/produce-hook-enforced-evidence.mjs',
  'deep-audit-hook-evidence-plan-tests': 'scripts/tests/lib/test-hook-evidence-plan.mjs',
  'deep-audit-hook-evidence-producer-tests': 'scripts/tests/tools/test-produce-hook-enforced-evidence.mjs',
  'deep-audit-ci-observation-schema': 'scripts/schemas/ci-evidence-observation.schema.json',
  'deep-audit-ci-attestation-schema': 'scripts/schemas/ci-evidence-attestation.schema.json',
  'deep-audit-model-evidence-plan': 'infra/governance/model-evidence-plan.json',
  'deep-audit-model-evidence-plan-schema': 'infra/governance/schemas/model-evidence-plan.schema.json',
  'deep-audit-model-result-schema': 'infra/governance/schemas/model-deep-audit-result.schema.json',
  'model-invocation-profiles': 'infra/governance/providers/model-invocation-profiles.json',
  'model-invocation-profiles-schema': 'infra/governance/schemas/model-invocation-profiles.schema.json',
  'review-capability-registry': 'infra/governance/providers/review-capability-registry.json',
  'review-capability-registry-schema': 'infra/governance/schemas/review-capability-registry.schema.json',
  'review-capability-certifications': 'infra/governance/providers/review-capability-certifications.json',
  'review-capability-certifications-schema': 'infra/governance/schemas/review-capability-certifications.schema.json',
  'provider-review-capability-certification-proposal-schema': 'infra/governance/schemas/provider-review-capability-certification-proposal.schema.json',
  'review-capability-selection-tests': 'scripts/tests/test-review-capability-selection.mjs',
  'model-release-registry': 'infra/governance/providers/model-release-registry.json',
  'model-release-registry-schema': 'infra/governance/schemas/model-release-registry.schema.json',
  'model-release-documentation-assertion-schema': 'infra/governance/schemas/model-release-documentation-assertion.schema.json',
  'model-release-documentation-evidence': 'infra/governance/evidence/model-releases/',
  'model-release-registry-library': 'scripts/lib/model-release-registry.mjs',
  'deep-audit-model-evidence-plan-library': 'scripts/lib/model-evidence-plan.mjs',
  'deep-audit-model-api-transport': 'scripts/lib/model-api-transport.mjs',
  'component-dependency-source-inventory': 'scripts/lib/component-dependency-source-inventory.mjs',
  'component-claim-inventory': 'scripts/lib/component-claim-inventory.mjs',
  'deep-audit-evidence-schema-parity-tests': 'scripts/tests/test-deep-audit-evidence-schema-parity.mjs',
  'consumer-repository-path-topology-library': 'infra/governance/lib/repository-path-topology.mjs',
  'consumer-repository-path-topology-tests': 'infra/governance/test/repository-path-topology.test.mjs',
  'provider-compatibility-matrix': 'infra/governance/providers/compatibility-matrix.json',
  'provider-compatibility-matrix-schema': 'infra/governance/schemas/compatibility-matrix.schema.json',
  'provider-compatibility-library': 'infra/governance/lib/provider-compatibility.mjs',
  'provider-role-surface-policy': 'infra/governance/providers/role-surface-policy.json',
  'provider-role-surface-policy-schema': 'infra/governance/schemas/role-surface-policy.schema.json',
  'provider-role-surface-policy-library': 'infra/governance/lib/role-surface-policy.mjs',
  'provider-surface-certifications': 'infra/governance/providers/certifications.json',
  'provider-surface-certifications-schema': 'infra/governance/schemas/provider-surface-certification.schema.json',
  'provider-surface-tests': 'infra/governance/test/provider-surface.test.mjs',
  'governance-harness-registry': 'infra/governance/providers/harness-registry.json',
  'governance-harness-registry-schema': 'infra/governance/schemas/harness-registry.schema.json',
  'governance-harness-authority-contracts': 'infra/governance/providers/harness-authority-contracts.json',
  'governance-harness-authority-contracts-schema': 'infra/governance/schemas/harness-authority-contracts.schema.json',
  'governance-harness-registry-library': 'infra/governance/lib/harness-registry.mjs',
  'governance-harness-source-inventory': 'infra/governance/providers/harness-source-inventory.json',
  'governance-harness-source-inventory-schema': 'infra/governance/schemas/harness-source-inventory.schema.json',
  'governance-harness-source-inventory-library': 'infra/governance/lib/harness-source-inventory.mjs',
  'governance-harness-source-inventory-tests': 'infra/governance/test/harness-source-inventory.test.mjs',
  'governance-harness-non-governance-exclusions': 'infra/governance/providers/harness-non-governance-exclusions.json',
  'governance-harness-non-governance-exclusions-schema': 'infra/governance/schemas/harness-non-governance-exclusions.schema.json',
  'governance-harness-runner-library': 'infra/governance/lib/harness-runner.mjs',
  'governance-playwright-runtime-library': 'scripts/lib/playwright-runtime.mjs',
  'governance-playwright-runtime-tests': 'infra/governance/test/playwright-runtime.test.mjs',
  'governance-playwright-setup-cli': 'scripts/gates/static/ensure-playwright-browsers.mjs',
  'governance-hook-setup-cli': 'scripts/tools/setup-governance-hooks.mjs',
  'governance-hook-setup-tests': 'scripts/tests/tools/test-setup-governance-hooks.mjs',
  'governance-authority-setup-cli': 'scripts/gates/static/setup-authority-governance.mjs',
  'governance-authority-setup-tests': 'infra/governance/test/authority-setup.test.mjs',
  'governance-harness-runner-cli': 'infra/governance/bin/run-harnesses.mjs',
  'governance-harness-suite-runner-cli': 'infra/governance/bin/run-harness-suite.mjs',
  'governance-harness-registry-tests': 'infra/governance/test/harness-registry.test.mjs',
  'governance-harness-runner-tests': 'infra/governance/test/harness-runner.test.mjs',
  'provider-neutral-residue-guard': 'scripts/gates/static/check-provider-neutral-ssot-residue.mjs',
  'provider-neutral-residue-guard-tests': 'scripts/tests/gates/static/test-check-provider-neutral-ssot-residue.mjs',
}
for (const [sourceId, sourcePath] of Object.entries(explicitEvidenceControlPlaneSources)) {
  assert.equal(canonicalSources.get(sourceId), sourcePath, `canonical manifest source mismatch:${sourceId}`)
  assert.equal(controlPlane.sources.includes(sourcePath), true, `control-plane stage must name exact evidence authority:${sourcePath}`)
  assert.equal(ids(sourcePath).includes('control-plane'), true, `evidence authority is outside control-plane stage:${sourcePath}`)
}
assert.deepEqual(ids('packages/design-system/package.json'), ['control-plane', 'fork-template', 'product-template-payload', 'release-version'])
assert.deepEqual(ids('.claude-plugin/plugin.json'), ['control-plane', 'release-version'])
assert.deepEqual(ids('.claude-plugin/marketplace.json'), ['control-plane', 'release-version'])
assert.deepEqual(ids('governance/memory/MEMORY.md'), ['control-plane'])
assert.deepEqual(ids('scripts/new-future-governance-provider.mjs'), ['control-plane', 'fork-template', 'product-template-payload'])
assert.deepEqual(ids('.github/CODEOWNERS'), ['control-plane'])
assert.deepEqual(ids('.github/workflows/visual-regression.yml'), ['control-plane'])
assert.deepEqual(ids('.changeset/config.json'), ['control-plane'])
assert.deepEqual(ids('.npmrc'), ['control-plane'])
assert.deepEqual(ids('package-lock.json'), ['control-plane', 'release-version'])
assert.deepEqual(ids('packages/storybook-config/package.json'), ['control-plane', 'fork-template', 'product-template-payload', 'release-version'])
assert.deepEqual(ids('packages/governance/package.json'), ['control-plane', 'release-version'])
assert.deepEqual(ids('packages/governance/README.md'), ['control-plane'])
assert.deepEqual(ids('packages/governance/bin/governance.mjs'), ['control-plane'])
assert.deepEqual(ids('packages/governance/test/provider-adapter-generator.test.mjs'), ['control-plane'])
assert.deepEqual(ids('template/ds-product-template/package.json'), ['control-plane', 'fork-template', 'product-template-payload', 'release-version'])
assert.deepEqual(ids('packages/governance/canonical/roles.json'), ['control-plane'])
assert.deepEqual(ids('packages/governance/canonical/gates.json'), ['control-plane'])
assert.deepEqual(ids('packages/governance/canonical/schemas/manifest.schema.json'), ['control-plane'])
assert.deepEqual(ids('infra/governance/providers/managed-host-assurance.json'), ['control-plane'])
assert.deepEqual(ids('infra/governance/bin/reconcile-github.mjs'), ['control-plane'])
assert.deepEqual(ids('infra/governance/desired/github.json'), ['control-plane'])
assert.deepEqual(ids('infra/governance/inventory/managed-repos.json'), ['control-plane', 'fork-template'])
for (const certificationControlPlaneSource of [
  'infra/governance/lib/model-validation.mjs',
  'infra/governance/lib/runtime-certification.mjs',
  'infra/governance/lib/repository-subject-proof.mjs',
]) assert.deepEqual(ids(certificationControlPlaneSource), ['control-plane'], `runtime certification authority source escaped the control-plane:${certificationControlPlaneSource}`)
assert.deepEqual(ids('infra/governance/schemas/fleet-reconcile-journal.schema.json'), ['control-plane'])
assert.deepEqual(ids('infra/governance/schemas/fleet-reconcile-bootstrap-transaction.schema.json'), ['control-plane'])
assert.deepEqual(ids('infra/governance/schemas/fleet-reconcile-bootstrap-replay-receipt.schema.json'), ['control-plane'])
assert.deepEqual(ids('infra/governance/test/reconcile-github.test.mjs'), ['control-plane'])
assert.deepEqual(ids('infra/governance/waivers.json'), ['control-plane'])
assert.deepEqual(ids('infra/governance/runtime/.gitignore'), ['control-plane'])
assert.deepEqual(ids('infra/governance/runtime/provider-runtime-conformance.json'), [])
assert.deepEqual(ids('infra/governance/baseline/visual/curated/button.png'), ['baseline-mirrors', 'control-plane'])
assert.deepEqual(ids('snapshots-baseline'), ['baseline-mirrors'])
assert.deepEqual(ids('.claude/snapshots-baseline'), ['baseline-mirrors'])
assert.deepEqual(ids('packages/governance/canonical/provider-lifecycle.json'), ['control-plane', 'fork-template', 'release-version'])
assert.deepEqual(ids('packages/governance/canonical/providers.json'), ['control-plane', 'fork-template', 'plugin-aliases', 'provider-adapters', 'release-version'])
assert.deepEqual(ids('packages/governance/canonical/schemas/provider-lifecycle.schema.json'), ['control-plane', 'fork-template'])
assert.equal(ids('scripts/lib/provider-lifecycle.mjs').includes('control-plane'), true)
const providerAdapterRuntimeSources = [
  'packages/governance/src/authority-decision-evidence.mjs',
  'scripts/lib/canonical-sync-transaction.mjs',
  'scripts/lib/claude-permission-policy.mjs',
  'scripts/lib/instruction-mirrors.mjs',
  'scripts/lib/provider-contract-validation.mjs',
  'scripts/lib/provider-lifecycle.mjs',
  'scripts/lib/provider-runtime-contract.mjs',
]
const providerAdapterSchemaSources = [
  'scripts/schemas/claude-permission-policy.schema.json',
  'scripts/schemas/provider-skill-semantics.schema.json',
]
const providerAdapterStage = graph.stages.find(stage => stage.id === 'provider-adapters')
assert.equal(providerAdapterStage.sources.includes('scripts/lib/'), false)
assert.equal(providerAdapterStage.sources.includes('scripts/schemas/'), false)
assert.deepEqual(
  providerAdapterRuntimeSources.filter(source => !providerAdapterStage.sources.includes(source)),
  [],
  'provider-adapters must declare its complete exact runtime library closure',
)
assert.deepEqual(
  providerAdapterSchemaSources.filter(source => !providerAdapterStage.sources.includes(source)),
  [],
  'provider-adapters must declare the exact schemas it reads',
)
// scripts/ 底下的檔也是 product-template-payload 的來源(mirror 產生器逐檔複製 scripts/,整棵樹宣告)。
for (const providerAdapterSource of providerAdapterRuntimeSources.filter(source => source !== 'scripts/lib/provider-lifecycle.mjs')) {
  assert.deepEqual(
    ids(providerAdapterSource),
    providerAdapterSource.startsWith('scripts/')
      ? ['control-plane', 'fork-template', 'product-template-payload', 'provider-adapters']
      : ['control-plane', 'fork-template', 'provider-adapters'],
  )
}
assert.deepEqual(ids('scripts/lib/provider-lifecycle.mjs'), ['control-plane', 'fork-template', 'harness-authority-bindings', 'product-template-payload', 'provider-adapters', 'release-version'])
for (const providerAdapterSource of providerAdapterSchemaSources) {
  assert.deepEqual(ids(providerAdapterSource), ['control-plane', 'fork-template', 'product-template-payload', 'provider-adapters'])
}
// consumer 控制面政策模組的階段 = control-plane(觀察全部治理來源)+ 每一個 runtime import closure 走得到它的階段,
// 由 validateRuntimeEntrypointClosure 推導、不再手抄(2026-12-06,BL-055 夜間第一次讀回:0.1.0-beta.160 讓
// refresh-fork-launchers.mjs import 它之後 release-version / provider-adapters 也重跑,這裡的手抄清單沒跟上;這支 meta-test
// 的紅面只在夜間跑 —— audit-gate-meta-test-coverage.baseline.json nightlyOnlyPairs —— 所以 PR 沒擋)。
// 它是 fork / 產品範本 runtime 的一部分這件事另外釘住(推導式不能讓它悄悄掉出兩個產物)。
{
  const policy = 'scripts/lib/consumer-control-plane-policy.mjs'
  assert.deepEqual(ids(policy), withRuntimeConsumers(policy, ['control-plane']))
  for (const product of ['fork-template', 'product-template-payload']) {
    assert.equal(runtimeConsumerStages(policy).includes(product), true, `${policy} must stay in the ${product} runtime closure`)
  }
}
assert.deepEqual(ids('scripts/schemas/release-bom.schema.json'), ['control-plane', 'fork-template', 'product-template-payload'])
assert.deepEqual(ids('infra/governance/providers/compatibility-matrix.json'), ['control-plane', 'fork-template', 'harness-authority-bindings'])
assert.deepEqual(ids('infra/governance/providers/certifications.json'), ['control-plane', 'fork-template'])
assert.deepEqual(ids('infra/governance/providers/harness-registry.json'), ['control-plane', 'harness-authority-bindings'])
assert.deepEqual(ids('infra/governance/providers/harness-source-inventory.json'), ['control-plane', 'harness-authority-bindings'])
assert.ok(
  ids('packages/design-system/ds-canonical/hooks/lib/audit-report-validator.mjs').includes('harness-authority-bindings'),
  'Harness authority generation must rerun when a digest-bound canonical hook helper changes',
)
assert.deepEqual(ids('packages/design-system/src/tokens/utility-registry.json'), ['control-plane', 'fork-template'])
assert.deepEqual(ids('packages/design-system/src/tokens/utility-registry.schema.json'), ['control-plane', 'fork-template'])
assert.deepEqual(ids('infra/governance/lib/managed-repository-ownership.mjs'), ['control-plane', 'fork-template', 'harness-authority-bindings'])
assert.deepEqual(ids('infra/governance/schemas/managed-host-assurance.schema.json'), ['control-plane'])
assert.deepEqual(ids('infra/governance/schemas/managed-host-assurance-evidence.schema.json'), ['control-plane'])
assert.deepEqual(ids('infra/governance/schemas/managed-host-effective-readback.schema.json'), ['control-plane'])
assert.deepEqual(ids('infra/governance/schemas/codex-managed-hook-bundle.schema.json'), ['control-plane'])
assert.deepEqual(ids('infra/governance/managed-host/templates/claude-managed-settings.json'), ['control-plane'])
assert.deepEqual(ids('infra/governance/managed-host/templates/codex-requirements.unix.toml'), ['control-plane'])
assert.deepEqual(ids('infra/governance/managed-host/codex-hook-bundle-contract.json'), ['control-plane'])
assert.deepEqual(ids('infra/governance/lib/managed-host-assurance.mjs'), ['control-plane'])
assert.deepEqual(ids('infra/governance/bin/verify-managed-host-assurance.mjs'), ['control-plane'])
assert.deepEqual(ids('infra/governance/test/managed-host-assurance.test.mjs'), ['control-plane'])
for (const releaseTrustSource of [
  'infra/governance/trust/issuers.json',
  'infra/governance/schemas/issuer-registry.schema.json',
  'infra/governance/lib/issuer-registry.mjs',
  'infra/governance/privileged-trust-roots.json',
  'infra/governance/schemas/privileged-trust-roots.schema.json',
  'infra/governance/schemas/privileged-change-authorization.schema.json',
  'scripts/gates/static/verify-privileged-change.mjs',
  'infra/governance/lib/signed-release-tag.mjs',
  '.github/workflows/release.yml',
  'scripts/tools/build-release-bom.mjs',
  'scripts/release-bom-contract.mjs',
  'scripts/tools/release-sbom.mjs',
  'scripts/tools/release-set.mjs',
  'scripts/tools/release-npm-lib.mjs',
  'scripts/tools/release-npm-publish.mjs',
  'scripts/tools/release-npm-readback.mjs',
  'scripts/tools/release-github-release.mjs',
  'packages/design-system/tools/changes/ledger.mjs',
  'scripts/tools/release-remote-tag.mjs',
  'scripts/tests/test-release-bom.mjs',
  'scripts/gates/static/audit-workflow-security.mjs',
  'scripts/tests/test-workflow-security.mjs',
  'docs/npm-native-staged-release.md',
  'infra/governance/test/issuer-registry.test.mjs',
  'infra/governance/test/signed-release-tag.test.mjs',
  'scripts/tests/test-privileged-change-authorization.mjs',
]) assert.equal(ids(releaseTrustSource).includes('control-plane'), true, `release trust source is outside the canonical build graph:${releaseTrustSource}`)
assert.deepEqual(ids('packages/design-system/ds-canonical/templates/product-provider-wiring.json'), ['control-plane', 'fork-template'])
assert.deepEqual(
  allIds('AGENTS.md'),
  ['control-plane', 'fork-template', 'governance-metadata', 'provider-adapters'],
  'root Decision Authority SSOT must invalidate every generated authority surface, including product consumers',
)
assert.deepEqual(ids('scripts/package-role-sources/AGENTS.package.md'), ['control-plane', 'fork-template', 'product-template-payload', 'provider-adapters'])
assert.deepEqual(ids('scripts/package-role-sources/CLAUDE.package.md'), ['control-plane', 'fork-template', 'product-template-payload', 'provider-adapters'])
assert.deepEqual(ids('packages/design-system/AGENTS.md'), ['control-plane', 'provider-adapters'])
assert.deepEqual(ids('packages/design-system/CLAUDE.md'), ['control-plane', 'provider-adapters'])
assert.deepEqual(ids('scripts/governance-check.mjs'), ['control-plane', 'fork-template', 'product-template-payload'])
assert.deepEqual(ids('scripts/run-provider-hook.mjs'), ['control-plane', 'fork-template', 'product-template-payload', 'provider-adapters'])
assert.deepEqual(ids('packages/governance/src/authority-decision-evidence.mjs'), ['control-plane', 'fork-template', 'provider-adapters'])
assert.deepEqual(ids('packages/governance/src/provider-hook-normalization.mjs'), ['control-plane', 'fork-template', 'provider-adapters'])
// plugin-aliases joined 2026-08-04: the hooks/scripts alias now targets the canonical hook corpus
// directly (canonicalRoot source kind), so alias validation re-runs when the corpus changes.
assert.deepEqual(ids('packages/design-system/ds-canonical/hooks/registrations.json'), ['control-plane', 'fork-template', 'plugin-aliases', 'provider-adapters'])
assert.deepEqual(ids('.codex/hooks.json'), ['control-plane', 'provider-adapters'])
assert.deepEqual(ids('generated/governance/provider-hook-coverage.json'), ['control-plane', 'provider-adapters'])
assert.deepEqual(ids('generated/governance/provider-runtime-validator.mjs'), ['control-plane', 'provider-adapters'])
assert.deepEqual(ids('scripts/tests/test-authority-decision-evidence.mjs'), ['control-plane', 'fork-template', 'product-template-payload'])
assert.deepEqual(ids('packages/governance/canonical/schemas/provider-hook-coverage.schema.json'), ['control-plane', 'provider-adapters'])
assert.deepEqual(ids('.agents/skills/canonical-reviewer/SKILL.md'), ['control-plane', 'provider-adapters'])
// Tombstone: the .claude/hooks mirror retired 2026-08-04 — no stage may consume or produce it.
assert.deepEqual(ids('.claude/hooks/check_consumer_code_quality.sh'), [])
// The commands home has zero residents; its README.md is the home charter, and Claude turns every
// .md under .claude/commands into a slash command, so the charter is excluded from projection
// (providers.json repositoryManagedTreeExcludes). The tree itself stays a managed projection: a
// future resident is still produced by provider-adapters and fingerprinted by control-plane.
assert.equal(fs.existsSync(resolve(root, 'packages/design-system/ds-canonical/commands/README.md')), true, 'commands charter must stay canonical')
assert.equal(fs.existsSync(resolve(root, '.claude/commands/README.md')), false, 'commands charter must not be projected as a /README command')
assert.deepEqual(ids('.claude/commands/future-command.md'), ['control-plane', 'provider-adapters'])
assert.deepEqual(ids('.claude/skills/prototype/SKILL.md'), ['control-plane', 'plugin-aliases', 'provider-adapters'])
assert.deepEqual(ids('.claude/agents/canonical-reviewer.md'), ['control-plane', 'provider-adapters'])
// Generated provider views may feed the narrowly-scoped plugin alias materializer,
// the exact Harness mirror-binding projection, and the downstream control-plane
// contract inspector. They remain producer-owned graph outputs, so none of these
// consumers promotes `.claude`/`.codex`/`.agents` to an SSOT.
for (const stage of graph.stages.filter((candidate) => candidate.id !== 'provider-adapters')) {
  const providerViewSources = stage.sources.filter((source) => /^(?:\.claude|\.codex|\.agents)(?:\/|$)/.test(source))
  // .claude/hooks mirror retired 2026-08-04: the hooks/scripts alias reads the canonical corpus
  // (canonicalRoot source kind) and the harness bindings read canonical tests directly, so no
  // stage lists the retired mirror as a provider-view source anymore.
  if (stage.id === 'plugin-aliases') {
    // The plugin `commands` alias retired with the projected commands charter. A plugin alias needs a
    // real, non-empty destination directory (scripts/lib/plugin-alias-contract.mjs
    // assertPluginAliasDestination). With zero residents .claude/commands holds no files: a fresh
    // checkout has no directory at all, and governance:generate leaves an empty one.
    assert.deepEqual(providerViewSources, ['.claude/skills/'])
  } else if (stage.id === 'harness-authority-bindings') {
    assert.deepEqual(providerViewSources, [])
  } else if (stage.id === 'control-plane') {
    assert.deepEqual(providerViewSources, [
      '.agents/skills/',
      '.claude/agents/',
      '.claude/commands/',
      '.claude/references/',
      '.claude/rules/',
      '.claude/settings.json',
      '.claude/skills/',
      '.codex/hooks.json',
    ])
  } else {
    assert.deepEqual(providerViewSources, [], `${stage.id} consumes a generated provider view as source`)
  }
}
assert.deepEqual(ids('commands'), [])
assert.deepEqual(ids('hooks/scripts'), ['plugin-aliases'])
assert.deepEqual(ids('skills'), ['plugin-aliases'])
assert.deepEqual(
  graph.stages.find(stage => stage.id === 'plugin-aliases').outputs,
  resolvePluginAliasContracts(fileURLToPath(new URL('../../../..', import.meta.url))).map(contract => contract.alias).sort(),
  'plugin alias graph outputs must resolve directly from the canonical registry',
)
assert.deepEqual(ids('packages/governance/canonical/plugin-aliases.json'), ['control-plane', 'plugin-aliases'])
assert.deepEqual(ids('template/ds-product-template/.codex/hooks.json'), ['control-plane', 'fork-template'])
assert.deepEqual(ids('template/ds-product-template/.agents/skills/canonical-reviewer/SKILL.md'), ['control-plane', 'fork-template'])
assert.deepEqual(ids('template/ds-product-template/schemas/provider-cli-toolchain.schema.json'), ['control-plane', 'fork-template', 'product-template-payload'])
assert.equal(
  graph.stages.find(stage => stage.id === 'fork-template').outputs.includes('template/ds-product-template/schemas/provider-cli-toolchain.schema.json'),
  true,
  'fork-template must own the exact generated provider CLI schema projection',
)
for (const bootstrapAuthoritySource of [
  'infra/governance/lib/consumer-bootstrap.mjs',
  'infra/governance/schemas/consumer-bootstrap-plan.schema.json',
  'infra/governance/schemas/consumer-bootstrap-snapshot-verification.schema.json',
  'infra/governance/schemas/consumer-bootstrap-readback-verification.schema.json',
  'infra/governance/schemas/consumer-bootstrap-promotion-proposal.schema.json',
  'infra/governance/schemas/consumer-fanout-review.schema.json',
]) assert.deepEqual(ids(bootstrapAuthoritySource), ['control-plane'], `DS-author-only bootstrap source must invalidate only the control-plane:${bootstrapAuthoritySource}`)
assert.deepEqual(ids('infra/governance/schemas/managed-repos.schema.json'), ['control-plane', 'fork-template'])
for (const recurringProjectionSource of [
  'infra/governance/consumer-upgrade-protocol.json',
  'infra/governance/schemas/consumer-upgrade-protocol.schema.json',
  'scripts/lib/consumer-control-plane-policy.mjs',
  'infra/governance/inventory/managed-repos.json',
]) assert.deepEqual(
  ids(recurringProjectionSource),
  // runtime 模組另加 runtime closure 走得到它的階段(推導;同上方 consumer 控制面政策那段)
  withRuntimeConsumers(recurringProjectionSource, recurringProjectionSource.startsWith('scripts/') ? ['control-plane', 'fork-template', 'product-template-payload'] : ['control-plane', 'fork-template']),
  `recurring consumer projection source must invalidate authority and fork-template:${recurringProjectionSource}`,
)
assert.deepEqual(
  ids('infra/governance/lib/consumer-upgrade-protocol.mjs'),
  ['control-plane', 'fork-template', 'harness-authority-bindings'],
  'the recurring consumer projection library is also an exact runtime dependency of the Harness authority projection',
)
for (const recurringAuthoritySource of [
  'infra/governance/bin/consumerctl.mjs',
  'infra/governance/test/consumerctl.test.mjs',
  'infra/governance/schemas/consumer-control-plane-baseline-receipt.schema.json',
  'infra/governance/schemas/consumer-control-plane-update-plan.schema.json',
  'infra/governance/schemas/consumer-control-plane-update-snapshot-verification.schema.json',
  'infra/governance/schemas/consumer-control-plane-update-readback.schema.json',
  'infra/governance/schemas/consumer-control-plane-update-readback-verification.schema.json',
  'infra/governance/schemas/consumer-control-plane-update-acceptance-proposal.schema.json',
]) assert.deepEqual(ids(recurringAuthoritySource), ['control-plane'], `recurring DS-author transaction source must invalidate only the control-plane:${recurringAuthoritySource}`)
assert.deepEqual(ids('package.json'), ['control-plane'])
assert.deepEqual(allIds('generated/governance/audit-coverage-matrix.json'), ['control-plane', 'governance-metadata'])
assert.deepEqual(allIds('generated/governance/governance-counters.json'), ['control-plane', 'governance-metadata'])
assert.equal(
  graphSeedTargets(graph).includes('generated/governance/audit-coverage-matrix.json'),
  true,
  'atomic generation must seed generated manifest sources before staged graph validation',
)
assert.equal(
  graphSeedTargets(graph).includes('generated/governance/governance-counters.json'),
  true,
  'atomic generation must seed generated manifest sources before staged graph validation',
)
assert.equal(
  graphSeedTargets(graph).includes('.claude/snapshots-baseline'),
  true,
  'atomic generation must seed generated protected-root path shapes before staged graph validation',
)
assert.deepEqual(ids('governance/generated/control-plane.json'), ['control-plane'])
assert.deepEqual(ids('governance/control-plane.lock.json'), ['control-plane'])
assert.deepEqual(ids('scripts/data/governance-build-graph.json'), ['backlog', 'baseline-mirrors', 'control-plane', 'fork-template', 'harness-authority-bindings', 'plugin-aliases', 'product-template-payload', 'provider-adapters', 'release-version'])
assert.deepEqual(ids('scripts/tests/gates/static/test-governance-build-graph.mjs'), ['backlog', 'baseline-mirrors', 'control-plane', 'fork-template', 'harness-authority-bindings', 'plugin-aliases', 'product-template-payload', 'provider-adapters', 'release-version'])
assert.deepEqual(allIds('packages/governance/node_modules/fixture/index.js'), [])
assert.deepEqual(allIds('packages/design-system/dist/index.js'), [])
assert.deepEqual(allIds('scripts/generated/obsolete.mjs'), [])
assert.deepEqual(allIds('template/ds-product-template/package-lock.json'), [])
for (const unsafe of ['scripts\\generated.mjs', 'scripts/../generated.mjs', 'scripts\0generated.mjs']) {
  assert.throws(() => affectedStages(graph, [unsafe]), /repository-relative POSIX path|unsafe segment/)
}
// 不合格的路徑每次都丟錯(pathMatches 的記憶只收合格字串)
for (const unsafe of ['scripts/../generated.mjs', 'scripts/../generated.mjs']) {
  assert.throws(() => pathMatches(unsafe, 'scripts/'), /unsafe segment/)
}


// git commit -a / git commit <路徑> 用暫時的 index 提交:那份 index 本閘讀不到,不得靜默放行(2026-12-22)。
// 值由真的 git 給(不寫死檔名):小 repo 裝一支印 GIT_INDEX_FILE 的 pre-commit,三種提交法各跑一次。
{
  const repo = fs.mkdtempSync(join(tmpdir(), 'commit-index-'))
  try {
    const git = (...args) => {
      const result = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=.git/hooks', ...args], { cwd: repo, encoding: 'utf8', env: { PATH: process.env.PATH, HOME: repo } })
      assert.equal(result.status, 0, `git ${args.join(' ')}\n${result.stderr}`)
      return result.stderr + result.stdout
    }
    git('init', '-q')
    fs.writeFileSync(join(repo, '.git/hooks/pre-commit'), '#!/bin/sh\necho "INDEX=$GIT_INDEX_FILE="\n', { mode: 0o755 })
    const indexOf = (text) => text.match(/INDEX=(.*)=/)?.[1]
    const edit = (value) => fs.writeFileSync(join(repo, 'a.txt'), value)
    edit('1'); git('add', 'a.txt')
    assert.equal(temporaryCommitIndex(indexOf(git('commit', '-m', 'add')), repo), null, 'git add 後提交 = 真正的 index')
    edit('2')
    assert.ok(temporaryCommitIndex(indexOf(git('commit', '-am', 'all')), repo), 'git commit -a = 暫時的 index')
    edit('3')
    assert.ok(temporaryCommitIndex(indexOf(git('commit', '-m', 'path', '--', 'a.txt')), repo), 'git commit <路徑> = 暫時的 index')
    assert.equal(temporaryCommitIndex(undefined, repo), null, '直接跑 --precommit(沒有 git 給的環境)= 真正的 index')
  } finally { fs.rmSync(repo, { recursive: true, force: true }) }
}

// pre-commit 只重產這次改動影響得到的階段(2026-12-15;governance-build-graph.mjs#runChangeScopedStages)。
// 用真實 graph 與假的 runStage(回報「重產後哪些產出變了」)驗判定;兩面:上游產出沒變 → 下游不跑,變了 → 下游照跑。
{
  const ranIds = (decisions) => decisions.filter((decision) => decision.reason !== 'skip').map((decision) => decision.id)
  const everyOutputChanged = (stage) => stage.outputs.map((output) => output.replace(/\/$/, ''))
  const noOutputChanged = () => []
  const scoped = (paths, runStage) => ranIds(runChangeScopedStages(graph, paths, runStage))
  // 不在 build graph 的檔:一個階段都不跑(pre-commit 在這之前就返回;判定本身也必須是空集合)
  for (const path of ['netlify.toml', 'index.html', 'docs/README.md', 'vite.config.ts']) {
    assert.deepEqual(allIds(path), [], `${path} must stay outside every build-graph stage for this fixture`)
    assert.deepEqual(scoped([path], everyOutputChanged), [], `${path} must not regenerate any stage`)
  }
  // 待辦正本:只有 backlog
  assert.deepEqual(scoped(['governance/backlog/items.json'], everyOutputChanged), ['backlog'])
  // 產品 .tsx:governance-metadata 重產後產出沒變 → control-plane 不跑;產出變了 → control-plane 照跑
  const productTsx = 'packages/design-system/src/components/Badge/badge.tsx'
  assert.deepEqual(scoped([productTsx], noOutputChanged), ['governance-metadata'])
  const inPlace = (paths, unstaged = []) => canCheckMetadataInPlace(affectedStages(graph, paths), paths, unstaged)
  assert.equal(inPlace([productTsx]), true)
  assert.equal(inPlace([productTsx, 'packages/design-system/src/components/DataTable/column-types.ts']), true)
  assert.equal(inPlace([productTsx], ['generated/governance/governance-counters.json']), false)
  assert.equal(inPlace([productTsx], [productTsx]), false)
  for (const path of ['docs/README.md', 'packages/design-system/src/components/Badge/badge.spec.md',
    'packages/design-system/src/.hidden/a.ts', 'packages/design-system/src/dist/fixture.ts',
    'generated/governance/governance-counters.json', 'scripts/data/governance-build-graph.json']) {
    assert.equal(inPlace([productTsx, path]), false, path)
  }
  assert.deepEqual(scoped([productTsx], everyOutputChanged), ['governance-metadata', 'control-plane'])
  // 治理 .md(canonical reference):直接命中的四個階段一定跑;provider-adapters 產出沒變時不牽動 plugin-aliases
  const canonicalReference = 'packages/design-system/ds-canonical/references/naming-conventions.md'
  assert.deepEqual(
    scoped([canonicalReference], noOutputChanged),
    ['provider-adapters', 'fork-template', 'governance-metadata', 'control-plane'],
  )
  assert.deepEqual(
    scoped([canonicalReference], everyOutputChanged),
    ['provider-adapters', 'plugin-aliases', 'fork-template', 'product-template-payload', 'governance-metadata', 'control-plane'],
  )
  // build graph 自己(全域輸入)→ 每個階段都跑,判定與產出有沒有變無關
  for (const globalInput of ['.husky/pre-commit', 'scripts/data/governance-build-graph.json', 'scripts/gates/static/governance-build-graph.mjs']) {
    assert.deepEqual(scoped([globalInput], noOutputChanged), graph.stages.map((stage) => stage.id))
  }
  // 只改某階段的一個產出(手改或沒提交的生成檔)→ 該階段一定重產
  for (const stage of graph.stages) {
    assert.equal(scoped([stage.outputs[0].replace(/\/$/, '')], noOutputChanged).includes(stage.id), true, `${stage.id} must regenerate when its own output changed`)
  }
  // 拓撲兩面:上游產出變了而下游宣告讀它 → 下游一定跑;同一對、上游產出沒變 → 下游略過(下游本身沒被直接改到時)
  let producerConsumerPairs = 0
  for (const producer of graph.stages) {
    for (const consumer of graph.stages) {
      if (consumer.id === producer.id) continue
      // 找一個上游產出底下、且下游宣告會讀的路徑(兩邊誰比較窄就取誰)
      let changedOutput = null
      for (const output of producer.outputs) {
        for (const source of consumer.sources) {
          if (changedOutput) break
          const overlap = pathMatches(output, source) ? output : pathMatches(source, output) ? source : null
          if (!overlap) continue
          const probe = overlap.endsWith('/') ? `${overlap}probe.json` : overlap
          if ((consumer.sourceExcludes || []).some((exclusion) => pathMatches(probe, exclusion))) continue
          changedOutput = probe
        }
      }
      if (!changedOutput) continue
      producerConsumerPairs += 1
      assert.equal(stageRunReason(consumer, { directStageIds: new Set(), changedOutputs: [changedOutput] }), 'upstream-output-changed', `${consumer.id} must regenerate after ${producer.id} changed ${changedOutput}`)
      assert.equal(stageRunReason(consumer, { directStageIds: new Set(), changedOutputs: [] }), 'skip', `${consumer.id} must not regenerate when ${producer.id} outputs are unchanged`)
      assert.equal(stageRunReason(consumer, { directStageIds: new Set([consumer.id]), changedOutputs: [] }), 'changed-input')
    }
  }
  assert.equal(producerConsumerPairs >= 5, true, `expected the real graph to contain producer/consumer pairs, found ${producerConsumerPairs}`)
  // runStage 沒回報變了哪些產出 → 停(不得把「沒量到」當成「沒變」)
  assert.throws(() => runChangeScopedStages(graph, [productTsx], () => undefined), /must report its changed outputs/)
}

// 暫存工作區只放 graph 宣告的輸入(2026-12-15;governance-build-graph.mjs#graphWorkspaceInputPaths)。gitignore 的檔在呼叫前就被
// git ls-files --exclude-standard 濾掉;這裡驗剩下的判定:宣告的來源留下,不在 graph 的檔、產出(交易另外照 before-image 播種)、
// node_modules 拿掉。兩面:每個階段宣告的來源檔(不是別段產出的)一定留下(少一個,該階段在工作區讀不到);不在 graph 的檔一定拿掉。
{
  const listed = [
    'packages/design-system/ds-canonical/references/naming-conventions.md',
    'packages/design-system/src/components/Badge/badge.tsx',
    'docs/figma-make-setup.md',
    'netlify.toml',
    '.claude/references/naming-conventions.md',
    'packages/governance/node_modules/fixture/index.js',
  ]
  assert.deepEqual(graphWorkspaceInputPaths(graph, listed), listed.slice(0, 2))
  const isOutput = (path) => graph.stages.some((stage) => stage.outputs.some((output) => pathMatches(path, output)))
  let checkedSources = 0
  for (const stage of graph.stages) {
    for (const source of stage.sources) {
      if (source.endsWith('/') || isOutput(source)) continue
      assert.deepEqual(graphWorkspaceInputPaths(graph, [source]), [source], `${stage.id} source ${source} must be copied into the staged workspace`)
      checkedSources += 1
    }
  }
  assert.equal(checkedSources >= graph.stages.length, true, `expected exact source files in the real graph, found ${checkedSources}`)
}

// 掃全 repo 的檢查讀的檔(scanResolvers,2026-12-15 規格核對必修):不是 sources,但要進暫存工作區。src/main.tsx 是 backlog 單一住處掃描會讀的程式檔、template/README.md 是 npm scope 佔位殘留掃描會讀的檔,
// 兩者都不在任何階段的 sources 裡 —— 少了這組宣告,工作區讀不到它們(backlog.mjs / sync-governance-counters.mjs 會丟錯)。
{
  const backlogStage = graph.stages.find((stage) => stage.id === 'backlog')
  const metadataStage = graph.stages.find((stage) => stage.id === 'governance-metadata')
  for (const [stage, path] of [[backlogStage, 'src/main.tsx'], [metadataStage, 'template/README.md']]) {
    assert.equal(graph.stages.some((candidate) => stageSourceMatches(candidate, path)), false, `${path} is expected to be a scan input, not a source`)
    assert.equal(stageScanMatches(stage, path), true, `${stage.id} must declare ${path} as a scan input`)
    assert.deepEqual(graphWorkspaceInputPaths(graph, [path]), [path], `${path} must be copied into the staged workspace`)
  }
  // 產出由交易播種,不經掃描判定進工作區:產出目錄底下的程式檔即使命中 backlog 判定也不列。
  const outputTree = graph.stages.flatMap((stage) => stage.outputs).find((output) => output.endsWith('/'))
  assert.equal(stageScanMatches(backlogStage, `${outputTree}scan-probe.mjs`), true)
  assert.deepEqual(graphWorkspaceInputPaths(graph, [`${outputTree}scan-probe.mjs`]), [])
  assert.deepEqual(graphWorkspaceInputPaths(graph, ['src/main.tsx', 'docs/figma-make-setup.md']), ['src/main.tsx'])
}

const release = graph.stages[0]
assert.deepEqual(release.outputs, [
  '.claude-plugin/marketplace.json',
  '.claude-plugin/plugin.json',
  'package-lock.json',
  'packages/governance/canonical/provider-lifecycle.json',
  'packages/governance/package.json',
  'packages/storybook-config/package.json',
  'template/ds-product-template/package.json',
])
for (const output of release.outputs) assert.equal(release.sources.includes(output), true, `version read/write surface is not guarded as source:${output}`)
for (const output of release.outputs) {
  const consumers = graph.stages.slice(1).filter((stage) => stage.sources.some((source) => source === output || (source.endsWith('/') && output.startsWith(source))))
  if (output.startsWith('packages/') || output.startsWith('template/')) assert.equal(consumers.length > 0, true, `version output lacks downstream stage:${output}`)
}

assert.throws(() => validateStageTopology([
  { id: 'consumer', sources: ['generated/a.json'], outputs: ['consumer/a.json'] },
  { id: 'producer', sources: ['canonical/a.json'], outputs: ['generated/a.json'] },
]), /must precede consumer/)
assert.throws(() => validateStageTopology([
  { id: 'same', sources: [], outputs: ['one.json'] },
  { id: 'same', sources: [], outputs: ['two.json'] },
]), /stage ids must be unique/)
assert.throws(() => validateStageTopology([
  { id: 'first', sources: [], outputs: ['generated/'] },
  { id: 'second', sources: [], outputs: ['generated/a.json'] },
]), /multiple producers/)
assert.throws(() => validateStageTopology([
  { id: 'self-cycle', sources: ['canonical/'], outputs: ['canonical/generated.json'], sourceOutputOverlaps: [] },
]), /source\/output overlap/)
assert.throws(() => validateStageTopology([
  { id: 'not-release', sources: ['one.json'], outputs: ['one.json'], sourceOutputOverlaps: ['one.json'] },
]), /may not declare source\/output overlap exceptions/)
assert.doesNotThrow(() => validateStageTopology([
  { id: 'release-version', sources: ['one.json'], outputs: ['one.json'], sourceOutputOverlaps: ['one.json'] },
]))
const derivedHarnessAuthorityPaths = [
  'infra/governance/providers/compatibility-matrix.json',
  'infra/governance/providers/harness-registry.json',
  'infra/governance/providers/harness-source-inventory.json',
]
assert.doesNotThrow(() => validateStageTopology([{
  id: 'harness-authority-bindings',
  sources: derivedHarnessAuthorityPaths,
  outputs: derivedHarnessAuthorityPaths,
  sourceOutputOverlaps: derivedHarnessAuthorityPaths,
}]))
assert.throws(() => validateStageTopology([{
  id: 'harness-authority-bindings',
  sources: [...derivedHarnessAuthorityPaths, 'infra/governance/providers/unreviewed.json'],
  outputs: [...derivedHarnessAuthorityPaths, 'infra/governance/providers/unreviewed.json'],
  sourceOutputOverlaps: [...derivedHarnessAuthorityPaths, 'infra/governance/providers/unreviewed.json'],
}]), /exact derived Harness authority projections/)
assert.throws(() => validateGovernanceInfrastructureClosure([
  { id: 'control-plane', sources: ['infra/governance/providers/'] },
], ['infra/governance/bin/new-governance-command.mjs']), /outside the canonical control-plane corpus/)
assert.deepEqual(productProviderOutputs({ canonical: instructionMaterializerAuthority, providers: [{
  id: 'future-nohook',
  instructionEntry: 'FUTURE.md',
  hookConfig: null,
  skillDirectory: '.future/skills',
  adapter: {
    generate: true,
    instructionView: { materializerId: 'markdown-relative-at-import-v1' },
    productInstructionSource: 'canonical/FUTURE.md',
    productManagedTrees: {
      launchers: {
        sourceRoot: 'canonical/launchers',
        destination: '.future/launchers',
        materializerId: 'closed-tree-copy-v1',
        transformPolicy: 'byte-exact',
      },
    },
    skillView: { directory: '.future/skills' },
  },
}] }), [
  'template/ds-product-template/.future/launchers/',
  'template/ds-product-template/.future/skills/',
  'template/ds-product-template/FUTURE.md',
], 'a future provider without native hooks must not invent a /null output')
assert.deepEqual(productProviderProjectionDeclarations({ canonical: instructionMaterializerAuthority, providers: [{
  id: 'future',
  instructionEntry: 'FUTURE.md',
  hookConfig: '.future/hooks.json',
  skillDirectory: '.future/skills',
  adapter: {
    generate: true,
    instructionView: { materializerId: 'markdown-relative-at-import-v1' },
    productInstructionSource: 'canonical/FUTURE.md',
    productManagedTrees: {
      rules: {
        sourceRoot: 'canonical/rules',
        destination: '.future/rules',
        materializerId: 'closed-tree-copy-v1',
        transformPolicy: 'byte-exact',
      },
    },
    skillView: { directory: '.future/skills' },
  },
}] }), [
  { path: 'template/ds-product-template/.future/hooks.json', kind: 'file', provider: 'future', surface: 'hookConfig' },
  { path: 'template/ds-product-template/.future/rules', kind: 'tree', provider: 'future', surface: 'productManagedTrees.rules' },
  { path: 'template/ds-product-template/.future/skills', kind: 'tree', provider: 'future', surface: 'skillDirectory' },
  { path: 'template/ds-product-template/FUTURE.md', kind: 'file', provider: 'future', surface: 'instructionEntry' },
], 'product provider outputs must derive from the same registry projection authority as repository outputs')
for (const [value, pattern] of [
  ['.future/rules', /must be an object/],
  [{ sourceRoot: '../escape', destination: '.future/rules', materializerId: 'closed-tree-copy-v1', transformPolicy: 'byte-exact' }, /unsafe segment/],
  [{ sourceRoot: 'canonical/rules', destination: '../escape', materializerId: 'closed-tree-copy-v1', transformPolicy: 'byte-exact' }, /unsafe segment/],
  [{ sourceRoot: 'canonical/rules', destination: '.future/rules', materializerId: 'unknown-v1', transformPolicy: 'byte-exact' }, /materializerId is unregistered/],
  [{ sourceRoot: 'canonical/rules', destination: '.future/rules', materializerId: 'closed-tree-copy-v1', transformPolicy: 'lossy' }, /transformPolicy is unsupported/],
  [{ sourceRoot: 'canonical/rules', destination: '.future/rules', materializerId: 'closed-tree-copy-v1', transformPolicy: 'byte-exact', extra: true }, /open or incomplete shape/],
]) {
  assert.throws(() => productProviderProjectionDeclarations({ canonical: instructionMaterializerAuthority, providers: [{
    id: 'future', instructionEntry: 'FUTURE.md', hookConfig: null, skillDirectory: '.future/skills',
    adapter: { generate: true, instructionView: { materializerId: 'markdown-relative-at-import-v1' }, productInstructionSource: 'canonical/FUTURE.md', productManagedTrees: { rules: value }, skillView: null },
  }] }), pattern)
}
const overlappingProductProjection = {
  canonical: instructionMaterializerAuthority,
  providers: [{
    id: 'future', instructionEntry: 'FUTURE.md', hookConfig: null, skillDirectory: '.future/skills',
    adapter: {
      generate: true, instructionView: { materializerId: 'markdown-relative-at-import-v1' },
      productInstructionSource: 'canonical/FUTURE.md', skillView: { directory: '.future/skills' },
      productManagedTrees: {
        home: { sourceRoot: 'canonical/future', destination: '.future', materializerId: 'closed-tree-copy-v1', transformPolicy: 'byte-exact' },
      },
    },
  }],
}
assert.throws(() => productProviderProjectionDeclarations(overlappingProductProjection), /projection paths overlap:product/)
const renamedTreeMaterializerProjection = structuredClone(overlappingProductProjection)
renamedTreeMaterializerProjection.canonical.materializers.treeViews['closed-tree-copy-v2'] =
  renamedTreeMaterializerProjection.canonical.materializers.treeViews['closed-tree-copy-v1']
delete renamedTreeMaterializerProjection.canonical.materializers.treeViews['closed-tree-copy-v1']
renamedTreeMaterializerProjection.providers[0].adapter.productManagedTrees.home.materializerId = 'closed-tree-copy-v2'
renamedTreeMaterializerProjection.providers[0].adapter.productManagedTrees.home.destination = '.future/runtime'
assert.equal(
  productProviderProjectionDeclarations(renamedTreeMaterializerProjection).some((declaration) => (
    declaration.path === 'template/ds-product-template/.future/runtime'
      && declaration.surface === 'productManagedTrees.home'
  )),
  true,
  'tree projection dispatch must follow the registered materializer key while enforcing its engine contract',
)
const duplicatedProductProjection = structuredClone(overlappingProductProjection)
duplicatedProductProjection.providers[0].adapter.productManagedTrees = {}
duplicatedProductProjection.providers.push({ ...structuredClone(duplicatedProductProjection.providers[0]), id: 'future-two' })
assert.throws(() => productProviderProjectionDeclarations(duplicatedProductProjection), /multiple owners:product:FUTURE\.md|multiple owners:product:template\/ds-product-template\/FUTURE\.md/)
assert.deepEqual(repositoryProviderProjectionDeclarations({ canonical: instructionMaterializerAuthority, providers: [{
  id: 'future-nohook',
  instructionEntry: 'FUTURE.md',
  adapter: {
    generate: true,
    instructionView: { materializerId: 'markdown-relative-at-import-v1' },
    repositoryInstructionSource: null,
    repositoryManagedTrees: { rules: '.future/rules' },
    skillView: { directory: '.future/skills' },
    hookView: { output: '.future/hooks.json' },
  },
}] }), [
  { path: '.future/hooks.json', kind: 'file', provider: 'future-nohook', surface: 'hookView.output' },
  { path: '.future/rules', kind: 'tree', provider: 'future-nohook', surface: 'repositoryManagedTrees.rules' },
  { path: '.future/skills', kind: 'tree', provider: 'future-nohook', surface: 'skillView.directory' },
  { path: 'FUTURE.md', kind: 'file', provider: 'future-nohook', surface: 'instructionEntry' },
], 'repository provider outputs must derive from the same registry projection authority as protected roots')
const sharedInstructionProvider = {
  canonical: {
    ...instructionMaterializerAuthority,
    productSharedInstructionSource: 'scripts/fork-role-sources/AGENTS.product.md',
  },
  providers: [{
    id: 'shared', instructionEntry: 'AGENTS.md', hookConfig: null, skillDirectory: '.agents/skills',
    adapter: {
      generate: true,
      instructionView: { materializerId: 'shared-instruction-v1' },
      repositoryInstructionSource: 'AGENTS.md',
      productInstructionSource: 'scripts/fork-role-sources/AGENTS.product.md',
      repositoryManagedTrees: {}, productManagedTrees: {}, skillView: null, hookView: null,
    },
  }],
}
assert.deepEqual(repositoryProviderProjectionDeclarations(sharedInstructionProvider), [], 'shared repository instruction must never become provider-owned output')
assert.deepEqual(productProviderProjectionDeclarations(sharedInstructionProvider), [], 'shared product instruction must remain common authority, not a provider retirement surface')
assert.deepEqual(productCommonProjectionDeclarations(sharedInstructionProvider), [
  { path: 'template/ds-product-template/AGENTS.md', kind: 'file', provider: 'common', surface: 'commonInstruction' },
], 'shared product instruction must resolve once as common authority')
const futureCommonMaterializer = structuredClone(sharedInstructionProvider)
futureCommonMaterializer.canonical.materializers.instructionViews['future-common-v1'] = {
  engine: 'shared-instruction-v1', ownershipPolicy: 'common-authority-consumer', supplementPolicy: 'forbidden',
}
futureCommonMaterializer.providers[0].adapter.instructionView.materializerId = 'future-common-v1'
assert.deepEqual(productProviderProjectionDeclarations(futureCommonMaterializer), [], 'common ownership semantics must not depend on one materializer id')
assert.deepEqual(productCommonProjectionDeclarations(futureCommonMaterializer), [
  { path: 'template/ds-product-template/AGENTS.md', kind: 'file', provider: 'common', surface: 'commonInstruction' },
])

for (const stage of graph.stages) {
  assert.equal(stage.sources.length > 0, true)
  assert.equal(stage.outputs.length > 0, true)
  assert.equal(stage.generate.length > 1, true)
  assert.equal(stage.check.length > 1, true)
}

// Every local ESM dependency needed to start a Node-backed stage must be a declared
// stage input. This catches clean-build bootstrap gaps that a populated working tree
// can conceal (for example, importing a generated output before its first generation).
for (const stage of graph.stages) for (const command of [stage.generate, stage.check]) {
  if (command[0] !== 'node') continue
  const bundle = buildSync({
    absWorkingDir: root,
    entryPoints: [command[1]],
    bundle: true,
    write: false,
    metafile: true,
    platform: 'node',
    format: 'esm',
    packages: 'external',
    logLevel: 'silent',
  })
  const undeclared = Object.keys(bundle.metafile.inputs).filter((path) => !stageSourceMatches(stage, path)).sort()
  assert.deepEqual(undeclared, [], `${stage.id} has undeclared local module dependencies for ${command.join(' ')}`)
}

const authorityTransactionTargets = [
  'out/created.txt',
  'out/deleted.txt',
  'out/dirty.txt',
  'out/link',
  'out/tree',
  'state/seed.json',
]
const authoritySeedTargets = ['state/seed.json']

function authorityFixtureInventory(repositoryRoot) {
  const records = []
  const visit = (absolute, path) => {
    const info = fs.lstatSync(absolute)
    const mode = (info.mode & 0o777).toString(8).padStart(3, '0')
    if (info.isSymbolicLink()) {
      records.push(`symlink:${path}:${mode}:${Buffer.from(fs.readlinkSync(absolute)).toString('base64')}`)
      return
    }
    if (info.isDirectory()) {
      records.push(`tree:${path}:${mode}`)
      for (const name of fs.readdirSync(absolute).sort()) visit(join(absolute, name), `${path}/${name}`)
      return
    }
    assert.equal(info.isFile(), true)
    records.push(`file:${path}:${mode}:${createHash('sha256').update(fs.readFileSync(absolute)).digest('hex')}`)
  }
  for (const name of fs.readdirSync(repositoryRoot).sort()) visit(join(repositoryRoot, name), name)
  return createHash('sha256').update(`${records.join('\n')}\n`).digest('hex')
}

function createAuthorityFixture(prefix) {
  const outer = fs.realpathSync(fs.mkdtempSync(join(tmpdir(), prefix)))
  const repositoryRoot = join(outer, 'repository')
  fs.mkdirSync(join(repositoryRoot, 'authority'), { recursive: true })
  fs.mkdirSync(join(repositoryRoot, 'out/tree'), { recursive: true })
  fs.mkdirSync(join(repositoryRoot, 'state'), { recursive: true })
  fs.writeFileSync(join(repositoryRoot, 'authority/source.txt'), 'canonical-source\n', { mode: 0o640 })
  fs.writeFileSync(join(repositoryRoot, 'out/dirty.txt'), 'preexisting-user-dirty-bytes\n', { mode: 0o601 })
  fs.writeFileSync(join(repositoryRoot, 'out/tree/stale.txt'), 'stale-generator-output\n', { mode: 0o604 })
  fs.chmodSync(join(repositoryRoot, 'out/tree'), 0o751)
  fs.writeFileSync(join(repositoryRoot, 'out/deleted.txt'), 'must-return-on-rollback\n', { mode: 0o620 })
  fs.symlinkSync('preexisting-broken-target', join(repositoryRoot, 'out/link'))
  fs.writeFileSync(join(repositoryRoot, 'state/seed.json'), '{"userDirty":true}\n', { mode: 0o600 })
  return { outer, repositoryRoot: fs.realpathSync(repositoryRoot) }
}

function authorityFingerprint(repositoryRoot) {
  return createHash('sha256').update(fs.readFileSync(join(repositoryRoot, 'authority/source.txt'))).digest('hex')
}

function writeAuthorityFixtureAfterImage(workspaceRoot) {
  const seed = JSON.parse(fs.readFileSync(join(workspaceRoot, 'state/seed.json'), 'utf8'))
  assert.equal(seed.userDirty, true, 'declared source/output overlap must seed its exact before-image')
  if (seed.source !== undefined) assert.equal(seed.source, authorityFingerprint(workspaceRoot))
  fs.mkdirSync(join(workspaceRoot, 'out/tree'), { recursive: true })
  fs.writeFileSync(join(workspaceRoot, 'out/dirty.txt'), 'deterministic-generated-bytes\n', { mode: 0o644 })
  fs.writeFileSync(join(workspaceRoot, 'out/created.txt'), 'created-by-generator\n', { mode: 0o640 })
  fs.writeFileSync(join(workspaceRoot, 'out/tree/current.txt'), 'complete-tree-after-image\n', { mode: 0o604 })
  fs.chmodSync(join(workspaceRoot, 'out/tree'), 0o750)
  fs.symlinkSync('../authority/source.txt', join(workspaceRoot, 'out/link'))
  fs.writeFileSync(
    join(workspaceRoot, 'state/seed.json'),
    `${JSON.stringify({ source: authorityFingerprint(workspaceRoot), userDirty: seed.userDirty }, null, 2)}\n`,
    { mode: 0o600 },
  )
}

function assertAuthorityFixtureAfterImage(repositoryRoot) {
  assert.equal(fs.readFileSync(join(repositoryRoot, 'out/dirty.txt'), 'utf8'), 'deterministic-generated-bytes\n')
  assert.equal(fs.readFileSync(join(repositoryRoot, 'out/created.txt'), 'utf8'), 'created-by-generator\n')
  assert.equal(fs.readFileSync(join(repositoryRoot, 'out/tree/current.txt'), 'utf8'), 'complete-tree-after-image\n')
  assert.equal(fs.existsSync(join(repositoryRoot, 'out/tree/stale.txt')), false)
  assert.equal(fs.existsSync(join(repositoryRoot, 'out/deleted.txt')), false)
  assert.equal(fs.readlinkSync(join(repositoryRoot, 'out/link')), '../authority/source.txt')
  assert.deepEqual(JSON.parse(fs.readFileSync(join(repositoryRoot, 'state/seed.json'), 'utf8')), {
    source: authorityFingerprint(repositoryRoot),
    userDirty: true,
  })
  assert.equal(fs.lstatSync(join(repositoryRoot, 'out/dirty.txt')).mode & 0o777, 0o644)
  assert.equal(fs.lstatSync(join(repositoryRoot, 'out/tree')).mode & 0o777, 0o750)
}

function authorityTransactionOptions(repositoryRoot, { failLive = false } = {}) {
  return {
    root: repositoryRoot,
    targetPaths: authorityTransactionTargets,
    seedTargetPaths: authoritySeedTargets,
    authorityFingerprint: () => authorityFingerprint(repositoryRoot),
    materializeWorkspace: ({ workspaceRoot }) => {
      fs.cpSync(repositoryRoot, workspaceRoot, {
        recursive: true,
        dereference: false,
        preserveTimestamps: false,
        verbatimSymlinks: true,
      })
    },
    generateWorkspace: ({ workspaceRoot }) => writeAuthorityFixtureAfterImage(workspaceRoot),
    verifyWorkspace: ({ workspaceRoot }) => assertAuthorityFixtureAfterImage(workspaceRoot),
    verifyLive: () => {
      assertAuthorityFixtureAfterImage(repositoryRoot)
      if (failLive) throw new Error('injected late live verification failure')
    },
  }
}

// A failure after every target has been published restores arbitrary dirty
// bytes, modes, symlinks, stale files, deleted files, and initial absence.
{
  const fixture = createAuthorityFixture('governance-graph-late-failure-')
  try {
    const before = authorityFixtureInventory(fixture.repositoryRoot)
    assert.throws(
      () => runAtomicAuthorityGenerationTransaction(authorityTransactionOptions(fixture.repositoryRoot, { failLive: true })),
      /injected late live verification failure/,
    )
    assert.equal(authorityFixtureInventory(fixture.repositoryRoot), before)
    assert.equal(fs.existsSync(join(fixture.repositoryRoot, AUTHORITY_GENERATION_JOURNAL)), false)
    assert.deepEqual(
      fs.readdirSync(fixture.outer).filter((name) => name.startsWith('.governance-build-graph-')),
      [],
    )
  } finally {
    fs.rmSync(fixture.outer, { recursive: true, force: true })
  }
}

// A successful run removes stale/tombstoned outputs, creates missing outputs,
// and a second run is byte/mode/symlink-identical.
{
  const fixture = createAuthorityFixture('governance-graph-idempotence-')
  try {
    const first = runAtomicAuthorityGenerationTransaction(authorityTransactionOptions(fixture.repositoryRoot))
    assert.equal(first.targetCount, authorityTransactionTargets.length)
    assertAuthorityFixtureAfterImage(fixture.repositoryRoot)
    const afterFirst = authorityFixtureInventory(fixture.repositoryRoot)
    const second = runAtomicAuthorityGenerationTransaction(authorityTransactionOptions(fixture.repositoryRoot))
    assert.equal(second.targetCount, authorityTransactionTargets.length)
    assert.equal(authorityFixtureInventory(fixture.repositoryRoot), afterFirst)
    assert.equal(fs.existsSync(join(fixture.repositoryRoot, AUTHORITY_GENERATION_JOURNAL)), false)
  } finally {
    fs.rmSync(fixture.outer, { recursive: true, force: true })
  }
}

// A process death leaves one durable content-bound journal. --check remains
// read-only; unknown post-crash user bytes block recovery; exact restoration
// then recovers the complete before-image.
{
  const fixture = createAuthorityFixture('governance-graph-crash-recovery-')
  try {
    const before = authorityFixtureInventory(fixture.repositoryRoot)
    const crashed = spawnSync(process.execPath, [
      'scripts/tests/test-governance-build-graph-transaction.mjs',
      '--crash-probe',
      fixture.repositoryRoot,
    ], {
      cwd: root,
      encoding: 'utf8',
      timeout: 30_000,
    })
    assert.equal(crashed.status, 86, crashed.stderr || crashed.stdout)
    assert.equal(fs.existsSync(join(fixture.repositoryRoot, AUTHORITY_GENERATION_JOURNAL)), true)
    const crashState = authorityFixtureInventory(fixture.repositoryRoot)
    assert.throws(
      () => assertAuthorityGenerationIdle({ root: fixture.repositoryRoot }),
      /--check is read-only and will not recover/,
    )
    assert.equal(authorityFixtureInventory(fixture.repositoryRoot), crashState)

    const dirtyPath = join(fixture.repositoryRoot, 'out/dirty.txt')
    const dirtyBeforeUnknown = fs.readFileSync(dirtyPath)
    const dirtyModeBeforeUnknown = fs.lstatSync(dirtyPath).mode & 0o777
    fs.writeFileSync(dirtyPath, 'post-crash-unknown-user-bytes\n')
    const unknownState = authorityFixtureInventory(fixture.repositoryRoot)
    assert.throws(
      () => recoverInterruptedAuthorityGeneration({
        root: fixture.repositoryRoot,
        targetPaths: authorityTransactionTargets,
      }),
      /unknown post-journal content:out\/dirty\.txt/,
    )
    assert.equal(authorityFixtureInventory(fixture.repositoryRoot), unknownState)
    fs.writeFileSync(dirtyPath, dirtyBeforeUnknown)
    fs.chmodSync(dirtyPath, dirtyModeBeforeUnknown)

    const recovered = recoverInterruptedAuthorityGeneration({
      root: fixture.repositoryRoot,
      targetPaths: authorityTransactionTargets,
    })
    assert.equal(recovered.recovered, true)
    assert.equal(recovered.targetCount, authorityTransactionTargets.length)
    assert.equal(authorityFixtureInventory(fixture.repositoryRoot), before)
    assert.equal(fs.existsSync(join(fixture.repositoryRoot, AUTHORITY_GENERATION_JOURNAL)), false)
  } finally {
    fs.rmSync(fixture.outer, { recursive: true, force: true })
  }
}

console.log('✓ one machine-readable graph closes release-version, provider, plugin aliases, fork/template, metadata, and control-plane inputs/outputs')
