import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import test from 'node:test'
import Ajv2020 from 'ajv/dist/2020.js'
import {
  DEFAULT_REPO_ROOT,
  HARNESS_SETUP_OUTER_RESERVE_MS,
  HARNESS_DOMAIN_TAXONOMY,
  REQUIRED_HARNESS_DOMAINS,
  deriveAuthorityAllHarnessTimeoutMs,
  deriveHarnessAggregateTimeoutMs,
  deriveHarnessCheckerMutationCoverage,
  readHarnessAuthorityContracts,
  readHarnessRegistry,
  validateHarnessAuthorityContractDocument,
  validateHarnessAuthorityContracts,
  validateHarnessRegistry,
  validateHarnessSharedAuthorityClosures,
} from '../lib/harness-registry.mjs'
import { HARNESS_REST_PART, harnessExecutionParts } from '../lib/harness-runner.mjs'
import { projectHarnessTimeoutOverrides } from '../lib/harness-source-inventory.mjs'
import { GATE_META_LANE_CLEANUP_RESERVE_MS } from '../../../scripts/lib/gate-meta-test-inventory.mjs'

const registry = readHarnessRegistry()
const authorityContract = readHarnessAuthorityContracts()
const META_TEST_INVENTORY_SCRIPT = 'scripts/gates/static/audit-gate-meta-test-coverage.mjs'
const META_TEST_INVENTORY_ARGS = ['--check']

const writeFixtureFile = (root, path, body) => {
  const target = join(root, path)
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, body)
}

test('shared closed-tool authority closure binds thin adapter, byte projections, manifests, mirror and npm pack', () => {
  const fixtureRoot = mkdtempSync(join(tmpdir(), 'harness-shared-authority-'))
  const closure = structuredClone(authorityContract.sharedAuthorityClosures[0])
  const canonicalPath = 'packages/governance/src/closed-tool-execution.mjs'
  const canonicalBody = "export const closedToolFixture = 'canonical'\n"
  const canonicalDigest = createHash('sha256').update(canonicalBody).digest('hex')
  const managedDestination = closure.managedFileProjection.destination
  const managedArtifactName = `${createHash('sha256').update(managedDestination).digest('hex')}.blob`
  const managedArtifactRelative = `consumer/managed-files/${managedArtifactName}`
  const managedArtifactPath = `${closure.managedFileProjection.artifactRoot}/${managedArtifactName}`
  const sourcePaths = new Map([
    [closure.canonicalSourceId, canonicalPath],
    [closure.adapter.sourceId, 'scripts/lib/closed-tool-execution.mjs'],
    ['exact-fork-governance-builder', 'scripts/generators/build-fork-governance.mjs'],
    ['exact-published-template-mirror-builder', 'scripts/tools/build-published-template-mirror.mjs'],
    ['exact-published-template-mirror-policy', 'scripts/data/published-template-mirror-policy.json'],
    ['governance-package-contract', 'packages/governance/package.json'],
    ['release-bom-builder', 'scripts/tools/build-release-bom.mjs'],
  ])
  const manifest = {
    sources: [...sourcePaths].map(([id, path]) => ({
      id,
      ownerRepo: 'design-system',
      path,
      required: true,
    })),
  }
  const ownerCommand = ['node', 'fixture-shared-authority-owner.mjs']
  const ownerCommandByPath = new Map(closure.executedTestOwners.map(owner => [owner.path, ownerCommand]))
  const fixtureRegistry = { entries: [{ commands: [ownerCommand] }] }

  try {
    writeFixtureFile(fixtureRoot, canonicalPath, canonicalBody)
    writeFixtureFile(
      fixtureRoot,
      'scripts/lib/closed-tool-execution.mjs',
      "// Fixture thin adapter.\nexport * from '../../packages/governance/src/closed-tool-execution.mjs'\n",
    )
    writeFixtureFile(
      fixtureRoot,
      'scripts/generators/build-fork-governance.mjs',
      [
        "const source = 'packages/governance/src/closed-tool-execution.mjs'",
        "const common = 'common/closed-tool-execution.mjs'",
        "const consumer = 'consumer/lib/closed-tool-execution.mjs'",
        "const destination = 'scripts/lib/closed-tool-execution.mjs'",
        "const artifacts = 'consumer/managed-files/'",
        '',
      ].join('\n'),
    )
    writeFixtureFile(
      fixtureRoot,
      'scripts/tools/build-published-template-mirror.mjs',
      [
        "const source = 'packages/governance/src/closed-tool-execution.mjs'",
        "const destination = 'scripts/lib/closed-tool-execution.mjs'",
        '',
      ].join('\n'),
    )
    writeFixtureFile(
      fixtureRoot,
      'scripts/data/published-template-mirror-policy.json',
      `${JSON.stringify({
        schemaVersion: 2,
        exactPaths: [managedDestination],
        generatedExactPaths: [],
        pathPrefixes: [],
      }, null, 2)}\n`,
    )
    writeFixtureFile(
      fixtureRoot,
      'packages/governance/package.json',
      `${JSON.stringify({
        name: '@qijenchen/governance',
        type: 'module',
        files: ['src'],
        exports: {
          './closed-tool-execution': './src/closed-tool-execution.mjs',
        },
      }, null, 2)}\n`,
    )
    const releaseBuilderBody = [
      'const packageSources = [',
      "  ['@qijenchen/governance', 'packages/governance/package.json', [",
      "    'package/src/closed-tool-execution.mjs',",
      '  ]],',
      ']',
      '',
    ].join('\n')
    writeFixtureFile(fixtureRoot, 'scripts/tools/build-release-bom.mjs', releaseBuilderBody)
    for (const projection of closure.directProjections) {
      writeFixtureFile(fixtureRoot, projection.path, canonicalBody)
    }
    writeFixtureFile(fixtureRoot, managedArtifactPath, canonicalBody)
    const corpusLock = {
      schemaVersion: 1,
      kind: 'fork-governance-corpus-lock',
      hashAlgorithm: 'sha256',
      entries: [
        {
          file: 'common/closed-tool-execution.mjs',
          sha256: canonicalDigest,
          source: canonicalPath,
          destination: null,
        },
        {
          file: 'consumer/lib/closed-tool-execution.mjs',
          sha256: canonicalDigest,
          source: canonicalPath,
          destination: null,
        },
        {
          file: managedArtifactRelative,
          sha256: canonicalDigest,
          source: canonicalPath,
          destination: managedDestination,
        },
      ],
    }
    writeFixtureFile(
      fixtureRoot,
      'packages/design-system/ds-canonical/fork/governance.lock',
      `${JSON.stringify(corpusLock, null, 2)}\n`,
    )
    writeFixtureFile(
      fixtureRoot,
      'packages/design-system/ds-canonical/fork/manifest.json',
      `${JSON.stringify({
        kind: 'provider-neutral-fork-manifest',
        consumer: {
          managedFiles: { [managedDestination]: managedArtifactRelative },
          materialization: { exactPaths: [managedDestination] },
        },
      }, null, 2)}\n`,
    )
    const consumerLockBody = `${JSON.stringify({
      payload: { managedFiles: { [managedDestination]: canonicalDigest } },
    }, null, 2)}\n`
    writeFixtureFile(
      fixtureRoot,
      'packages/design-system/ds-canonical/fork/consumer/lock.json',
      consumerLockBody,
    )
    writeFixtureFile(
      fixtureRoot,
      'template/ds-product-template/governance/lock.json',
      consumerLockBody,
    )
    for (const owner of closure.executedTestOwners) {
      writeFixtureFile(fixtureRoot, owner.path, owner.path === 'scripts/tests/test-release-bom.mjs'
        ? "execFileSync('npm', ['pack', 'packages/governance'])\n"
        : '// fixture execution owner\n')
    }

    assert.equal(
      validateHarnessSharedAuthorityClosures([closure], {
        registry: fixtureRegistry,
        repoRoot: fixtureRoot,
        manifest,
        ownerCommandByPath,
      }),
      closure,
    )

    const missingProjection = structuredClone(closure)
    missingProjection.directProjections.pop()
    assert.throws(
      () => validateHarnessSharedAuthorityClosures([missingProjection], {
        registry: fixtureRegistry,
        repoRoot: fixtureRoot,
        manifest,
        ownerCommandByPath,
      }),
      /direct projection inventory is incomplete/,
    )

    const duplicatedDomainAuthority = structuredClone(fixtureRegistry)
    duplicatedDomainAuthority.entries[0].authorityPaths = [canonicalPath]
    assert.throws(
      () => validateHarnessSharedAuthorityClosures([closure], {
        registry: duplicatedDomainAuthority,
        repoRoot: fixtureRoot,
        manifest,
        ownerCommandByPath,
      }),
      /manually duplicated into domain authorityPaths/,
    )

    writeFixtureFile(
      fixtureRoot,
      'scripts/lib/closed-tool-execution.mjs',
      "export const bypass = true\nexport * from '../../packages/governance/src/closed-tool-execution.mjs'\n",
    )
    assert.throws(
      () => validateHarnessSharedAuthorityClosures([closure], {
        registry: fixtureRegistry,
        repoRoot: fixtureRoot,
        manifest,
        ownerCommandByPath,
      }),
      /behavior beyond the one static re-export/,
    )
    writeFixtureFile(
      fixtureRoot,
      'scripts/lib/closed-tool-execution.mjs',
      "// Fixture thin adapter.\nexport * from '../../packages/governance/src/closed-tool-execution.mjs'\n",
    )

    writeFixtureFile(fixtureRoot, closure.directProjections[0].path, 'tampered\n')
    assert.throws(
      () => validateHarnessSharedAuthorityClosures([closure], {
        registry: fixtureRegistry,
        repoRoot: fixtureRoot,
        manifest,
        ownerCommandByPath,
      }),
      /not canonical-byte-exact/,
    )
    writeFixtureFile(fixtureRoot, closure.directProjections[0].path, canonicalBody)

    writeFixtureFile(fixtureRoot, managedArtifactPath, 'tampered managed artifact\n')
    assert.throws(
      () => validateHarnessSharedAuthorityClosures([closure], {
        registry: fixtureRegistry,
        repoRoot: fixtureRoot,
        manifest,
        ownerCommandByPath,
      }),
      /managed-file artifact is not canonical-byte-exact/,
    )
    writeFixtureFile(fixtureRoot, managedArtifactPath, canonicalBody)

    const missingSharedOwner = structuredClone(closure)
    missingSharedOwner.executedTestOwners.pop()
    assert.throws(
      () => validateHarnessSharedAuthorityClosures([missingSharedOwner], {
        registry: fixtureRegistry,
        repoRoot: fixtureRoot,
        manifest,
        ownerCommandByPath,
      }),
      /execution-owner closure is incomplete/,
    )

    const missingOwnerTopology = new Map(ownerCommandByPath)
    missingOwnerTopology.delete(closure.executedTestOwners[0].path)
    assert.throws(
      () => validateHarnessSharedAuthorityClosures([closure], {
        registry: fixtureRegistry,
        repoRoot: fixtureRoot,
        manifest,
        ownerCommandByPath: missingOwnerTopology,
      }),
      /execution owner is absent from the source inventory/,
    )

    const unregisteredOwnerRegistry = { entries: [{ commands: [] }] }
    assert.throws(
      () => validateHarnessSharedAuthorityClosures([closure], {
        registry: unregisteredOwnerRegistry,
        repoRoot: fixtureRoot,
        manifest,
        ownerCommandByPath,
      }),
      /execution owner has no registered Harness command/,
    )

    const sourceBindingPoison = structuredClone(manifest)
    sourceBindingPoison.sources.find(source => source.id === closure.canonicalSourceId).path =
      'scripts/lib/closed-tool-execution.mjs'
    assert.throws(
      () => validateHarnessSharedAuthorityClosures([closure], {
        registry: fixtureRegistry,
        repoRoot: fixtureRoot,
        manifest: sourceBindingPoison,
        ownerCommandByPath,
      }),
      /canonical manifest binding drifted/,
    )

    const dilutedSharedClaims = structuredClone(closure)
    dilutedSharedClaims.claims.proves = ['A generic shared runtime exists without an exact projection guarantee.']
    assert.throws(
      () => validateHarnessSharedAuthorityClosures([dilutedSharedClaims], {
        registry: fixtureRegistry,
        repoRoot: fixtureRoot,
        manifest,
        ownerCommandByPath,
      }),
      /shared claims are not the exact closed projection/,
    )

    const poisonedCorpusLock = structuredClone(corpusLock)
    poisonedCorpusLock.entries.find(entry => entry.file === 'common/closed-tool-execution.mjs').sha256 =
      '0'.repeat(64)
    writeFixtureFile(
      fixtureRoot,
      'packages/design-system/ds-canonical/fork/governance.lock',
      `${JSON.stringify(poisonedCorpusLock, null, 2)}\n`,
    )
    assert.throws(
      () => validateHarnessSharedAuthorityClosures([closure], {
        registry: fixtureRegistry,
        repoRoot: fixtureRoot,
        manifest,
        ownerCommandByPath,
      }),
      /fork lock binding is absent or divergent/,
    )
    writeFixtureFile(
      fixtureRoot,
      'packages/design-system/ds-canonical/fork/governance.lock',
      `${JSON.stringify(corpusLock, null, 2)}\n`,
    )

    writeFixtureFile(
      fixtureRoot,
      'scripts/tools/build-release-bom.mjs',
      releaseBuilderBody.replace("    'package/src/closed-tool-execution.mjs',\n", ''),
    )
    assert.throws(
      () => validateHarnessSharedAuthorityClosures([closure], {
        registry: fixtureRegistry,
        repoRoot: fixtureRoot,
        manifest,
        ownerCommandByPath,
      }),
      /does not require the closed-tool npm archive entry/,
    )
    writeFixtureFile(fixtureRoot, 'scripts/tools/build-release-bom.mjs', releaseBuilderBody)

    const authorityPoisonedManifest = structuredClone(manifest)
    authorityPoisonedManifest.sources.push({
      id: 'forbidden-generated-projection-authority',
      ownerRepo: 'design-system',
      path: closure.directProjections[0].path,
      required: true,
    })
    assert.throws(
      () => validateHarnessSharedAuthorityClosures([closure], {
        registry: fixtureRegistry,
        repoRoot: fixtureRoot,
        manifest: authorityPoisonedManifest,
        ownerCommandByPath,
      }),
      /promoted to canonical authority/,
    )
  } finally {
    rmSync(fixtureRoot, { recursive: true, force: true })
  }
})

test('Harness registry is closed, complete and bound to real no-symlink authority and test paths', () => {
  const schema = JSON.parse(readFileSync(resolve(DEFAULT_REPO_ROOT, 'infra/governance/schemas/harness-registry.schema.json'), 'utf8'))
  const validate = new Ajv2020({ allErrors: true, strict: true }).compile(schema)
  assert.equal(validate(registry), true, new Ajv2020().errorsText(validate.errors))
  const authoritySchema = JSON.parse(readFileSync(resolve(DEFAULT_REPO_ROOT, 'infra/governance/schemas/harness-authority-contracts.schema.json'), 'utf8'))
  const validateAuthority = new Ajv2020({ allErrors: true, strict: true }).compile(authoritySchema)
  assert.equal(validateAuthority(authorityContract), true, new Ajv2020().errorsText(validateAuthority.errors))
  assert.equal(validateHarnessRegistry(registry), true)
  assert.equal(validateHarnessAuthorityContractDocument(authorityContract, { registry }), authorityContract)
  assert.deepEqual(registry.requiredDomains, REQUIRED_HARNESS_DOMAINS)
  assert.deepEqual(registry.domainTaxonomy, HARNESS_DOMAIN_TAXONOMY)
  assert.equal(registry.authorityContract.schemaVersion, 2)
  assert.equal(authorityContract.schemaVersion, 2)
  assert.equal(
    registry.sharedAuthorityPolicy,
    'shared-closures-live-once-in-the-authority-contract-and-are-not-duplicated-across-domain-authority-paths',
  )
  assert.deepEqual(registry.entries.slice(0, REQUIRED_HARNESS_DOMAINS.length).map(entry => entry.domain), REQUIRED_HARNESS_DOMAINS)
  const hookCommand = ['node', 'infra/governance/bin/run-harness-suite.mjs', '--suite', 'canonical-hook-behavioral']
  assert.ok(registry.entries.find(entry => entry.domain === 'fake-green').commands.some(command => JSON.stringify(command) === JSON.stringify(hookCommand)))
  assert.equal(
    registry.runner.timeoutOverrides.find(override => JSON.stringify(override.command) === JSON.stringify(hookCommand)).timeoutMs,
    1_860_000,
  )
  assert.deepEqual(registry.runner.requiredConsumers.map(consumer => consumer.path), [
    '.devcontainer/post-create.mjs',
  ])
  assert.deepEqual(registry.runner.requiredConsumers.at(-1), {
    path: '.devcontainer/post-create.mjs',
    invocationKind: 'js-authority-setup-wrapper',
    argv: ['node', '.devcontainer/post-create.mjs'],
  })
  const cloudEntry = registry.entries.find(entry => entry.domain === 'cloud')
  assert.ok(cloudEntry.testPaths.includes('infra/governance/test/authority-setup.test.mjs'))
  assert.ok(cloudEntry.authorityPaths.includes('scripts/lib/verified-exact-npm-runtime.mjs'))
  assert.ok(cloudEntry.authorityPaths.includes('package.json'))
  assert.ok(cloudEntry.authorityPaths.includes('scripts/gates/static/setup-authority-governance.mjs'))
  assert.ok(cloudEntry.authorityPaths.includes('scripts/setup-workspace.mjs'))
  assert.ok(cloudEntry.authorityPaths.includes('scripts/setup-provider-cli-toolchain.mjs'))
  assert.ok(cloudEntry.authorityPaths.includes('infra/governance/bin/run-harnesses.mjs'))

  const bootstrapAuthorityPaths = [
    'infra/governance/bin/consumerctl.mjs',
    'infra/governance/lib/consumer-bootstrap.mjs',
    'infra/governance/schemas/consumer-bootstrap-plan.schema.json',
    'infra/governance/schemas/consumer-bootstrap-snapshot-verification.schema.json',
    'infra/governance/schemas/consumer-bootstrap-readback-verification.schema.json',
    'infra/governance/schemas/consumer-bootstrap-promotion-proposal.schema.json',
    'infra/governance/schemas/consumer-fanout-review.schema.json',
    'infra/governance/schemas/consumer-fanout-dispatch-evidence.schema.json',
    'infra/governance/schemas/managed-repos.schema.json',
  ]
  for (const domain of ['upgrade', 'fleet']) {
    const entry = registry.entries.find(candidate => candidate.domain === domain)
    assert.ok(entry.testPaths.includes('infra/governance/test/consumerctl.test.mjs'))
    for (const path of bootstrapAuthorityPaths) {
      assert.ok(entry.authorityPaths.includes(path), `${domain} Harness lost bootstrap authority traceability for ${path}`)
    }
  }

  const openShape = structuredClone(registry)
  openShape.entries[0].unreviewedClaim = true
  assert.equal(validate(openShape), false, 'Harness registry accepted an unreviewed claim field')

  const escapedPath = structuredClone(registry)
  escapedPath.entries[0].authorityPaths[0] = '../outside'
  assert.equal(validate(escapedPath), false, 'Harness registry accepted a path escape')

  const broadOnlyAuthority = structuredClone(registry)
  broadOnlyAuthority.entries[0].authorityPaths.push('AGENTS.md')
  assert.throws(
    () => validateHarnessRegistry(broadOnlyAuthority),
    /authorityPaths drifted from the independent claim contract/,
    'Harness registry accepted an authority path absent from its independent claim contract',
  )

  const broadDirectoryContract = structuredClone(authorityContract)
  const broadEntry = broadDirectoryContract.entries.find(entry => entry.domain === 'install')
  broadEntry.authoritySourceIds = broadEntry.authoritySourceIds.map(sourceId =>
    sourceId === 'governance-root-script-registry' ? 'repository-automation-corpus' : sourceId)
  for (const claim of broadEntry.claims) {
    claim.sourceIds = claim.sourceIds.map(sourceId =>
      sourceId === 'governance-root-script-registry' ? 'repository-automation-corpus' : sourceId)
  }
  assert.throws(
    () => validateHarnessAuthorityContractDocument(broadDirectoryContract, { registry }),
    /unreviewed broad directory/,
    'Harness claim contract accepted a broad directory manifest source as authority',
  )

  const nodeEval = structuredClone(registry)
  nodeEval.entries[0].commands[0] = ['node', '--eval', 'process.exit(0)']
  assert.throws(() => validateHarnessRegistry(nodeEval), /Node evaluation|entrypoint|argument shape/)

  const shellRunner = structuredClone(registry)
  shellRunner.entries[0].commands[0] = ['npm', 'test']
  assert.throws(() => validateHarnessRegistry(shellRunner), /committed Node entrypoint/)

  for (const unreviewedCommand of [
    ['node', 'scripts/tools/run-gate-meta-tests.mjs', '--extra'],
    ['node', 'infra/governance/bin/run-harness-suite.mjs', '--suite=governance-script-remainder'],
    ['node', '--test', 'infra/governance/test/harness-registry.test.mjs', '--test-name-pattern', 'only'],
    ['node', 'scripts/sync-all.mjs'],
  ]) {
    const openArgv = structuredClone(registry)
    openArgv.entries[0].commands[0] = unreviewedCommand
    assert.equal(validate(openArgv), false, `Harness registry schema accepted open argv:${JSON.stringify(unreviewedCommand)}`)
    assert.throws(
      () => validateHarnessRegistry(openArgv),
      /Harness whitelist|argument shape|Node evaluation|registered execution owner|source-execution topology/,
    )
  }

  const mutatingEntrypoint = structuredClone(registry)
  mutatingEntrypoint.entries[0].commands[0] = ['node', 'scripts/sync-all.mjs']
  assert.throws(() => validateHarnessRegistry(mutatingEntrypoint), /source-execution topology|not registered|suite is not registered/)

  const recursiveRunner = structuredClone(registry)
  recursiveRunner.entries[0].commands[0] = ['node', 'infra/governance/bin/run-harnesses.mjs']
  assert.throws(() => validateHarnessRegistry(recursiveRunner), /recursively execute/)

  const dilutedRunner = structuredClone(registry)
  dilutedRunner.runner.certificationPolicy = 'local-pass-means-cloud-certified'
  assert.throws(() => validateHarnessRegistry(dilutedRunner), /may not promote external certification claims/)

  const wrongInventoryDigest = structuredClone(registry)
  wrongInventoryDigest.sourceInventory.sha256 = '0'.repeat(64)
  assert.throws(() => validateHarnessRegistry(wrongInventoryDigest), /source inventory digest drifted/)

  const missingCloudConsumer = structuredClone(registry)
  missingCloudConsumer.runner.requiredConsumers.pop()
  assert.throws(() => validateHarnessRegistry(missingCloudConsumer), /consumer contracts are incomplete/)

  const missingTimeout = structuredClone(registry)
  missingTimeout.runner.timeoutOverrides = missingTimeout.runner.timeoutOverrides.filter(override => override.command.at(-1) !== 'consumer-clean-room')
  assert.throws(() => validateHarnessRegistry(missingTimeout), /outer process-group deadline/)

  const absentTimeoutContract = structuredClone(registry)
  delete absentTimeoutContract.runner.timeoutOverrides
  assert.equal(validate(absentTimeoutContract), false)
  assert.throws(
    () => validateHarnessRegistry(absentTimeoutContract),
    error => !(error instanceof TypeError) && /invalid or open shape|timeout overrides/.test(error.message),
  )

  const duplicateDirect = structuredClone(registry)
  duplicateDirect.entries[0].commands.push(['node', 'scripts/tests/tools/test-codex-run-guarded.mjs'])
  assert.throws(() => validateHarnessRegistry(duplicateDirect), /exact command once|exactly one registry command/)

  const uniqueCommands = [...new Map(registry.entries.flatMap(entry => entry.commands).map(command => [JSON.stringify(command), command])).values()]
  const timeoutByCommand = new Map(registry.runner.timeoutOverrides.map(override => [JSON.stringify(override.command), override.timeoutMs]))
  const aggregateTimeoutMs = uniqueCommands.reduce(
    (total, command) => total + (timeoutByCommand.get(JSON.stringify(command)) ?? registry.runner.defaultTimeoutMs),
    0,
  )
  assert.equal(deriveHarnessAggregateTimeoutMs(registry), aggregateTimeoutMs)
  assert.equal(deriveAuthorityAllHarnessTimeoutMs(registry), deriveHarnessAggregateTimeoutMs(registry) + HARNESS_SETUP_OUTER_RESERVE_MS)
  assert.ok(deriveAuthorityAllHarnessTimeoutMs(registry) > 15 * 60_000, 'authority setup regressed to the old 15-minute bootstrap timeout')
})

test('versioned Harness taxonomy preserves ordered core domains and admits only append-only portable extensions', () => {
  const extended = structuredClone(registry)
  const source = extended.entries.find(entry => entry.domain === 'fake-green')
  extended.entries.push({
    ...structuredClone(source),
    id: 'extension-policy-probe',
    domain: 'x-policy-probe',
    proves: ['The extension adds a separately named coverage domain without replacing any mandatory core domain.'],
    doesNotProve: ['The extension cannot weaken, reorder, rename or substitute for any mandatory core Harness semantics.'],
  })
  assert.throws(
    () => validateHarnessRegistry(extended),
    /authority contract entry count differs from the registry/,
    'A registry-only extension bypassed the independent claim contract',
  )

  const replacedCore = structuredClone(extended)
  replacedCore.entries[3].domain = 'x-process-replacement'
  replacedCore.entries[3].id = 'extension-process-replacement'
  assert.throws(() => validateHarnessRegistry(replacedCore), /mandatory core domain is missing, replaced or reordered/)

  const insertedExtension = structuredClone(extended)
  insertedExtension.entries.unshift(insertedExtension.entries.pop())
  assert.throws(() => validateHarnessRegistry(insertedExtension), /mandatory core domain is missing, replaced or reordered/)

  const unnamespaced = structuredClone(extended)
  unnamespaced.entries.at(-1).domain = 'policy-probe'
  assert.throws(() => validateHarnessRegistry(unnamespaced), /portable x- namespace/)

  const mismatchedId = structuredClone(extended)
  mismatchedId.entries.at(-1).id = 'extension-other'
  assert.throws(() => validateHarnessRegistry(mismatchedId), /id must be derived from its domain/)

  const unsorted = structuredClone(extended)
  unsorted.entries.push({
    ...structuredClone(source),
    id: 'extension-alpha-probe',
    domain: 'x-alpha-probe',
  })
  assert.throws(() => validateHarnessRegistry(unsorted), /extension domains must be appended in sorted order/)

  const openExtension = structuredClone(extended)
  openExtension.entries.at(-1).extensionEscape = true
  const schema = JSON.parse(readFileSync(resolve(DEFAULT_REPO_ROOT, 'infra/governance/schemas/harness-registry.schema.json'), 'utf8'))
  const validate = new Ajv2020({ allErrors: true, strict: true }).compile(schema)
  assert.equal(validate(openExtension), false, 'Harness extension accepted an open entry shape')
})

test('registry claim projections and external-certification boundaries fail closed when weakened', () => {
  const fakeCloudGreen = structuredClone(registry)
  fakeCloudGreen.entries.find(entry => entry.domain === 'cloud').certificationClaim = 'local-harness-only'
  assert.throws(() => validateHarnessRegistry(fakeCloudGreen), /Cloud Harness must remain not-certified/)

  const fakeCloudExecution = structuredClone(registry)
  fakeCloudExecution.entries.find(entry => entry.domain === 'cloud').doesNotProve = [
    'No fresh-clone cloud run has completed.',
  ]
  assert.throws(() => validateHarnessRegistry(fakeCloudExecution), /proves\/doesNotProve drifted from the independent claim contract/)

  const fakeMirrorGreen = structuredClone(registry)
  fakeMirrorGreen.entries.find(entry => entry.domain === 'mirror').certificationClaim = 'local-harness-only'
  assert.throws(() => validateHarnessRegistry(fakeMirrorGreen), /mirror must require external readback/)

  const powerLossOverclaim = structuredClone(registry)
  powerLossOverclaim.entries.find(entry => entry.domain === 'process-crash').doesNotProve = ['No unrelated claim.']
  assert.throws(() => validateHarnessRegistry(powerLossOverclaim), /proves\/doesNotProve drifted from the independent claim contract/)

  const openDescriptorOverclaim = structuredClone(registry)
  openDescriptorOverclaim.entries.find(entry => entry.domain === 'upgrade').doesNotProve = ['No unrelated claim.']
  assert.throws(() => validateHarnessRegistry(openDescriptorOverclaim), /proves\/doesNotProve drifted from the independent claim contract/)

  const concurrentEditDilution = structuredClone(registry)
  concurrentEditDilution.entries.find(entry => entry.domain === 'process-crash').proves = ['Process-crash recovery only.']
  assert.throws(() => validateHarnessRegistry(concurrentEditDilution), /proves\/doesNotProve drifted from the independent claim contract/)

  const templateLeak = structuredClone(registry)
  templateLeak.entries.find(entry => entry.domain === 'template-consumer').proves = ['Generic template test only.']
  assert.throws(() => validateHarnessRegistry(templateLeak), /proves\/doesNotProve drifted from the independent claim contract/)

  const sameProviderReview = structuredClone(registry)
  sameProviderReview.entries.find(entry => entry.domain === 'second-opinion').doesNotProve = ['No external runtime claim.']
  assert.throws(() => validateHarnessRegistry(sameProviderReview), /proves\/doesNotProve drifted from the independent claim contract/)

  const conflatedModelAuthority = structuredClone(registry)
  conflatedModelAuthority.entries.find(entry => entry.domain === 'second-opinion').proves = [
    'Deep audit requires explicit author identity and a registry-selected peer provider distinct from both the author and current provider.',
    'Every admitted provider resolves review transport, model, context and certification through the canonical review binding.',
    'Product consumers receive a separate read-only independent-review workflow without DS-author, release, deep-audit-remediation or mutation authority.',
  ]
  assert.throws(() => validateHarnessRegistry(conflatedModelAuthority), /proves\/doesNotProve drifted from the independent claim contract/)

  const inferredModelPromotion = structuredClone(registry)
  inferredModelPromotion.entries.find(entry => entry.domain === 'second-opinion').doesNotProve = [
    'A second opinion occurred unless immutable, read-only peer evidence from a separate execution context is present.',
    'One provider reviewing itself is independent review.',
  ]
  assert.throws(() => validateHarnessRegistry(inferredModelPromotion), /proves\/doesNotProve drifted from the independent claim contract/)

  const productRoleLeak = structuredClone(registry)
  productRoleLeak.entries.find(entry => entry.domain === 'second-opinion').proves = [
    'Deep audit requires explicit author identity and a registered peer provider distinct from both the author and current provider.',
  ]
  assert.throws(() => validateHarnessRegistry(productRoleLeak), /proves\/doesNotProve drifted from the independent claim contract/)

  const mirrorBehaviorOverclaim = structuredClone(registry)
  const mirrorBehaviorEntry = mirrorBehaviorOverclaim.entries.find(entry => entry.domain === 'fake-green')
  mirrorBehaviorEntry.proves = mirrorBehaviorEntry.proves.map(statement =>
    statement.includes('canonical hook behavioral suite')
      ? 'Generated mirror tests provide a second independent behavioral execution.'
      : statement,
  )
  assert.throws(() => validateHarnessRegistry(mirrorBehaviorOverclaim), /proves\/doesNotProve drifted from the independent claim contract/)
})

test('independent claim authority SSOT rejects missing claims, sources, owners and registry-only rewrites', () => {
  const duplicatedSharedAuthority = structuredClone(authorityContract)
  duplicatedSharedAuthority.entries[0].authoritySourceIds.push('exact-closed-tool-execution-library')
  assert.throws(
    () => validateHarnessAuthorityContractDocument(duplicatedSharedAuthority, { registry }),
    /manually duplicated into domain claim closure/,
    'Harness domain claim closure duplicated a globally shared authority source',
  )

  const obsoleteRegistryBinding = structuredClone(registry)
  obsoleteRegistryBinding.authorityContract.schemaVersion = 1
  assert.throws(
    () => validateHarnessAuthorityContracts(obsoleteRegistryBinding),
    /fixed path, identity or projection policy is invalid/,
    'Harness registry accepted the obsolete v1 authority-contract identity',
  )

  const obsoleteContractIdentity = structuredClone(authorityContract)
  obsoleteContractIdentity.schemaVersion = 1
  assert.throws(
    () => validateHarnessAuthorityContractDocument(obsoleteContractIdentity, { registry }),
    /authority contract schema failed|identity or closure policy is invalid/,
    'Harness validator accepted the obsolete v1 authority-contract document',
  )

  const changedContractPath = structuredClone(registry)
  changedContractPath.authorityContract.path = 'infra/governance/providers/alternate-authority-contracts.json'
  assert.throws(
    () => validateHarnessAuthorityContracts(changedContractPath),
    /fixed path/,
    'Harness registry accepted a caller-selected authority-contract path',
  )

  const changedContractDigest = structuredClone(registry)
  changedContractDigest.authorityContract.sha256 = '0'.repeat(64)
  assert.throws(
    () => validateHarnessAuthorityContracts(changedContractDigest),
    /authority contract digest drifted/,
    'Harness registry accepted a rehashed-old authority-contract binding',
  )

  const changedSchemaDigest = structuredClone(registry)
  changedSchemaDigest.authorityContract.schemaSha256 = '0'.repeat(64)
  assert.throws(
    () => validateHarnessAuthorityContracts(changedSchemaDigest),
    /authority contract schema digest drifted/,
    'Harness registry accepted a rehashed-old authority-contract schema binding',
  )

  const missingClaim = structuredClone(authorityContract)
  missingClaim.entries[0].claims.shift()
  assert.throws(
    () => validateHarnessAuthorityContractDocument(missingClaim, { registry }),
    /claim (?:source union|id is not stable)|proves\/doesNotProve drifted/,
    'Harness authority contract accepted a deleted stable claim',
  )

  const missingSource = structuredClone(authorityContract)
  const proposalClaim = missingSource.entries[0].claims.find(claim => claim.claimId === 'fresh-install-and-setup.proves.04')
  proposalClaim.sourceIds = proposalClaim.sourceIds.filter(sourceId => sourceId !== 'exact-provider-cli-proposal-verifier-fixture')
  assert.throws(
    () => validateHarnessAuthorityContractDocument(missingSource, { registry }),
    /claim source union is not an exact closed projection/,
    'Harness authority contract accepted a deleted claim source id',
  )

  const missingOwner = structuredClone(authorityContract)
  const installContract = missingOwner.entries.find(entry => entry.domain === 'install')
  installContract.executedTestOwners = installContract.executedTestOwners.filter(owner => owner.path !== 'scripts/tests/tools/test-propose-provider-cli-package-content.mjs')
  assert.throws(
    () => validateHarnessAuthorityContractDocument(missingOwner, { registry }),
    /owner outside its entry closure|testPaths drifted/,
    'Harness authority contract accepted a deleted executed test owner',
  )

  const orphanEntry = structuredClone(authorityContract)
  orphanEntry.entries.push({
    ...structuredClone(orphanEntry.entries.at(-1)),
    entryId: 'extension-orphan',
    domain: 'x-orphan',
  })
  assert.throws(
    () => validateHarnessAuthorityContractDocument(orphanEntry, { registry }),
    /entry count differs from the registry/,
    'Harness authority contract accepted an orphan extra domain',
  )

  const divergentDomain = structuredClone(authorityContract)
  divergentDomain.entries[0].domain = 'x-divergent'
  assert.throws(
    () => validateHarnessAuthorityContractDocument(divergentDomain, { registry }),
    /orphaned, extra or reordered/,
    'Harness authority contract accepted a domain divergent from its registry entry',
  )

  const invalidGraphOwner = structuredClone(authorityContract)
  invalidGraphOwner.entries[0].executedTestOwners[0] = { kind: 'graph-stage', stageId: 'missing-stage' }
  invalidGraphOwner.entries[0].claims[0].executionOwners[0] = { kind: 'graph-stage', stageId: 'missing-stage' }
  assert.throws(
    () => validateHarnessAuthorityContractDocument(invalidGraphOwner, { registry }),
    /not a runtime-backed governance graph stage/,
    'Harness authority contract accepted an unknown graph-stage owner',
  )

  const criticalAuthorities = [
    ['install', 'scripts/setup-governance.mjs'],
    ['rollback', 'infra/governance/bin/reconcile-github.mjs'],
    ['process-crash', 'scripts/sync-all.mjs'],
    ['provider-lifecycle', 'packages/governance/canonical/providers.json'],
    ['template-consumer', 'scripts/generators/build-fork-governance.mjs'],
    ['second-opinion', 'packages/governance/src/provider-review-binding.mjs'],
    ['mirror', 'scripts/tools/generate-product-template-package-lock.mjs'],
    ['release', 'scripts/release-bom-contract.mjs'],
    ['fleet', 'infra/governance/schemas/consumer-fanout-dispatch-evidence.schema.json'],
    ['fake-green', 'scripts/gates/static/audit-gate-meta-test-coverage.mjs'],
  ]
  for (const [domain, path] of criticalAuthorities) {
    const missingAuthority = structuredClone(registry)
    const entry = missingAuthority.entries.find(candidate => candidate.domain === domain)
    entry.authorityPaths = entry.authorityPaths.filter(candidate => candidate !== path)
    assert.throws(
      () => validateHarnessAuthorityContractDocument(authorityContract, { registry: missingAuthority }),
      /authority claim references a source outside its entry closure|authorityPaths drifted from the independent claim contract/,
      `${domain} Harness accepted a deleted critical authority after the obsolete entry self-hash was removed`,
    )
  }
})

test('meta-test inventory derives full zero-debt checker coverage while preserving live external-certification boundaries', () => {
  assert.deepEqual(
    registry.metaTestCoverage.inventoryCommand,
    ['node', META_TEST_INVENTORY_SCRIPT, ...META_TEST_INVENTORY_ARGS],
    'meta-test inventory execution must remain bound to the fixed reviewed entrypoint',
  )
  const result = spawnSync(process.execPath, [
    '--',
    META_TEST_INVENTORY_SCRIPT,
    ...META_TEST_INVENTORY_ARGS,
  ], {
    cwd: DEFAULT_REPO_ROOT,
    encoding: 'utf8',
    timeout: 30_000,
  })
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`)
  const match = result.stdout.match(/checker gate:\s*(\d+)\s*\/\s*有 meta-test:\s*(\d+)\s*\/\s*缺:\s*(\d+)/)
  assert.ok(match, `unexpected gate coverage output:${result.stdout}`)
  const derived = deriveHarnessCheckerMutationCoverage()
  assert.deepEqual(match.slice(1).map(Number), [
    derived.checkerGateCount,
    derived.pairedMetaTestCount,
    derived.declaredGapCount,
  ])
  assert.equal(derived.fullMutationCoverageClaim, true)

  const exclusions = JSON.parse(readFileSync(resolve(DEFAULT_REPO_ROOT, 'scripts/data/gate-meta-test-exclusions.json'), 'utf8'))
  exclusions.entries.push({
    stem: 'check-branch-protection',
    executionClass: 'environmental-observation',
    portabilityPolicy: 'excluded',
    harness: 'scripts/tests/tools/test-check-branch-protection.mjs',
    fallback: 'manual opt-in live readback: node scripts/tools/check-branch-protection.mjs --check --repository ajenchen/design-system',
    executionOwner: {
      kind: 'source-reference',
      path: 'scripts/tools/check-branch-protection.mjs',
      evidence: 'check-branch-protection',
    },
    reason: 'Mutation fixture deliberately reclassifies one deterministic policy evaluator as an external-only observation.',
  })
  const reclassified = deriveHarnessCheckerMutationCoverage({ exclusionDocument: exclusions })
  assert.equal(reclassified.checkerGateCount, derived.checkerGateCount)
  assert.equal(reclassified.pairedMetaTestCount, derived.pairedMetaTestCount - 1)
  assert.equal(reclassified.declaredGapCount, 1)
  assert.equal(reclassified.fullMutationCoverageClaim, false)
  assert.deepEqual(reclassified.gaps.map(item => item.stem), ['check-branch-protection'])

  const dilutedOutcome = structuredClone(registry)
  dilutedOutcome.metaTestCoverage.requiredOutcome = 'known-debt-is-acceptable'
  assert.throws(() => validateHarnessRegistry(dilutedOutcome), /required outcome is invalid/)
})

test('gate meta-test lanes: one registered command per declared lane, outer deadline = lane budget + 60 seconds', () => {
  // 2026-10-14(SM2):原本整批 meta-test 是一條 45 分鐘的指令,連 7 晚被外層砍、零診斷。
  // 現在每個 lane 一條指令,外層上限由 lane 預算推導(runner 自己先在 lane 預算內收尾並點名)。
  const inventory = JSON.parse(readFileSync(resolve(DEFAULT_REPO_ROOT, 'infra/governance/providers/harness-source-inventory.json'), 'utf8'))
  const lanes = inventory.pairedMeta.lanes
  assert.ok(lanes.length >= 2, 'browser-heavy meta-tests must live in their own lane(s)')
  const laneCommand = id => ['node', 'scripts/tools/run-gate-meta-tests.mjs', '--lane', id]
  const key = command => JSON.stringify(command)
  const registered = new Set(registry.entries.flatMap(entry => entry.commands).map(key))
  const fakeGreen = registry.entries.find(entry => entry.domain === 'fake-green')
  for (const lane of lanes) {
    assert.ok(registered.has(key(laneCommand(lane.id))), `lane ${lane.id} is not executed by the Harness`)
    assert.ok(fakeGreen.commands.some(command => key(command) === key(laneCommand(lane.id))), `fake-green must execute every lane:${lane.id}`)
    assert.equal(
      registry.runner.timeoutOverrides.find(override => key(override.command) === key(laneCommand(lane.id)))?.timeoutMs,
      lane.totalTimeoutMs + 60_000,
      `lane ${lane.id} outer deadline is not derived from its budget`,
    )
  }
  assert.equal(registered.has(key(['node', 'scripts/tools/run-gate-meta-tests.mjs'])), false, 'the bare all-lane runner may not be registered as one Harness command')

  // 夜間一段一個 job(2026-12-03,BL-055;原本整份一個 job ≥ lane 合計 + 45、≤ 360,lane 長不大,11-30 七條 lane 六條撞預算):
  // matrix 必須恰好列出 harnessExecutionParts 的每一段,每段 job 上限 ≥ 段內外層上限的和 + setup 保留、≤ 360,
  // 並且真的把段名交給 runner。判定與對照組在 judgeNightlyHarnessMatrix(下面那個 test)。
  const workflow = readFileSync(resolve(DEFAULT_REPO_ROOT, '.github/workflows/governance-harnesses.yml'), 'utf8')
  const parts = harnessExecutionParts(registry, { repoRoot: DEFAULT_REPO_ROOT })
  assert.deepEqual(judgeNightlyHarnessMatrix(workflow, parts), [])
  // declared lane 的預算 = 每支單支上限的和 + storybook 建置 + 清理保留:lane 本身永遠不是「沒跑到」的原因,只剩單支上限會擋
  //(11-30 夜間 browser-1/2/4/5/6 各有 1–8 支沒跑到)。加成員就要一起加預算,否則這裡紅。
  for (const lane of lanes.filter(item => item.membership === 'declared')) {
    const budgets = new Map(lane.memberTimeoutOverrides.map(item => [item.path, item.timeoutMs]))
    const need = lane.members.reduce((sum, member) => sum + (budgets.get(member) ?? lane.memberTimeoutMs), 0)
      + (lane.storybookBuildTimeoutMs ?? 0) + GATE_META_LANE_CLEANUP_RESERVE_MS
    assert.ok(lane.totalTimeoutMs >= need, `lane ${lane.id} totalTimeoutMs ${lane.totalTimeoutMs} < Σ member budgets + build + cleanup ${need}`)
  }

  const remainder = lanes.find(lane => lane.membership === 'remainder')
  const bare = structuredClone(registry)
  for (const entry of bare.entries) {
    entry.commands = entry.commands.map(command => (key(command) === key(laneCommand(remainder.id)) ? ['node', 'scripts/tools/run-gate-meta-tests.mjs'] : command))
  }
  assert.throws(() => validateHarnessRegistry(bare), /Harness whitelist|argument shape|source-execution topology/)

  const driftedDeadline = structuredClone(registry)
  driftedDeadline.runner.timeoutOverrides.find(override => key(override.command) === key(laneCommand(remainder.id))).timeoutMs += 1
  assert.throws(() => validateHarnessRegistry(driftedDeadline), /lane outer process-group deadline must equal its source-inventory lane budget/)

  const ghostLane = structuredClone(registry)
  ghostLane.entries.find(entry => entry.domain === 'fake-green').commands.push(laneCommand('ghost'))
  assert.throws(() => validateHarnessRegistry(ghostLane), /source-execution topology|unregistered execution owner/)

  const droppedLane = structuredClone(registry)
  const declared = lanes.find(lane => lane.membership === 'declared')
  for (const entry of droppedLane.entries) entry.commands = entry.commands.filter(command => key(command) !== key(laneCommand(declared.id)))
  droppedLane.runner.timeoutOverrides = droppedLane.runner.timeoutOverrides.filter(override => key(override.command) !== key(laneCommand(declared.id)))
  assert.throws(() => validateHarnessRegistry(droppedLane), /lane is not registered|source-execution topology/)
})

test('outer deadlines are generated from the inventory: a stale suite / lane row is rebuilt, other rows are kept', () => {
  // 2026-12-08:a8ce2c81 把 browser-3 預算改 9480000、外層改 9540000,9e3ce23e 合回時外層被蓋回 9240000(預算留新值)—— 外層原本手抄兩處。
  // 現在 suite / lane 列由 scripts/generators/sync-harness-authority-bindings.mjs 以 projectHarnessTimeoutOverrides 產生(governance:generate),
  // validateHarnessRegistry 以同一支 deriveHarnessOuterDeadlines 驗。
  const inventory = JSON.parse(readFileSync(resolve(DEFAULT_REPO_ROOT, 'infra/governance/providers/harness-source-inventory.json'), 'utf8'))
  const key = command => JSON.stringify(command)
  const rowOf = (overrides, command) => overrides.find(override => key(override.command) === key(command))
  // 現況:提交的 registry 就是推導結果(governance:check 裡 sync-harness-authority-bindings --check 的同一個判斷)
  assert.deepEqual(projectHarnessTimeoutOverrides(inventory, registry.runner.timeoutOverrides), registry.runner.timeoutOverrides)
  // 合回蓋錯的形狀:一條 lane 的外層被蓋回舊值 → 推導改回「預算 + 60 秒」,其餘列不動
  const lane = inventory.pairedMeta.lanes[0]
  const laneCommand = ['node', 'scripts/tools/run-gate-meta-tests.mjs', '--lane', lane.id]
  const stale = registry.runner.timeoutOverrides.map(override => (key(override.command) === key(laneCommand) ? { ...override, timeoutMs: override.timeoutMs - 300_000 } : override))
  assert.deepEqual(projectHarnessTimeoutOverrides(inventory, stale), registry.runner.timeoutOverrides)
  // 改預算只改 inventory,registry 那一列跟著走(lane 與 suite 同一條)
  const bumped = structuredClone(inventory)
  bumped.pairedMeta.lanes[0].totalTimeoutMs += 300_000
  bumped.suites[0].totalTimeoutMs += 60_000
  const projectedBump = projectHarnessTimeoutOverrides(bumped, registry.runner.timeoutOverrides)
  assert.equal(rowOf(projectedBump, laneCommand).timeoutMs, lane.totalTimeoutMs + 300_000 + 60_000)
  const suiteCommand = ['node', 'infra/governance/bin/run-harness-suite.mjs', '--suite', inventory.suites[0].id]
  assert.equal(rowOf(projectedBump, suiteCommand).timeoutMs, inventory.suites[0].totalTimeoutMs + 60_000 + 60_000)
  // 其他指令的手寫上限原樣保留;inventory 已沒有的 lane 那一列拿掉;結果照 argv 排序(validateHarnessRegistry 要求的順序)
  const handWritten = { command: ['node', '--test', 'infra/governance/test/harness-registry.test.mjs'], timeoutMs: 123_000 }
  const ghost = { command: ['node', 'scripts/tools/run-gate-meta-tests.mjs', '--lane', 'ghost'], timeoutMs: 1_000 }
  const projected = projectHarnessTimeoutOverrides(inventory, [ghost, ...registry.runner.timeoutOverrides, handWritten])
  assert.equal(rowOf(projected, handWritten.command)?.timeoutMs, 123_000)
  assert.equal(rowOf(projected, ghost.command), undefined)
  const keys = projected.map(override => key(override.command))
  assert.deepEqual(keys, [...keys].sort())
  // 驗證端用同一支推導:被蓋回舊值的 registry 照樣紅、點名那條 lane
  const drifted = structuredClone(registry)
  drifted.runner.timeoutOverrides = stale
  assert.throws(() => validateHarnessRegistry(drifted), new RegExp(`lane outer process-group deadline must equal its source-inventory lane budget plus 60 seconds:${lane.id}$`))
})

test('governance:check names a hand-edited registry row that a merge silently dropped (BL-231)', () => {
  // 0.1.0-beta.160 合回把 registry 整份取一邊、丟掉兩處手改,governance:check 仍 0,要到 test:governance-evidence-control-plane 才紅。
  // 產生器 --check(governance:check 的一個階段)現在也跑 validateHarnessRegistry;每個 entry 丟掉第一列與最後一列,都要紅(2026-12-22 逐列全試過一次:296 / 298 紅,另 2 列是別的 entry 也登記的同一條指令,沒有東西少跑)。
  assert.doesNotThrow(() => validateHarnessRegistry(registry, { sourceScan: false }))
  for (const field of ['testPaths', 'authorityPaths']) {
    for (const { id, [field]: rows } of registry.entries) {
      for (const index of new Set([0, rows.length - 1])) {
        const dropped = structuredClone(registry)
        dropped.entries.find(entry => entry.id === id)[field].splice(index, 1)
        assert.throws(() => validateHarnessRegistry(dropped, { sourceScan: false }), undefined, `${id} 少了 ${field} ${rows[index]} 必紅`)
      }
    }
  }
  const generator = readFileSync(resolve(DEFAULT_REPO_ROOT, 'scripts/generators/sync-harness-authority-bindings.mjs'), 'utf8')
  assert.ok(generator.split('if (check) {')[1].split('} else {')[0].includes('validateHarnessRegistry(registry, { repoRoot: ROOT, sourceScan: false })'), '產生器 --check 沒有跑 registry 驗證')
})

// 夜間 workflow 的 matrix 對照段清單(BL-055)。回傳問題清單,空 = 綠。setup 保留 15 分:checkout + 安裝 + build:lib +
// Playwright + provider CLI(09-28 實測 setup 約 2 分;build:lib 與瀏覽器安裝另計),不含在任何 harness 指令的外層上限裡。
const NIGHTLY_SETUP_RESERVE_MINUTES = 15
const NIGHTLY_HARNESS_JOB = 'all-harness'
// 只取 all-harness 那個 job 的文字(到下一個兩格縮排的 job id 或檔尾)。2026-12-19(0.1.0-beta.168 sched 包)這支 workflow 多了
// request-gate(分支上的排程請求閘,自己有 5 分上限);逐字掃整份檔的話,那一格的 timeout-minutes 會被誤算成 harness job 的第二個上限。
function workflowJobBlock(workflow, id) {
  const lines = workflow.split('\n')
  const start = lines.indexOf(`  ${id}:`)
  if (start < 0) return null
  let end = lines.length
  for (let index = start + 1; index < lines.length; index += 1) {
    if (/^ {2}[A-Za-z0-9_-]+:\s*$/.test(lines[index]) || /^\S/.test(lines[index])) { end = index; break }
  }
  return lines.slice(start, end).join('\n')
}
function judgeNightlyHarnessMatrix(source, parts) {
  const problems = []
  const workflow = workflowJobBlock(source, NIGHTLY_HARNESS_JOB)
  if (workflow === null) return [`the nightly workflow has no ${NIGHTLY_HARNESS_JOB} job`]
  const rows = [...workflow.matchAll(/^\s+-\s*\{\s*part:\s*([a-z][a-z0-9-]*)\s*,\s*timeout:\s*(\d+)\s*\}\s*$/gm)]
    .map(match => ({ part: match[1], timeout: Number(match[2]) }))
  const want = new Map(parts.map(item => [item.part, item]))
  const seen = new Set()
  for (const row of rows) {
    if (seen.has(row.part)) problems.push(`matrix lists part ${row.part} twice`)
    seen.add(row.part)
    const item = want.get(row.part)
    if (!item) { problems.push(`matrix part ${row.part} is not a harness part`); continue }
    const need = Math.ceil(item.timeoutMs / 60_000) + NIGHTLY_SETUP_RESERVE_MINUTES
    if (row.timeout < need) problems.push(`part ${row.part} job deadline ${row.timeout} min < outer deadlines ${Math.ceil(item.timeoutMs / 60_000)} + setup ${NIGHTLY_SETUP_RESERVE_MINUTES} min`)
    if (row.timeout > 360) problems.push(`part ${row.part} job deadline ${row.timeout} min > GitHub-hosted max 360`)
  }
  for (const part of want.keys()) if (!seen.has(part)) problems.push(`matrix is missing harness part ${part}`)
  const deadlines = [...workflow.matchAll(/^\s+timeout-minutes:\s*(.+?)\s*$/gm)].map(match => match[1])
  if (deadlines.length !== 1 || deadlines[0] !== '${{ matrix.timeout }}') problems.push(`the job deadline must be exactly \${{ matrix.timeout }} (got ${JSON.stringify(deadlines)})`)
  if (!/^\s+HARNESS_PART:\s*\$\{\{\s*matrix\.part\s*\}\}\s*$/m.test(workflow)
    || !/^\s+run:\s*npm run --silent test:governance-harnesses -- "--part=\$HARNESS_PART"\s*$/m.test(workflow)) {
    problems.push('the run step must hand matrix.part to the runner (HARNESS_PART env + --part="$HARNESS_PART")')
  }
  if (!/^\s+fail-fast:\s*false\s*$/m.test(workflow)) problems.push('a red part must not cancel the other parts (fail-fast: false)')
  return problems
}

test('nightly harness matrix judge: missing / extra / short / over-360 / unwired parts are red, the real workflow is green', () => {
  const parts = harnessExecutionParts(registry, { repoRoot: DEFAULT_REPO_ROOT })
  const workflow = readFileSync(resolve(DEFAULT_REPO_ROOT, '.github/workflows/governance-harnesses.yml'), 'utf8')
  assert.ok(parts.length >= 3 && parts.at(-1).part === HARNESS_REST_PART, 'parts = every lane + the split-off suites + the non-meta rest')
  assert.deepEqual(parts.flatMap(item => item.commands).map(command => JSON.stringify(command)).sort(),
    [...new Set(registry.entries.flatMap(entry => entry.commands).map(command => JSON.stringify(command)))].sort(),
    'the parts must cover every registered command exactly once')
  assert.deepEqual(judgeNightlyHarnessMatrix(workflow, parts), [])
  const first = parts[0]
  const firstRow = new RegExp(`^(\\s+-\\s*\\{\\s*part:\\s*${first.part}\\s*,\\s*timeout:\\s*)(\\d+)(\\s*\\}\\s*)$`, 'm')
  assert.match(workflow, firstRow, 'fixture premise: the first part has a matrix row')
  const cells = [
    // 逐段拿掉都要紅:拆成更多段之後,漏列任何一段 = 那一段的測試夜間沒人跑(2026-12-24 core 與其餘那一段各拆開時加)
    ...parts.map(({ part }) => [
      `part ${part} missing`,
      workflow.replace(new RegExp(`^\\s+-\\s*\\{\\s*part:\\s*${part}\\s*,[^\\n]*\\n`, 'm'), ''),
      new RegExp(`missing harness part ${part}$`),
    ]),
    ['extra part', workflow.replace(firstRow, (row) => `${row}\n          - { part: not-a-part, timeout: 60 }`), /not a harness part/],
    ['deadline below the part outer deadlines + setup', workflow.replace(firstRow, (_, a, __, c) => `${a}${Math.ceil(first.timeoutMs / 60_000)}${c}`), /< outer deadlines/],
    ['deadline over 360', workflow.replace(firstRow, (_, a, __, c) => `${a}361${c}`), /> GitHub-hosted max 360/],
    ['job deadline not taken from the matrix', workflow.replace('timeout-minutes: ${{ matrix.timeout }}', 'timeout-minutes: 355'), /exactly/],
    ['part not handed to the runner', workflow.replace(' -- "--part=$HARNESS_PART"', ''), /hand matrix\.part/],
    ['fail-fast left on', workflow.replace('fail-fast: false', 'fail-fast: true'), /fail-fast/],
    ['a second deadline inside the harness job', workflow.replace('timeout-minutes: ${{ matrix.timeout }}', 'timeout-minutes: ${{ matrix.timeout }}\n    steps-timeout:\n      timeout-minutes: 30'), /exactly/],
    ['harness job renamed away', workflow.replace(`\n  ${NIGHTLY_HARNESS_JOB}:\n`, '\n  all-harness-renamed:\n'), /has no all-harness job/],
  ]
  for (const [label, mutated, expected] of cells) {
    assert.notEqual(mutated, workflow, `${label}: the mutation must change the workflow`)
    const problems = judgeNightlyHarnessMatrix(mutated, parts)
    assert.ok(problems.some(problem => expected.test(problem)), `${label}: expected red ${expected}, got ${JSON.stringify(problems)}`)
  }
  // 綠的那一面:別的 job(request-gate)自己的上限不屬於 harness job —— 改它的值、或整格拿掉,判定都不變
  const gateDeadline = /^( {4}timeout-minutes: )5$/m
  assert.match(workflow, gateDeadline, 'fixture premise: request-gate has its own 5-minute deadline outside the harness job')
  assert.deepEqual(judgeNightlyHarnessMatrix(workflow.replace(gateDeadline, '$110'), parts), [], 'another job\'s deadline must not count as a harness deadline')
})

test('product-template classification keeps every DS-author workflow out of the consumer skill role', () => {
  const classification = JSON.parse(readFileSync(resolve(DEFAULT_REPO_ROOT, 'scripts/data/fork-governance-classification.json'), 'utf8'))
  const skillItems = classification.homes.skills.items
  const bucketFor = new Map()
  for (const item of skillItems) {
    for (const name of item.names ?? [item.name]) bucketFor.set(name, item.bucket)
  }
  for (const name of [
    'new-component',
    'component-quality-gate',
    'design-system-audit',
    'story-writing',
    'knowledge-prune',
    'governance-health',
    'canonical-reviewer',
    'codify-corrections',
    'consumer-feedback-triage',
    'ensure-canonical',
    'deep-audit-cross-codex',
  ]) {
    assert.equal(bucketFor.get(name), 'DROP', `${name} leaked across the product-consumer role boundary`)
  }
  assert.equal(bucketFor.get('independent-review'), 'SHIP_AS_IS')
  const productReview = readFileSync(resolve(DEFAULT_REPO_ROOT, 'packages/design-system/ds-canonical/skills/independent-review/SKILL.md'), 'utf8')
  assert.match(productReview, /Use this workflow only for product-consumer work/)
  assert.match(productReview, /Do not authorize or perform design-system canonical changes/)
  assert.match(productReview, /Do not edit anything/)
})
