#!/usr/bin/env node
// @implements AGENTS.md#本專案 AI 治理核心 「owner/output/non-authority 邊界由 `infra/governance/protected-root-classification.json` 封閉,新路徑未分類即失敗」
import { createHash } from 'node:crypto'
import {
  copyFileSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readlinkSync,
  readdirSync,
  realpathSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { spawnSync } from 'node:child_process'
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import Ajv2020 from 'ajv/dist/2020.js'
import { assertNoSymlinkPath, canonicalRepositoryRoot } from '../../refresh-fork-launchers.mjs'
import {
  loadAndValidateProtectedRootClassification,
  matchablePath,
  pathMatches as protectedPathMatches,
} from '../../lib/governance-protected-roots.mjs'
import { resolvePluginAliasPlan } from '../../lib/plugin-alias-contract.mjs'
import {
  productCommonProjectionDeclarations,
  productProviderManagedTreeDeclarations,
  productProviderProjectionDeclarations,
  providerProjectionLocalStateRoots,
  repositoryProviderProjectionDeclarations,
} from '../../lib/provider-projection-contract.mjs'
import {
  relativeRuntimeImports,
  runtimeDependencyCandidates,
} from '../../lib/runtime-dependency-closure.mjs'
import {
  assertClosedGitLocalConfiguration,
  materializeClosedHookToolProfile,
  runClosedGit,
} from '../../lib/closed-tool-execution.mjs'
import { compareUtf8Bytes } from '../../lib/provider-lifecycle.mjs'
import {
  assertAuthorityGenerationIdle,
  recoverInterruptedAuthorityGeneration,
  runAtomicAuthorityGenerationTransaction,
  snapshotAuthorityTarget,
} from '../../lib/canonical-sync-transaction.mjs'
import { isDirectRun } from '../../lib/direct-run.mjs'
import { splitNulPaths } from '../../lib/git-nul-paths.mjs'
import { backlogContentScanned } from '../../generators/backlog.mjs'
import { scopeLeftoverScanned } from '../../lib/governance-count-drift.mjs'

const ROOT = canonicalRepositoryRoot(join(dirname(fileURLToPath(import.meta.url)), '../../..'))
const GOVERNANCE_RUNTIME_PREFIX = 'infra/governance/runtime/'
const GOVERNANCE_RUNTIME_IGNORE_POLICY = `${GOVERNANCE_RUNTIME_PREFIX}.gitignore`
const PROTECTED_ROOT_INVENTORY = 'infra/governance/protected-root-classification.json'
const PROTECTED_ROOT_SCHEMA = 'infra/governance/schemas/protected-root-classification.schema.json'
const GLOBAL_INPUTS = [
  '.husky/commit-msg',
  '.husky/pre-commit',
  '.husky/pre-push',
  'scripts/data/governance-build-graph.json',
  'scripts/gates/static/governance-build-graph.mjs',
  'scripts/schemas/governance-build-graph.schema.json',
  'scripts/tests/gates/static/test-governance-build-graph.mjs',
]
export const FORK_TEMPLATE_REQUIRED_EXACT_SOURCES = Object.freeze([
  'AGENTS.md',
  'CLAUDE.md',
  'infra/governance/consumer-upgrade-protocol.json',
  'infra/governance/inventory/managed-repos.json',
  'infra/governance/lib/consumer-upgrade-protocol.mjs',
  'infra/governance/lib/managed-repository-ownership.mjs',
  'infra/governance/providers/certifications.json',
  'infra/governance/providers/compatibility-matrix.json',
  'infra/governance/providers/provider-cli-toolchain.json',
  'infra/governance/providers/provider-cli-toolchain.package-lock.json',
  'infra/governance/schemas/consumer-upgrade-protocol.schema.json',
  'infra/governance/schemas/content-debt-baseline.schema.json',
  'infra/governance/schemas/issuer-registry.schema.json',
  'infra/governance/schemas/managed-repos.schema.json',
  'infra/governance/schemas/provider-cli-toolchain.schema.json',
  'infra/governance/schemas/visual-baseline-review-policy.schema.json',
  'infra/governance/trust/issuers.json',
  'infra/governance/visual-baseline-review-policy.json',
  'packages/design-system/package.json',
  'packages/design-system/src/tokens/utility-registry.json',
  'packages/design-system/src/tokens/utility-registry.schema.json',
  'packages/governance/canonical/provider-lifecycle.json',
  'packages/governance/canonical/schemas/provider-lifecycle.schema.json',
  'packages/governance/src/canonical-order.mjs',
  'packages/governance/src/closed-tool-execution.mjs',
  'packages/governance/src/provider-hook-normalization.mjs',
  'packages/governance/src/provider-review-binding.mjs',
  'packages/storybook-config/package.json',
  'template/ds-product-template/.npmrc',
  'template/ds-product-template/package.json',
  'scripts/lib/closed-tool-execution.mjs',
].sort())
export const FORK_TEMPLATE_FORBIDDEN_EAGER_SOURCES = Object.freeze([
  'infra/governance/lib/common.mjs',
  'infra/governance/lib/harness-registry.mjs',
  'infra/governance/lib/harness-source-inventory.mjs',
  'infra/governance/lib/provider-compatibility.mjs',
].sort())
export const DEEP_AUDIT_RUBRIC_SELF_GUARD = Object.freeze([
  'scripts/data/governance-build-graph.json',
  'scripts/schemas/governance-build-graph.schema.json',
  'packages/governance/canonical/manifest.json',
  'packages/governance/canonical/schemas/manifest.schema.json',
])
const RUNTIME_MODULE = /\.(?:cjs|js|mjs)$/
const packageScriptSnapshots = new Map()

function repositoryPath(value, label) {
  if (typeof value !== 'string' || !value || value.includes('\0') || value.includes('\\') || isAbsolute(value)) throw new Error(`${label} must be a repository-relative POSIX path`)
  const trimmed = value.endsWith('/') ? value.slice(0, -1) : value
  if (!trimmed || trimmed.split('/').some((part) => !part || part === '.' || part === '..')) throw new Error(`${label} contains an unsafe segment:${value}`)
  return value
}

function readJsonRegularAt(root, path, label) {
  assertNoSymlinkPath(root, path, label, { allowMissing: false })
  const before = lstatSync(path, { bigint: true })
  if (!before.isFile() || before.isSymbolicLink() || before.nlink !== 1n) throw new Error(`${label} must be one regular file`)
  const bytes = readFileSync(path, 'utf8')
  const after = lstatSync(path, { bigint: true })
  if (
    before.dev !== after.dev
      || before.ino !== after.ino
      || before.mode !== after.mode
      || before.nlink !== after.nlink
      || before.size !== after.size
      || before.mtimeNs !== after.mtimeNs
      || before.ctimeNs !== after.ctimeNs
  ) throw new Error(`${label} changed while it was read`)
  return JSON.parse(bytes)
}

function packageScriptsAt(root) {
  const packagePath = join(root, 'package.json')
  const document = readJsonRegularAt(root, packagePath, 'governance build graph npm script registry')
  if (!document.scripts || typeof document.scripts !== 'object' || Array.isArray(document.scripts)) {
    throw new Error('governance build graph npm script registry is missing')
  }
  const serialized = JSON.stringify(document.scripts)
  const cached = packageScriptSnapshots.get(root)
  if (cached && cached.serialized !== serialized) {
    throw new Error('governance build graph npm script registry changed after runtime closure validation')
  }
  if (cached) return cached.scripts
  const snapshot = Object.freeze({ scripts: Object.freeze({ ...document.scripts }), serialized })
  packageScriptSnapshots.set(root, snapshot)
  return snapshot.scripts
}

function relativeFrom(root, baseFile, pointer) {
  const absolute = resolve(dirname(baseFile), pointer)
  const rel = relative(root, absolute).split(sep).join('/')
  repositoryPath(rel, `resolved pointer ${pointer}`)
  return rel
}

function sourceDeclaration(root, path, label) {
  repositoryPath(path, label)
  const trimmed = path.endsWith('/') ? path.slice(0, -1) : path
  const absolute = join(root, trimmed)
  assertNoSymlinkPath(root, absolute, label, { allowMissing: false })
  const info = lstatSync(absolute)
  if (info.isDirectory()) return `${trimmed}/`
  if (info.isFile()) return trimmed
  throw new Error(`${label} must be a regular file or directory`)
}

const directoryDeclaration = (path, label) => {
  const trimmed = repositoryPath(path, label).replace(/\/$/, '')
  return `${trimmed}/`
}

function providerContractSources(root, providersPath, providers) {
  const sources = [
    relative(root, providersPath).split(sep).join('/'),
    relativeFrom(root, providersPath, providers.$schema),
    ...Object.values(providers.canonical.roots),
    providers.canonical.hookRegistrations,
    providers.canonical.skillSemantics,
  ]
  if (providers.canonical.productSharedInstructionSource) sources.push(providers.canonical.productSharedInstructionSource)
  for (const provider of providers.providers) {
    if (provider.adapter.repositoryInstructionSource) sources.push(provider.adapter.repositoryInstructionSource)
    if (provider.adapter.productInstructionSource) sources.push(provider.adapter.productInstructionSource)
    if (provider.adapter.hookView?.settingsTemplate) sources.push(provider.adapter.hookView.settingsTemplate)
    if (provider.runtime?.transcript?.fixture) sources.push(provider.runtime.transcript.fixture)
    if (provider.runtime?.memorySyncScript) sources.push(provider.runtime.memorySyncScript)
  }
  const productTreeSources = new Set(productProviderManagedTreeDeclarations(providers).map((tree) => tree.sourceRoot))
  sources.push(...productTreeSources)
  return sources.map((path) => {
    const declaration = sourceDeclaration(root, path, `provider contract source ${path}`)
    if (productTreeSources.has(path) && !declaration.endsWith('/')) throw new Error(`product managed tree source must be a real directory:${path}`)
    return declaration
  })
}

function governanceManifestResolution(root, manifestPath, manifest) {
  const sources = [relative(root, manifestPath).split(sep).join('/'), relativeFrom(root, manifestPath, manifest.$schema)]
  const sourceExcludes = []
  for (const pointer of Object.values(manifest.registries || {})) sources.push(relativeFrom(root, manifestPath, pointer))
  for (const pointer of Object.values(manifest.artifactSchemas || {})) sources.push(relativeFrom(root, manifestPath, pointer))
  for (const source of manifest.sources || []) {
    const declaration = sourceDeclaration(root, source.path, `governance manifest source ${source.id}`)
    sources.push(declaration)
    for (const exclusion of source.excludes || []) {
      repositoryPath(exclusion, `governance manifest source ${source.id} exclusion`)
      if (!exclusion.endsWith('/') || !declaration.endsWith('/') || exclusion === declaration || !pathMatches(exclusion, declaration)) {
        throw new Error(`governance manifest source exclusion is outside its directory source:${source.id}:${exclusion}`)
      }
      sourceExcludes.push(exclusion)
    }
  }
  for (const contract of manifest.skillParityContracts || []) if (contract.projection?.module) sources.push(contract.projection.module)
  return { sources, sourceExcludes }
}

function rootProviderOutputs(providers) {
  // Coverage/runtime are neutral generated artifacts. Marketplace plugin transport is a
  // registry-owned compatibility projection: its path remains managed after provider retirement
  // so deletion of stale bytes participates in pre-commit staging.
  const outputs = [
    providers.canonical.compatibilityProjections.marketplacePluginTransport.hookOutput,
    'generated/governance/provider-hook-coverage.json',
    'generated/governance/provider-runtime-validator.mjs',
  ]
  for (const declaration of repositoryProviderProjectionDeclarations(providers)) {
    outputs.push(declaration.kind === 'tree'
      ? directoryDeclaration(declaration.path, `${declaration.provider} ${declaration.surface} output`)
      : declaration.path)
  }
  return outputs
}

export function productProviderOutputs(providers) {
  return [...productCommonProjectionDeclarations(providers), ...productProviderProjectionDeclarations(providers)].map((declaration) => (
    declaration.kind === 'tree'
      ? directoryDeclaration(declaration.path, `${declaration.provider} ${declaration.surface} product output`)
      : declaration.path
  ))
}

function productProviderLocalStateResolution(providers) {
  return {
    sources: [],
    sourceExcludes: providerProjectionLocalStateRoots(providers, 'product')
      .map((path) => directoryDeclaration(path, 'product provider-local source exclusion')),
  }
}

function governanceInfrastructureFiles(root = ROOT) {
  const files = []
  const infrastructureRoot = join(root, 'infra/governance')
  const visit = (directory) => {
    for (const entry of readdirSync(directory, { withFileTypes: true }).sort((left, right) => compareUtf8Bytes(left.name, right.name))) {
      const absolute = join(directory, entry.name)
      const repoPath = relative(root, absolute).split(sep).join('/')
      if (repoPath.startsWith(GOVERNANCE_RUNTIME_PREFIX) && repoPath !== GOVERNANCE_RUNTIME_IGNORE_POLICY) continue
      if (entry.isSymbolicLink()) throw new Error(`governance infrastructure corpus crosses a symbolic link:${repoPath}`)
      if (entry.isDirectory()) visit(absolute)
      else if (entry.isFile()) files.push(repoPath)
      else throw new Error(`governance infrastructure corpus contains an unsupported entry:${repoPath}`)
    }
  }
  visit(infrastructureRoot)
  return files
}

export function validateGovernanceInfrastructureClosure(stages, files = governanceInfrastructureFiles()) {
  const controlPlane = stages.find((stage) => stage.id === 'control-plane')
  if (!controlPlane) throw new Error('governance build graph is missing the control-plane stage')
  const unmanaged = files
    .filter((path) => !path.startsWith(GOVERNANCE_RUNTIME_PREFIX) || path === GOVERNANCE_RUNTIME_IGNORE_POLICY)
    .filter((path) => !stageSourceMatches(controlPlane, path))
    .sort()
  if (unmanaged.length) {
    throw new Error(`governance infrastructure files are outside the canonical control-plane corpus:\n${unmanaged.map((path) => `  - ${path}`).join('\n')}`)
  }
}

// 同一份 schema 文字只編譯一次(一次 pre-commit 載入 graph 三次、每次三份 schema);每次載入仍對當下讀到的文件跑驗證。
const compiledSchemaValidators = new Map()
function validateJsonDocument(document, schema, label) {
  const schemaText = JSON.stringify(schema)
  let validate = compiledSchemaValidators.get(schemaText)
  if (!validate) {
    validate = new Ajv2020({ allErrors: true, strict: true }).compile(schema)
    compiledSchemaValidators.set(schemaText, validate)
  }
  if (!validate(document)) throw new Error(`${label} schema failure:${(validate.errors || []).map((item) => `${item.instancePath || '/'} ${item.message}`).join('; ')}`)
}

function buildGraphPaths(root) {
  return {
    graphPath: join(root, 'scripts/data/governance-build-graph.json'),
    graphSchemaPath: join(root, 'scripts/schemas/governance-build-graph.schema.json'),
    providersPath: join(root, 'packages/governance/canonical/providers.json'),
    manifestPath: join(root, 'packages/governance/canonical/manifest.json'),
  }
}

function loadBuildGraphDocuments(root) {
  const paths = buildGraphPaths(root)
  const graphSchema = readJsonRegularAt(root, paths.graphSchemaPath, 'governance build graph schema')
  const graph = readJsonRegularAt(root, paths.graphPath, 'governance build graph')
  validateJsonDocument(graph, graphSchema, 'governance build graph')
  const providers = readJsonRegularAt(root, paths.providersPath, 'provider registry')
  const providersSchemaPath = resolve(dirname(paths.providersPath), providers.$schema)
  const providersSchema = readJsonRegularAt(root, providersSchemaPath, 'provider registry schema')
  validateJsonDocument(providers, providersSchema, 'provider registry')
  const manifest = readJsonRegularAt(root, paths.manifestPath, 'governance canonical manifest')
  const manifestSchemaPath = resolve(dirname(paths.manifestPath), manifest.$schema)
  const manifestSchema = readJsonRegularAt(root, manifestSchemaPath, 'governance canonical manifest schema')
  validateJsonDocument(manifest, manifestSchema, 'governance canonical manifest')
  return { ...paths, graph, providers, providersSchema, manifest }
}

// 掃描輸入(stage.scanResolvers,2026-12-15):掃全 repo 的檢查(backlog 的單一住處掃描、npm scope 佔位殘留掃描)讀哪些檔,
// 由那支檢查自己的判定決定;階段用 scanResolvers 指名該判定。它們不是 sources:sources 必須是 protected-root 分類的
// canonical-source(validateGraphDeclarationClosure),而被掃的是產品原始碼、根設定檔、非權威的 .claude/logs 等 ——
// 被檢查的對象,不是治理正本。宣告的效果只有一個:materializeGraphWorkspace 把判定命中的檔(git 沒忽略、不是產出)放進暫存
// 工作區,該階段在工作區跑的檢查讀得到它們,與 live 同判定。判定只在建工作區時套用在它已經列出的檔上,不在每次載入 graph 時
// 重列 repo(載入時解析曾讓 build-graph 測試每次載入多跑兩次 git ls-files,968 次共 58 秒)。它們不觸發 pre-commit 重產
// (affectedStages 只看 sources 與 outputs;掃描輸入的改動交給 CI 的全套 --check)。產出不列:交易照 before-image 把每個產出播種進工作區。
export const GRAPH_SCAN_PREDICATES = Object.freeze({
  'backlog-content-scan': backlogContentScanned,
  'scope-leftover-scan': scopeLeftoverScanned,
})

export function stageScanMatches(stage, path) {
  return (stage.scanResolvers || []).some((name) => GRAPH_SCAN_PREDICATES[name](path))
}

function resolveGraphStages({ root, graph, providers, providersPath, manifest, manifestPath }) {
  const sourceResolvers = {
    'provider-contract': () => ({ sources: providerContractSources(root, providersPath, providers), sourceExcludes: [] }),
    'governance-manifest': () => governanceManifestResolution(root, manifestPath, manifest),
    'product-provider-local-state': () => productProviderLocalStateResolution(providers),
    // The control-plane inspector validates the materialized repository
    // provider surfaces before generating its snapshot. They remain outputs of
    // provider-adapters (and are therefore excluded from canonical source
    // fingerprints), but they are also explicit upstream inputs to the
    // control-plane stage.
    'root-provider-views': () => ({
      sources: [
        ...(graph.stages.find((stage) => stage.id === 'provider-adapters')?.outputs ?? []),
        ...rootProviderOutputs(providers),
      ],
      sourceExcludes: [],
    }),
  }
  const outputResolvers = {
    'root-provider-views': () => rootProviderOutputs(providers),
    'product-provider-views': () => productProviderOutputs(providers),
    'plugin-alias-views': () => resolvePluginAliasPlan(root, { providersDocument: providers }).aliases,
  }
  return graph.stages.map((stage) => {
    const resolvedSources = stage.sourceResolvers.map((name) => sourceResolvers[name]())
    const sources = [...stage.sources, ...GLOBAL_INPUTS, ...resolvedSources.flatMap(resolution => resolution.sources)]
    const outputs = [...stage.outputs, ...stage.outputResolvers.flatMap((name) => outputResolvers[name]())]
    const sourceExcludes = [...stage.sourceExcludes, ...resolvedSources.flatMap(resolution => resolution.sourceExcludes)]
    for (const [kind, paths] of [['source', sources], ['source exclusion', sourceExcludes], ['output', outputs]]) for (const path of paths) repositoryPath(path, `${stage.id} ${kind}`)
    const normalizedSources = [...new Set(sources)].sort()
    for (const exclusion of sourceExcludes) {
      if (!normalizedSources.some((source) => source.endsWith('/') && pathMatches(exclusion, source))) {
        throw new Error(`${stage.id} source exclusion is not nested under a declared source tree:${exclusion}`)
      }
    }
    return { ...stage, sources: normalizedSources, sourceExcludes: [...new Set(sourceExcludes)].sort(), outputs: [...new Set(outputs)].sort() }
  })
}

export function missingForkTemplateExactSources(stages) {
  const stage = stages.find((candidate) => candidate.id === 'fork-template')
  if (!stage) return [...FORK_TEMPLATE_REQUIRED_EXACT_SOURCES]
  const sources = new Set(stage.sources)
  return FORK_TEMPLATE_REQUIRED_EXACT_SOURCES.filter((path) => !sources.has(path)).sort()
}

export function validateForkTemplateRuntimeBoundary(stages) {
  const stage = stages.find((candidate) => candidate.id === 'fork-template')
  if (!stage) throw new Error('governance build graph is missing the fork-template stage')
  const missing = missingForkTemplateExactSources(stages)
  if (missing.length) throw new Error(`fork-template exact runtime input closure is missing:${missing.join(',')}`)
  const forbidden = FORK_TEMPLATE_FORBIDDEN_EAGER_SOURCES.filter((path) => stage.sources.includes(path))
  if (forbidden.length) throw new Error(`fork-template imports eager authority/Harness sources:${forbidden.join(',')}`)
  const generated = stage.sources.filter((path) => (
    path.startsWith('generated/')
    || path.startsWith('governance/generated/')
    || path.startsWith('packages/design-system/ds-canonical/fork/')
    || path.startsWith('template/ds-product-template/governance/')
  )).sort()
  if (generated.length) throw new Error(`fork-template consumes generated views as runtime sources:${generated.join(',')}`)
  return { missing, forbidden, generated }
}

function commandRuntimeEntrypoint(stage, command, packageScripts) {
  if (command[0] === 'node') {
    return {
      entrypoint: repositoryPath(command[1], `${stage.id} command runtime entrypoint`),
      npmBacked: false,
    }
  }
  if (command[0] !== 'npm') throw new Error(`${stage.id} build command must use node or a closed npm script`)
  const runIndex = command.indexOf('run')
  if (runIndex < 1) throw new Error(`${stage.id} npm build command must use npm run`)
  const names = command.slice(runIndex + 1).filter((token) => !token.startsWith('-'))
  if (names.length !== 1) throw new Error(`${stage.id} npm build command must resolve one exact script`)
  const scriptName = names[0]
  const body = packageScripts?.[scriptName]
  if (typeof body !== 'string' || !body.trim()) throw new Error(`${stage.id} npm runtime script is missing:${scriptName}`)
  if (/[\n\r\0]|(?:&&|\|\||[;<>`]|\$\()/.test(body)) throw new Error(`${stage.id} npm runtime script contains shell control syntax:${scriptName}`)
  const tokens = body.trim().split(/\s+/)
  if (tokens[0] !== 'node' || tokens.length < 2) throw new Error(`${stage.id} npm runtime script must use one committed Node entrypoint:${scriptName}`)
  return {
    entrypoint: repositoryPath(tokens[1], `${stage.id} npm script runtime entrypoint`),
    npmBacked: true,
  }
}

export function validateLiteralNodeSubprocessEntrypoints({
  source,
  importer,
  declaredRuntimeEntrypoints,
}) {
  if (typeof source !== 'string') throw new Error(`${importer} subprocess source must be text`)
  const runInvocations = [...source.matchAll(/\brun\s*\(/g)].filter((match) => {
    const prefix = source.slice(Math.max(0, match.index - 32), match.index)
    return !/function\s+$/.test(prefix)
  })
  const literalCalls = [...source.matchAll(/\brun\s*\(\s*\[\s*(['"])node\1\s*,\s*(['"])([A-Za-z0-9_.@/-]+)\2/g)]
  if (!/spawnSync\s*\(\s*command\[0\]/.test(source) || runInvocations.length !== literalCalls.length) {
    throw new Error(`${importer} npm-backed subprocess closure contains a non-literal or unsupported run invocation`)
  }
  const discovered = [...new Set(literalCalls.map((match) => repositoryPath(match[3], `${importer} literal Node subprocess`)))].sort()
  if (!discovered.length) throw new Error(`${importer} npm-backed subprocess closure has no literal Node subprocess roots`)
  const declared = new Set(declaredRuntimeEntrypoints)
  const missing = discovered.filter((path) => !declared.has(path))
  if (missing.length) throw new Error(`${importer} literal Node subprocess roots are absent from runtimeEntrypoints:${missing.join(',')}`)
  return discovered
}

function resolveStageRuntimeClosure(root, stage, packageScripts) {
  const roots = [...stage.runtimeEntrypoints]
  if (JSON.stringify(roots) !== JSON.stringify([...roots].sort())) throw new Error(`${stage.id} runtimeEntrypoints must be sorted`)
  const declared = new Set(roots)
  const commandEntrypoints = []
  for (const command of [stage.generate, stage.check]) {
    const resolvedCommand = commandRuntimeEntrypoint(stage, command, packageScripts)
    const { entrypoint } = resolvedCommand
    if (!declared.has(entrypoint)) throw new Error(`${stage.id} runtimeEntrypoints omits its build command entrypoint:${entrypoint}`)
    commandEntrypoints.push(resolvedCommand)
  }
  const npmRoots = [...new Set(commandEntrypoints.filter((entry) => entry.npmBacked).map((entry) => entry.entrypoint))]
  const subprocessRoots = []
  for (const importer of npmRoots) {
    const absolute = join(root, importer)
    assertNoSymlinkPath(root, absolute, `${stage.id} npm-backed runtime wrapper`, { allowMissing: false })
    subprocessRoots.push(...validateLiteralNodeSubprocessEntrypoints({
      source: readFileSync(absolute, 'utf8'),
      importer,
      declaredRuntimeEntrypoints: roots,
    }))
  }
  const requiredRoots = [...new Set([
    ...commandEntrypoints.map((entry) => entry.entrypoint),
    ...subprocessRoots,
  ])].sort()
  if (JSON.stringify(roots) !== JSON.stringify(requiredRoots)) {
    const stale = roots.filter((path) => !requiredRoots.includes(path))
    throw new Error(`${stage.id} runtimeEntrypoints contains stale or unbound roots:${stale.join(',')}`)
  }
  const queue = [...roots]
  const scanned = new Set()
  const edges = []
  while (queue.length) {
    const importer = queue.shift()
    if (scanned.has(importer)) continue
    if (!stageSourceMatches(stage, importer)) throw new Error(`${stage.id} runtime entrypoint is outside its declared sources:${importer}`)
    const absolute = join(root, importer)
    assertNoSymlinkPath(root, absolute, `${stage.id} runtime module`, { allowMissing: false })
    const info = lstatSync(absolute)
    if (!info.isFile() || info.isSymbolicLink()) throw new Error(`${stage.id} runtime module must be a regular no-symlink file:${importer}`)
    const source = readFileSync(absolute, 'utf8')
    scanned.add(importer)
    for (const dependency of relativeRuntimeImports(source)) {
      const resolution = runtimeDependencyCandidates(importer, dependency)
      const resolved = resolution.candidates.find((candidate) => {
        const candidatePath = join(root, candidate)
        return existsSync(candidatePath) && lstatSync(candidatePath).isFile()
      }) || null
      if (!resolved) throw new Error(`${stage.id} runtime dependency is missing:${importer} -> ${dependency.specifier} (${resolution.target})`)
      if (!stageSourceMatches(stage, resolved)) throw new Error(`${stage.id} runtime dependency is outside its declared sources:${importer} -> ${resolved}`)
      edges.push({ importer, specifier: dependency.specifier, resolved })
      if (RUNTIME_MODULE.test(resolved) && !scanned.has(resolved)) queue.push(resolved)
    }
  }
  return {
    stageId: stage.id,
    runtimeModules: [...scanned].sort(),
    edges: edges.sort((left, right) => compareUtf8Bytes(
      `${left.importer}:${left.specifier}`,
      `${right.importer}:${right.specifier}`,
    )),
  }
}

export function validateRuntimeEntrypointClosure(stages, { repoRoot = ROOT } = {}) {
  const root = canonicalRepositoryRoot(resolve(repoRoot))
  const requiresPackageScripts = stages.some((stage) => [stage.generate, stage.check].some((command) => command[0] === 'npm'))
  let packageScripts = null
  if (requiresPackageScripts) {
    packageScripts = packageScriptsAt(root)
  }
  return stages.map((stage) => resolveStageRuntimeClosure(root, stage, packageScripts))
}

export function validateRuntimeEntrypointExactSources(stages) {
  const missing = []
  for (const stage of stages) {
    const exactSources = new Set(stage.sources.filter((source) => !source.endsWith('/')))
    for (const entrypoint of stage.runtimeEntrypoints) {
      if (!exactSources.has(entrypoint)) missing.push(`${stage.id}:${entrypoint}`)
    }
  }
  if (missing.length) {
    throw new Error(`governance runtime entrypoints lack exact source ownership:${missing.sort().join(',')}`)
  }
  return true
}

export function validateDeepAuditScopes(stages) {
  const invalid = stages.filter((stage) => !['none', 'deep-audit-rubric'].includes(stage.auditScope))
  if (invalid.length) throw new Error(`governance build graph has invalid auditScope:${invalid.map((stage) => stage.id).join(',')}`)
  const rubricStages = stages.filter((stage) => stage.auditScope === 'deep-audit-rubric')
  if (rubricStages.length !== 1) throw new Error(`governance build graph must declare exactly one deep-audit-rubric stage; found=${rubricStages.length}`)
  return rubricStages[0]
}

export function resolveDeepAuditRubricPaths({ repoRoot = ROOT, inventory } = {}) {
  const root = resolve(repoRoot)
  if (!Array.isArray(inventory) || inventory.length === 0) throw new Error('deep-audit rubric resolution requires a non-empty frozen inventory')
  const documents = loadBuildGraphDocuments(root)
  const stages = resolveGraphStages({ root, ...documents })
  const rubricStage = validateDeepAuditScopes(stages)
  validateStageTopology(stages)
  const matched = inventory
    .filter((row) => row && typeof row.path === 'string' && stageSourceMatches(rubricStage, row.path))
  if (new Set(matched.map((row) => row.path)).size !== matched.length) {
    throw new Error('deep-audit rubric inventory contains duplicate paths')
  }
  // A tracked deletion below a declared source tree is a frozen tombstone in the
  // full run inventory, not readable rubric content. Excluding that missing leaf
  // lets the audit examine the exact proposed after-image while indexDigest,
  // inventoryDigest and worktreeFingerprint still bind the deletion. Direct
  // build-graph sources and the self-guards remain required regular files.
  const selected = matched
    .filter((row) => row.kind !== 'missing')
    .map((row) => row.path)
    .sort()
  const selectedSet = new Set(selected)
  const unsafe = inventory.filter((row) => selectedSet.has(row?.path) && row.kind !== 'file')
  if (unsafe.length) {
    throw new Error(`deep-audit rubric contains symbolic-link or unsupported inputs:${unsafe.map((row) => `${row.path}:${row.kind}`).join(',')}`)
  }
  for (const required of DEEP_AUDIT_RUBRIC_SELF_GUARD) {
    const row = inventory.find((candidate) => candidate?.path === required)
    if (!row || row.kind !== 'file' || !selected.includes(required)) throw new Error(`deep-audit rubric self-guard is missing or unsafe:${required}`)
  }
  for (const exactSource of rubricStage.sources.filter((source) => !source.endsWith('/') && stageSourceMatches(rubricStage, source))) {
    const row = inventory.find((candidate) => candidate?.path === exactSource)
    if (!row || row.kind !== 'file' || !selectedSet.has(exactSource)) {
      throw new Error(`deep-audit rubric exact source is missing or unsafe:${exactSource}${row ? `:${row.kind}` : ':absent'}`)
    }
  }
  if (selected.length === DEEP_AUDIT_RUBRIC_SELF_GUARD.length) throw new Error('deep-audit rubric corpus is empty beyond its self-guard')
  return selected
}

function resolveGovernanceBuildGraph({ repoRoot = ROOT, providerRegistry = null } = {}) {
  const root = canonicalRepositoryRoot(resolve(repoRoot))
  const documents = loadBuildGraphDocuments(root)
  if (providerRegistry) {
    documents.providers = structuredClone(providerRegistry)
    validateJsonDocument(documents.providers, documents.providersSchema, 'provider registry override')
  }
  const stages = resolveGraphStages({ root, ...documents })
  validateDeepAuditScopes(stages)
  validateForkTemplateRuntimeBoundary(stages)
  validateStageTopology(stages)
  validateRuntimeEntrypointExactSources(stages)
  validateRuntimeEntrypointClosure(stages, { repoRoot: root })
  validateGovernanceInfrastructureClosure(stages, governanceInfrastructureFiles(root))
  return {
    root,
    documents,
    graph: { schemaVersion: documents.graph.schemaVersion, stages },
  }
}

// Semantic-only load for callers that must classify a proposed Git tree with
// the candidate graph before any live filesystem exists at the target shape.
// It returns only the fully schema/topology/runtime-validated semantic graph;
// ordinary generation and checks continue through loadGovernanceBuildGraph
// and its complete live filesystem guard.
export function loadGovernanceBuildGraphSemanticDefinition(options = {}) {
  return resolveGovernanceBuildGraph(options).graph
}

export function loadGovernanceBuildGraph(options = {}) {
  const { root, documents, graph } = resolveGovernanceBuildGraph(options)
  const { stages } = graph
  loadAndValidateProtectedRootClassification({
    root,
    inventoryPath: PROTECTED_ROOT_INVENTORY,
    schemaPath: PROTECTED_ROOT_SCHEMA,
    stages,
    providerRegistry: documents.providers,
    allowedCanonicalOutputOverlaps: [...new Set(stages.flatMap((stage) => stage.sourceOutputOverlaps || []))],
  })
  return graph
}

export function validateStageTopology(stages) {
  const stageIds = stages.map((stage) => stage.id)
  if (new Set(stageIds).size !== stageIds.length) throw new Error('governance build graph stage ids must be unique')
  const derivedMetadataOverlaps = new Set([
    'infra/governance/providers/compatibility-matrix.json',
    'infra/governance/providers/harness-registry.json',
    'infra/governance/providers/harness-source-inventory.json',
  ])
  // In-place transforms are closed to exact files: release-version owns version
  // fields, while harness-authority-bindings owns only the three transitive digest
  // projections above. Directory overlap and every other source/output
  // self-cycle remain forbidden, so generated bytes cannot hide inside a broad
  // canonical source declaration.
  for (const stage of stages) {
    const allowed = new Set(stage.sourceOutputOverlaps || [])
    if (allowed.size && !['release-version', 'harness-authority-bindings'].includes(stage.id)) {
      throw new Error(`${stage.id} may not declare source/output overlap exceptions`)
    }
    if (
      stage.id === 'harness-authority-bindings'
      && (
        allowed.size !== derivedMetadataOverlaps.size
        || [...allowed].some(path => !derivedMetadataOverlaps.has(path))
      )
    ) {
      throw new Error('harness-authority-bindings source/output overlaps must be the exact derived Harness authority projections')
    }
    for (const path of allowed) {
      if (!stage.sources.includes(path) || !stage.outputs.includes(path) || path.endsWith('/')) {
        throw new Error(`${stage.id} source/output exception must be the same exact source and output file:${path}`)
      }
    }
    for (const source of stage.sources) for (const output of stage.outputs) {
      const overlaps = pathMatches(output, source) || pathMatches(source, output)
      if (!overlaps) continue
      if ((stage.sourceExcludes || []).some((exclusion) => pathMatches(output, exclusion))) continue
      if (source !== output || !allowed.has(source)) {
        throw new Error(`${stage.id} has an undeclared or non-exact source/output overlap:${source} <> ${output}`)
      }
    }
  }
  // Across different stages there must be one producer and it must run before every consumer.
  for (let producerIndex = 0; producerIndex < stages.length; producerIndex += 1) {
    const producer = stages[producerIndex]
    for (const output of producer.outputs) {
      for (let otherIndex = 0; otherIndex < stages.length; otherIndex += 1) {
        if (otherIndex === producerIndex) continue
        const other = stages[otherIndex]
        if (other.outputs.some((candidate) => pathMatches(output, candidate) || pathMatches(candidate, output))) {
          throw new Error(`governance build graph has multiple producers for ${output}:${producer.id},${other.id}`)
        }
        if (stageSourceDeclarationOverlaps(other, output) && producerIndex > otherIndex) {
          throw new Error(`governance build graph producer ${producer.id} must precede consumer ${other.id} for ${output}`)
        }
      }
    }
  }
}

export function pathMatches(path, declaration) {
  return protectedPathMatches(path, declaration)
}

// 掃描型 resolver 讓一個階段帶上千條確切檔名宣告;逐條 pathMatches 會變成 路徑數 × 宣告數。確切檔名改查 Set,目錄宣告照舊逐條比,
// 判定與 pathMatches 相同(pathMatches 先驗路徑字串,這裡也先驗)。快取掛在 sources 陣列上,載入後不再變動。
const sourceDeclarationIndexes = new WeakMap()
function sourceDeclarationIndex(declarations) {
  let index = sourceDeclarationIndexes.get(declarations)
  if (!index) {
    const exact = new Set()
    const trees = []
    const ancestors = new Set()
    for (const declaration of declarations) {
      if (declaration.endsWith('/')) trees.push(declaration)
      else exact.add(matchablePath(declaration, 'build-graph declaration'))
      const trimmed = declaration.replace(/\/$/, '')
      for (let cut = trimmed.lastIndexOf('/'); cut > 0; cut = trimmed.lastIndexOf('/', cut - 1)) ancestors.add(trimmed.slice(0, cut))
    }
    index = { exact, trees, ancestors }
    sourceDeclarationIndexes.set(declarations, index)
  }
  return index
}

function declarationsMatch(declarations, path) {
  const index = sourceDeclarationIndex(declarations)
  if (index.exact.has(matchablePath(path, 'observed build-graph path'))) return true
  return index.trees.some((declaration) => pathMatches(path, declaration))
}

export function stageSourceMatches(stage, path) {
  return declarationsMatch(stage.sources, path)
    && !declarationsMatch(stage.sourceExcludes || [], path)
}

function stageSourceDeclarationOverlaps(stage, output) {
  const overlaps = stage.sources.some((source) => pathMatches(output, source) || pathMatches(source, output))
  if (!overlaps) return false
  return !(stage.sourceExcludes || []).some((exclusion) => pathMatches(output, exclusion))
}

export function affectedStages(graph, paths) {
  return graph.stages.filter((stage) => paths.some((path) => stageSourceMatches(stage, path) || stage.outputs.some((declaration) => pathMatches(path, declaration))))
}

// ── pre-commit 只重產「這次改動影響得到」的階段(2026-12-15,0.1.0-beta.167)──
// 改前:只要碰到任一階段,pre-commit 就十個階段全產、再全驗兩次(暫存工作區一次、發布後一次),一次 commit 4–8 分鐘。
// 性質:一個階段的產出只由它宣告的輸入決定(輸入封閉由 runtime closure 與 protected-root 驗證守);這次沒改到輸入、
// 上游產出也沒變的階段,上一個 commit 的產出與驗證就是等價證據,不必重做(前提是上一個 commit 過了 pre-commit 或
// CI 全驗;沒裝 hooks 的 clone 或 --no-verify 留下的過期產出,照舊由 CI 的 --check 全驗擋下)。判法兩層:
//   (1) 這次改動的路徑落在哪些階段的輸入或產出 → 那些階段重產(affectedStages;改到 build graph 本身 = 每個階段的輸入 → 全產);
//   (2) 依 graph 順序(生產者先於消費者,validateStageTopology 守),上游重產後「實際變了的產出」落在哪些階段的輸入 →
//       那些階段也重產;上游重產後位元組沒變,下游就不跑。
// 只驗跑過的階段。全產全驗照舊:--generate(預設)與 --check(CI 每次全驗,不變寬)。
export function stageRunReason(stage, { directStageIds, changedOutputs }) {
  if (directStageIds.has(stage.id)) return 'changed-input'
  if (changedOutputs.some((path) => stageSourceDeclarationOverlaps(stage, path))) return 'upstream-output-changed'
  return 'skip'
}

// runStage(stage) 跑該階段並回傳它實際變了的產出路徑;回傳每個階段的判定(依 graph 順序)。沒回報 = 停,不當成「沒變」。
export function runChangeScopedStages(graph, changedPaths, runStage, { onSkip = () => {} } = {}) {
  const directStageIds = new Set(affectedStages(graph, changedPaths).map((stage) => stage.id))
  const changedOutputs = []
  const decisions = []
  for (const stage of graph.stages) {
    const reason = stageRunReason(stage, { directStageIds, changedOutputs })
    decisions.push({ id: stage.id, reason })
    if (reason === 'skip') {
      onSkip(stage)
      continue
    }
    const changed = runStage(stage)
    if (!Array.isArray(changed)) throw new Error(`${stage.id} change-scoped run must report its changed outputs`)
    changedOutputs.push(...changed)
  }
  return decisions
}

function graphOutputTargets(graph, stageIds = null) {
  return [...new Set(graph.stages.filter((stage) => !stageIds || stageIds.includes(stage.id)).flatMap((stage) => stage.outputs)
    .map((path) => repositoryPath(path, 'governance build graph output').replace(/\/$/, '')))]
    .sort(compareUtf8Bytes)
}

export function graphSeedTargets(graph) {
  // The staged workspace holds only declared graph inputs (materializeGraphWorkspace).
  // Preserve each generated target's exact before-image so cross-stage manifest
  // inputs can bootstrap exactly as they do in the live repository. A full run (--generate) reruns every producer and the complete
  // staged check must pass before publication, so seeded bytes can never
  // substitute for a fresh generated after-image; stale outputs remain subject
  // to deletion. A change-scoped run (--precommit, stageRunReason) keeps the seeded
  // before-image only for stages whose declared inputs and upstream outputs are
  // byte-identical to the previous commit (its producer and check already ran
  // on those bytes); precommit() also counts unstaged/untracked output paths as
  // changed, so a dirty seed always reruns its producer. --check stays full.
  return graphOutputTargets(graph)
}

function underGraphTarget(path, target) {
  return path === target || path.startsWith(`${target}/`)
}

// 一組產出宣告底下逐項的指紋(檔:mode + sha256;符號連結:目標;目錄:mode;不跟隨連結),
// 用來判斷某階段重產後哪些產出真的變了(判法見 stageRunReason 上方;mode 遮罩與交易的 authorityEntrySnapshot 相同)。
function outputTreeDigests(root, declarations) {
  const digests = new Map()
  const visit = (absolute, path) => {
    let info
    try {
      info = lstatSync(absolute)
    } catch (error) {
      if (error?.code === 'ENOENT') return
      throw error
    }
    const mode = (info.mode & 0o777).toString(8).padStart(3, '0')
    if (info.isSymbolicLink()) {
      digests.set(path, `symlink:${mode}:${Buffer.from(readlinkSync(absolute)).toString('base64')}`)
    } else if (info.isDirectory()) {
      digests.set(path, `tree:${mode}`)
      for (const name of readdirSync(absolute).sort(compareUtf8Bytes)) visit(join(absolute, name), `${path}/${name}`)
    } else if (info.isFile()) {
      digests.set(path, `file:${mode}:${createHash('sha256').update(readFileSync(absolute)).digest('hex')}`)
    } else {
      digests.set(path, `other:${mode}`)
    }
  }
  for (const declaration of declarations) {
    const path = repositoryPath(declaration, 'governance build graph output').replace(/\/$/, '')
    if (!digests.has(path)) visit(join(root, path), path)
  }
  return digests
}

function changedOutputPaths(before, after) {
  return [...new Set([...before.keys(), ...after.keys()])]
    .filter((path) => before.get(path) !== after.get(path))
    .sort(compareUtf8Bytes)
}

function graphSourcePathRelevant(graph, path) {
  return graph.stages.some((stage) => (
    stageSourceMatches(stage, path)
      || sourceDeclarationIndex(stage.sources).ancestors.has(path)
  ))
}

function graphSourcePathOwned(graph, path) {
  return graph.stages.some((stage) => stageSourceMatches(stage, path))
}

function graphPathIsOutput(path, outputTargets) {
  return outputTargets.some((target) => underGraphTarget(path, target))
}

function graphSourceCorpusRecords(graph, { repoRoot = ROOT } = {}) {
  const root = canonicalRepositoryRoot(resolve(repoRoot))
  const outputTargets = graphOutputTargets(graph)
  const records = []
  const visit = (absolute, path) => {
    if (graphPathIsOutput(path, outputTargets) || !graphSourcePathRelevant(graph, path)) return
    const info = lstatSync(absolute)
    const mode = (info.mode & 0o777).toString(8).padStart(3, '0')
    if (info.isSymbolicLink()) {
      if (graphSourcePathOwned(graph, path)) {
        records.push(`symlink:${path}:${mode}:${Buffer.from(readlinkSync(absolute)).toString('base64')}`)
      }
      return
    }
    if (info.isDirectory()) {
      if (graphSourcePathOwned(graph, path)) records.push(`tree:${path}:${mode}`)
      for (const name of readdirSync(absolute).sort(compareUtf8Bytes)) {
        visit(join(absolute, name), `${path}/${name}`)
      }
      return
    }
    if (!info.isFile() || info.nlink !== 1) throw new Error(`governance build graph source contains an unsupported or hard-linked entry:${path}`)
    if (graphSourcePathOwned(graph, path)) {
      records.push(`file:${path}:${mode}:${createHash('sha256').update(readFileSync(absolute)).digest('hex')}`)
    }
  }
  for (const name of readdirSync(root).sort(compareUtf8Bytes)) {
    visit(join(root, name), name)
  }
  return records
}

export function governanceBuildGraphAuthorityFingerprint(graph, { repoRoot = ROOT } = {}) {
  const root = canonicalRepositoryRoot(resolve(repoRoot))
  const records = graphSourceCorpusRecords(graph, { repoRoot: root })
  if (!records.length) throw new Error('governance build graph authority corpus is empty')
  for (const [label, args] of [
    ['head', ['rev-parse', 'HEAD']],
    ['tree', ['rev-parse', 'HEAD^{tree}']],
    ['index', ['ls-files', '--stage', '-z']],
  ]) {
    const result = runClosedGit(args, {
      cwd: root,
      maxOutputBytes: 16 * 1024 * 1024,
      timeoutMs: 10_000,
    })
    if (result.error || result.signal !== null || result.status !== 0) {
      throw new Error(`governance build graph cannot bind Git ${label} authority`)
    }
    let payload = result.stdout
    if (label === 'index') {
      // 2026-08-11 anti-self-lock fix(user directive「把過度設計的機制清理乾淨」):
      // index 指紋必須排除本 graph 自己的 output targets。sandbox 禁寫的 output 路徑
      // (如 hooks/scripts)走 forward path 的 EPERM → index-publish 後備時,交易會在
      // 發布途中合法改 index;若把 outputs 算進「canonical source」指紋,交易就把
      // 自己的後備寫入誤判成「canonical source changed during publication」而必敗。
      // outputs 是生成物不是 canonical 來源,本就不該入 authority fingerprint。
      const outputs = graphOutputTargets(graph)
      const kept = payload.toString('utf8').split('\0').filter((entry) => {
        if (!entry) return false
        const tab = entry.indexOf('\t')
        if (tab < 0) return true
        const path = entry.slice(tab + 1)
        return !outputs.some((target) => path === target || path.startsWith(`${target}/`))
      })
      payload = Buffer.from(`${kept.join('\0')}\0`)
    }
    records.push(`git-${label}:${createHash('sha256').update(payload).digest('hex')}`)
  }
  return createHash('sha256').update(`${records.join('\n')}\n`).digest('hex')
}

function gitReadViewSources(root) {
  const liveGitDirectoryResult = runClosedGit(['rev-parse', '--absolute-git-dir'], {
    cwd: root,
    timeoutMs: 10_000,
  })
  const liveCommonDirectoryResult = runClosedGit(['rev-parse', '--git-common-dir'], {
    cwd: root,
    timeoutMs: 10_000,
  })
  const liveHeadResult = runClosedGit(['rev-parse', 'HEAD'], {
    cwd: root,
    timeoutMs: 10_000,
  })
  if (liveGitDirectoryResult.error
    || liveGitDirectoryResult.signal !== null
    || liveGitDirectoryResult.status !== 0
    || liveCommonDirectoryResult.error
    || liveCommonDirectoryResult.signal !== null
    || liveCommonDirectoryResult.status !== 0
    || liveHeadResult.error
    || liveHeadResult.signal !== null
    || liveHeadResult.status !== 0) {
    throw new Error('cannot materialize detached staged Git read view')
  }
  const liveGitDirectory = resolve(liveGitDirectoryResult.stdout.trim())
  const liveCommonDirectory = resolve(root, liveCommonDirectoryResult.stdout.trim())
  const liveHead = liveHeadResult.stdout.trim()
  if (!/^[a-f0-9]{40}$/.test(liveHead)
    || !existsSync(liveGitDirectory)
    || lstatSync(liveGitDirectory).isSymbolicLink()
    || !lstatSync(liveGitDirectory).isDirectory()
    || !existsSync(liveCommonDirectory)
    || lstatSync(liveCommonDirectory).isSymbolicLink()
    || !lstatSync(liveCommonDirectory).isDirectory()) {
    throw new Error('staged Git read view authority is invalid')
  }
  const liveIndex = join(liveGitDirectory, 'index')
  // A linked worktree owns its index in the per-worktree Git directory while
  // object storage remains in the shared common Git directory.
  const liveObjects = join(liveCommonDirectory, 'objects')
  if (!existsSync(liveIndex)
    || lstatSync(liveIndex).isSymbolicLink()
    || !lstatSync(liveIndex).isFile()
    || !existsSync(liveObjects)
    || lstatSync(liveObjects).isSymbolicLink()
    || !lstatSync(liveObjects).isDirectory()
    || /[\r\n]/u.test(liveObjects)) {
    throw new Error('staged Git read view index/object authority is invalid')
  }
  // 已發布 release tag 的 ref(2026-11-28,GOV154):release-version 階段的 --check 要回答「從 HEAD 走得到的最近一個
  // release tag 是哪一版」(provider-lifecycle 帳本必含那一版,scripts/generators/sync-version-to-all-manifests.mjs)。只帶
  // refs/tags/v* 這一類唯讀 ref(物件經上面的 alternates 讀 live 的),不帶分支;live 沒有 tag 就照實不帶,由該階段判紅。
  const releaseTagsResult = runClosedGit(['for-each-ref', '--format=%(objectname) %(refname)', 'refs/tags/v*'], {
    cwd: root,
    timeoutMs: 10_000,
  })
  if (releaseTagsResult.error || releaseTagsResult.signal !== null || releaseTagsResult.status !== 0) {
    throw new Error('cannot read release tags for the detached staged Git read view')
  }
  const releaseTagLines = String(releaseTagsResult.stdout)
    .split('\n')
    .filter((line) => /^[a-f0-9]{40} refs\/tags\/v[0-9][^\s]*$/.test(line))
    .sort((left, right) => compareUtf8Bytes(left.slice(41), right.slice(41)))
  return { liveIndex, liveHead, liveObjects, releaseTagLines }
}

function materializeDetachedGitReadView(root, workspaceRoot) {
  const { liveIndex, liveHead, liveObjects, releaseTagLines } = gitReadViewSources(root)
  const initialized = runClosedGit(['init', '--quiet'], {
    cwd: workspaceRoot,
    output: 'ignore',
    timeoutMs: 10_000,
  })
  if (initialized.error || initialized.signal !== null || initialized.status !== 0) {
    throw new Error('cannot initialize detached staged Git read view')
  }
  const stagedGitDirectory = join(workspaceRoot, '.git')
  copyFileSync(liveIndex, join(stagedGitDirectory, 'index'))
  writeFileSync(join(stagedGitDirectory, 'HEAD'), `${liveHead}\n`, { mode: 0o600 })
  const alternateDirectory = join(stagedGitDirectory, 'objects', 'info')
  mkdirSync(alternateDirectory, { recursive: true, mode: 0o700 })
  writeFileSync(join(alternateDirectory, 'alternates'), `${realpathSync(liveObjects)}\n`, { mode: 0o600 })
  if (releaseTagLines.length) {
    writeFileSync(join(stagedGitDirectory, 'packed-refs'), `${releaseTagLines.join('\n')}\n`, { mode: 0o600 })
  }
}

// 暫存工作區只放 build graph 會讀的輸入(2026-12-15,0.1.0-beta.167):各階段宣告的 sources —— 與 authority
// fingerprint 同一個判定 graphSourcePathOwned —— 而且只取 git 沒忽略的檔(已追蹤 + 未追蹤但沒被忽略),與 CI 的
// checkout 同形;產出由交易照 before-image 播種。改前整份 repo(含 gitignore 的 tmp/ 等)都複製,之後交易的 fsync
// 與清除也是整份。
// 宣告外的讀取在工作區讀不到,但「讀不到」不會自己變紅:讀不到的檔若被當成空內容或根本沒列到,檢查就在工作區靜默放行、
// 到發布後的 live 驗證才紅(再回滾;回滾不還原改走 git index 發布的內容)。所以每個階段實際會讀的檔都要宣告
// —— 掃全 repo 的檢查用 scanResolvers 套它自己的判定(backlog-content-scan / scope-leftover-scan)—— 而且檢查本身
// 遇到 git 列出卻讀不到的檔要丟錯(backlog.mjs repositorySnapshot、sync-governance-counters.mjs 的 npm scope 佔位殘留掃描)。
// 工作區因此不是 live 的完整拓撲:protected-root 檔案系統驗證不在工作區做(見 generateWorkspace 的說明)。
export function graphWorkspaceInputPaths(graph, listedPaths) {
  const outputTargets = graphOutputTargets(graph)
  return listedPaths.filter((path) => (
    !path.split('/').includes('node_modules')
      && !graphPathIsOutput(path, outputTargets)
      && (graphSourcePathOwned(graph, path) || graph.stages.some((stage) => stageScanMatches(stage, path)))
  ))
}

function materializeGraphWorkspace(graph, { repoRoot = ROOT, workspaceRoot } = {}) {
  const root = canonicalRepositoryRoot(resolve(repoRoot))
  const listed = runClosedGit(['ls-files', '--cached', '--others', '--exclude-standard', '-z'], {
    cwd: root,
    maxOutputBytes: 64 * 1024 * 1024,
    timeoutMs: 30_000,
  })
  if (listed.error || listed.signal !== null || listed.status !== 0) {
    throw new Error('governance build graph workspace cannot list the non-ignored repository files')
  }
  const keepFiles = new Set(graphWorkspaceInputPaths(graph, String(listed.stdout).split('\0').filter(Boolean)))
  if (!keepFiles.size) throw new Error('governance build graph workspace input set is empty')
  const keepDirectories = new Set()
  for (const path of keepFiles) {
    for (let cut = path.lastIndexOf('/'); cut > 0; cut = path.lastIndexOf('/', cut - 1)) {
      const directory = path.slice(0, cut)
      if (keepDirectories.has(directory)) break
      keepDirectories.add(directory)
    }
  }
  cpSync(root, workspaceRoot, {
    recursive: true,
    dereference: false,
    preserveTimestamps: false,
    verbatimSymlinks: true,
    filter: (source) => {
      const path = relative(root, source).split(sep).join('/')
      return !path || keepDirectories.has(path) || keepFiles.has(path)
    },
  })
  materializeDetachedGitReadView(root, workspaceRoot)
  const dependencyRoot = join(root, 'node_modules')
  if (existsSync(dependencyRoot)) symlinkSync(dependencyRoot, join(workspaceRoot, 'node_modules'), 'dir')
}

function assertSameGraph(left, right, label) {
  if (JSON.stringify(left) !== JSON.stringify(right)) throw new Error(`${label} resolved a different governance build graph`)
}

function run(command, label, { capture = false, repoRoot = ROOT } = {}) {
  const root = canonicalRepositoryRoot(resolve(repoRoot))
  const profile = materializeClosedHookToolProfile({ repoRoot: root })
  const executableCommand = (() => {
    if (command[0] === 'node') return [profile.executables.node, ...command.slice(1)]
    if (command[0] !== 'npm') throw new Error(`${label} uses an unsupported executable:${command[0]}`)
    const packageScripts = packageScriptsAt(root)
    const resolved = commandRuntimeEntrypoint({ id: label }, command, packageScripts)
    const scriptName = command.slice(command.indexOf('run') + 1).find(token => !token.startsWith('-'))
    const scriptBody = packageScripts?.[scriptName]
    const tokens = scriptBody.trim().split(/\s+/)
    if (tokens[0] !== 'node' || tokens[1] !== resolved.entrypoint) {
      throw new Error(`${label} npm script changed after runtime closure validation`)
    }
    return [profile.executables.node, ...tokens.slice(1)]
  })()
  profile.verify()
  const result = spawnSync(executableCommand[0], executableCommand.slice(1), {
    cwd: root,
    encoding: 'utf8',
    env: {
      HOME: profile.homeDirectory,
      LANG: 'C',
      LC_ALL: 'C',
      NO_COLOR: '1',
      PATH: profile.executablePath,
      TMPDIR: profile.tempDirectory,
      TZ: 'UTC',
      XDG_CONFIG_HOME: profile.homeDirectory,
      // Index-authoritative verification window (see verifyLive): stage checkers accept the Git
      // index as truth for exactly these paths while the live tree is sandbox-denied stale.
      ...(process.env.GOVERNANCE_INDEX_AUTHORITATIVE_PATHS
        ? { GOVERNANCE_INDEX_AUTHORITATIVE_PATHS: process.env.GOVERNANCE_INDEX_AUTHORITATIVE_PATHS }
        : {}),
    },
    shell: false,
    stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
    maxBuffer: 16 * 1024 * 1024,
    timeout: 30 * 60 * 1000,
    windowsHide: true,
  })
  profile.verify()
  if (result.status !== 0) throw new Error(`${label} failed (${result.status ?? result.signal ?? result.error?.message})${capture ? `\n${result.stderr || result.stdout}` : ''}`)
  return capture ? result.stdout : ''
}

let gitBoundaryVerified = false
function verifyGitBoundary() {
  if (gitBoundaryVerified) return
  assertClosedGitLocalConfiguration(ROOT)
  const topLevel = runClosedGit(['rev-parse', '--show-toplevel'], {
    cwd: ROOT,
    timeoutMs: 10_000,
  })
  if (topLevel.error || topLevel.signal !== null || topLevel.status !== 0 || topLevel.stdout.trim() !== ROOT) {
    throw new Error('governance build graph Git boundary is not the exact repository root')
  }
  gitBoundaryVerified = true
}

/**
 * git commit -a / git commit <路徑> 不用真正的 index 提交,而是另開一份暫時的(GIT_INDEX_FILE 指到 index.lock / next-index-*.lock),
 * 而且提交期間鎖住真正的那一份。本閘只讀寫真正的 index:看不到這次要提交的改動、重產的結果也進不了這個 commit,
 * 於是「沒有改到治理檔」靜默放行(2026-12-22:pkg/b168 f58ac1644 就這樣帶著過期的快照推上去,CI 才紅)。
 * 回傳暫時 index 的絕對路徑;用真正的 index(git add 之後 git commit、amend、merge)= null。
 */
export function temporaryCommitIndex(value, root = ROOT) {
  if (!value) return null
  const path = resolve(root, value)
  return basename(path) === 'index' ? null : path
}

function gitPaths(args, { indexFile = null } = {}) {
  verifyGitBoundary()
  const result = runClosedGit(args, {
    cwd: ROOT,
    ...(indexFile ? { runner: (command, argv, options) => spawnSync(command, argv, { ...options, env: { ...options.env, GIT_INDEX_FILE: indexFile } }) } : {}),
    maxOutputBytes: 16 * 1024 * 1024,
    timeoutMs: 30_000,
  })
  if (result.error || result.signal !== null || result.status !== 0) {
    throw new Error(`closed Git ${args[0]} failed (${result.status ?? result.signal ?? result.error?.message})`)
  }
  return result.stdout.split('\0').filter(Boolean)
}

function generateAll(graph, { repoRoot = ROOT } = {}) {
  for (const stage of graph.stages) {
    console.log(`→ governance build graph generate:${stage.id}`)
    run(stage.generate, `${stage.id} generate`, { repoRoot })
  }
}

// 只跑 changedPaths 影響得到的階段(判法見 stageRunReason 上方),回傳跑過的階段 id(依 graph 順序)。
function generateChangeScoped(graph, changedPaths, { repoRoot = ROOT } = {}) {
  const decisions = runChangeScopedStages(graph, changedPaths, (stage) => {
    const before = outputTreeDigests(repoRoot, stage.outputs)
    console.log(`→ governance build graph generate:${stage.id}`)
    run(stage.generate, `${stage.id} generate`, { repoRoot })
    return changedOutputPaths(before, outputTreeDigests(repoRoot, stage.outputs))
  }, {
    onSkip: (stage) => console.log(`→ governance build graph skip:${stage.id}(這次改動碰不到它的輸入,上游產出也沒變)`),
  })
  return decisions.filter((decision) => decision.reason !== 'skip').map((decision) => decision.id)
}

function checkAll(graph, { repoRoot = ROOT, stageIds = null } = {}) {
  for (const stage of graph.stages) {
    if (stageIds && !stageIds.includes(stage.id)) continue
    console.log(`→ governance build graph check:${stage.id}`)
    run(stage.check, `${stage.id} check`, { repoRoot })
  }
}

export function generateGovernanceBuildGraphAtomically(graph, {
  repoRoot = ROOT,
  failureInjector = null,
  // null = 全產全驗(--generate);路徑陣列 = 只跑這些路徑影響得到的階段、只驗跑過的(--precommit;判法見 stageRunReason 上方)
  changedPaths = null,
} = {}) {
  if (changedPaths !== null && !Array.isArray(changedPaths)) throw new Error('governance build graph changedPaths must be null or a path array')
  const root = canonicalRepositoryRoot(resolve(repoRoot))
  const outputTargets = graphOutputTargets(graph)
  let workspaceGraph = null
  let ranStageIds = null
  const receipt = runAtomicAuthorityGenerationTransaction({
    root,
    targetPaths: outputTargets,
    seedTargetPaths: graphSeedTargets(graph),
    authorityFingerprint: () => governanceBuildGraphAuthorityFingerprint(graph, { repoRoot: root }),
    materializeWorkspace: ({ workspaceRoot }) => {
      materializeGraphWorkspace(graph, { repoRoot: root, workspaceRoot })
    },
    generateWorkspace: ({ workspaceRoot }) => {
      // 工作區只放宣告的輸入(materializeGraphWorkspace),拓撲是 live 的子集:這裡只解析 graph 語意並比對是同一份。
      // protected-root 檔案系統驗證由呼叫端對 live 載入 graph 時做過(來源由交易的 authority fingerprint 綁住),
      // 發布後 verifyLive 再對 live 做一次;在工作區重做只是對同一批來源的重複驗證。
      workspaceGraph = loadGovernanceBuildGraphSemanticDefinition({ repoRoot: workspaceRoot })
      assertSameGraph(graph, workspaceGraph, 'staged authority generation')
      if (changedPaths === null) {
        generateAll(workspaceGraph, { repoRoot: workspaceRoot })
        ranStageIds = workspaceGraph.stages.map((stage) => stage.id)
      } else {
        ranStageIds = generateChangeScoped(workspaceGraph, changedPaths, { repoRoot: workspaceRoot })
      }
    },
    verifyWorkspace: ({ workspaceRoot }) => {
      if (!workspaceGraph || !ranStageIds) throw new Error('staged authority generation graph was not loaded')
      checkAll(workspaceGraph, { repoRoot: workspaceRoot, stageIds: ranStageIds })
    },
    verifyLive: ({ indexAuthoritative = [] } = {}) => {
      const liveGraph = loadGovernanceBuildGraph({ repoRoot: root })
      assertSameGraph(graph, liveGraph, 'published authority generation')
      // Targets published through the Git index (sandbox-denied live paths) are validated against
      // their index blobs by the stage checkers; the env window exists only for this live pass.
      const paths = indexAuthoritative.map((record) => record.path)
      const previous = process.env.GOVERNANCE_INDEX_AUTHORITATIVE_PATHS
      if (paths.length) process.env.GOVERNANCE_INDEX_AUTHORITATIVE_PATHS = JSON.stringify(paths)
      try {
        checkAll(liveGraph, { repoRoot: root, stageIds: ranStageIds })
      } finally {
        if (previous === undefined) delete process.env.GOVERNANCE_INDEX_AUTHORITATIVE_PATHS
        else process.env.GOVERNANCE_INDEX_AUTHORITATIVE_PATHS = previous
      }
    },
    failureInjector,
  })
  return { ...receipt, ranStageIds }
}

// stageIds = null → 全部產出;給定 → 只暫存跑過的階段的產出(沒跑的階段產出沒動,也不把工作目錄裡過期的拿去蓋 index)
function stageOutputs(graph, stageIds = null) {
  verifyGitBoundary()
  const outputs = graphOutputTargets(graph, stageIds)
  // A session-scoped `skip-worktree` bit on a generator-owned path (e.g. hiding the
  // sandbox-unwritable hooks/scripts symlink drift) makes `git add` refuse it with a
  // sparse-checkout error. The graph owns its outputs — clear the bit and proceed so a
  // cosmetic local flag can never wedge generation; fail closed only if git cannot clear it.
  const skipFlagged = splitNulPaths(runClosedGit(['ls-files', '-v', '-z'], { cwd: ROOT, output: 'capture', timeoutMs: 30_000 })
    .stdout)
    .filter((line) => line.startsWith('S '))
    .map((line) => line.slice(2))
    .filter((path) => outputs.some((output) => underGraphTarget(path, output)))
  if (skipFlagged.length) {
    const cleared = runClosedGit(['update-index', '--no-skip-worktree', '--', ...skipFlagged], {
      cwd: ROOT,
      output: 'ignore',
    })
    if (cleared.status !== 0) throw new Error(`failed to clear skip-worktree bit on generated outputs:${skipFlagged.join(', ')}`)
    console.log(`→ cleared session skip-worktree bit on generated outputs:${skipFlagged.join(', ')}`)
  }
  const stageableOutputs = outputs.flatMap((output) => {
    const bare = output.endsWith('/') ? output.slice(0, -1) : output
    let stat = null
    try { stat = lstatSync(join(ROOT, bare)) } catch { stat = null }
    // A tree-declared output whose worktree entry is a symlink must be staged as
    // the link object itself: `git add -- <path>/` fails "beyond a symbolic link".
    if (stat?.isSymbolicLink()) return [bare]
    if (stat) return [output]
    // Absent from the worktree: index-authoritative or sandbox-denied content.
    // A raw `git add -A` here would stage a deletion of the correct index
    // entries; the canonical-sync transaction receipt re-apply owns those.
    return []
  })
  for (let offset = 0; offset < stageableOutputs.length; offset += 100) {
    const result = runClosedGit(['add', '-A', '--', ...stageableOutputs.slice(offset, offset + 100)], {
      cwd: ROOT,
      output: 'capture',
      timeoutMs: 30_000,
    })
    if (result.error || result.signal !== null || result.status !== 0) {
      const detail = (result.stderr || result.error?.message || '').toString().trim().split('\n').slice(0, 3).join('; ')
      throw new Error(`stage generated governance views failed (${result.status ?? result.signal ?? result.error?.message})${detail ? `: ${detail}` : ''}`)
    }
  }
}

// 只有這次提交影響 metadata、工作樹與索引一致、沒有輸出需要暫存時，
// 才能先用同一階段的完整 --check 證明「重產會得到相同位元組」。
// 不依賴上次結果，不能略過套件名稱掃描或下游產出異動的傳播。
export function canCheckMetadataInPlace(affected, staged, unstaged) {
  return affected.length === 1 && affected[0].id === 'governance-metadata'
    && unstaged.length === 0 && staged.length > 0
    && staged.every(path => path.startsWith('packages/design-system/src/')
      && /\.tsx?$/.test(path) && scopeLeftoverScanned(path))
}

function metadataCheckSnapshot(graph) {
  assertAuthorityGenerationIdle({ root: ROOT })
  return {
    git: gitReadViewSources(ROOT),
    index: gitPaths(['ls-files', '--stage', '-v', '-z']),
    sources: governanceBuildGraphAuthorityFingerprint(graph),
    outputs: graphOutputTargets(graph).map(path => snapshotAuthorityTarget(ROOT, path)),
  }
}

function checkUnchangedMetadata(graph, stage, staged) {
  const before = metadataCheckSnapshot(graph)
  const { index } = before
  // 任何隱藏的工作樹差異、未解衝突、刪除或非常規檔案都留給原交易。
  if (index.some(row => !row.startsWith('H '))) return false
  const files = new Set(index.filter(row => /^H 100(?:644|755) [a-f0-9]+ 0\t/.test(row))
    .map(row => row.slice(row.indexOf('\t') + 1)))
  if (![...staged, ...stage.outputs].every(path => files.has(path))) return false

  let exact = false
  try {
    run(stage.check, stage.id + ' check', { capture: true })
    exact = true
  } catch {
    // 舊輸出不符時仍由原交易生成、驗證、發布及暫存，失敗照常阻擋。
  }
  // 與交易的 verifyLive 相同，複驗 protected roots，連新增的未宣告產出也要擋。
  assertSameGraph(graph, loadGovernanceBuildGraph(), 'metadata verification')
  if (JSON.stringify(before) !== JSON.stringify(metadataCheckSnapshot(graph))) {
    throw new Error('governance inputs or outputs changed during metadata verification')
  }
  return exact
}

function precommit(graph) {
  const indexFile = temporaryCommitIndex(process.env.GIT_INDEX_FILE)
  if (indexFile) {
    const pending = affectedStages(graph, gitPaths(['diff', '--cached', '--name-only', '--no-renames', '-z'], { indexFile }))
    if (pending.length) {
      throw new Error(`這次提交改到治理來源(${pending.map((stage) => stage.id).join(', ')}),但用的是 git commit -a 或 git commit <路徑>:衍生檔重產不進這個 commit。先 git add 要提交的檔,再不帶 -a / 路徑跑 git commit`)
    }
    return
  }
  // --no-renames:改名要同時列出離開的舊路徑與進來的新路徑,舊路徑所屬的階段才知道少了一個輸入
  const staged = gitPaths(['diff', '--cached', '--name-only', '--no-renames', '-z'])
  const affected = affectedStages(graph, staged)
  if (!affected.length) {
    assertAuthorityGenerationIdle({ root: ROOT })
    return
  }
  const unstaged = [
    ...gitPaths(['diff', '--name-only', '--no-renames', '-z']),
    ...gitPaths(['ls-files', '--others', '--exclude-standard', '-z']),
  ]
  // A path that is also a graph OUTPUT is regenerated and verified by the transaction itself;
  // its working tree may legitimately sit stale-behind-the-index after an index-authoritative
  // publish (sandbox-denied live path), which is the inverse of the hazard this guard exists
  // for (worktree edits ahead of the index silently feeding generation).
  const outputTargets = graphOutputTargets(graph)
  const unsafe = [...new Set(unstaged
    .filter((path) => graph.stages.some((stage) => stageSourceMatches(stage, path)))
    .filter((path) => !outputTargets.some((output) => underGraphTarget(path, output))))].sort()
  if (unsafe.length) throw new Error(`provider-neutral source files are unstaged/untracked:\n${unsafe.map((path) => `  - ${path}`).join('\n')}`)
  // 工作目錄跟 index 不一致的生成檔(沙箱寫不到、只發布進 index 的那幾份,或手改、沒加進來的生成檔)會被
  // 原樣複製進暫存工作區,成為下游階段的輸入。全產時它的生產者每次都重產蓋掉;只跑受影響的階段時,把這些路徑
  // 也算成這次改到的,它的生產者就照樣重產,下游不會讀到不會被提交的內容。
  const dirtyOutputs = unstaged.filter((path) => outputTargets.some((output) => underGraphTarget(path, output)))
  const changedPaths = [...new Set([...staged, ...dirtyOutputs])].sort(compareUtf8Bytes)
  console.log(`→ governance graph affected:${affectedStages(graph, changedPaths).map((stage) => stage.id).join(', ')}`)
  if (canCheckMetadataInPlace(affected, staged, unstaged)
      && checkUnchangedMetadata(graph, affected[0], staged)) {
    console.log('→ governance graph verified without regeneration:governance-metadata')
    return
  }
  const receipt = generateGovernanceBuildGraphAtomically(graph, { changedPaths })
  const skippedStageIds = graph.stages.map((stage) => stage.id).filter((id) => !receipt.ranStageIds.includes(id))
  console.log(`→ governance graph regenerated:${receipt.ranStageIds.join(', ')}`)
  if (skippedStageIds.length) console.log(`→ governance graph unchanged:${skippedStageIds.join(', ')}(輸入與上游產出都沒變,沿用上一個 commit 的產出與驗證;全產全驗 = --generate / --check)`)
  stageOutputs(graph, receipt.ranStageIds)
  // stageOutputs adds outputs from the working tree. For outputs the transaction published through
  // the Git index (this checkout could not rewrite the live path), that add clobbers the correct
  // index entries back to the stale tree — the exact defect that shipped `hooks/scripts` pointing
  // at the retired mirror. Re-apply every index-published entry after staging.
  for (const record of receipt?.indexAuthoritative ?? []) {
    if (record.kind === 'symlink') {
      const blob = runClosedGit(['hash-object', '-w', '--stdin'], {
        cwd: ROOT,
        input: Buffer.from(record.target),
        output: 'capture',
      }).stdout.trim()
      const result = runClosedGit(['update-index', '--cacheinfo', `120000,${blob},${record.path}`], {
        cwd: ROOT,
        output: 'ignore',
      })
      if (result.status !== 0) throw new Error(`failed to restore index-authoritative symlink:${record.path}`)
      console.log(`→ staged index-authoritative symlink:${record.path} -> ${record.target}`)
      continue
    }
    for (const file of record.files ?? []) {
      const result = runClosedGit(['update-index', '--add', '--cacheinfo', `${file.mode},${file.blob},${file.path}`], {
        cwd: ROOT,
        output: 'ignore',
      })
      if (result.status !== 0) throw new Error(`failed to restore index-authoritative entry:${file.path}`)
    }
    for (const removedPath of record.removed ?? []) {
      const result = runClosedGit(['update-index', '--force-remove', '--', removedPath], {
        cwd: ROOT,
        output: 'ignore',
      })
      if (result.status !== 0) throw new Error(`failed to drop removed index-authoritative entry:${removedPath}`)
    }
    console.log(`→ staged index-authoritative tree:${record.path}(${(record.files ?? []).length} files, ${(record.removed ?? []).length} removed)`)
  }
}

const IS_MAIN = isDirectRun(import.meta.url)
if (IS_MAIN) {
  try {
    if (process.argv.includes('--check') || process.argv.includes('--list-json')) {
      assertAuthorityGenerationIdle({ root: ROOT })
    }
    const graph = loadGovernanceBuildGraph()
    if (process.argv.includes('--check')) checkAll(graph)
    else if (process.argv.includes('--generate')) generateGovernanceBuildGraphAtomically(graph)
    else if (process.argv.includes('--precommit')) precommit(graph)
    else if (process.argv.includes('--recover')) {
      const recovered = recoverInterruptedAuthorityGeneration({
        root: ROOT,
        targetPaths: graphOutputTargets(graph),
      })
      console.log(recovered.recovered
        ? `✓ recovered interrupted governance build graph transaction:${recovered.transactionId}`
        : '✓ no interrupted governance build graph transaction')
    }
    else if (process.argv.includes('--list-json')) process.stdout.write(JSON.stringify(graph, null, 2) + '\n')
    else throw new Error('usage: governance-build-graph.mjs --check | --generate | --precommit | --recover | --list-json')
  } catch (error) {
    console.error(`✗ governance build graph: ${error.message}`)
    process.exit(1)
  }
}
