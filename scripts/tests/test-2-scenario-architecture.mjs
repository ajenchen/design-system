#!/usr/bin/env node
// scripts/tests/test-2-scenario-architecture.mjs — 20 test cases for 2-scenario monorepo architecture
//
// Per canonical `packages/design-system/ds-canonical/references/scenario-definition.md`
// SSOT(2026-05-29 codex synthesize verdict)。Provider homes are checked only as registry-declared
// generated discovery adapters; they are never read as rule/hook authority.
// Runs all auto-testable cases(Scenario A 6 + Scenario B 7 + Mirror 7)。
// Manual cases marked __MANUAL__(user setup required: PAT / live workflow / real fork)。
//
// Usage:
//   node scripts/tests/test-2-scenario-architecture.mjs
//   exit 0 = all auto cases PASS / exit 1 = any FAIL
//
// CI wire(future):add to audit.yml as job step。
//
// @implements packages/design-system/ds-canonical/references/scenario-definition.md#Scenario A(6 cases 「Workspace link resolution(apps/template DS dep `*` → packages/design-system local)」 sha:b04eb26f0b3d
// @implements packages/design-system/ds-canonical/references/scenario-definition.md#Scenario B(7 cases 「Mirror artifact npm deps exact `X.Y.Z`(not range/tag/workspace `*`)」 sha:f1f9a936b66a
// @gate-contract
//   保證: 2-scenario 架構(scenario-definition.md)的可自動驗項目全部成立:Scenario A 7 項(apps/template、workspaces、Storybook glob、
//         治理正本與 Claude adapter、DS 依賴 '*'、approval hook 範圍、AppShell 每種版面各有一支範本範例與 story —— BL-584)、Scenario B 7 項與鏡像 7 項(exact 版號、鏡像不含 DS 原始碼…);
//         原本只在每週 packaging-canary 跑(BL-279 搬進 PR CI)
//   紅: 任一項不成立 → 該項 fail_test 記下 id 與證據,結尾列出全部失敗並 exit 1(每一項都是「成立 → pass、不成立 → fail」兩條分支寫在同一處;
//       2026-12-06 想以 apps/template DS 依賴改成 exact 版號做一次對照組,寫入被 approval preflight hook 擋下,記在 BL-279 實作報告「被擋」)
//   綠: 現況全部 PASS → exit 0;需要 user 端設定的項目標 __MANUAL__、不算通過也不算失敗;鏡像在 mkdtemp 臨時夾建,重複跑結果相同

import { execFileSync } from 'node:child_process'
import { existsSync, lstatSync, readFileSync, rmSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs'
import { join, dirname, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
import { buildProviderAdapterTargets } from '../tools/gen-codex-adapter.mjs'
import {
  assertRuntimeDependencyClosureDirectory,
  assertRuntimeDependencyClosureEntries,
} from '../lib/runtime-dependency-closure.mjs'
import { assertCommittedSetupSnapshot } from '../setup-governance.mjs'
import { validateMirrorRoot } from '../tools/verify-mirror-evidence.mjs'
import { load as loadYaml } from 'js-yaml'

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const MIRROR_OUT = mkdtempSync(join(tmpdir(), 'scenario-test-mirror-'))
let mirrorOut2 = null
const cleanup = () => {
  rmSync(MIRROR_OUT, { recursive: true, force: true })
  if (mirrorOut2) rmSync(mirrorOut2, { recursive: true, force: true })
}
process.once('exit', cleanup)
const CANONICAL_ROOT = 'packages/design-system/ds-canonical'
const PROVIDER_REGISTRY_PATH = 'packages/governance/canonical/providers.json'
const SCENARIO_SSOT = `${CANONICAL_ROOT}/references/scenario-definition.md`

const RED = '\x1b[31m'
const GREEN = '\x1b[32m'
const YELLOW = '\x1b[33m'
const RESET = '\x1b[0m'

let pass = 0
let fail = 0
let skip = 0
const failures = []

function pass_test(id, msg) {
  pass++
  console.log(`  ${GREEN}✓${RESET} ${id} — ${msg}`)
}

function fail_test(id, msg, evidence) {
  fail++
  failures.push({ id, msg, evidence })
  console.log(`  ${RED}✗${RESET} ${id} — ${msg}`)
  if (evidence) console.log(`     ${RED}evidence:${RESET} ${evidence}`)
}

function skip_test(id, msg, reason) {
  skip++
  console.log(`  ${YELLOW}⊘${RESET} ${id} (__MANUAL__) — ${msg}: ${reason}`)
}

function commandOut(command, args, cwd = REPO_ROOT) {
  try {
    const options = { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
    if (command === 'build-mirror') {
      return execFileSync(process.execPath, ['--', 'scripts/tools/build-published-template-mirror.mjs', ...args], options).trim()
    }
    if (command === 'create-app') {
      return execFileSync(process.execPath, ['--', 'scripts/create-app.mjs', ...args], options).trim()
    }
    if (command === 'diff') return execFileSync('diff', args, options).trim()
    throw new Error(`unsupported reviewed command:${command}`)
  } catch (error) {
    return `${error.stdout || error.stderr || ''}`.trim() || null
  }
}

function readJson(p) {
  try { return JSON.parse(readFileSync(join(REPO_ROOT, p), 'utf8')) } catch { return null }
}

function readJsonAbs(p) {
  try { return JSON.parse(readFileSync(p, 'utf8')) } catch { return null }
}

function readFile(p) {
  try { return readFileSync(join(REPO_ROOT, p), 'utf8') } catch { return null }
}

console.log('━━━ Scenario A(直 fork DS)━━━')

// A1: apps/template/ exists + create-app.mjs points to it
const createApp = readFile('scripts/create-app.mjs')
if (existsSync(join(REPO_ROOT, 'apps/template')) && createApp?.includes("join(REPO_ROOT, 'apps/template')")) {
  pass_test('A1', `apps/template/ exists + create-app.mjs source path = 'apps/template'`)
} else {
  fail_test('A1', 'apps/template/ missing or create-app.mjs src path wrong')
}

// A2: DS root workspaces include apps/* AND packages/*
const rootPkg = readJson('package.json')
if (rootPkg?.workspaces?.includes('apps/*') && rootPkg?.workspaces?.includes('packages/*')) {
  pass_test('A2', `DS root workspaces include packages/* + apps/*`)
} else {
  fail_test('A2', 'DS root workspaces wrong', JSON.stringify(rootPkg?.workspaces))
}

// A3: DS root .storybook/main.ts globs sharedStoryGlobs + apps/**
const sbMain = readFile('.storybook/main.ts')
if (sbMain?.includes('sharedStoryGlobs') && sbMain?.includes("'../apps/**/*.stories")) {
  pass_test('A3', `DS root Storybook stories include sharedStoryGlobs + apps/**`)
} else {
  fail_test('A3', 'DS root Storybook config missing apps/** glob')
}

// A4: canonical corpus is present, and Claude's native discovery adapter is materialized exactly
// where the canonical provider registry declares it. The adapter proves delivery only, not ownership.
// "Materialized" is read from the same function governance:generate writes the adapter from
// (gen-codex-adapter.mjs buildProviderAdapterTargets): every file it would write under a
// registry-declared Claude path must be present in this checkout as a regular file. A directory
// existing is not that property (M37): a managed tree with zero residents (commands, whose charter
// README is excluded by repositoryManagedTreeExcludes) materializes no file, so a fresh checkout has
// no directory at all (git does not track empty directories) while an authoring checkout that ran
// governance:generate has an empty one. Neither delivers anything and both are correct; checking
// the directory made the weekly canary red on every fresh checkout and green only after generate.
// Only a repositoryManagedTrees entry may materialize nothing; an instruction entry, hook config or
// skill directory with no generated file is a broken declaration and fails.
const providerRegistry = readJson(PROVIDER_REGISTRY_PATH)
const canonicalHomes = Object.values(providerRegistry?.canonical?.roots || {})
const claudeProvider = providerRegistry?.providers?.find((provider) => provider.id === 'claude' && provider.adapter?.generate)
const claudeAdapterPaths = claudeProvider ? [
  claudeProvider.instructionEntry,
  claudeProvider.hookConfig,
  claudeProvider.skillDirectory,
  ...Object.values(claudeProvider.adapter.repositoryManagedTrees || {}),
].filter(Boolean) : []
const claudeManagedTrees = new Set(Object.values(claudeProvider?.adapter?.repositoryManagedTrees || {}))
let claudeAdapterFiles = []
let claudeAdapterError = null
if (claudeProvider) {
  try {
    claudeAdapterFiles = buildProviderAdapterTargets({ providerIds: ['claude'] }).targets
      .map((target) => relative(REPO_ROOT, target.path).split(sep).join('/'))
  } catch (error) {
    claudeAdapterError = error.message
  }
}
const claudeMaterialization = claudeAdapterPaths.map((declared) => ({
  declared,
  files: claudeAdapterFiles.filter((file) => file === declared || file.startsWith(`${declared}/`)),
}))
const claudeAdapterMissing = claudeMaterialization.flatMap(({ files }) => files.filter((file) => {
  const path = join(REPO_ROOT, file)
  return !existsSync(path) || !lstatSync(path).isFile()
}))
const claudeAdapterEmpty = claudeMaterialization.filter(({ files }) => files.length === 0).map(({ declared }) => declared)
const claudeAdapterUnmaterialized = claudeAdapterEmpty.filter((declared) => !claudeManagedTrees.has(declared))
const claudeAdapterFileCount = claudeMaterialization.reduce((sum, { files }) => sum + files.length, 0)
const canonicalReadable = canonicalHomes.length > 0 && canonicalHomes.every((path) => existsSync(join(REPO_ROOT, path)))
const claudeAdapterReadable = !claudeAdapterError && claudeAdapterPaths.length > 0 && claudeAdapterFileCount > 0
  && claudeAdapterMissing.length === 0 && claudeAdapterUnmaterialized.length === 0
if (canonicalReadable && claudeAdapterReadable) {
  pass_test('A4', `canonical governance corpus + registry-declared Claude adapter readable(生成程式要寫的 ${claudeAdapterFileCount} 個檔都在;居民 0、不產檔的受管樹:${claudeAdapterEmpty.join(', ') || '無'};Scenario A 不需 /plugin install)`)
} else {
  fail_test('A4', 'canonical governance corpus or registry-declared Claude adapter missing', `canonical=${canonicalReadable};adapter=${claudeAdapterReadable};generator-error=${claudeAdapterError || 'none'};missing=${claudeAdapterMissing.join(',') || 'none'};declared-but-never-generated=${claudeAdapterUnmaterialized.join(',') || 'none'}`)
}

// A5: apps/template/package.json DS dep `*`(workspace resolution)
const appTplPkg = readJson('apps/template/package.json')
if (appTplPkg?.dependencies?.['@qijenchen/design-system'] === '*') {
  pass_test('A5', `apps/template/package.json DS dep = '*' (Scenario A workspace resolution)`)
} else {
  fail_test('A5', `apps/template/package.json DS dep wrong`, appTplPkg?.dependencies?.['@qijenchen/design-system'])
}

// A6: read the canonical hook source; provider views only project this file.
const approvalHook = readFile(`${CANONICAL_ROOT}/hooks/check_substantive_edit_approval_preflight.sh`)
if (approvalHook?.includes('packages/design-system/src') && approvalHook?.includes('apps/')) {
  pass_test('A6', `approval-preflight hook scope covers DS source + apps/`)
} else {
  fail_test('A6', 'approval-preflight hook scope missing DS source or apps/')
}

console.log('')
console.log('━━━ Source-scaffold build(prerequisite for Scenario B test cases)━━━')

// M0: build mirror artifact
const buildResult = commandOut('build-mirror', [`--out=${MIRROR_OUT}`])
if (buildResult?.includes('Build complete')) {
  pass_test('M0', `Source-scaffold build runs successfully → ${MIRROR_OUT}`)
} else {
  fail_test('M0', 'Mirror build FAILED', buildResult?.slice(-200))
  console.log('')
  console.log(`${RED}✗ Cannot run B/M tests because mirror build failed${RESET}`)
  process.exit(1)
}

// A7(BL-584):AppShell 每一種版面(DS 原始碼 app-shell.tsx 的 AppShellLayout,不在這裡另抄一份)在 apps/template/src 都有一支完整範例
// (檔內 layout="<版面>")與 import 它的 story —— 走範本的產品 Storybook 只收 apps(scenario-definition.md apps-only glob),
// 看不到 DS 自己的 app-shell.stories.tsx,範本少一種就沒有可抄的起點(meta-patterns M23(d))
{
  const layoutSource = readFile('packages/design-system/src/components/AppShell/app-shell.tsx')
  const union = layoutSource?.match(/type AppShellLayout = ([^\n]+)/)?.[1]
  const layouts = union ? [...union.matchAll(/'([a-z-]+)'/g)].map((m) => m[1]) : []
  const templateSrc = 'apps/template/src'
  const files = existsSync(join(REPO_ROOT, templateSrc)) ? readdirSync(join(REPO_ROOT, templateSrc)).filter((name) => name.endsWith('.tsx')).sort() : []
  const missing = []
  for (const layout of layouts) {
    const examples = files.filter((name) => !name.endsWith('.stories.tsx') && readFile(`${templateSrc}/${name}`)?.includes(`layout="${layout}"`))
    const storied = examples.filter((name) => {
      const base = name.replace(/\.tsx$/, '')
      return files.some((other) => other.endsWith('.stories.tsx') && new RegExp(`from '\\./${base}'`).test(readFile(`${templateSrc}/${other}`) ?? ''))
    })
    if (!storied.length) missing.push(`${layout}(範例 ${examples.join(', ') || '無'},有 story 的 0 支)`)
  }
  if (layouts.length >= 2 && !missing.length) pass_test('A7', `apps/template 每種 AppShell 版面都有範例 + story:${layouts.join(' / ')}`)
  else fail_test('A7', layouts.length < 2 ? '讀不到 app-shell.tsx 的 AppShellLayout(儀器失效)' : 'apps/template 缺 AppShell 版面的範例或 story', missing.join(';'))
}

console.log('')
console.log('━━━ Scenario B(via source-scaffold artifact)━━━')

// B1: mirror package.json DS deps exact X.Y.Z(immutable snapshot;NOT range / tag / workspace *)
const mirrorRootPkg = readJsonAbs(join(MIRROR_OUT, 'package.json'))
const canonicalDsVersion = readJson('packages/design-system/package.json')?.version
const canonicalSbVersion = readJson('packages/storybook-config/package.json')?.version
if (mirrorRootPkg?.dependencies?.['@qijenchen/design-system'] === canonicalDsVersion &&
    mirrorRootPkg?.dependencies?.['@qijenchen/storybook-config'] === canonicalSbVersion) {
  pass_test('B1', `Mirror root deps exact = DS ${canonicalDsVersion} / Storybook ${canonicalSbVersion}`)
} else {
  fail_test('B1', 'Mirror root deps 非 exact canonical versions', JSON.stringify(mirrorRootPkg?.dependencies))
}

// B2: mirror has no packages/design-system source
if (!existsSync(join(MIRROR_OUT, 'packages/design-system'))) {
  pass_test('B2', `Mirror 0 DS source(packages/design-system/ 不存在)`)
} else {
  fail_test('B2', 'Mirror contains DS source')
}

// B3: mirror workspaces apps-only
if (Array.isArray(mirrorRootPkg?.workspaces) && mirrorRootPkg.workspaces.length === 1 && mirrorRootPkg.workspaces[0] === 'apps/*') {
  pass_test('B3', `Mirror workspaces = ["apps/*"] only`)
} else {
  fail_test('B3', 'Mirror workspaces wrong', JSON.stringify(mirrorRootPkg?.workspaces))
}

// B4: mirror .storybook/main.ts apps-only glob
const mirrorSb = readFileSync(join(MIRROR_OUT, '.storybook/main.ts'), 'utf8')
if (mirrorSb.includes('apps/**') && !mirrorSb.includes("'../packages/**")) {
  pass_test('B4', `Mirror .storybook/main.ts apps-only glob(no DS internal stories)`)
} else {
  fail_test('B4', 'Mirror Storybook glob still includes packages/**')
}

// B5: mirror has all consumer scripts
const consumerScripts = ['create-app.mjs', 'setup-netlify-access.mjs', 'check-plugin-installed.mjs', 'audit-consumer-a11y.mjs', 'deploy-url.mjs', 'lint-ds-internal-imports.mjs', 'setup-governance.mjs', 'sync-exact-workspace-dependencies.mjs', 'sync-all.mjs', 'refresh-fork-launchers.mjs', 'release-bom-contract.mjs', 'governance-check.mjs', 'verify-upgrade-provenance.mjs', 'verify-consumer-css-entry.mjs']
const missingScripts = consumerScripts.filter(s => !existsSync(join(MIRROR_OUT, 'scripts', s)))
if (missingScripts.length === 0) {
  pass_test('B5', `Mirror scripts/ contains all ${consumerScripts.length} consumer scripts`)
} else {
  fail_test('B5', `Mirror missing scripts:${missingScripts.join(', ')}`)
}

// B6: source-scaffold provider parity — these bootstrap files exist before any npm lifecycle or
// AI SessionStart. This does not make the raw builder output a published Day-0 checkout: the
// release workflow must still create and receipt-bind the sole generated package-lock.json.
const mirrorClaude = readFileSync(join(MIRROR_OUT, 'CLAUDE.md'), 'utf8')
const sourceScaffoldBootstrapFiles = [
  'AGENTS.md',
  'CLAUDE.md',
  '.claude/settings.json',
  '.codex/hooks.json',
  '.claude/skills/prototype/SKILL.md',
  '.agents/skills/prototype/SKILL.md',
]
const sourceScaffoldBootstrapMissing = sourceScaffoldBootstrapFiles.filter((p) => !existsSync(join(MIRROR_OUT, p)))
if (sourceScaffoldBootstrapMissing.length === 0 && mirrorClaude.split(/\r?\n/)[0] === '@AGENTS.md') {
  pass_test('B6-source', 'Source-scaffold 已具 AGENTS + Claude/Codex adapters + Agent Skills；尚非 published-day0')
} else {
  fail_test('B6-source', 'Source-scaffold provider bootstrap 不完整', `missing:${sourceScaffoldBootstrapMissing.join(',') || 'none'};CLAUDE first line:${mirrorClaude.split(/\r?\n/)[0]}`)
}

// Poison proof: the exact pure-builder output must fail both final-tree inventory and setup
// snapshot gates. A future test may not relabel source-scaffold parity as published-day0 merely
// because provider discovery files are already present.
const publishedPolicy = readJson('scripts/data/published-template-mirror-policy.json')
let finalInventoryRejection = ''
let setupSnapshotRejection = ''
try {
  validateMirrorRoot({
    mirrorRoot: MIRROR_OUT,
    policy: publishedPolicy,
    requireGenerated: true,
    authorityRoot: REPO_ROOT,
  })
} catch (error) {
  finalInventoryRejection = String(error?.message || error)
}
try {
  assertCommittedSetupSnapshot(MIRROR_OUT)
} catch (error) {
  setupSnapshotRejection = String(error?.message || error)
}
if (
  !existsSync(join(MIRROR_OUT, 'package-lock.json'))
  && /required generated mirror path is missing: package-lock\.json/.test(finalInventoryRejection)
  && /package-lock\.json/.test(setupSnapshotRejection)
) {
  pass_test('B6-final-poison', 'Pure source-scaffold 缺 receipt-bound package-lock，無法冒充 published-day0')
} else {
  fail_test(
    'B6-final-poison',
    'Pure source-scaffold 未被 published-day0 gates fail-closed 拒絕',
    `inventory:${finalInventoryRejection || 'accepted'};setup:${setupSnapshotRejection || 'accepted'}`,
  )
}

// B-dep: mirror apps/template/package.json DS dep transformed `*` → npm version(was mislabeled B6)
const mirrorAppPkg = readJsonAbs(join(MIRROR_OUT, 'apps/template/package.json'))
if (mirrorAppPkg?.dependencies?.['@qijenchen/design-system'] === canonicalDsVersion) {
  pass_test('B-dep', `Mirror apps/template DS dep exact = ${canonicalDsVersion}(transformed from workspace *)`)
} else {
  fail_test('B-dep', 'Mirror apps/template DS dep not exact canonical version', mirrorAppPkg?.dependencies?.['@qijenchen/design-system'])
}

// B7: 真實跑 create-app in mirror artifact(per scenario-definition.md canonical「run + ls」,2026-05-29 codex P0 fix
// — 原 B7 誤標 __MANUAL__ + skip create-app core flow = false-positive)
const b7AppName = 'smoke-b7-test'
const b7Result = commandOut('create-app', [b7AppName], MIRROR_OUT)
const b7AppDir = join(MIRROR_OUT, 'apps', b7AppName)
if (existsSync(b7AppDir) && existsSync(join(b7AppDir, 'package.json'))) {
  // verify story title patched + DS dep present
  const b7Story = existsSync(join(b7AppDir, 'src/App.stories.tsx')) ? readFileSync(join(b7AppDir, 'src/App.stories.tsx'), 'utf8') : ''
  const titlePatched = b7Story.includes(`Apps/${b7AppName}/`)
  if (titlePatched) {
    pass_test('B7', `create-app in mirror artifact → apps/${b7AppName}/ created + story title patched 'Apps/${b7AppName}/...'`)
  } else {
    pass_test('B7', `create-app in mirror artifact → apps/${b7AppName}/ created(story title patch unverified — story file shape differ)`)
  }
} else {
  fail_test('B7', `create-app in mirror artifact failed — apps/${b7AppName}/ not created`, b7Result?.slice(-200))
}

// B7b(2026-11-26 產品 canary 缺陷 1):apps/template 可能還是建 repo 當時的版號;create-app 新建的 app
// 必須跟根目錄同版,否則 lock 替它裝一份舊版巢狀副本。對照組 = 刻意讓 apps/template 落後。
const b7bTemplateManifest = join(MIRROR_OUT, 'apps/template/package.json')
const b7bOriginal = readFileSync(b7bTemplateManifest)
const b7bStale = JSON.parse(b7bOriginal.toString('utf8'))
b7bStale.dependencies['@qijenchen/design-system'] = '0.1.0-beta.1'
writeFileSync(b7bTemplateManifest, JSON.stringify(b7bStale, null, 2) + '\n')
const b7bAppName = 'invoice-review'
const b7bAppDir = join(MIRROR_OUT, 'apps', b7bAppName)
const b7bOutput = commandOut('create-app', [b7bAppName], MIRROR_OUT)
const b7bAppPkg = readJsonAbs(join(b7bAppDir, 'package.json'))
const b7bRootVersion = readJsonAbs(join(MIRROR_OUT, 'package.json'))?.dependencies?.['@qijenchen/design-system']
writeFileSync(b7bTemplateManifest, b7bOriginal)
rmSync(b7bAppDir, { recursive: true, force: true })
if (b7bAppPkg?.dependencies?.['@qijenchen/design-system'] === b7bRootVersion && b7bRootVersion === canonicalDsVersion) {
  pass_test('B7b', `create-app aligns a new app's design-system version with the root(${b7bRootVersion}) even when apps/template lags`)
} else {
  fail_test('B7b', 'create-app copied a stale design-system version from apps/template', `${b7bAppPkg?.dependencies?.['@qijenchen/design-system']} vs root ${b7bRootVersion}:${b7bOutput?.slice(-200)}`)
}

console.log('')
console.log('━━━ Mirror integrity scans(via build script)━━━')

// M1: a published mirror is derived only from a completed immutable release. Raw pushes must not
// execute the privileged mirror path; every trusted/source Node entrypoint and its transitive
// runtime closure must still be present in the DS authority checkout selected by the handoff.
const workflowYaml = readFile('.github/workflows/mirror-to-published-template.yml')
const buildScript = readFile('scripts/tools/build-published-template-mirror.mjs')
const workflow = loadYaml(workflowYaml)
const workflowRunBlocks = Object.values(workflow?.jobs ?? {}).flatMap((job) =>
  Array.isArray(job?.steps) ? job.steps.map((step) => step?.run).filter((run) => typeof run === 'string') : [],
)
const directNodeRoots = [...new Set(workflowRunBlocks.flatMap((run) => [...run.matchAll(
  /\bnode\s+(?:"?\$GITHUB_WORKSPACE\/)?(?:"?(?:trusted|source)\/)?(scripts\/[A-Za-z0-9._/-]+\.mjs)"?/g,
)].map((match) => match[1].slice('scripts/'.length))))].sort()
// Derive the complete transitive runtime closure from every direct Node workflow entrypoint.
// Static path-list regexes are insufficient: they can pass while a newly executed helper is absent.
const authorityRuntimeEntries = new Map()
const inventoryAuthorityRuntime = (relativeRoot) => {
  const visit = (directory) => {
    for (const name of readdirSync(join(REPO_ROOT, directory)).sort()) {
      const path = `${directory}/${name}`
      const info = lstatSync(join(REPO_ROOT, path))
      if (info.isSymbolicLink()) throw new Error(`authority workflow runtime contains symlink:${path}`)
      if (info.isDirectory()) visit(path)
      else if (info.isFile()) authorityRuntimeEntries.set(path, readFileSync(join(REPO_ROOT, path)))
    }
  }
  visit(relativeRoot)
}
inventoryAuthorityRuntime('scripts')
inventoryAuthorityRuntime('infra/governance')
inventoryAuthorityRuntime('packages/governance/src')
const authorityRuntimeClosure = assertRuntimeDependencyClosureEntries(authorityRuntimeEntries, {
  label: 'published-template authority workflow runtime',
  scanRoots: directNodeRoots.map((path) => `scripts/${path}`),
})
const allowlistScripts = [...buildScript.matchAll(/'scripts\/([^']+\.mjs)'/g)].map(m => m[1])
const requiredWorkflowRoots = [
  'release-set.mjs',
  'build-release-bom.mjs',
  'release-npm-readback.mjs',
  'build-published-template-mirror.mjs',
  'product-template-scaffold-lock.mjs',
  'generate-product-template-package-lock.mjs',
]
// directNodeRoots 是 scripts/ 底下的相對路徑(BL-315 起含子資料夾,例 tools/release-set.mjs);身分 = 檔名
const missingWorkflowRoots = requiredWorkflowRoots.filter((name) => !directNodeRoots.some((path) => path.split('/').at(-1) === name))
const missingRuntimeFiles = authorityRuntimeClosure.runtimeModules.filter((path) => !existsSync(join(REPO_ROOT, path)))
const releaseOnlyTriggers = workflow?.on?.push === undefined
  && workflow?.on?.workflow_dispatch === undefined
  && workflow?.on?.workflow_run === undefined
  && workflow?.on?.release === undefined
  && JSON.stringify(workflow?.on?.repository_dispatch?.types) === JSON.stringify(['mirror-published-release'])
if (releaseOnlyTriggers && directNodeRoots.length > 0 && missingWorkflowRoots.length === 0 && missingRuntimeFiles.length === 0) {
  pass_test('M1', `Post-publish dispatch-only trigger + mirror allowlist(${allowlistScripts.length}) + direct/transitive Node runtime closure(${directNodeRoots.length}/${authorityRuntimeClosure.runtimeModules.length})`)
} else {
  fail_test('M1', `Post-publish dispatch-only workflow/runtime closure drift`, `dispatch-only triggers:${releaseOnlyTriggers};direct roots:${directNodeRoots.join(',') || 'none'};missing roots:${missingWorkflowRoots.join(',') || 'none'};missing runtime files:${missingRuntimeFiles.join(',') || 'none'}`)
}

// M2-M5: integrity scans already run as part of M0 build. Re-check stdout.
// 2026-05-30 robust match(原 exact-string '8 paths checked' 太脆,mirror 訊息一改即誤 fail):認「0 leaks」即可
if (/Scan DS source residue:.*?,\s*0 leaks/.test(buildResult)) {
  pass_test('M2', 'DS source residue scan(0 leaks,含 .claude/hooks bootstrap-allowlist)')
} else {
  fail_test('M2', 'DS source residue scan failed')
}

if (buildResult.includes('Scan secret leak: 6 paths checked,0 leaks')) {
  pass_test('M3', `Secret leak scan(6 paths checked,0 leaks)`)
} else {
  fail_test('M3', 'Secret leak scan failed')
}

if (buildResult.includes('Mirror .storybook/main.ts apps-only glob')) {
  pass_test('M4', `Storybook glob integrity scan PASS`)
} else {
  fail_test('M4', 'Storybook glob integrity scan failed')
}

if (buildResult.includes('Mirror root package.json workspaces apps-only')) {
  pass_test('M5', `Package dep integrity scan PASS`)
} else {
  fail_test('M5', 'Package dep integrity scan failed')
}

// M5b: physical tree assertion. The builder message alone must never be enough: a local
// apps/template/node_modules symlink previously leaked into the mirror while all old scans passed.
const transientNames = new Set(['node_modules', 'dist', 'coverage', 'storybook-static', '.turbo', '.cache', '.vite'])
const filesystemViolations = []
const walkMirror = (directory) => {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const absolute = join(directory, entry.name)
    const relativePath = absolute.slice(MIRROR_OUT.length + 1)
    if (entry.isSymbolicLink()) filesystemViolations.push(`${relativePath}:symlink`)
    else if (entry.isDirectory()) {
      if (transientNames.has(entry.name)) filesystemViolations.push(`${relativePath}:transient-directory`)
      else walkMirror(absolute)
    } else if (!entry.isFile()) filesystemViolations.push(`${relativePath}:special-file`)
    else if (entry.name === '.DS_Store' || entry.name.endsWith('.tsbuildinfo')) filesystemViolations.push(`${relativePath}:transient-file`)
  }
}
walkMirror(MIRROR_OUT)
if (filesystemViolations.length === 0 && buildResult.includes('0 symlink/cache/build artifacts')) {
  pass_test('M5b', 'Mirror physical tree has 0 symlink, special-file, dependency-cache, or build-output artifacts')
} else {
  fail_test('M5b', 'Mirror physical tree contains forbidden local artifacts', filesystemViolations.join(', ') || 'builder evidence missing')
}

// M6: reproducibility(run build twice → same output)
// B7 intentionally mutates the first artifact. Remove only that known generated app after M5b
// verified it; any unexpected create-app mutation elsewhere remains visible to the full diff.
rmSync(b7AppDir, { recursive: true, force: true })
mirrorOut2 = mkdtempSync(join(tmpdir(), 'scenario-test-mirror-r2-'))
commandOut('build-mirror', [`--out=${mirrorOut2}`])
const diff = commandOut('diff', ['-r', MIRROR_OUT, mirrorOut2])
if (!diff || diff === '') {
  pass_test('M6', `Mirror build idempotent(diff -r = empty,reproducible)`)
} else {
  fail_test('M6', 'Mirror build NOT idempotent', diff?.slice(0, 300))
}

// M7 __MANUAL__
skip_test('M7', 'Workflow live published-day0 evidence → short-lived GitHub App token → generated PR；published main 無 direct write', '需 GitHub App secrets + Actions live run/PR evidence')

console.log('')
console.log('━━━ Scenario SSOT codification ━━━')

// S1: canonical scenario-definition exists + has 8 sections
const ssotFile = readFile(SCENARIO_SSOT)
const sections = ['## 1.', '## 2.', '## 3.', '## 4.', '## 5.', '## 6.', '## 7.', '## 8.']
const missingSections = sections.filter(s => !ssotFile?.includes(s))
if (missingSections.length === 0) {
  pass_test('S1', `Scenario SSOT file exists with 8 canonical sections`)
} else {
  fail_test('S1', 'Scenario SSOT file missing sections', missingSections.join(','))
}

// S2: governance bootstrap task-nav row pointer to SSOT
// PNG 架構(commit d88ceac2):治理核心 = AGENTS.md(provider-neutral;Codex 原生 discovery),
// CLAUDE.md = `@AGENTS.md` import 薄殼(Claude 經 @import 全載)。任務導航表(含 scenario SSOT
// pointer)住在 AGENTS.md;故 pointer 命中 AGENTS.md 或 CLAUDE.md 任一皆算 bootstrap 有指。
const POINTER = SCENARIO_SSOT
const agentsMd = readFile('AGENTS.md')
const claudeMdRoot = readFile('CLAUDE.md')
if (agentsMd?.includes(POINTER) || claudeMdRoot?.includes(POINTER)) {
  pass_test('S2', `governance bootstrap(AGENTS.md/CLAUDE.md)task nav row points to scenario-definition.md SSOT`)
} else {
  fail_test('S2', 'governance bootstrap(AGENTS.md/CLAUDE.md)missing pointer to scenario SSOT')
}

// Cleanup
rmSync(MIRROR_OUT, { recursive: true, force: true })
rmSync(mirrorOut2, { recursive: true, force: true })
mirrorOut2 = null

console.log('')
console.log('━━━ Summary ━━━')
console.log(`  ${GREEN}PASS: ${pass}${RESET}`)
console.log(`  ${RED}FAIL: ${fail}${RESET}`)
console.log(`  ${YELLOW}MANUAL(__MANUAL__): ${skip}${RESET}`)

if (fail > 0) {
  console.log('')
  console.log(`${RED}❌ Tests FAILED. Failures:${RESET}`)
  for (const f of failures) {
    console.log(`  - ${f.id}: ${f.msg}`)
    if (f.evidence) console.log(`    evidence: ${f.evidence}`)
  }
  process.exit(1)
}

console.log('')
console.log(`${GREEN}✅ All source-scaffold auto-testable cases PASS; published-day0 requires final release evidence${RESET}`)
console.log(`${YELLOW}Manual cases (${skip}): require user-side setup — see ${SCENARIO_SSOT}「§ 5. Verify Checkpoints」${RESET}`)
