#!/usr/bin/env node
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { validateHarnessRegistry } from '../../infra/governance/lib/harness-registry.mjs'
import {
  deriveCanonicalHookStaticHelperConsumers,
  deriveHarnessGeneratedMirrorBinding,
  projectHarnessTimeoutOverrides,
  readHarnessSourceInventory,
} from '../../infra/governance/lib/harness-source-inventory.mjs'
import { createGateMetaTestInventory, gateMetaStorybookRequiredPaths, synchronizeGateMetaLaneMembers } from '../lib/gate-meta-test-inventory.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const check = process.argv.includes('--check')
const HARNESS_INVENTORY_PATH = resolve(ROOT, 'infra/governance/providers/harness-source-inventory.json')
const HARNESS_REGISTRY_PATH = resolve(ROOT, 'infra/governance/providers/harness-registry.json')
const COMPATIBILITY_MATRIX_PATH = resolve(ROOT, 'infra/governance/providers/compatibility-matrix.json')

function invariant(condition, message) {
  if (!condition) throw new Error(message)
}

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}

function parseJson(path, label) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch (error) {
    throw new Error(`${label} is invalid JSON:${error.message}`, { cause: error })
  }
}

function canonicalJsonBytes(value) {
  return Buffer.from(`${JSON.stringify(value, null, 2)}\n`)
}

function compareUtf8Bytes(left, right) {
  return Buffer.compare(Buffer.from(left), Buffer.from(right))
}

function synchronizeHarnessAuthorityBindings() {
  const inventory = readHarnessSourceInventory(HARNESS_INVENTORY_PATH)
  const gateMeta = createGateMetaTestInventory({ root: ROOT })
  const nextInventory = structuredClone(inventory)
  // Mirror retired 2026-08-04; the field stays empty so a reintroduction needs a schema change.
  nextInventory.generatedMirrors = []
  nextInventory.gateMetaExclusions.sha256 = sha256(readFileSync(resolve(ROOT, nextInventory.gateMetaExclusions.path)))
  // lane 宣告(id / storybook / 預算 / 非 remainder lane 的成員)是人寫的;remainder lane 的成員由這裡產生
  // = 現行 runnable − 其他 lane 的宣告。宣告裡有不再 runnable 的成員時丟例外點名,不默默丟掉。
  // 需要 storybook-static 的 meta-test 落在 remainder(storybook: "absent")→ 這裡丟例外點名;--check 是 governance:check
  // 的一個階段,所以每個 PR 都會跑到(2026-12-06,BL-055;判定住 scripts/lib/gate-meta-test-inventory.mjs)。
  const runnablePaths = gateMeta.runnable.map(({ rel }) => rel).sort(compareUtf8Bytes)
  nextInventory.pairedMeta = synchronizeGateMetaLaneMembers(nextInventory.pairedMeta, {
    runnablePaths,
    storybookRequiredPaths: gateMetaStorybookRequiredPaths(ROOT, runnablePaths),
  })
  const canonicalHookRoot = `${nextInventory.canonicalHookStaticHelpers.root}/`
  nextInventory.canonicalHookStaticHelpers.entries = nextInventory.canonicalHookStaticHelpers.entries.map((entry) => {
    invariant(
      entry.path.startsWith(canonicalHookRoot) && !entry.path.split('/').includes('..'),
      `Harness canonical hook static-helper path is outside its canonical root:${entry.path}`,
    )
    return {
      ...entry,
      sha256: sha256(readFileSync(resolve(ROOT, entry.path))),
      consumers: deriveCanonicalHookStaticHelperConsumers(entry.path, { repoRoot: ROOT }),
    }
  })
  const canonicalHookSuite = nextInventory.suites.find(item => item.id === 'canonical-hook-behavioral')
  invariant(canonicalHookSuite, 'Harness canonical hook behavioral suite is missing')
  const { canonicalHookTree } = deriveHarnessGeneratedMirrorBinding(nextInventory, { repoRoot: ROOT })
  canonicalHookSuite.members = canonicalHookTree.records
    .filter(record => /(?:^|\/)test_[A-Za-z0-9._-]+\.sh$/.test(record.path))
    .map(record => `packages/design-system/ds-canonical/hooks/tests/${record.path}`)
    .sort(compareUtf8Bytes)
  const inventoryBytes = canonicalJsonBytes(nextInventory)

  const registry = parseJson(HARNESS_REGISTRY_PATH, 'Harness registry')
  invariant(
    registry?.sourceInventory?.path === 'infra/governance/providers/harness-source-inventory.json'
      && registry.sourceInventory.schemaVersion === 2
      && registry.sourceInventory.kind === 'provider-neutral-governance-harness-source-inventory',
    'Harness registry source-inventory binding is invalid',
  )
  const nextRegistry = structuredClone(registry)
  nextRegistry.sourceInventory.sha256 = sha256(inventoryBytes)
  // claim 契約與它的 schema 的指紋一樣由位元組推導,不手抄(validateHarnessRegistry 照驗)
  nextRegistry.authorityContract.sha256 = sha256(readFileSync(resolve(ROOT, registry.authorityContract.path)))
  nextRegistry.authorityContract.schemaSha256 = sha256(readFileSync(resolve(ROOT, registry.authorityContract.schemaPath)))
  // suite / lane 指令的外層上限不手抄:由 inventory 的預算推導(deriveHarnessOuterDeadlines;validateHarnessRegistry 用同一支驗)。
  // 改 lane / suite 預算只改 harness-source-inventory.json,governance:generate 帶過來 —— 合回時不會再有一份被蓋回舊值(2026-12-08)
  invariant(Array.isArray(registry.runner?.timeoutOverrides), 'Harness registry runner.timeoutOverrides is missing')
  nextRegistry.runner.timeoutOverrides = projectHarnessTimeoutOverrides(nextInventory, registry.runner.timeoutOverrides)
  const registryBytes = canonicalJsonBytes(nextRegistry)

  const compatibility = parseJson(COMPATIBILITY_MATRIX_PATH, 'Provider compatibility matrix')
  const authorityContract = compatibility?.commonContract?.hardGateContracts?.authority
  invariant(
    authorityContract?.registryPath === 'infra/governance/providers/harness-registry.json'
      && authorityContract.registrySchemaVersion === 2
      && authorityContract.registryKind === 'provider-neutral-governance-harness-registry',
    'Provider compatibility authority Harness binding is invalid',
  )
  const nextCompatibility = structuredClone(compatibility)
  nextCompatibility.commonContract.hardGateContracts.authority.registrySha256 = sha256(registryBytes)
  const compatibilityBytes = canonicalJsonBytes(nextCompatibility)

  const outputs = [
    [HARNESS_INVENTORY_PATH, inventoryBytes],
    [HARNESS_REGISTRY_PATH, registryBytes],
    [COMPATIBILITY_MATRIX_PATH, compatibilityBytes],
  ]
  if (check) {
    for (const [path, expected] of outputs) {
      invariant(readFileSync(path).equals(expected), `derived Harness authority binding is stale:${path}`)
    }
    // 上面只比推導得出的欄位;registry 其餘是人寫的(entries / runner / metaTestCoverage…),合回時整份取一邊會默默丟掉手改,
    // 以前要到 test:governance-evidence-control-plane 才紅。這裡跑同一支驗證,governance:check 當場點名(BL-231)。
    validateHarnessRegistry(registry, { repoRoot: ROOT, sourceScan: false })
  } else {
    for (const [path, bytes] of outputs) writeFileSync(path, bytes)
  }
  console.log(`✓ Harness mirror, inventory, registry, and compatibility digests ${check ? 'match' : 'generated'} as one authority projection`)
}

try {
  synchronizeHarnessAuthorityBindings()
} catch (error) {
  console.error(`❌ ${error.message}`)
  process.exit(1)
}
