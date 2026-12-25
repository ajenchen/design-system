#!/usr/bin/env node
// @gate-contract(2026-12-07 BL-279 trig2b:從夜間 harness 接進 PR CI governance-control-plane;CI_ATTESTED 收據的驗收不在這支,由 test-deep-audit-ci-attestation.mjs 守)
//   保證: deep audit 的證據契約與完成驗收擋得住偽造:凍結的 HEAD / tree / inventory、作者身分綁定、獨佔寫入、過期 / 混跑 / 假覆蓋、
//         連結與舊平面 JSON 下毒都 fail closed,完整且真實的證據才算完成
//   紅: 任一種攻擊樣本(偽造 provider 身分、混跑、半批寫入、hardlink / symlink、過期工作樹…)被接受 → 斷言失敗、exit 1 並印出該格
//   綠: 合法的證據被接受、exit 0;全部在 mkdtemp 夾具 repo 裡跑,不連網,重跑結果相同
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import {
  existsSync,
  linkSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  readdirSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  buildDeepAuditEvidenceEnvelope,
  deepAuditProviderIdentityDigest,
  deepAuditEvidenceContract,
  digestInventoryRows,
  digestSandboxVerification,
  loadActiveDeepAuditRun,
  prepareDeepAuditRun,
  sha256,
  stableStringify,
  validateDeepAuditRunManifest,
  validateDeepAuditRunProviderBindings,
  validateDeepAuditEvidenceEnvelope,
  writeDeepAuditEvidenceEnvelopeBatch,
} from '../../lib/deep-audit-evidence-contract.mjs'
import {
  hookDimensionNumbers,
  parseVerifierArgs,
  resolveVerifierProviderAssertions,
  summarizeDeepAuditCompliance,
  validateDeterministicReceipt,
  verifierExitCode,
  verifyDeepAuditCoverage,
} from '../../tools/verify-deep-audit-coverage.mjs'
import {
  NETLIFY_LIVE_CREDENTIAL_REFERENCES,
  NETLIFY_LIVE_UNOBSERVED_REASON,
  canonicalDeterministicUnobservedRunnerArgv,
  expandDeterministicCoverage,
  loadDeterministicDeepAuditPlan,
} from '../../lib/deep-audit-deterministic-plan.mjs'
import { loadHookEvidencePlan } from '../../lib/hook-evidence-plan.mjs'

// ═══════════════════════════════════════════════════════════════════════════
// fixture 的能力憑證有效窗必須跟著「現在」走,不得寫死日期
// ═══════════════════════════════════════════════════════════════════════════
//
// **2026-09-21 抓到的時間炸彈**:fixture 原本寫死一張 2026-07-20 簽發、**2026-08-20 到期**的
// 能力憑證,而呼叫端用的是真實時間。2026-08-20 那天一過,憑證過期 → 選不出 peer →
// `selectedCapability` 變 false →「peer runtime surface must be explicit」那道閘
// **結構上不可能觸發** → 測試紅。
//
// 它紅在 8/20;而治理 harness runner 從 8/11 起就被另一件事擋住、夜間 lane 連續 41 晚全紅,
// 所以**沒有人看見**。測試的顏色取決於日曆而不是被驗的性質 —— 正是本 session 反覆踩到的那條。
//
// 為什麼是「窗跟著現在走」而不是「把時鐘釘成某個日期」:驗證那一端
//(`verifyDeepAuditCoverage` → `validateDeepAuditRunProviderBindings`)本來就用真實時間重解一次綁定,
// 釘住呼叫端的時鐘只會讓兩端對不上。讓有效窗永遠包住現在,這支測試就與日期完全無關。
const FIXTURE_CLOCK = new Date()
const FIXTURE_CERTIFIED_AT = new Date(FIXTURE_CLOCK.getTime() - 24 * 60 * 60 * 1000).toISOString()
const FIXTURE_CERTIFICATION_EXPIRES_AT = new Date(FIXTURE_CLOCK.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString()
assert.ok(
  Date.parse(FIXTURE_CERTIFIED_AT) <= FIXTURE_CLOCK.getTime()
    && FIXTURE_CLOCK.getTime() < Date.parse(FIXTURE_CERTIFICATION_EXPIRES_AT),
  'fixture 憑證有效窗必須包住現在,否則整支測試的顏色又會變成看日曆',
)

const fixture = mkdtempSync(join(tmpdir(), 'deep-audit-contract-'))
const ambientToolFixture = mkdtempSync(join(realpathSync(tmpdir()), 'deep-audit-ambient-tool-'))
const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')

const realHookPlan = loadHookEvidencePlan({ repoRoot: repositoryRoot })
assert.deepEqual(hookDimensionNumbers(realHookPlan), [
  1, 4, 18, 21, 29, 30, 31, 34, 35, 37, 39, 47, 52, 53, 54, 56, 57,
  59, 60, 61, 63, 65, 67, 69, 70, 71, 73, 74, 76, 78, 79, 80, 81, 82, 89,
])
assert.equal(realHookPlan.hookDimensions.every((record) => record && typeof record === 'object' && Number.isInteger(record.dim)), true)

function write(path, value = '{}\n') {
  const target = resolve(fixture, path)
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, value)
}

function git(...args) {
  return execFileSync('git', ['-C', fixture, ...args], { encoding: 'utf8' }).trim()
}

function throwsBlocked(fn, pattern) {
  assert.throws(fn, pattern)
}

function command(now = '2026-07-21T00:00:00.000Z') {
  return {
    argv: ['node', 'scripts/test-fixture.mjs'],
    cwd: '.',
    exitCode: 0,
    startedAt: now,
    finishedAt: now,
  }
}

function sandboxReceipt(manifest) {
  const manifestDigest = digestSandboxVerification(manifest)
  const callerDigest = sha256('unchanged caller repository')
  const dependencyDigest = sha256('unchanged disposable dependency view')
  const lockfile = manifest.inventory.find((row) => row.path === 'package-lock.json' && row.kind === 'file')
  return {
    materialization: 'inode-independent-copy-on-write-or-byte-copy',
    manifestVerificationBeforeDigest: manifestDigest,
    manifestVerificationAfterDigest: manifestDigest,
    callerFingerprintBeforeDigest: callerDigest,
    callerFingerprintAfterDigest: callerDigest,
    dependencyViewBeforeDigest: dependencyDigest,
    dependencyViewAfterDigest: dependencyDigest,
    dependencyLockfileSha256: lockfile.sha256,
    installedLockfileSha256: sha256('fixture hidden npm lockfile'),
    installedDependencyIdentityDigest: sha256('fixture installed dependency identity'),
    dependencyProvenance: 'caller-node-modules-copy',
    dependencyTrust: 'untrusted-local-copy',
    executionIsolation: 'disposable-repository-copy',
    containmentBackend: 'none',
    externalWriteContainment: 'unverified',
    cleanup: true,
  }
}

function deterministicPayload(dim, manifest) {
  const now = '2026-07-21T00:00:00.000Z'
  return {
    dim,
    name: `fixture-dim-${dim}`,
    planDigest: sha256('fixture-plan'),
    capabilities: ['local'],
    commandIds: [`fixture-${dim}`],
    commands: [{
      argv: ['node', 'scripts/test-fixture.mjs'],
      exitCode: 0,
      startedAt: now,
      finishedAt: now,
      stdoutSha256: sha256('fixture stdout'),
      stderrSha256: sha256(''),
      stdoutTail: 'fixture complete',
      stderrTail: '',
      generatedOutputReceipt: {
        declaredRoots: [],
        beforeDigest: sha256('fixture generated outputs'),
        afterDigest: sha256('fixture generated outputs'),
        changedPaths: [],
      },
    }],
    findings: [],
    summary: `fixture dimension ${dim} completed`,
    sandboxReceipt: sandboxReceipt(manifest),
  }
}

function modelTransport(coverageDigest) {
  return {
    promptSha256: sha256('prompt'),
    promptBytes: 6,
    responseSha256: sha256('response'),
    responseBytes: 8,
    providerRunId: 'provider-run-fixture',
    sessionId: 'provider-session-fixture',
    coverageInventoryDigest: coverageDigest,
  }
}

try {
  execFileSync('git', ['init', '-q', fixture])
  git('config', 'user.name', 'Deep Audit Fixture')
  git('config', 'user.email', 'deep-audit@example.invalid')
  write('package.json', '{"scripts":{}}\n')
  write('package-lock.json', `${JSON.stringify({
    lockfileVersion: 3,
    packages: {
      '': { devDependencies: { npm: '11.19.0' } },
      'node_modules/npm': {
        version: '11.19.0',
        resolved: 'https://registry.npmjs.org/npm/-/npm-11.19.0.tgz',
        integrity: 'sha512-T67M4L5wNm0cZ7EBLErcEkY1SmzEW/WJ+SADBzsFUY1UdAPfFHXFQtZ6SEXiK0+vzXysCvAsepbMaBTwnrAD+w==',
        bin: { npm: 'bin/npm-cli.js', npx: 'bin/npx-cli.js' },
      },
    },
  })}\n`)

  const matrix = ['export const COVERAGE = {']
  for (let dim = 1; dim <= 91; dim += 1) matrix.push(`  ${dim}: { tier: 'DETERMINISTIC' },`)
  matrix.push('}', '')
  write('scripts/tools/audit-coverage-matrix.mjs', matrix.join('\n'))

  const stage = (id, auditScope = 'none', sourceResolvers = []) => ({
    id,
    auditScope,
    generate: ['node', 'noop.mjs'],
    check: ['node', 'noop.mjs'],
    runtimeEntrypoints: [],
    sources: id === 'audit-rubric' ? ['scripts/tools/audit-coverage-matrix.mjs'] : [],
    sourceResolvers,
    sourceExcludes: [],
    outputs: [],
    outputResolvers: [],
    sourceOutputOverlaps: [],
  })
  write('scripts/data/governance-build-graph.json', `${JSON.stringify({
    $schema: '../schemas/governance-build-graph.schema.json',
    schemaVersion: 5,
    stages: [
      stage('audit-rubric', 'deep-audit-rubric', ['governance-manifest']),
      stage('fixture-two'), stage('fixture-three'), stage('fixture-four'), stage('fixture-five'), stage('fixture-six'),
    ],
  }, null, 2)}\n`)
  write('.husky/pre-commit', '#!/bin/sh\n')
  write('.husky/commit-msg', '#!/bin/sh\n')
  write('.husky/pre-push', '#!/bin/sh\n')
  write('scripts/gates/static/governance-build-graph.mjs', '// fixture global build-graph input\n')
  write('scripts/tests/gates/static/test-governance-build-graph.mjs', '// fixture global build-graph test input\n')
  write('scripts/schemas/governance-build-graph.schema.json', readFileSync(resolve(repositoryRoot, 'scripts/schemas/governance-build-graph.schema.json'), 'utf8'))
  write('packages/governance/canonical/schemas/manifest.schema.json', readFileSync(resolve(repositoryRoot, 'packages/governance/canonical/schemas/manifest.schema.json'), 'utf8'))
  write('packages/governance/canonical/manifest.json', `${JSON.stringify({
    $schema: './schemas/manifest.schema.json',
    schemaVersion: 3,
    id: 'deep-audit-fixture',
    defaultRole: 'fixture',
    outputDirectory: 'governance/generated',
    lockFile: 'governance/control-plane.lock.json',
    registries: { rules: './rules.json', roles: './roles.json', providers: './providers.json', gates: './gates.json' },
    artifactSchemas: {
      diagnostic: './schemas/diagnostic.schema.json', lock: './schemas/lock.schema.json',
      attestation: './schemas/attestation.schema.json', upgradePlan: './schemas/upgrade-plan.schema.json',
    },
    skillParityContracts: [{
      id: 'fixture-skills', sourceDirectory: 'packages/design-system/ds-canonical/skills',
      targetSelection: 'all-generated-skill-views', compare: 'content-and-mode', required: true,
    }],
    sources: [
      { id: 'fixture-rules', ownerRepo: 'fixture', path: 'packages/design-system/ds-canonical/rules', required: true },
      { id: 'dynamic-rubric', ownerRepo: 'fixture', path: 'docs/dynamic-rubric.md', required: true },
    ],
  }, null, 2)}\n`)
  for (const path of [
    'packages/governance/canonical/rules.json',
    'packages/governance/canonical/roles.json',
    'packages/governance/canonical/gates.json',
    'packages/governance/canonical/schemas/diagnostic.schema.json',
    'packages/governance/canonical/schemas/lock.schema.json',
    'packages/governance/canonical/schemas/attestation.schema.json',
    'packages/governance/canonical/schemas/upgrade-plan.schema.json',
  ]) write(path, '{}\n')
  for (const path of [
    'scripts/schemas/deep-audit-evidence-contract.schema.json',
    'scripts/schemas/ci-evidence-observation.schema.json',
    'scripts/schemas/standard-ci-evidence-observation.schema.json',
  ]) write(path, readFileSync(resolve(repositoryRoot, path), 'utf8'))
  write('packages/design-system/ds-canonical/rules/fixture.md', '# fixture rule\n')
  write('packages/design-system/ds-canonical/skills/fixture/SKILL.md', '# fixture skill\n')
  write('docs/dynamic-rubric.md', '# manifest-resolved rubric\n')
  write('docs/retired-rubric.md', '# removed rubric input\n')
  write('packages/design-system/src/components/Button/button.tsx', 'export const Button = 1\n')
  write('packages/design-system/src/components/alpha/alpha.tsx', 'export const alpha = 1\n')
  write('packages/design-system/src/components/Retired/retired.tsx', 'export const Retired = 1\n')
  write('scripts/test-fixture.mjs', 'process.stdout.write("fixture complete\\n")\n')
  write('scripts/gates/browser/verify-published-deploy.mjs', '// fixture published-deploy verifier\n')
  write('template/ds-product-template/.storybook/main.ts', 'export default {}\n')
  write('.github/workflows/mirror-to-published-template.yml', 'name: fixture mirror\n')
  // The build-graph loader validates the same closed provider registry contract as production.
  // Copy the canonical registry + schema instead of maintaining a stale, permissive mini-shape.
  write('packages/governance/canonical/providers.json', readFileSync(resolve(repositoryRoot, 'packages/governance/canonical/providers.json'), 'utf8'))
  write('packages/governance/canonical/schemas/providers.schema.json', readFileSync(resolve(repositoryRoot, 'packages/governance/canonical/schemas/providers.schema.json'), 'utf8'))
  const reviewCapabilityRegistry = JSON.parse(readFileSync(resolve(repositoryRoot, 'infra/governance/providers/review-capability-registry.json'), 'utf8'))
  const codexReviewProfile = reviewCapabilityRegistry.reviewProfiles.find((profile) => profile.id === 'codex-managed-api-sol')
  write('infra/governance/providers/review-capability-registry.json', `${JSON.stringify(reviewCapabilityRegistry, null, 2)}\n`)
  write('infra/governance/providers/review-capability-certifications.json', `${JSON.stringify({
    schemaVersion: 1,
    kind: 'review-capability-certification-ledger',
    certifications: [{
      id: 'fixture-codex-sol-v1',
      reviewProfileId: codexReviewProfile.id,
      reviewProfileDigest: sha256(stableStringify(codexReviewProfile)),
      providerId: codexReviewProfile.providerId,
      modelReleaseId: codexReviewProfile.modelReleaseId,
      entitlementId: null,
      status: 'certified',
      assuranceTier: 'maximum',
      reasoningTier: 'maximum',
      computeTier: 'maximum',
      certifiedAt: FIXTURE_CERTIFIED_AT,
      expiresAt: FIXTURE_CERTIFICATION_EXPIRES_AT,
      evidence: {
        reference: 'fixture/codex-sol-capability.json',
        sha256: sha256('fixture codex sol capability evidence'),
      },
    }],
  }, null, 2)}\n`)
  for (const path of [
    'infra/governance/providers/model-invocation-profiles.json',
    'infra/governance/providers/model-release-registry.json',
  ]) write(path, readFileSync(resolve(repositoryRoot, path), 'utf8'))
  write('infra/governance/providers/compatibility-matrix.json', readFileSync(resolve(repositoryRoot, 'infra/governance/providers/compatibility-matrix.json'), 'utf8'))
  write('infra/governance/providers/runtime-conformance.json', readFileSync(resolve(repositoryRoot, 'infra/governance/providers/runtime-conformance.json'), 'utf8'))
  write('infra/governance/inventory/managed-repos.json', readFileSync(resolve(repositoryRoot, 'infra/governance/inventory/managed-repos.json'), 'utf8'))
  write('infra/governance/desired/github.json', readFileSync(resolve(repositoryRoot, 'infra/governance/desired/github.json'), 'utf8'))
  write('infra/governance/providers/role-surface-policy.json', readFileSync(resolve(repositoryRoot, 'infra/governance/providers/role-surface-policy.json'), 'utf8'))
  write('infra/governance/trust/issuers.json', readFileSync(resolve(repositoryRoot, 'infra/governance/trust/issuers.json'), 'utf8'))
  write('infra/governance/providers/certifications.json', '{"certifications":[]}\n')
  git('add', '.')
  git('commit', '-qm', 'fixture')
  unlinkSync(resolve(fixture, 'docs/retired-rubric.md'))
  unlinkSync(resolve(fixture, 'packages/design-system/src/components/Retired/retired.tsx'))

  const graphPath = resolve(fixture, 'scripts/data/governance-build-graph.json')
  const graphDocument = JSON.parse(readFileSync(graphPath, 'utf8'))
  const poisonGraph = (mutate, pattern) => {
    const poisoned = structuredClone(graphDocument)
    mutate(poisoned)
    writeFileSync(graphPath, `${JSON.stringify(poisoned, null, 2)}\n`)
    try {
      throwsBlocked(() => prepareDeepAuditRun({
        repoRoot: fixture,
        selfProvider: 'claude',
        peerProvider: 'codex',
        selfSurface: 'local',
        peerSurface: 'local',
      }), pattern)
    } finally {
      writeFileSync(graphPath, `${JSON.stringify(graphDocument, null, 2)}\n`)
    }
  }
  poisonGraph(
    graph => { for (const item of graph.stages) item.auditScope = 'none' },
    /governance build graph schema failure/,
  )
  poisonGraph(
    graph => { graph.stages[1].auditScope = 'deep-audit-rubric' },
    /governance build graph schema failure/,
  )
  poisonGraph(
    graph => { graph.stages[0].sourceResolvers = [] },
    /deep-audit rubric self-guard is missing or unsafe:packages\/governance\/canonical\/manifest.json/,
  )
  const unsafeComponentLink = resolve(fixture, 'packages/design-system/src/components/Linked/linked.tsx')
  mkdirSync(dirname(unsafeComponentLink), { recursive: true })
  symlinkSync('../../../Button/button.tsx', unsafeComponentLink)
  try {
    throwsBlocked(() => prepareDeepAuditRun({
      repoRoot: fixture,
      selfProvider: 'claude',
      peerProvider: 'codex',
      selfSurface: 'local',
      peerSurface: 'local',
    }), /component inventory contains unsafe source/)
  } finally {
    unlinkSync(unsafeComponentLink)
  }
  console.log('✓ deep-audit rubric scope cardinality and graph/manifest self-guards fail closed')

  throwsBlocked(
    () => prepareDeepAuditRun({ repoRoot: fixture, selfProvider: 'claude', peerProvider: 'codex' }),
    /self runtime surface must be explicit/,
  )
  throwsBlocked(
    () => prepareDeepAuditRun({ repoRoot: fixture, selfProvider: 'claude', peerProvider: 'codex', selfSurface: 'local' }),
    /peer runtime surface must be explicit/,
  )

  const first = prepareDeepAuditRun({
    repoRoot: fixture,
    selfProvider: 'claude',
    peerProvider: 'codex',
    selfSurface: 'local',
    peerSurface: 'local',
  })
  assert.equal(first.repository, realpathSync(fixture))
  assert.equal(first.manifest.head, git('rev-parse', 'HEAD'))
  assert.equal(first.manifest.tree, git('rev-parse', 'HEAD^{tree}'))
  assert.equal(first.manifest.providers.self.runtimeCertification, null)
  assert.equal(first.manifest.providers.peer.runtimeCertification, null)
  assert.equal(first.manifest.providers.self.runtimeSurface, 'local')
  assert.equal(first.manifest.providers.self.runtimeProfileId, 'claude')
  assert.equal(first.manifest.providers.peer.runtimeSurface, 'local')
  assert.equal(first.manifest.providers.peer.runtimeProfileId, 'codex')
  assert.equal(first.manifest.authorProvider, 'claude')
  assert.equal(first.manifest.providerIdentityDigest, deepAuditProviderIdentityDigest({
    authorProvider: first.manifest.authorProvider,
    providers: first.manifest.providers,
    reviewSelection: first.manifest.reviewSelection,
  }))
  const listed = git('ls-files', '--cached', '--others', '--exclude-standard').split('\n').filter(Boolean).sort()
  assert.deepEqual(first.manifest.inventory.map((row) => row.path), listed)
  assert(first.manifest.inventory.some((row) => row.path === 'package-lock.json'))
  assert(first.manifest.rubricPaths.includes('docs/dynamic-rubric.md'))
  assert(!first.manifest.rubricPaths.includes('docs/retired-rubric.md'))
  assert(first.manifest.rubricPaths.includes('packages/design-system/ds-canonical/rules/fixture.md'))
  assert(!first.manifest.rubricPaths.includes('package-lock.json'))
  assert.equal(first.manifest.inventory.find((row) => row.path === 'docs/retired-rubric.md')?.kind, 'missing')
  assert.deepEqual(first.manifest.components.map((component) => component.name), ['Button', 'alpha'])
  assert.equal(first.manifest.inventory.find((row) => row.path === 'packages/design-system/src/components/Retired/retired.tsx')?.kind, 'missing')
  const omittedComponent = structuredClone(first.manifest)
  omittedComponent.components = omittedComponent.components.slice(0, 1)
  throwsBlocked(() => validateDeepAuditRunManifest(omittedComponent), /do not exactly partition/)
  const crossComponent = structuredClone(first.manifest)
  crossComponent.components[1].paths = [...crossComponent.components[0].paths]
  crossComponent.components[1].digest = crossComponent.components[0].digest
  throwsBlocked(() => validateDeepAuditRunManifest(crossComponent), /not an exact regular member/)
  assert.equal(loadActiveDeepAuditRun({ repoRoot: fixture }).manifest.runId, first.manifest.runId)
  console.log('✓ prepare freezes exact HEAD/tree/index/full inventory/rubric and permits null certifications for mechanical stages')

  throwsBlocked(
    () => prepareDeepAuditRun({
      repoRoot: fixture,
      selfProvider: 'claude',
      peerProvider: 'codex',
      selfSurface: 'local',
      peerSurface: 'local',
      authorProvider: 'codex',
      replaceActive: true,
    }),
    /REVIEW_AUTHOR_COLLISION/,
  )
  const authorCollision = structuredClone(first.manifest)
  authorCollision.authorProvider = 'codex'
  authorCollision.providerIdentityDigest = deepAuditProviderIdentityDigest({
    authorProvider: authorCollision.authorProvider,
    providers: authorCollision.providers,
    reviewSelection: authorCollision.reviewSelection,
  })
  throwsBlocked(() => validateDeepAuditRunManifest(authorCollision), /authorProvider must equal providers\.self\.id|peer provider must differ from authorProvider/)
  const identityDigestPoison = structuredClone(first.manifest)
  identityDigestPoison.providerIdentityDigest = sha256('forged author/provider binding')
  throwsBlocked(() => validateDeepAuditRunManifest(identityDigestPoison), /providerIdentityDigest mismatches/)
  const legacyManifest = structuredClone(first.manifest)
  legacyManifest.schemaVersion = 2
  throwsBlocked(() => validateDeepAuditRunManifest(legacyManifest), /run manifest identity is invalid/)
  const missingSurfaceManifest = structuredClone(first.manifest)
  delete missingSurfaceManifest.providers.peer.runtimeSurface
  throwsBlocked(() => validateDeepAuditRunManifest(missingSurfaceManifest), /invalid or open shape/)
  console.log('✓ author identity is manifest-bound; author=peer and forged provider-identity digests fail closed')

  throwsBlocked(
    () => prepareDeepAuditRun({ repoRoot: fixture, selfProvider: 'claude', peerProvider: 'codex', selfSurface: 'local', peerSurface: 'local' }),
    /active deep-audit run already exists/,
  )
  assert.equal(readdirSync(resolve(first.runRoot, '..')).length, 1)
  throwsBlocked(
    () => prepareDeepAuditRun({ repoRoot: fixture, selfProvider: 'unknown', peerProvider: 'codex', selfSurface: 'local', peerSurface: 'local', replaceActive: true }),
    /not a registered concrete runtime/,
  )
  console.log('✓ active run is exclusive and unknown providers fail closed')

  const coveragePaths = ['packages/design-system/src/components/Button/button.tsx']
  const active = loadActiveDeepAuditRun({ repoRoot: fixture })
  const ambientBin = ambientToolFixture
  const ambientNpm = resolve(ambientBin, 'npm')
  writeFileSync(ambientNpm, '#!/bin/sh\nprintf poison > \"$0.marker\"\nexit 99\n', { mode: 0o755 })
  const previousPath = process.env.PATH
  let envelope
  try {
    process.env.PATH = `${ambientBin}:${previousPath ?? ''}`
    envelope = buildDeepAuditEvidenceEnvelope({
      activeRun: active,
      evidenceKind: 'deep-audit-deterministic',
      producer: deepAuditEvidenceContract.genericProducer,
      command: command(),
      coveragePaths,
      payload: deterministicPayload(1, active.manifest),
    })
  } finally {
    if (previousPath === undefined) delete process.env.PATH
    else process.env.PATH = previousPath
  }
  assert.equal(existsSync(`${ambientNpm}.marker`), false, 'ambient npm must not participate in evidence identity')
  assert.equal(envelope.environment.npmVersion, '11.19.0')
  assert.equal(validateDeepAuditEvidenceEnvelope(envelope, {
    manifest: active.manifest,
    manifestSha256: active.manifestSha256,
    requireCurrentEnvironment: true,
    repoRoot: fixture,
  }), true)
  throwsBlocked(() => validateDeepAuditEvidenceEnvelope(envelope, {
    manifest: active.manifest,
    manifestSha256: active.manifestSha256,
  }), /explicit repository root/)
  for (const poisoned of [
    { ...envelope, runId: '00000000-0000-4000-8000-000000000000' },
    { ...envelope, manifestSha256: sha256('other run') },
    { ...envelope, coverage: { ...envelope.coverage, inventoryDigest: sha256('fake coverage') } },
    { ...envelope, unexpected: true },
  ]) {
    throwsBlocked(() => validateDeepAuditEvidenceEnvelope(poisoned, {
      manifest: active.manifest,
      manifestSha256: active.manifestSha256,
      repoRoot: fixture,
    }), /deep-audit evidence blocked/)
  }
  const foreignRuntime = { ...envelope, environment: { ...envelope.environment, nodeVersion: 'v99.0.0' } }
  assert.equal(validateDeepAuditEvidenceEnvelope(foreignRuntime, {
    manifest: active.manifest,
    manifestSha256: active.manifestSha256,
    repoRoot: fixture,
    requireCurrentEnvironment: false,
  }), true)
  throwsBlocked(() => validateDeepAuditEvidenceEnvelope(foreignRuntime, {
    manifest: active.manifest,
    manifestSha256: active.manifestSha256,
    repoRoot: fixture,
    requireCurrentEnvironment: true,
  }), /producer\/write runtime/)
  console.log('✓ stale/mixed/open/fake coverage fails; portable verifier and write-time runtime checks are separated')

  const coverageDigest = envelope.coverage.inventoryDigest
  const sandboxDigest = sha256('unchanged isolated sandbox')
  const sandboxVerificationDigest = digestSandboxVerification(active.manifest)
  const cleanInvocation = {
    path: coveragePaths[0],
    hook: 'fixture-hook.sh',
    event: 'PostToolUse',
    tool: 'Edit',
    exitCode: 0,
    outcome: 'clean',
    stdoutBytes: 0,
    stdoutSha256: sha256(''),
    stderrBytes: 0,
    stderrSha256: sha256(''),
  }
  const hookEnvelope = buildDeepAuditEvidenceEnvelope({
    activeRun: active,
    evidenceKind: 'deep-audit-hook-residue',
    producer: deepAuditEvidenceContract.genericProducer,
    command: command(),
    coveragePaths,
    payload: {
      dim: 1,
      capability: 'fixture-hook-capability',
      enforcementSuiteReceipt: {
        planSha256: sha256('hook plan'),
        commandSha256: sha256('hook suite command'),
        stdoutSha256: sha256('hook suite stdout'),
        stderrSha256: sha256(''),
        sandboxBeforeSha256: sandboxDigest,
        sandboxAfterSha256: sandboxDigest,
        sandboxVerificationDigest,
        tests: [{ test: 'test_fixture_hook.sh', observed: true }],
        suitePassed: true,
      },
      replayReceipt: {
        planSha256: sha256('hook plan'),
        inventoryDigest: coverageDigest,
        filesScanned: 1,
        invocationCount: 1,
        warningCount: 0,
        blockingCount: 0,
        sandboxBeforeSha256: sandboxDigest,
        sandboxAfterSha256: sandboxDigest,
        sandboxVerificationDigest,
        findings: [],
        invocations: [cleanInvocation],
        focusedContracts: [],
        complete: true,
      },
      sandboxReceipt: sandboxReceipt(active.manifest),
    },
  })
  assert.equal(validateDeepAuditEvidenceEnvelope(hookEnvelope, {
    manifest: active.manifest,
    manifestSha256: active.manifestSha256,
    repoRoot: fixture,
  }), true)
  const hiddenWarning = structuredClone(hookEnvelope)
  hiddenWarning.payload.replayReceipt.invocations[0].outcome = 'warning'
  hiddenWarning.payload.replayReceipt.warningCount = 1
  throwsBlocked(() => validateDeepAuditEvidenceEnvelope(hiddenWarning, {
    manifest: active.manifest,
    manifestSha256: active.manifestSha256,
    repoRoot: fixture,
  }), /findings must match every non-clean invocation/)
  console.log('✓ hook receipts allow invocation-backed focused=[] but cannot hide warning/blocking findings or sandbox drift')

  throwsBlocked(() => buildDeepAuditEvidenceEnvelope({
    activeRun: active,
    evidenceKind: 'deep-audit-judgment',
    producer: deepAuditEvidenceContract.genericProducer,
    command: command(),
    coveragePaths,
    payload: { dim: 6, findings: [], transportReceipt: modelTransport(coverageDigest) },
  }), /generic producer is forbidden/)
  throwsBlocked(() => buildDeepAuditEvidenceEnvelope({
    activeRun: active,
    evidenceKind: 'deep-audit-component-a1b',
    producer: {
      providerId: 'claude',
      runtime: 'claude-code-cli',
      runtimeSurface: 'local',
      runtimeProfileId: 'claude',
      model: 'claude-fixture',
      transport: 'external-or-orchestrator',
      runtimeCertificationDigest: null,
    },
    command: command(),
    coveragePaths,
    payload: { component: 'Button', claimsVerified: 1, falseClaims: [], transportReceipt: modelTransport(coverageDigest) },
  }), /lacks runtime certification/)
  throwsBlocked(() => buildDeepAuditEvidenceEnvelope({
    activeRun: active,
    evidenceKind: 'deep-audit-component-a1b',
    producer: {
      providerId: 'claude',
      runtime: 'claude-code-cli',
      runtimeSurface: 'cloud',
      runtimeProfileId: 'claude-code-cloud',
      model: 'claude-fixture',
      transport: 'external-or-orchestrator',
      runtimeCertificationDigest: sha256('fixture certification'),
    },
    command: command(),
    coveragePaths,
    payload: { component: 'Button', claimsVerified: 1, falseClaims: [], transportReceipt: modelTransport(coverageDigest) },
  }), /runtime surface mismatches run manifest/)
  throwsBlocked(() => buildDeepAuditEvidenceEnvelope({
    activeRun: active,
    evidenceKind: 'deep-audit-ci-enforced',
    producer: deepAuditEvidenceContract.genericProducer,
    command: command(),
    coveragePaths,
    payload: { dim: 64, capability: 'fixture-ci', receipt: { status: 'verified', reference: 'fake', sha256: sha256('fake') } },
  }), /CI trust receipt.*invalid or open shape/)
  console.log('✓ judgment/A1b reject generic and uncertified concrete providers even with complete-looking JSON')

  const items = [{ relativePath: 'deterministic/dim-1.json', envelope }]
  const written = writeDeepAuditEvidenceEnvelopeBatch({ repoRoot: fixture, items })
  assert(existsSync(written.paths[0]))
  throwsBlocked(() => writeDeepAuditEvidenceEnvelopeBatch({ repoRoot: fixture, items }), /publish root already exists/)
  throwsBlocked(
    () => writeDeepAuditEvidenceEnvelopeBatch({ repoRoot: fixture, items, appendExistingCategory: true }),
    /would overwrite existing evidence:dim-1\.json/,
  )

  const waived = prepareDeepAuditRun({
    repoRoot: fixture,
    selfProvider: 'claude',
    selfSurface: 'local',
    secondOpinionWaiver: 'user',
    replaceActive: true,
  })
  assert.equal(waived.manifest.providers.peer, null)
  assert.equal(waived.manifest.providers.self.reviewPeerId, null)
  assert.equal(waived.manifest.reviewSelection.selectionStatus, 'REVIEW-WAIVED')
  assert.equal(waived.manifest.reviewSelection.selectionReasonCode, 'USER_WAIVER')
  assert.equal(waived.manifest.reviewSelection.waiverAuthority, 'user')
  assert.equal(validateDeepAuditRunProviderBindings(waived.manifest, { repoRoot: fixture }), true)
  const forgedWaiver = structuredClone(waived.manifest)
  forgedWaiver.reviewSelection.waiverAuthority = 'agent'
  forgedWaiver.providerIdentityDigest = deepAuditProviderIdentityDigest({
    authorProvider: forgedWaiver.authorProvider,
    providers: forgedWaiver.providers,
    reviewSelection: forgedWaiver.reviewSelection,
  })
  throwsBlocked(() => validateDeepAuditRunManifest(forgedWaiver), /waiver identity is invalid/)
  throwsBlocked(() => prepareDeepAuditRun({
    repoRoot: fixture,
    selfProvider: 'claude',
    selfSurface: 'local',
    secondOpinionWaiver: 'user',
    peerProvider: 'codex',
    replaceActive: true,
  }), /cannot be combined with peer selection inputs/)

  const ambientPeerEnvironment = {
    ...process.env,
    GOVERNANCE_PEER_PROVIDER: 'codex',
    GOVERNANCE_PEER_SURFACE: 'local',
    GOVERNANCE_REVIEWER_ENTITLEMENT: 'reviewer-entitlement-fixture',
  }
  const preparedWithAmbientPeer = spawnSync(process.execPath, [
    'scripts/tools/prepare-deep-audit-run.mjs',
    '--repo-root', fixture,
    '--self-provider', 'claude',
    '--self-surface', 'local',
    '--second-opinion-waiver', 'user',
    '--replace-active',
    '--json',
  ], { cwd: repositoryRoot, encoding: 'utf8', env: ambientPeerEnvironment })
  assert.equal(preparedWithAmbientPeer.status, 0, preparedWithAmbientPeer.stderr)
  assert.equal(JSON.parse(preparedWithAmbientPeer.stdout).providers.peer, null)
  const ambientWaived = loadActiveDeepAuditRun({ repoRoot: fixture })
  assert.equal(ambientWaived.manifest.providers.peer, null)

  assert.deepEqual(resolveVerifierProviderAssertions({}, ambientPeerEnvironment), {
    selfProvider: ambientPeerEnvironment.GOVERNANCE_SELF_PROVIDER ?? null,
    peerProvider: null,
    authorProvider: ambientPeerEnvironment.GOVERNANCE_AUTHOR_PROVIDER ?? null,
  })
  assert.equal(resolveVerifierProviderAssertions({ 'peer-provider': 'codex' }, ambientPeerEnvironment).peerProvider, 'codex')
  throwsBlocked(
    () => verifyDeepAuditCoverage({ repoRoot: fixture, peerProvider: 'codex' }),
    /--peer-provider differs from the active run manifest/,
  )
  console.log('✓ exact user waiver is immutable, single-provider, and cannot be combined with peer selection')

  const second = prepareDeepAuditRun({ repoRoot: fixture, selfProvider: 'claude', peerProvider: 'codex', selfSurface: 'local', peerSurface: 'local', replaceActive: true })
  const activeSecond = loadActiveDeepAuditRun({ repoRoot: fixture })
  // A peer-bound run can still be PREPARED (the manifest records the selection),
  // but coverage verification fails closed: the model-broker execution layer
  // retired 2026-08-04, so only the waived self-review route can verify.
  throwsBlocked(
    () => verifyDeepAuditCoverage({ repoRoot: fixture, authorProvider: 'codex' }),
    /without a waived self-review are retired 2026-08-04/,
  )
  const batch = [1, 2].map((dim) => ({
    relativePath: `deterministic/dim-${dim}.json`,
    envelope: buildDeepAuditEvidenceEnvelope({
      activeRun: activeSecond,
      evidenceKind: 'deep-audit-deterministic',
      producer: deepAuditEvidenceContract.genericProducer,
      command: command(),
      coveragePaths,
      payload: deterministicPayload(dim, activeSecond.manifest),
    }),
  }))
  const published = writeDeepAuditEvidenceEnvelopeBatch({ repoRoot: fixture, items: batch })
  assert.equal(published.count, 2)
  throwsBlocked(() => writeDeepAuditEvidenceEnvelopeBatch({ repoRoot: fixture, items: batch }), /publish root already exists/)
  const originalDimOne = readFileSync(resolve(activeSecond.runRoot, 'deterministic/dim-1.json'))
  const appendItem = (dim) => ({
    relativePath: `deterministic/dim-${dim}.json`,
    envelope: buildDeepAuditEvidenceEnvelope({
      activeRun: activeSecond,
      evidenceKind: 'deep-audit-deterministic',
      producer: deepAuditEvidenceContract.genericProducer,
      command: command(),
      coveragePaths,
      payload: deterministicPayload(dim, activeSecond.manifest),
    }),
  })
  const appended = writeDeepAuditEvidenceEnvelopeBatch({
    repoRoot: fixture,
    items: [appendItem(3)],
    appendExistingCategory: true,
  })
  assert.equal(appended.count, 1)
  assert.deepEqual(readFileSync(resolve(activeSecond.runRoot, 'deterministic/dim-1.json')), originalDimOne)
  throwsBlocked(() => writeDeepAuditEvidenceEnvelopeBatch({
    repoRoot: fixture,
    items: [appendItem(2)],
    appendExistingCategory: true,
  }), /would overwrite existing evidence/)
  const transactionMarker = resolve(activeSecond.runRoot, 'deterministic/.append-transaction.json')
  writeFileSync(transactionMarker, '{}\n')
  try {
    throwsBlocked(() => writeDeepAuditEvidenceEnvelopeBatch({
      repoRoot: fixture,
      items: [appendItem(4)],
      appendExistingCategory: true,
    }), /incomplete append transaction/)
  } finally {
    unlinkSync(transactionMarker)
  }
  assert.notEqual(first.manifest.runId, second.manifest.runId)
  console.log('✓ exclusive writes plus transaction-guarded deterministic append prevent overwrite, mixed runs, and visible partial batches')

  const findingSummary = summarizeDeepAuditCompliance({
    totalGaps: 0,
    envelopes: [{
      evidenceKind: 'deep-audit-judgment',
      payload: {
        findings: [{ problem: 'complete-looking evidence still contains a material finding' }],
        accessReceipt: { status: 'verified' },
        sandboxReceipt: { dependencyTrust: 'trusted-attested', externalWriteContainment: 'verified' },
      },
    }],
  })
  assert.deepEqual({
    coverageStatus: findingSummary.coverageStatus,
    complianceStatus: findingSummary.complianceStatus,
    promotionEligible: findingSummary.promotionEligible,
    status: findingSummary.status,
  }, {
    coverageStatus: 'complete',
    complianceStatus: 'findings-present',
    promotionEligible: false,
    status: 'complete-with-findings',
  })
  const downgradedSummary = summarizeDeepAuditCompliance({
    totalGaps: 0,
    envelopes: [{
      evidenceKind: 'deep-audit-deterministic',
      payload: { sandboxReceipt: { dependencyTrust: 'untrusted-local-copy', externalWriteContainment: 'unverified' } },
    }],
  })
  assert.equal(downgradedSummary.complianceStatus, 'blocked')
  // 2026-08-04 §7 item 9: promotion is an achievable gate — complete coverage with zero findings.
  // A trust downgrade stays loudly visible through complianceStatus ('blocked') and the counts,
  // but no longer forces the gate structurally false: in this deployment (no certified peer, no
  // Netlify credential) the old conjunction made promotionEligible a constant, and a gate that can
  // never pass carries no information.
  assert.equal(downgradedSummary.promotionEligible, true)

  assert.deepEqual(parseVerifierArgs(['--require', 'coverage', '--json']), {
    json: true,
    require: 'coverage',
  })
  assert.equal(parseVerifierArgs([]).require, 'promotion')
  throwsBlocked(() => parseVerifierArgs(['--require=trust']), /--require must be coverage or promotion/)
  throwsBlocked(
    () => parseVerifierArgs(['--require=coverage', '--require=promotion']),
    /--require may only be provided once/,
  )
  assert.equal(verifierExitCode({ coverageStatus: 'complete', promotionEligible: false }, 'coverage'), 0)
  assert.equal(verifierExitCode({ coverageStatus: 'incomplete', promotionEligible: true }, 'coverage'), 1)
  assert.equal(verifierExitCode({ coverageStatus: 'complete', promotionEligible: false }), 1)
  assert.equal(verifierExitCode({ coverageStatus: 'complete', promotionEligible: true }, 'promotion'), 0)

  const deterministicPlanState = loadDeterministicDeepAuditPlan({ repoRoot: repositoryRoot })
  const dim83 = deterministicPlanState.dimensionByNumber.get(83)
  const unobservedCoverage = expandDeterministicCoverage(deterministicPlanState, activeSecond.manifest, 83)
  const unobservedCommand = {
    ...command(),
    argv: canonicalDeterministicUnobservedRunnerArgv({
      dim: 83,
      reasonCode: NETLIFY_LIVE_UNOBSERVED_REASON,
    }),
  }
  const unobservedEnvelope = buildDeepAuditEvidenceEnvelope({
    activeRun: activeSecond,
    evidenceKind: 'deep-audit-deterministic',
    producer: deepAuditEvidenceContract.genericProducer,
    command: unobservedCommand,
    coveragePaths: unobservedCoverage.inventoryPaths,
    payload: {
      dim: 83,
      name: dim83.name,
      planDigest: deterministicPlanState.planDigest,
      capabilities: ['local', 'network', 'published-release'],
      commandIds: ['published-live-deploy'],
      status: 'UNOBSERVED',
      reasonCode: NETLIFY_LIVE_UNOBSERVED_REASON,
      credentialReferences: {
        required: [...NETLIFY_LIVE_CREDENTIAL_REFERENCES],
        observed: [],
      },
      observedAt: unobservedCommand.finishedAt,
      summary: 'Published live deployment was not observed because no accepted credential reference was supplied.',
    },
  })
  assert.deepEqual(
    validateDeterministicReceipt(unobservedEnvelope, 83, activeSecond, deterministicPlanState),
    { status: 'UNOBSERVED', reasonCode: NETLIFY_LIVE_UNOBSERVED_REASON },
  )
  for (const poison of [
    envelope => { envelope.payload.reasonCode = 'CREDENTIAL_UNKNOWN' },
    envelope => { envelope.payload.credentialReferences.observed = ['NETLIFY_PREVIEW_PASSWORD'] },
    envelope => { envelope.command.argv = ['node', 'scripts/tools/run-deterministic-deep-audit.mjs', '--dims=83'] },
  ]) {
    const poisoned = structuredClone(unobservedEnvelope)
    poison(poisoned)
    throwsBlocked(
      () => validateDeterministicReceipt(poisoned, 83, activeSecond, deterministicPlanState),
      /deep-audit coverage verification failed closed/,
    )
  }
  const unobservedSummary = summarizeDeepAuditCompliance({
    totalGaps: 0,
    envelopes: [unobservedEnvelope],
  })
  assert.equal(unobservedSummary.coverageStatus, 'complete')
  assert.equal(unobservedSummary.complianceStatus, 'blocked')
  // Achievable-gate semantics (2026-08-04 §7 item 9): the typed UNOBSERVED downgrade stays loudly
  // visible via complianceStatus/trustDowngrades, but no longer forces promotion structurally false.
  assert.equal(unobservedSummary.promotionEligible, true)
  assert.equal(unobservedSummary.trustDowngrades.unobservedDeterministicCoverage, 1)
  assert.equal(verifierExitCode(unobservedSummary, 'coverage'), 0)
  assert.equal(verifierExitCode(unobservedSummary), 0)
  console.log('✓ coverage-only completion accepts typed UNOBSERVED evidence without hiding trust downgrades')

  // Tree-poison probes need a WAIVED active run: the retirement gate (2026-08-04)
  // rejects peer-bound manifests before any evidence tree is scanned.
  prepareDeepAuditRun({
    repoRoot: fixture,
    selfProvider: 'claude',
    selfSurface: 'local',
    secondOpinionWaiver: 'user',
    replaceActive: true,
  })
  const activePoison = loadActiveDeepAuditRun({ repoRoot: fixture })
  writeDeepAuditEvidenceEnvelopeBatch({
    repoRoot: fixture,
    items: [{
      relativePath: 'deterministic/dim-1.json',
      envelope: buildDeepAuditEvidenceEnvelope({
        activeRun: activePoison,
        evidenceKind: 'deep-audit-deterministic',
        producer: deepAuditEvidenceContract.genericProducer,
        command: command(),
        coveragePaths,
        payload: deterministicPayload(1, activePoison.manifest),
      }),
    }],
  })
  const alias = resolve(activePoison.runRoot, 'deterministic/dim-1-alias.json')
  linkSync(resolve(activePoison.runRoot, 'deterministic/dim-1.json'), alias)
  throwsBlocked(() => verifyDeepAuditCoverage({ repoRoot: fixture }), /hard-link evidence/)
  unlinkSync(alias)
  const outside = resolve(fixture, 'outside-hook-evidence')
  mkdirSync(outside)
  const hookLink = resolve(activePoison.runRoot, 'hook-residue')
  symlinkSync(outside, hookLink)
  throwsBlocked(() => verifyDeepAuditCoverage({ repoRoot: fixture }), /symbolic-link evidence/)
  unlinkSync(hookLink)
  const legacy = resolve(activePoison.deepAuditRoot, 'judgment')
  mkdirSync(legacy)
  writeFileSync(resolve(legacy, 'flat.json'), '{"status":"verified"}\n')
  throwsBlocked(() => verifyDeepAuditCoverage({ repoRoot: fixture }), /legacy\/poisoned flat evidence/)
  rmSync(legacy, { recursive: true, force: true })
  console.log('✓ hardlink, symlink and legacy flat JSON poison all fail before plan/evidence claims are considered')

  const stalePath = resolve(fixture, 'untracked-after-prepare.txt')
  writeFileSync(stalePath, 'stale\n')
  throwsBlocked(() => loadActiveDeepAuditRun({ repoRoot: fixture, requireCurrent: true }), /active run is stale/)
  unlinkSync(stalePath)

  const third = prepareDeepAuditRun({ repoRoot: fixture, selfProvider: 'claude', peerProvider: 'codex', selfSurface: 'local', peerSurface: 'local', replaceActive: true })
  const activeThird = loadActiveDeepAuditRun({ repoRoot: fixture })
  const originalManifestBytes = readFileSync(activeThird.manifestPath)
  const originalPointerBytes = readFileSync(activeThird.activePath)
  const assertRubricProjectionTamperBlocked = mutate => {
    const poisoned = structuredClone(activeThird.manifest)
    mutate(poisoned)
    poisoned.rubricPaths.sort()
    poisoned.rubricDigest = digestInventoryRows(poisoned.inventory, poisoned.rubricPaths)
    const poisonedBytes = Buffer.from(`${stableStringify(poisoned, 2)}\n`)
    writeFileSync(activeThird.manifestPath, poisonedBytes)
    writeFileSync(activeThird.activePath, `${stableStringify({
      schemaVersion: 1,
      evidenceKind: 'deep-audit-active-run',
      runId: poisoned.runId,
      manifestSha256: sha256(poisonedBytes),
    }, 2)}\n`)
    try {
      throwsBlocked(() => loadActiveDeepAuditRun({ repoRoot: fixture, requireCurrent: true }), /rubric projection differs/)
    } finally {
      writeFileSync(activeThird.manifestPath, originalManifestBytes)
      writeFileSync(activeThird.activePath, originalPointerBytes)
    }
  }
  assertRubricProjectionTamperBlocked(manifest => {
    manifest.rubricPaths = manifest.rubricPaths.filter((path) => path !== 'docs/dynamic-rubric.md')
  })
  assertRubricProjectionTamperBlocked(manifest => { manifest.rubricPaths.push('package-lock.json') })
  assertRubricProjectionTamperBlocked(manifest => { manifest.rubricPaths.push('docs/retired-rubric.md') })
  const good = buildDeepAuditEvidenceEnvelope({
    activeRun: activeThird,
    evidenceKind: 'deep-audit-deterministic',
    producer: deepAuditEvidenceContract.genericProducer,
    command: command(),
    coveragePaths,
    payload: deterministicPayload(1, activeThird.manifest),
  })
  const bad = { ...good, payload: deterministicPayload(2, activeThird.manifest), coverage: { ...good.coverage, inventoryDigest: sha256('poison') } }
  throwsBlocked(() => writeDeepAuditEvidenceEnvelopeBatch({
    repoRoot: fixture,
    items: [
      { relativePath: 'deterministic/dim-1.json', envelope: good },
      { relativePath: 'deterministic/dim-2.json', envelope: bad },
    ],
  }), /inventoryDigest mismatches/)
  assert.equal(existsSync(resolve(activeThird.runRoot, 'deterministic')), false)
  assert.equal(loadActiveDeepAuditRun({ repoRoot: fixture }).manifest.runId, third.manifest.runId)
  console.log('✓ stale worktrees and invalid batch members fail without publishing partial evidence')

  throwsBlocked(() => prepareDeepAuditRun({
    repoRoot: fixture,
    selfProvider: 'claude',
    peerProvider: 'codex',
    selfRuntime: 'claude-code-cli',
    selfSurface: 'cloud',
    peerSurface: 'local',
    replaceActive: true,
  }), /runtime identity\/surface tuple is unregistered/)
  throwsBlocked(() => prepareDeepAuditRun({
    repoRoot: fixture,
    selfProvider: 'claude',
    peerProvider: 'codex',
    selfSurface: 'satellite',
    peerSurface: 'local',
    replaceActive: true,
  }), /runtime surface is unregistered/)
  const mixedSurface = prepareDeepAuditRun({
    repoRoot: fixture,
    selfProvider: 'claude',
    peerProvider: 'codex',
    selfRuntime: 'claude-code-cloud',
    peerRuntime: 'codex-desktop',
    selfSurface: 'cloud',
    peerSurface: 'remote-control',
    replaceActive: true,
  })
  assert.deepEqual({
    runtime: mixedSurface.manifest.providers.self.runtimeIdentity,
    surface: mixedSurface.manifest.providers.self.runtimeSurface,
    profile: mixedSurface.manifest.providers.self.runtimeProfileId,
  }, { runtime: 'claude-code-cloud', surface: 'cloud', profile: 'claude-code-cloud' })
  assert.deepEqual({
    runtime: mixedSurface.manifest.providers.peer.runtimeIdentity,
    surface: mixedSurface.manifest.providers.peer.runtimeSurface,
    profile: mixedSurface.manifest.providers.peer.runtimeProfileId,
  }, { runtime: 'codex-desktop', surface: 'remote-control', profile: 'codex-desktop-remote' })
  assert.equal(validateDeepAuditRunProviderBindings(mixedSurface.manifest, { repoRoot: fixture }), true)
  const compatibilityPath = resolve(fixture, 'infra/governance/providers/compatibility-matrix.json')
  const compatibilityBytes = readFileSync(compatibilityPath)
  const poisonedCompatibility = JSON.parse(compatibilityBytes.toString('utf8'))
  poisonedCompatibility.providers['claude-code'].runtimeKinds['claude-code-cloud'].runtimeProfilesBySurface.cloud = 'codex-cloud'
  writeFileSync(compatibilityPath, `${JSON.stringify(poisonedCompatibility, null, 2)}\n`)
  try {
    throwsBlocked(
      () => validateDeepAuditRunProviderBindings(mixedSurface.manifest, { repoRoot: fixture }),
      /compatibility\/runtime profile authority is invalid|provider compatibility\/profile binding is stale/,
    )
  } finally {
    writeFileSync(compatibilityPath, compatibilityBytes)
  }
  const runtimeProfilePath = resolve(fixture, 'infra/governance/providers/runtime-conformance.json')
  const runtimeProfileBytes = readFileSync(runtimeProfilePath)
  const poisonedProfile = JSON.parse(runtimeProfileBytes.toString('utf8'))
  poisonedProfile.providers.find((profile) => profile.id === 'claude-code-cloud').certificationSurface = 'local'
  writeFileSync(runtimeProfilePath, `${JSON.stringify(poisonedProfile, null, 2)}\n`)
  try {
    throwsBlocked(
      () => validateDeepAuditRunProviderBindings(mixedSurface.manifest, { repoRoot: fixture }),
      /compatibility\/runtime profile authority is invalid/,
    )
  } finally {
    writeFileSync(runtimeProfilePath, runtimeProfileBytes)
  }
  const manifestBytes = readFileSync(mixedSurface.manifestPath)
  const pointerBytes = readFileSync(mixedSurface.activePath)
  const staleReviewManifest = structuredClone(mixedSurface.manifest)
  staleReviewManifest.providers.self.reviewTransport = 'stale-managed-review-transport'
  staleReviewManifest.providerIdentityDigest = deepAuditProviderIdentityDigest({
    authorProvider: staleReviewManifest.authorProvider,
    providers: staleReviewManifest.providers,
    reviewSelection: staleReviewManifest.reviewSelection,
  })
  const staleReviewBytes = Buffer.from(`${stableStringify(staleReviewManifest, 2)}\n`)
  writeFileSync(mixedSurface.manifestPath, staleReviewBytes)
  writeFileSync(mixedSurface.activePath, `${stableStringify({
    ...JSON.parse(pointerBytes.toString('utf8')),
    manifestSha256: sha256(staleReviewBytes),
  }, 2)}\n`)
  try {
    throwsBlocked(
      () => verifyDeepAuditCoverage({ repoRoot: fixture }),
      /provider compatibility\/profile binding is stale/,
    )
  } finally {
    writeFileSync(mixedSurface.manifestPath, manifestBytes)
    writeFileSync(mixedSurface.activePath, pointerBytes)
  }
  console.log('✓ explicit local/cloud/remote-control tuples resolve through compatibility/profile; missing, unknown, and mismatched surfaces fail closed')
} finally {
  rmSync(fixture, { recursive: true, force: true })
  rmSync(ambientToolFixture, { recursive: true, force: true })
}

console.log('✅ immutable deep-audit evidence contract/verifier attack tests PASS')
