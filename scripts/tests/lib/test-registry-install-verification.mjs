// scripts/tests/lib/test-registry-install-verification.mjs — 共用安裝驗證的純函式(0.1.0-beta.164,BL-514 / BL-516;0.1.0-beta.166 兩種環境,BL-541 / BL-525)
// @implements infra/governance/release-workflow.json#steps.id=readback 「npm-exact-version-fresh-consumer」
//
// 不連網、不需要 sudo:參數、兩種模式、候選角色、這個 repo 自己的 CI 步驟讀法(真的範本 audit.yml)與每種形狀跑哪幾步、Node 版本檔、
// 封閉格補跑的建置、隔離探針的判定(三台必須連不到)與它的反面、governance:check 不重跑的判定(真的 git 工作樹)、npm ci 實際裝的位元組、
// 前進(候選自帶的升級程式升到模擬的下一版)。真斷網的端到端在 CI 的 verify-fresh-consumer 四格(scripts/lib/registry-install-runner.mjs)。
// 每一題都有綠面與弄壞必紅的那一面。
// ③ ④ 另以設計系統與產品兩種角色的鎖檔夾具直接跑執行面的 assertLockThroughRegistry(0.1.0-beta.166,BL-544):產品的 init 只複製檔案、
// 建出的 repo 不依賴 init 套件,鎖檔記 registry.npmjs.org —— DS 自己的格只建設計系統範本,量不到這個角色。
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { builtinModules } from 'node:module'
import * as net from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  ADVANCE_MODULE,
  A11Y_NOT_RUN_LINE,
  a11ySystemBrowserLine,
  consumerA11yCoverage,
  judgeClosedCellA11y,
  judgeUnreviewedAdvisoryNotice,
  BLOCKED_HOSTS,
  CLOSED_A11Y_SKIP_REASON,
  CLOSED_NETWORK_ITEMS,
  CONNECT_PROBE_SOURCE,
  CONSUMER_GOVERNANCE_CHECK_SCRIPT,
  CONSUMER_GOVERNANCE_SETUP_SCRIPT,
  connectProbe,
  INSTALL_MODES,
  InstrumentFailure,
  MODE_IDS,
  MUST_FAIL_PROBE_LABELS,
  OFFLINE_FAILURE,
  candidateLockRole,
  PLAYWRIGHT_BROWSER_NOTICE_CODE,
  PUBLISHED_MODE_IDS,
  RETIRED_MODE_IDS,
  ROUNDS,
  SCOPE_SKIP_REASON,
  UsageError,
  advanceProblems,
  closedUpgradeProvenanceProblems,
  failureExcerpt,
  productUpgradeProblems,
  trustRegistryTestKey,
  upgradeAuditSummary,
  npmCacheHoldsIntegrity,
  advanceRuns,
  extraBuildScripts,
  GITLAB_CI_FILE,
  gitlabNodeVersion,
  governanceCheckAlreadyVerified,
  installedCandidateProblems,
  movedLockEntries,
  isolationProbeTargets,
  judgeIsolationProbes,
  leafCertificateExtensions,
  lockDownloadReport,
  lockRecordedThroughMirror,
  modeById,
  nodeVersionMatches,
  npmRunChain,
  npxInstalledEntry,
  ownCriticalRemediations,
  remediationCommands,
  UPGRADE_BASE_NOT_REMEDIATED,
  parseVerifyArgs,
  pickCiWorkflow,
  planCandidates,
  planCiSteps,
  planPublished,
  probeReachable,
  readCiWorkflowSteps,
  readGitlabCiJob,
  registryDownloadPath,
  requiredNodeVersion,
  simulateNextManifests,
  simulatedNextVersion,
  unnamedInReverseIsolation,
  verifyChecksOf,
} from '../../lib/registry-install-verification.mjs'
import { CONSUMER_RELEASE_ADVISORY_CODE, consumerReleaseAdvisoryNotice } from '../../lib/governance-dependency-bootstrap.mjs'
import { CONTROL_E_REGISTRY, Cell, accountForUpgrade, accountingProgram, assertLockThroughRegistry, controlVerifyConsumerViolation, judgeCell, verifyStarterNotices, withNoticesPlugin, withReadableTitles, withStarterMenuChecks } from '../../lib/registry-install-runner.mjs'
import { CANONICAL_NPM_REGISTRY } from '../../lib/npm-registry-mirror.mjs'
import { NPM_RUNTIME_SECONDARY_OVERLAY_VERSION } from '../../lib/verified-exact-npm-runtime.mjs'
import { captureGitVisibleWorktree } from '../../lib/worktree-fingerprint.mjs'
import { buildNoticesViolations } from '../../audit-consumer-a11y.mjs'
import { findConsumerUiIssues } from '../../lint-ds-internal-imports.mjs'
import { sha512sumsText } from '../../gates/static/verify-fresh-consumer-from-packed-release.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')

test('一步失敗時,真正的錯不會被後面一長串打包提醒擠掉;輸出很長也有上限', () => {
  const warning = ['\u001b[33m', '(!) Some chunks are larger than 500 kB after minification. Consider:', '- Using dynamic import() to code-split the application', '- Adjust chunk size limit for this warning via build.chunkSizeWarningLimit.\u001b[39m']
  const output = [...Array(300).fill('✓ 前面的步驟'), 'AssertionError [ERR_ASSERTION]: 返回後 3 秒內沒有回到清單', '  expected: list', 'npm error Lifecycle script `build` failed with error:', ...Array(20).fill(warning).flat()].join('\n')
  const shown = failureExcerpt(output)
  assert.ok(!output.split('\n').slice(-40).join('\n').includes('AssertionError'), '前提:只看最後 40 行時看不到')
  for (const line of ['AssertionError [ERR_ASSERTION]: 返回後 3 秒內沒有回到清單', '  expected: list', 'npm error Lifecycle script']) assert.ok(shown.includes(line), `要看得到「${line}」;實得:\n${shown}`)
  assert.ok(failureExcerpt(Array.from({ length: 5000 }, (_, i) => `✗ 第 ${i} 條`).join('\n')).split('\n').length < 260, '有上限')
})

test('DS release exercises the built starter menus only during its own fresh audit', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ri-menus-'))
  const file = join(dir, 'apps/template/audit-states.json')
  const ds = { plan: { kind: 'design-system' } }
  const run = () => JSON.parse(readFileSync(file, 'utf8'))
  try {
    mkdirSync(dirname(file), { recursive: true })
    const untouched = () => !existsSync(file)
    assert.equal(withStarterMenuChecks(ds, dir, 'upgrade', untouched), true)
    assert.equal(withStarterMenuChecks({ plan: { kind: 'consumer' } }, dir, 'fresh', untouched), true)
    const cases = withStarterMenuChecks(ds, dir, 'fresh', (states) => {
      assert.deepEqual(states, run())
      return states
    })
    assert.equal(cases.length, 6)
    assert.equal(new Set(cases.map(s => s.trigger)).size, cases.length)
    assert.ok(cases.every(s => s.trigger === s.name && s.role === 'menu'))
    assert.ok(untouched())
    assert.throws(() => withStarterMenuChecks(ds, dir, 'fresh', () => { throw Error('interrupted') }), /interrupted/)
    assert.ok(untouched())
    writeFileSync(file, '[{"id":"own"}]')
    assert.deepEqual(withStarterMenuChecks(ds, dir, 'fresh', run), [{ id: 'own' }])
    assert.equal(readFileSync(file, 'utf8'), '[{"id":"own"}]')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('DS fresh starter matches installed notices without assuming old Vite settings were migrated', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ri-notices-'))
  const name = '@qijenchen/design-system'
  const source = join(dir, 'node_modules', name, 'THIRD_PARTY_NOTICES.md')
  const output = join(dir, 'apps/template/dist/THIRD_PARTY_NOTICES.txt')
  const result = (label = 'fresh', kind = 'design-system') => {
    const log = []
    const cell = { note: () => log.push('ok'), fail: () => log.push('fail') }
    verifyStarterNotices(cell, { plan: { kind, init: { package: name } } }, dir, label)
    return log
  }
  try {
    assert.deepEqual(result('upgrade'), [])
    assert.deepEqual(result('fresh', 'consumer'), [])
    for (const file of [source, output]) mkdirSync(dirname(file), { recursive: true })
    const original = 'First notice\nSecond notice\n'
    writeFileSync(source, original)
    assert.deepEqual(result(), ['fail'])
    writeFileSync(output, 'First notice\n')
    assert.deepEqual(result(), ['fail'])
    writeFileSync(output, 'Other packages\n' + original + '\nEnd')
    assert.deepEqual(result(), ['ok'])
    writeFileSync(source, 'Updated notice')
    assert.deepEqual(result(), ['fail'])
    writeFileSync(source, ' ')
    assert.deepEqual(result(), ['fail'])
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
test('升級回合照升級說明讓頁首標題讀得到全文:上一版範本 → lint:imports 紅,改了 → 綠;別的寫法不動、不猜', () => {
  // 0.1.0-beta.167 範本 apps/template/src/App.tsx 的頁首原文
  const previous = "import {\n  ChromeHeader,\n  type DataTableProps,\n} from '@qijenchen/design-system'\nexport const Header = ({ title }) => (\n    <ChromeHeader className=\"bg-surface\">\n      <h1 className=\"text-body-lg font-medium flex-1 truncate\">{title}</h1>\n    </ChromeHeader>\n)\n"
  const rules = (source) => findConsumerUiIssues('apps/template/src/App.tsx', source).map((item) => item.rule)
  assert.deepEqual(rules(previous), ['truncated-label'])
  const upgraded = withReadableTitles(previous)
  assert.deepEqual(rules(upgraded), [])
  assert.ok(upgraded.includes('<h1 className="text-body-lg font-medium flex-1"><TruncatedText display="block">{title}</TruncatedText></h1>'))
  assert.ok(upgraded.includes("  type DataTableProps,\n  TruncatedText,\n} from '@qijenchen/design-system'"))
  assert.equal(withReadableTitles(upgraded), null)
  for (const name of ['App', 'PrimaryHeaderApp']) {
    const current = readFileSync(join(ROOT, `apps/template/src/${name}.tsx`), 'utf8')
    assert.equal(withReadableTitles(current), null, '現行範本已照說明寫')
    assert.ok(!rules(current).includes('truncated-label'))
  }
  assert.equal(withReadableTitles('<h1 className="truncate">固定文字</h1>'), null)
  assert.throws(() => withReadableTitles('<h1 className="truncate">{title}</h1>'), /找不到 @qijenchen\/design-system 的匯入/)
})
test('升級回合照升級說明補聲明外掛(BL-778):上一版範本的設定沒補 → 紅,補了 → 綠;保留原有外掛、不猜', () => {
  // 0.1.0-beta.167 範本的 apps/template/vite.config.ts 原文
  const previous = "import { defineConfig } from 'vite'\nimport react from '@vitejs/plugin-react'\nimport tailwindcss from '@tailwindcss/vite'\n\nexport default defineConfig({\n  plugins: [react(), tailwindcss()],\n})\n"
  const readme = readFileSync(join(ROOT, 'packages/storybook-config/README.md'), 'utf8')
  const upgraded = withNoticesPlugin(previous)
  assert.ok(readme.includes(upgraded.split('\n')[0]), '補的那一行匯入要跟 README 教產品的一字不差')
  assert.ok(upgraded.includes('plugins: [react(), tailwindcss(), thirdPartyNoticesPlugin()],'))
  assert.equal(withNoticesPlugin(upgraded), null)
  assert.equal(withNoticesPlugin(readFileSync(join(ROOT, 'apps/template/vite.config.ts'), 'utf8')), null, '現行範本已有,不補第二次')
  assert.ok(withNoticesPlugin('x({ plugins: [\n  react({ babel: { plugins: ["a"] } }),\n] })').endsWith('plugins: [\n  react({ babel: { plugins: ["a"] } }), thirdPartyNoticesPlugin()\n] })'))
  assert.ok(withNoticesPlugin('x({ plugins: [] })').endsWith('plugins: [thirdPartyNoticesPlugin()] })'))
  assert.throws(() => withNoticesPlugin('export default defineConfig(base)'), /找不到 plugins 陣列/)

  // 真的 vite build + 真的外掛 + audit:a11y 同一個判定
  const app = mkdtempSync(join(tmpdir(), 'ri-notices-upgrade-'))
  const put = (path, text) => { mkdirSync(dirname(join(app, path)), { recursive: true }); writeFileSync(join(app, path), text) }
  try {
    put('package.json', JSON.stringify({ type: 'module', scripts: { build: 'tsc -b && vite build' }, dependencies: { '@qijenchen/design-system': '*' }, devDependencies: { vite: '*' } }))
    put('index.html', '<script type="module" src="./main.js"></script>')
    put('main.js', "import { clsx } from 'clsx'\nconsole.log(clsx('a'))\n")
    for (const name of ['vite', '@vitejs/plugin-react', '@tailwindcss/vite', 'clsx']) {
      mkdirSync(dirname(join(app, 'node_modules', name)), { recursive: true })
      symlinkSync(join(ROOT, 'node_modules', name), join(app, 'node_modules', name))
    }
    put('node_modules/@qijenchen/storybook-config/package.json', JSON.stringify({ name: '@qijenchen/storybook-config', type: 'module', exports: { './addons/third-party-notices/preset': './preset.js' } }))
    put('node_modules/@qijenchen/storybook-config/preset.js', `export { thirdPartyNoticesPlugin } from ${JSON.stringify(join(ROOT, 'packages/storybook-config/addons/third-party-notices/plugin.ts'))}\n`)
    const audit = (config) => {
      put('vite.config.ts', config)
      const built = spawnSync(process.execPath, ['--', 'node_modules/vite/bin/vite.js', 'build', '--logLevel', 'error'], { cwd: app, encoding: 'utf8' })
      assert.equal(built.status, 0, built.stderr)
      return buildNoticesViolations(app)
    }
    assert.deepEqual(audit(previous).map((item) => item.id), ['third-party-notices'])
    assert.deepEqual(audit(upgraded), [])
    assert.match(readFileSync(join(app, 'dist/THIRD_PARTY_NOTICES.txt'), 'utf8'), /^clsx \d/m)
  } finally { rmSync(app, { recursive: true, force: true }) }

  // 呼叫端:升級交易走完、提交之後,先補再跑 CI 步驟
  const runner = readFileSync(join(ROOT, 'scripts/lib/registry-install-runner.mjs'), 'utf8')
  const round = runner.slice(runner.indexOf('async function upgradeRound('), runner.indexOf('/** 在消費端跑升級交易本身'))
  const adopt = round.indexOf('applyUpgradeNotes(cell, base.dir, envs.base)')
  assert.ok(round.indexOf('verifyUpgradedRepo(') > round.indexOf('designSystemFullUpgrade(') && adopt < round.indexOf('runRepoCi('))
  const account = round.indexOf('commitUpgradeAccount(cell, ctx, base.dir, envs.base)')
  assert.ok(account > adopt && account < round.indexOf('runRepoCi('), '補完、交代完才跑 CI 步驟')
})

/** 上一版建出來、剛套上升級的產品專案:還沒 npm ci,所以沒有 node_modules。 */
function upgradedProject(dir) {
  mkdirSync(join(dir, 'apps/template/src'), { recursive: true })
  mkdirSync(join(dir, 'governance/backlog'), { recursive: true })
  writeFileSync(join(dir, 'package.json'), '{"name":"fixture","dependencies":{"@qijenchen/design-system":"0.1.0-beta.167"}}\n')
  writeFileSync(join(dir, 'apps/template/src/App.tsx'), "import { DataTable } from '@qijenchen/design-system'\nexport const App = () => <DataTable />\n")
  writeFileSync(join(dir, 'governance/backlog/items.json'), '{"schemaVersion":1,"items":[]}\n')
  return dir
}

function assertAccounted(dir, { to, answered }) {
  const { version } = JSON.parse(readFileSync(join(ROOT, 'packages/design-system/package.json'), 'utf8'))
  const { dsUpgrade, items } = JSON.parse(readFileSync(join(dir, 'governance/backlog/items.json'), 'utf8'))
  assert.equal(to, version)
  assert.ok(answered > 0 && dsUpgrade.entries.length === answered)
  assert.ok(dsUpgrade.entries.every((row) => row.outcome === 'not-applicable' && row.note))
  assert.deepEqual([dsUpgrade.from, dsUpgrade.to, items], ['0.1.0-beta.161', version, []])
}

test('升級回合代替產品逐條交代:寫成 governance:check 收的紀錄,每一條都有理由;原本的待辦照留', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'upgrade-account-'))
  try {
    assertAccounted(upgradedProject(dir), await accountForUpgrade(dir, '0.1.0-beta.161'))
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('逐條交代在產品的 repo 也跑得完:沒有設計系統原始碼就用候選套件帶的那一支,兩邊都沒有要丟錯', () => {
  const dir = mkdtempSync(join(tmpdir(), 'upgrade-account-product-'))
  try {
    // 真的打包:照套件的 files 出貨,證明這支程式有跟著候選出去
    const packed = spawnSync('npm', ['pack', join(ROOT, 'packages/design-system'), '--ignore-scripts', '--pack-destination', dir], { cwd: dir, encoding: 'utf8' })
    assert.equal(packed.status, 0, packed.stderr)
    const tarball = join(dir, readdirSync(dir).find((name) => name.endsWith('.tgz')))
    assert.equal(accountingProgram({ tarball, scratch: dir }), join(ROOT, 'packages/design-system/tools/codemods/accounting.mjs'), '設計系統的 repo 照舊用原始碼')

    // 產品的 repo:有出貨的驗證程式與自己裝的 typescript,旁邊沒有 packages/design-system
    const product = join(dir, 'product')
    cpSync(join(ROOT, 'scripts/lib'), join(product, 'scripts/lib'), { recursive: true })
    cpSync(join(ROOT, 'packages/governance/src'), join(product, 'packages/governance/src'), { recursive: true })
    mkdirSync(join(product, 'node_modules'))
    symlinkSync(realpathSync(join(ROOT, 'node_modules/typescript')), join(product, 'node_modules/typescript'), 'dir')
    const project = upgradedProject(join(dir, 'project'))
    const account = join(product, 'account.mjs')
    writeFileSync(account, [
      "import { accountForUpgrade, accountingProgram } from './scripts/lib/registry-install-runner.mjs'",
      'const [project, tarball, scratch] = process.argv.slice(2)',
      'const program = accountingProgram({ tarball, scratch })',
      "console.log(JSON.stringify({ program, ...await accountForUpgrade(project, '0.1.0-beta.161', program) }))",
    ].join('\n'))
    const run = (candidate, scratch) => spawnSync(process.execPath, ['--', account, project, candidate, scratch], { cwd: product, encoding: 'utf8' })

    const without = run('', '')
    assert.notEqual(without.status, 0)
    assert.match(without.stderr, /沒有設計系統原始碼/)

    const scratch = join(dir, 'cell')
    const done = run(tarball, scratch)
    assert.equal(done.status, 0, done.stderr)
    const { program, ...accounted } = JSON.parse(done.stdout)
    assert.equal(program, join(scratch, 'account-program/package/tools/codemods/accounting.mjs'))
    assertAccounted(project, accounted)
  } finally { rmSync(dir, { recursive: true, force: true }) }

  // 呼叫端:給的是這一格的候選;交代到別的版本那一格紅
  const runner = readFileSync(join(ROOT, 'scripts/lib/registry-install-runner.mjs'), 'utf8')
  const caller = runner.slice(runner.indexOf('async function commitUpgradeAccount('), runner.indexOf('async function upgradeRound('))
  assert.match(caller, /ctx\.candidates\.find\(\(item\) => item\.name === DESIGN_SYSTEM_PACKAGE\)/)
  assert.match(caller, /accountingProgram\(\{ tarball: candidate\.path, scratch: cell\.dir \}\)/)
  assert.match(caller, /record\.to !== ctx\.plan\.init\.version\) \{ cell\.fail\(/)
})

test('斷網升級跑產品自己的 sync-all(BL-1508):沒升上去要帶出它自己指名的原因;出處不是候選、測試金鑰加不進清單都要紅', () => {
  const key = { expires: null, keyid: 'SHA256:test', keytype: 'ecdsa-sha2-nistp256', scheme: 'ecdsa-sha2-nistp256', key: 'QUJD' }
  const version = '0.1.0-beta.169'
  const registry = 'http://10.0.0.5:8081/'
  const packed = ['@qijenchen/design-system', '@qijenchen/storybook-config'].map((name, index) => ({ name, version, integrity: `sha512-${index}` }))
  const provenance = { lane: 'npm-registry-signature', registry, keyids: [key.keyid], packages: packed }
  const expected = { from: '0.1.0-beta.168', version, registry, keyid: key.keyid, packed }
  const step = (status, report) => ({ status, stdout: typeof report === 'string' ? report : JSON.stringify(report), output: '最後一行' })

  assert.deepEqual(closedUpgradeProvenanceProblems(provenance, expected), [])
  assert.deepEqual(productUpgradeProblems(step(0, { ready: true, provenance }), expected), [])
  // 紅:原因是 sync-all 報告裡的那一句,不是只說結束碼;INFO 不算原因
  const blocked = { ready: false, diagnostics: [{ ruleId: 'GOV-UPGRADE-005', severity: 'INFO', message: '去看文件' }, { ruleId: 'GOV-UPGRADE-008', severity: 'BLOCKER', message: 'npm lock differs' }] }
  assert.deepEqual(productUpgradeProblems(step(1, blocked), expected), ['0.1.0-beta.168 建的產品自己的 npm run sync-all -- --apply --to 0.1.0-beta.169 沒有升上去(結束碼 1):GOV-UPGRADE-008 npm lock differs'])
  assert.match(productUpgradeProblems(step(1, '不是 JSON'), expected)[0], /最後一行$/)
  // 錯誤在前、後面一長串提醒:只留最後幾行就看不到它
  const buried = ['npm error code ENOTFOUND', 'npm error network 連不到鏡像', ...Array.from({ length: 60 }, (_, i) => `npm warn 提醒 ${i}`)].join('\n')
  assert.match(productUpgradeProblems({ ...step(1, '不是 JSON'), output: buried }, expected)[0], /連不到鏡像/)
  assert.equal(productUpgradeProblems(step(0, { ready: false, provenance }), expected).length, 1, '結束碼 0 但報告沒說升好 = 紅')
  for (const [change, needle] of [
    [{ lane: 'github-release' }, 'npm-registry-signature 車道'],
    [{ registry: 'https://registry.npmjs.org/' }, '的 registry'],
    [{ keyids: ['SHA256:other'] }, 'keyids'],
    [{ packages: [packed[0], { ...packed[1], integrity: 'sha512-x' }] }, '@qijenchen/storybook-config'],
    [{ packages: [packed[0]] }, '@qijenchen/storybook-config'],
  ]) {
    const problems = productUpgradeProblems(step(0, { ready: true, provenance: { ...provenance, ...change } }), expected)
    assert.equal(problems.length, 1, needle)
    assert.ok(problems[0].includes(needle), problems[0])
  }

  // 鎖檔換成記鏡像網址:只動官方網址那幾筆的主機,版本、integrity、別處下載的都不動
  const locked = { lockfileVersion: 3, packages: { '': { name: 'p' }, 'node_modules/npm': { version: '11.9.0', resolved: 'https://registry.npmjs.org/npm/-/npm-11.9.0.tgz', integrity: 'sha512-n' }, 'node_modules/own': { resolved: 'https://elsewhere.test/own.tgz' }, 'apps/a': {} } }
  assert.deepEqual(lockRecordedThroughMirror(locked, registry), { moved: 1, lock: { ...locked, packages: { ...locked.packages, 'node_modules/npm': { ...locked.packages['node_modules/npm'], resolved: `${registry}npm/-/npm-11.9.0.tgz` } } } })

  // 測試金鑰加進真的那份清單:官方那幾把一把不少;清單改寫法就說加不進去
  const source = readFileSync(join(ROOT, 'scripts/verify-upgrade-provenance.mjs'), 'utf8')
  const trusted = trustRegistryTestKey(source, key)
  assert.ok(trusted.includes(`Object.freeze([\n  Object.freeze(${JSON.stringify(key)}),\n`))
  assert.equal(trusted.replace(`  Object.freeze(${JSON.stringify(key)}),\n`, ''), source)
  assert.throws(() => trustRegistryTestKey('export const KEYS = []', key), InstrumentFailure)

  // 呼叫端:真的跑產品 package.json 的 sync-all;本次程式升出來的另放一個分支,兩份不同就兩份都跑產品的 CI 步驟
  const runner = readFileSync(join(ROOT, 'scripts/lib/registry-install-runner.mjs'), 'utf8')
  const upgrade = runner.slice(runner.indexOf('async function designSystemFullUpgrade('), runner.indexOf('/** npm tarball(gzip 的 tar)解到 dir'))
  assert.match(upgrade, /const productSha = productOwnUpgrade\(/)
  assert.match(upgrade, /'diff', '--name-only', programSha, productSha\]/)
  assert.match(upgrade, /\['npm', 'run', '--silent', 'sync-all', '--', '--apply', '--to', to, '--json'\]/)
  const upgradeRoundSource = runner.slice(runner.indexOf('async function upgradeRound('), runner.indexOf('async function verifyUpgradedRepo('))
  assert.match(upgradeRoundSource, /!state\.programUpgradeDiffers\) return\n[^\n]*PROGRAM_UPGRADE_BRANCH[^\n]*\n  await verifyUpgradedRepo\(/)
})

const TEMPLATE = join(ROOT, 'template/ds-product-template')

test('兩格(BL-541):一般網路 https 不登入 / http 封閉要登入;發布後只跑一般網路那一格;每格跑 CI 的範圍', () => {
  assert.deepEqual([...MODE_IDS], ['https-open', 'http-closed'])
  assert.deepEqual([...ROUNDS], ['fresh', 'upgrade'])
  assert.deepEqual(INSTALL_MODES.filter((mode) => mode.closedNetwork).map((mode) => mode.id), ['http-closed'])
  assert.deepEqual(INSTALL_MODES.filter((mode) => mode.isolation === 'namespace').map((mode) => mode.id), ['http-closed'], '封閉格真斷網')
  assert.deepEqual([...PUBLISHED_MODE_IDS], ['https-open'], '發布後:一般網路從真的 registry.npmjs.org 安裝')
  assert.equal(modeById('https-open').scheme, 'https')
  assert.equal(modeById('https-open').auth, false, '① 不登入')
  assert.equal(modeById('http-closed').scheme, 'http')
  assert.equal(modeById('http-closed').auth, true, '要登入 / 匿名 401 留在 ②')
  assert.deepEqual(INSTALL_MODES.map((mode) => mode.ciScope), ['install-a11y', 'all'], '建置類只在斷網那一格跑一次(BL-525 第 3 點)')
  // http 封閉格:全新那一輪鏡像只有套件、升級那一輪照轉送(= 只開 npm 的公司鏡像),對照組 (i) 與 (j) 各在一輪
  assert.equal(modeById('http-closed').endpoints.fresh.keys, false)
  assert.equal(modeById('http-closed').endpoints.upgrade.keys, true)
  assert.ok(modeById('http-closed').controls.fresh.includes('i'))
  assert.ok(modeById('http-closed').controls.upgrade.includes('j'))
  for (const id of ['anonymous-401', 'h1', 'h2', 'h3']) assert.ok(modeById('http-closed').controls.fresh.includes(id), `${id} 在 http-closed`)
  // 對照組兩面(BL-541 第 5 點):① 把網路關掉要紅(offline,含發布後);② 讓命名空間連得到外網要紅(isolation 的反面)
  assert.ok(modeById('https-open').controls.fresh.includes('offline') && modeById('https-open').controls.published.includes('offline'))
  assert.ok(modeById('https-open').controls.upgrade.includes('g'), '升級弱點差集對照組 (g) 在一般網路那一格')
  for (const round of ROUNDS) assert.equal(modeById('http-closed').controls[round][0], 'isolation', `http-closed/${round} 第一個對照組是隔離`)
  for (const mode of INSTALL_MODES) for (const list of Object.values(mode.controls)) assert.ok(!list.includes('k'), '(k) 隨只准連官方的形狀退場')
  assert.equal(new Set(INSTALL_MODES.map((mode) => mode.index)).size, INSTALL_MODES.length, '子網不撞')
  assert.deepEqual(Object.keys(CLOSED_NETWORK_ITEMS), ['1', '2', '3', '4', '5'])
  assert.match(CLOSED_NETWORK_ITEMS[5], new RegExp(PLAYWRIGHT_BROWSER_NOTICE_CODE))
  assert.equal(A11Y_NOT_RUN_LINE, '這一格的 audit:a11y 沒開瀏覽器(原因:宣告 closedNetwork、封閉網路下載不到 Playwright 瀏覽器;只量靜態規則,瀏覽器量測在一般網路那一格跑)')
  assert.doesNotMatch(leafCertificateExtensions(INSTALL_MODES), /registry\.npmjs\.org/, '鏡像不再假扮官方')
  assert.match(leafCertificateExtensions(INSTALL_MODES), /IP:127\.0\.0\.1/)
})

test('安裝通過與瀏覽器實測分列，受限的靜態結果不得記成實測', () => {
  const classify = (output, status = 0) => consumerA11yCoverage({ status, output })
  const limited = '⚠️  沒量到:audit:a11y 的瀏覽器量測\n✅ 4 static a11y rules pass in 1 web app(s)'
  const measured = ['Apps to audit: template', '  瀏覽器:setup 裝的鎖定版 Playwright Chromium 161.0.8219.4',
    '  UI 幾何量到:chrome-header-height 1440px 2 / 1024px 2', '✅ All apps pass WCAG 2 A + AA and the DS UI-geometry rules'].join('\n')
  assert.equal(classify(limited), 'static-only')
  assert.equal(classify(measured), 'browser')
  const pending = measured.replace(/✅ All apps.*/, '⚠️ Browser checks complete, manual review pending (axe: initial viewport + 1440px / 1024px)')
  assert.equal(classify(pending), 'browser')
  const menus = [{ id: 'a', role: 'menu', name: 'A' }, { id: 'b', role: 'menu', name: 'B' }]
  const audit = (output) => consumerA11yCoverage({ output, status: 0 }, menus)
  const first = '  狀態 a (menu A)：axe 與 UI 幾何已量測，0 條違規'
  const both = [pending, first, '  狀態 b (menu B)：axe 與 UI 幾何已量測，0 條違規'].join('\r\n')
  assert.equal(audit(both), 'browser')
  assert.equal(audit(limited), 'static-only')
  assert.equal(audit(pending), 'unconfirmed')
  assert.equal(audit([pending, first, first].join('\n')), 'unconfirmed')
  assert.equal(audit(both.replace('menu B', 'menu A')), 'unconfirmed')
  assert.equal(audit(both + '\n  提示 入口原視窗有 1 個浮層觸發器未列為第一步'), 'unconfirmed')
  assert.equal(classify(pending, 1), 'unconfirmed')
  assert.equal(classify(pending.replace('UI 幾何量到', 'missing')), 'unconfirmed')
  assert.equal(classify(measured, 1), 'unconfirmed')
  assert.equal(classify(limited + '\n' + measured), 'unconfirmed')
  assert.equal(classify(measured.replace('template', 'template, admin')), 'unconfirmed')
  assert.equal(classify(measured.split('✅')[0]), 'unconfirmed')
  assert.equal(classify(''), 'unconfirmed')
})

test('封閉格 audit:a11y 的判定照輸出裡實際發生的寫(BL-738):主機有 Chrome / Edge 就要用它量到,沒有才要「沒量到」', () => {
  const chrome = { channel: 'chrome', label: 'Google Chrome', executablePath: '/opt/google/chrome/chrome' }
  // 輸出取 audit-consumer-a11y.mjs 實際印的句型(runConsumerA11yAudit)
  const measured = ['Apps to audit: template', '對照頁:這台裝好的 Google Chrome 開得出來(150.0.7871.0)', '', '=== Auditing template ===',
    "  瀏覽器:這台裝好的 Google Chrome(Playwright channel 'chrome';不是鎖定版) 150.0.7871.0", '  UI 幾何量到:chrome-header-height 1440px 1 / 1024px 1', '  0 DS dev warnings', '✅ All apps pass'].join('\n')
  const unmeasured = '⚠️  沒量到:audit:a11y 的瀏覽器量測(axe WCAG 2 A + AA 全部規則、DS 開發提醒、DS UI 幾何…),原因 governance/npm-registry.json 宣告 closedNetwork…'
  const blankControl = ['對照頁:這台裝好的 Google Chrome 開不出來 —— 頁面沒渲染:empty document root', unmeasured].join('\n')
  const appBlank = ['對照頁:這台裝好的 Google Chrome 開得出來(150.0.7871.0)', '=== Auditing template ===', '❌ INSTRUMENT-FAIL app「template」的頁面沒有渲染出來 —— empty document root'].join('\n')
  // 綠:主機有 Chrome + 用它量到 → 摘要寫「用這台的 Google Chrome 量」(不是「沒開瀏覽器」)
  assert.deepEqual(judgeClosedCellA11y({ status: 0, output: measured, hostSystemBrowser: chrome }), { ok: true, summary: a11ySystemBrowserLine('Google Chrome'), why: null })
  assert.doesNotMatch(a11ySystemBrowserLine('Google Chrome'), /沒開瀏覽器/)
  // 紅:794ff5b10 CI 的那一格(開了 Chrome、頁面空白、結束碼 1)—— 原因不得再寫「沒有瀏覽器的環境」
  const ci = judgeClosedCellA11y({ status: 1, output: appBlank, hostSystemBrowser: chrome })
  assert.equal(ci.ok, false)
  assert.match(ci.why, /結束碼 1\(這台有 Google Chrome,封閉格要用它量到;INSTRUMENT-FAIL 是儀器失效,不是天生受限\)/)
  assert.doesNotMatch(ci.why, /沒有瀏覽器/)
  // 紅:主機有 Chrome 卻「沒量到」(對照頁開不出來)—— 產品端照 BL-576 不擋,DS 這一格要證明那一路真的量得到;原因帶對照頁那一行
  const blank = judgeClosedCellA11y({ status: 0, output: blankControl, hostSystemBrowser: chrome })
  assert.equal(blank.ok, false)
  assert.match(blank.why, /印了「沒量到」.*對照頁:這台裝好的 Google Chrome 開不出來 —— 頁面沒渲染:empty document root/)
  // 紅:結束碼 0 但沒印用哪一台 / 沒量 UI 幾何(拿掉任一行就紅,指名缺哪一句)
  assert.match(judgeClosedCellA11y({ status: 0, output: measured.replace(/  瀏覽器:.*\n/, ''), hostSystemBrowser: chrome }).why, /沒有印「瀏覽器:這台裝好的 Google Chrome」\(/)
  assert.match(judgeClosedCellA11y({ status: 0, output: measured.replace(/  UI 幾何量到:.*\n/, ''), hostSystemBrowser: chrome }).why, /沒有印「UI 幾何量到」/)
  assert.equal(judgeClosedCellA11y({ status: 0, output: measured.replace('Google Chrome(', 'Microsoft Edge('), hostSystemBrowser: chrome }).ok, false, '用的不是主機找到的那一台 → 紅')
  // 紅:兩句都印了、結束碼卻是 1(多個 app:一個量到、一個空白就是這種輸出)—— 量到幾句不抵結束碼
  const partial = judgeClosedCellA11y({ status: 1, output: [measured, '=== Auditing admin ===', '❌ INSTRUMENT-FAIL app「admin」的頁面沒有渲染出來 —— empty document root'].join('\n'), hostSystemBrowser: chrome })
  assert.equal(partial.ok, false, '印了兩句但結束碼 1 → 紅')
  assert.match(partial.why, /結束碼 1/)
  // 主機沒有 Chrome / Edge:結束碼 0 + 「沒量到」→ 綠(摘要 = 沒開瀏覽器那一行);沒印 → 紅(缺量被靜默);結束碼非 0 → 紅(天生受限不得擋)
  assert.deepEqual(judgeClosedCellA11y({ status: 0, output: unmeasured, hostSystemBrowser: null }), { ok: true, summary: A11Y_NOT_RUN_LINE, why: null })
  assert.match(judgeClosedCellA11y({ status: 0, output: 'Apps to audit: template', hostSystemBrowser: null }).why, /缺量被靜默/)
  assert.match(judgeClosedCellA11y({ status: 1, output: unmeasured, hostSystemBrowser: null }).why, /天生受限的環境不得因缺瀏覽器擋下/)
  // 對照組:主機沒 Chrome 時「量到了」的輸出不算(那一格不該開得出瀏覽器)
  assert.equal(judgeClosedCellA11y({ status: 0, output: measured, hostSystemBrowser: null }).ok, false)
})

test('隔離自檢排在裝依賴之前:共用驗證的靜態 import 鏈不得用到任何要安裝的套件', () => {
  // 0.1.0-beta.168 整合分支 d9a553ead:BL-576 讓本支從 audit-consumer-a11y.mjs 取一個字串常數,連帶靜態載入 playwright,
  // CI 的 Verify fresh consumer 四格在「Isolation self-check」(排在 npm run setup:dependencies 之前)全紅 ERR_MODULE_NOT_FOUND。
  // 量的是性質本身:從入口沿相對路徑走完整條靜態 import / export … from,列出不是 node 內建的套件名;要是空的。
  const builtins = new Set(builtinModules)
  const bareImports = (entry) => {
    const seen = new Set()
    const found = []
    const walk = (file) => {
      if (seen.has(file)) return
      seen.add(file)
      for (const match of readFileSync(file, 'utf8').matchAll(/^\s*(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|^\s*import\s*['"]([^'"]+)['"]/gm)) {
        const specifier = match[1] || match[2]
        if (specifier.startsWith('.')) {
          const next = resolve(dirname(file), specifier)
          assert.ok(existsSync(next), `${file} 引的 ${specifier} 不存在`)
          walk(next)
        } else if (!specifier.startsWith('node:') && !builtins.has(specifier)) found.push(`${specifier}(${file.slice(ROOT.length + 1)})`)
      }
    }
    walk(entry)
    return found
  }
  assert.deepEqual(bareImports(join(ROOT, 'scripts/lib/registry-install-runner.mjs')), [], '隔離自檢載不起來:共用驗證的 import 鏈用到要安裝的套件')
  // 對照組:會用到套件的那一支本身要被指名(量具沒壞)
  assert.ok(bareImports(join(ROOT, 'scripts/audit-consumer-a11y.mjs')).some((item) => item.startsWith('playwright(')), '量具失效:audit-consumer-a11y.mjs 的 playwright 沒被看到')
})

test('參數:產品一行呼叫、發布後、隔離自檢;退場的模式代號指名改用哪一個;寫錯一律 UsageError', () => {
  const one = parseVerifyArgs(['--candidate=app-examples-1.2.0.tgz', '--previous=app-examples-1.1.0.tgz'])
  assert.deepEqual(one.candidates, ['app-examples-1.2.0.tgz'])
  assert.equal(one.previous, 'app-examples-1.1.0.tgz')
  assert.deepEqual(one.modes, [...MODE_IDS], '不寫 --mode = 兩種都跑(GOV-NPM-PUBLISH-001 的預設)')
  assert.deepEqual(one.rounds, [...ROUNDS])
  const cell = parseVerifyArgs(['--candidate=a.tgz,b.tgz,c.tgz', '--mode=https-open', '--round=upgrade'])
  assert.deepEqual([cell.candidates, cell.modes, cell.rounds], [['a.tgz', 'b.tgz', 'c.tgz'], ['https-open'], ['upgrade']])
  const published = parseVerifyArgs(['--published=@qijenchen/design-system@0.1.0-beta.166'])
  assert.deepEqual(published.published, { package: '@qijenchen/design-system', version: '0.1.0-beta.166' })
  assert.deepEqual([...published.modes], ['https-open'])
  assert.deepEqual([...published.rounds], ['fresh'])
  assert.equal(parseVerifyArgs(['--isolation-self-check', '--mode=http-closed']).isolationSelfCheck, true)
  assert.deepEqual(Object.keys(RETIRED_MODE_IDS), ['https-auth', 'official-direct', 'official-proxy'])
  for (const [retired, replacement] of Object.entries(RETIRED_MODE_IDS)) {
    assert.throws(() => parseVerifyArgs(['--candidate=a.tgz', `--mode=${retired}`]), (error) => error instanceof UsageError && error.message.includes(`--mode=${retired} 在 0.1.0-beta.166 退場`) && error.message.includes(`--mode=${replacement}`), retired)
  }
  // 設計系統發版第二階段(0.1.0-beta.168,BL-565):上一版模式表與 --retired-mode-alias 一起退場 —— 帶它 = 不認得的參數(不是照接手模式跑)
  for (const argv of [['--candidate=a.tgz', '--mode=https-auth', '--retired-mode-alias'], ['--isolation-self-check', '--mode=http-closed', '--retired-mode-alias']]) {
    assert.throws(() => parseVerifyArgs(argv), (error) => error instanceof UsageError && /不認得的參數:--retired-mode-alias/.test(error.message), argv.join(' '))
  }
  for (const [argv, pattern] of [
    [[], /缺 --candidate/],
    [['--candidate=a.zip'], /不是 npm pack/],
    [['--candidate=a.tgz', '--mode=closed'], /--mode 不認得 closed/],
    [['--candidate=a.tgz', '--round=both'], /--round 不認得/],
    [['--candidate=a.tgz', '--candidate=b.tgz'], /給了兩次/],
    [['--candidate=a.tgz', '--bogus'], /不認得的參數/],
    [['--published=@qijenchen/design-system@latest'], /exact 版號/],
    [['--published=@qijenchen/design-system@0.1.0', '--mode=http-closed'], /只跑對真的 registry\.npmjs\.org 的模式/],
    [['--published=@qijenchen/design-system@0.1.0', '--round=upgrade'], /只跑全新建立那一回合/],
    [['--published=@qijenchen/design-system@0.1.0', '--candidate=a.tgz'], /不收 --candidate/],
    [['--isolation-self-check', '--candidate=a.tgz'], /不裝東西/],
  ]) assert.throws(() => parseVerifyArgs(argv), (error) => error instanceof UsageError && pattern.test(error.message), JSON.stringify(argv))
})

test('候選角色:產品 = 唯一 -init / -update bin,第一版(--first-release)= 升級跳過;設計系統 = 三個套件、升級走交易', () => {
  const product = { name: 'app-examples', version: '1.2.0', bin: { 'app-examples-init': 'bin/init.mjs', 'app-examples-update': 'bin/update.mjs' } }
  const first = planCandidates({ manifests: [product], firstRelease: true })
  assert.deepEqual(first.init, { package: 'app-examples', version: '1.2.0', bin: 'app-examples-init' })
  assert.equal(first.update, null)
  assert.deepEqual(first.previous, { source: 'first-release', version: null }, '--first-release:升級回合印 SKIPPED,不是通過')
  const withPrevious = planCandidates({ manifests: [product], previousManifest: { name: 'app-examples', version: '1.1.0' } })
  assert.equal(withPrevious.update.bin, 'app-examples-update')
  assert.deepEqual(withPrevious.previous, { source: 'tarball', version: '1.1.0' })
  assert.throws(() => planCandidates({ manifests: [product], previousManifest: { name: 'app-examples', version: '1.2.0' } }), /不比候選 1\.2\.0 舊/)
  assert.throws(() => planCandidates({ manifests: [product], previousManifest: { name: 'other', version: '1.1.0' } }), /不是 init 的套件/)
  assert.throws(() => planCandidates({ manifests: [{ ...product, bin: { 'a-init': 'x', 'b-init': 'y' } }], firstRelease: true }), /-init 結尾的 bin 有 2 個/)
  assert.equal(planCandidates({ manifests: [{ ...product, bin: { 'a-init': 'x', 'b-init': 'y' } }], initBin: 'b-init', firstRelease: true }).init.bin, 'b-init')
  const ds = [
    { name: '@qijenchen/design-system', version: '0.1.0-beta.164', bin: { 'qijenchen-ds-init': 'cli-init.mjs' } },
    { name: '@qijenchen/storybook-config', version: '0.1.0-beta.164' },
    { name: '@qijenchen/governance', version: '0.1.0-beta.164' },
  ]
  const design = planCandidates({ manifests: ds })
  assert.equal(design.kind, 'design-system')
  assert.deepEqual(design.previous, { source: 'npm', version: null })
  assert.throws(() => planCandidates({ manifests: ds.slice(0, 1) }), /少了 @qijenchen\/storybook-config/)
  assert.throws(() => planCandidates({ manifests: ds, updateBin: 'x-update' }), /不收 --update-bin/)
  assert.deepEqual(planPublished({ manifest: ds[0], published: { package: ds[0].name, version: ds[0].version } }), { package: ds[0].name, version: ds[0].version, bin: 'qijenchen-ds-init', kind: 'design-system' })
  assert.throws(() => planPublished({ manifest: ds[0], published: { package: ds[0].name, version: '0.1.0-beta.163' } }), /不是要驗的/)
})

test('BL-576:檢查清單只住 package.json 的 verify:consumer;GitHub 與 GitLab 兩份設定展開後是同一串;GitLab 的 Node 讀 scripts/.node-version', () => {
  const packageScripts = JSON.parse(readFileSync(join(TEMPLATE, 'package.json'), 'utf8')).scripts
  assert.deepEqual(npmRunChain(packageScripts, 'verify:consumer'), ['governance:check', 'typecheck', 'lint:imports', 'build', 'audit:a11y'], '範本的 5 項,照順序')
  // 不是純 npm run 串起來的(管線、||、其他指令、只有一項、呼叫自己)→ 不展開,照原樣當一步跑
  for (const body of ['npm run a || npm run b', 'npm run a && node x.mjs', 'npm run a', 'npm run verify:consumer && npm run a']) {
    assert.equal(npmRunChain({ 'verify:consumer': body }, 'verify:consumer'), null, body)
  }
  assert.equal(npmRunChain(null, 'verify:consumer'), null)
  const github = readCiWorkflowSteps(readFileSync(join(TEMPLATE, '.github/workflows/audit.yml'), 'utf8'))
  const gitlab = readGitlabCiJob(readFileSync(join(TEMPLATE, GITLAB_CI_FILE), 'utf8'))
  assert.equal(gitlab.job, 'verify-consumer')
  assert.deepEqual(gitlab.steps.map((step) => step.run), ['npm run setup:all', 'npm run verify:consumer'], 'GitLab 只呼叫 setup:all 與 verify:consumer')
  assert.ok(github.steps.some((step) => step.run === 'npm run verify:consumer'), 'audit.yml 也只呼叫 verify:consumer')
  assert.ok(!github.steps.some((step) => /npm run (?:typecheck|lint:imports|build|audit:a11y)$/.test(step.run ?? '')), 'audit.yml 不再手抄那幾項')
  for (const closedNetwork of [false, true]) {
    const options = { closedNetwork, packageScripts }
    assert.deepEqual(verifyChecksOf(planCiSteps(gitlab.steps, options)), verifyChecksOf(planCiSteps(github.steps, options)), `兩份設定同一串(closedNetwork=${closedNetwork})`)
  }
  // 弄壞:package.json 換一串 → 兩份設定照樣同一串(都讀同一個 script),而且跟著換 —— 清單只有一處
  const changed = { ...packageScripts, 'verify:consumer': 'npm run governance:check && npm run build' }
  assert.deepEqual(verifyChecksOf(planCiSteps(gitlab.steps, { closedNetwork: false, packageScripts: changed })), ['npm run governance:check', 'npm run build'])
  // 弄壞:GitLab 另外手抄一項 → 與 GitHub 不同串(runner 判紅)
  const handCopied = readGitlabCiJob('verify-consumer:\n  image: node:${NODE_VERSION}\n  script:\n    - npm run setup:all\n    - npm run verify:consumer\n    - npm run build-storybook\n')
  assert.notDeepEqual(verifyChecksOf(planCiSteps(handCopied.steps, { closedNetwork: false, packageScripts })), verifyChecksOf(planCiSteps(github.steps, { closedNetwork: false, packageScripts })))
  // 讀不懂 / 會改變執行方式的鍵一律丟錯
  for (const [text, pattern] of [
    ['a:\n  image: node:${NODE_VERSION}\n  script:\n    - npm run setup:all\nb:\n  image: x\n  script:\n    - y\n', /恰好一個/],
    ['verify:\n  image: node:${NODE_VERSION}\n  rules:\n    - if: x\n  script:\n    - npm run setup:all\n', /rules/],
    ['before_script:\n  - echo\nverify:\n  image: node:${NODE_VERSION}\n  script:\n    - npm run setup:all\n', /before_script/],
    ['verify:\n  script:\n    - npm run setup:all\n', /沒有 image/],
  ]) assert.throws(() => readGitlabCiJob(text), pattern)
  const nodeFile = () => readFileSync(join(ROOT, 'scripts/.node-version'), 'utf8')
  assert.equal(gitlabNodeVersion(gitlab.image, nodeFile).version, nodeFile().trim(), 'GitLab 的 Node = scripts/.node-version(CI/CD 變數 NODE_VERSION)')
  assert.equal(gitlabNodeVersion('registry.example.internal/library/node:${NODE_VERSION}', nodeFile).version, nodeFile().trim(), '內部 registry 的同一個映像也收')
  assert.throws(() => gitlabNodeVersion('node:24.14.0', nodeFile), /node:\$\{NODE_VERSION\}/, '寫死版號 = 會漂的第二份,紅')
})

test('CI 步驟從被測 repo 自己的 workflow 讀(真的範本 audit.yml);每種形狀跑哪幾步;Node 版本取它的版本檔;封閉格補跑 build-storybook', () => {
  const auditPath = '.github/workflows/audit.yml'
  const text = readFileSync(join(TEMPLATE, auditPath), 'utf8')
  assert.equal(pickCiWorkflow([{ path: auditPath, text }, { path: '.github/workflows/other.yml', text: 'on: push\n' }]).path, auditPath)
  assert.equal(pickCiWorkflow([{ path: '.github/workflows/ci.yml', text: 'on:\n  pull_request:\n' }]).path, '.github/workflows/ci.yml')
  assert.throws(() => pickCiWorkflow([]), /沒有 \.github\/workflows\/audit\.yml/)
  assert.throws(() => pickCiWorkflow([{ path: auditPath, text }], '.github/workflows/missing.yml'), /不在這個 repo 裡/)
  const { steps } = readCiWorkflowSteps(text)
  // BL-576:audit.yml 只呼叫 npm run verify:consumer,清單住範本 package.json —— 照被測 repo 自己的 package.json 展開
  const packageScripts = JSON.parse(readFileSync(join(TEMPLATE, 'package.json'), 'utf8')).scripts
  const open = planCiSteps(steps, { closedNetwork: false, packageScripts })
  const closed = planCiSteps(steps, { closedNetwork: true, packageScripts })
  assert.throws(() => planCiSteps(steps, { closedNetwork: false }), /CI 沒有 npm run build/, '不給 package.json 就展不開 verify:consumer:量不到 build 照樣紅,不默默少跑')
  assert.equal(open[0].label, 'npm run setup:all', 'CI 的 npm ci 由 setup:all 取代(鎖定安裝 + 簽章 + 弱點 + 治理)')
  for (const label of ['npm run governance:check', 'npm run typecheck', 'npm run lint:imports', 'npm run build', 'npm run audit:a11y']) {
    assert.ok(open.some((step) => step.label === label), `一般網路跑 ${label}`)
  }
  assert.equal(open.find((step) => step.kind === 'a11y').mustPass, true, '一般網路那一格 audit:a11y 照跑必過')
  assert.ok(closed.find((step) => step.kind === 'browser-install').skip, '封閉格不下載瀏覽器(BL-021 由 setup:all 處理)')
  assert.equal(closed.find((step) => step.kind === 'a11y').skip, CLOSED_A11Y_SKIP_REASON, '封閉格不跑 a11y(在一般網路那一格跑)')
  // BL-525 第 3 點:一般網路那一格只驗安裝 + governance:check + a11y(與 a11y 要量的 build);typecheck / lint 在封閉格跑一次
  const run = (plan) => plan.filter((step) => !step.skip).map((step) => step.label)
  const openScope = planCiSteps(steps, { closedNetwork: false, scope: modeById('https-open').ciScope, packageScripts })
  assert.deepEqual(run(openScope), ['npm run setup:all', 'npx --no-install playwright install chromium', 'npm run governance:check', 'npm run build', 'npm run audit:a11y'])
  for (const label of ['npm run typecheck', 'npm run lint:imports']) assert.equal(openScope.find((step) => step.label === label).skip, SCOPE_SKIP_REASON, label)
  const closedScope = planCiSteps(steps, { closedNetwork: true, scope: modeById('http-closed').ciScope, packageScripts })
  assert.deepEqual(run(closedScope), ['npm run setup:all', 'npm run governance:check', 'npm run typecheck', 'npm run lint:imports', 'npm run build'], '封閉格跑全部(a11y 與瀏覽器下載除外)')
  // 兩格合起來每一步都有人跑(a11y 在 ①、其餘建置在 ②),沒有哪一步兩格都不跑
  for (const step of open) assert.ok(run(openScope).includes(step.label) || run(closedScope).includes(step.label), `${step.label} 至少一格跑`)
  // 弄壞:CI 沒有 a11y 的產品 → 一般網路那一格連 build 也不跑(只驗安裝),build 仍由封閉格驗
  const noA11yScripts = { ...packageScripts, 'verify:consumer': packageScripts['verify:consumer'].replace(/ && npm run audit:a11y$/, '') }
  assert.notEqual(noA11yScripts['verify:consumer'], packageScripts['verify:consumer'], '對照組真的拿掉了 audit:a11y')
  assert.deepEqual(run(planCiSteps(steps, { closedNetwork: false, scope: 'install-a11y', packageScripts: noA11yScripts })), ['npm run setup:all', 'npx --no-install playwright install chromium', 'npm run governance:check'])
  assert.throws(() => planCiSteps(steps, { closedNetwork: false, scope: 'build-only', packageScripts }), /不認得的 CI 範圍/)
  // 範本原始碼樹沒有 scripts/.node-version:它是出貨時由 product-template/manifest.json 的受管檔帶進全新專案(內容 = 設計系統的 scripts/.node-version)
  const consumerFile = (relative) => readFileSync(relative === 'scripts/.node-version' ? join(ROOT, relative) : join(TEMPLATE, relative), 'utf8')
  assert.ok(readFileSync(join(ROOT, 'packages/design-system/product-template/manifest.json'), 'utf8').includes('"path": "scripts/.node-version"'), '全新專案帶得到 scripts/.node-version')
  const node = requiredNodeVersion(steps, consumerFile)
  assert.equal(node.source, 'scripts/.node-version')
  assert.equal(node.version, readFileSync(join(ROOT, 'scripts/.node-version'), 'utf8').trim().replace(/^v/, ''), '範本帶出去的版本檔 = 設計系統出貨的那一份')
  assert.ok(nodeVersionMatches('24.14.0', 'v24.14.0') && nodeVersionMatches('24', 'v24.9.1'))
  assert.ok(!nodeVersionMatches('24.14.0', 'v24.13.0') && !nodeVersionMatches('22', 'v24.14.0'))
  assert.throws(() => requiredNodeVersion(steps.filter((step) => !/setup-node/.test(step.uses ?? '')), () => ''), /setup-node 要恰好一步/)
  assert.throws(() => requiredNodeVersion(steps, () => { throw new Error('ENOENT') }), /讀不到 CI 指定的 Node 版本檔/)
  const packageJson = JSON.parse(readFileSync(join(TEMPLATE, 'package.json'), 'utf8'))
  assert.deepEqual(extraBuildScripts(packageJson, closed), ['build-storybook'], 'CI 已含 build,不重複;沒含 build-storybook,補跑')
  assert.deepEqual(extraBuildScripts({ scripts: { build: 'x' } }, []), ['build'])
  assert.deepEqual(extraBuildScripts({ scripts: {} }, closed), [])
  // 讀不懂就紅:多一步對不上的指令、少了 build、會改變執行方式的鍵
  assert.throws(() => planCiSteps([...steps, { name: 'x', run: 'curl https://example.com' }], { closedNetwork: true }), /對不上/)
  assert.throws(() => planCiSteps(steps.filter((step) => !/npm run build/.test(step.run ?? '')), { closedNetwork: true }), /沒有 npm run build/)
  assert.throws(() => readCiWorkflowSteps(text.replace('    steps:\n', '    steps:\n      - if: false\n        run: echo\n')), /./)
})

test('隔離探針:三台(github.com / Sigstore 信任根 / Playwright CDN)IP 與名字、registry.npmjs.org 直連都要連不到;反面(連得到外網)必須逐一指名', () => {
  assert.deepEqual(BLOCKED_HOSTS.map((item) => item.host), ['github.com', 'tuf-repo-cdn.sigstore.dev', 'cdn.playwright.dev'])
  const addresses = { github: '140.82.112.3', sigstore: '151.101.1.1', playwright: '13.107.246.1' }
  const host = [{ label: 'github-ip', ok: true }]
  const targets = isolationProbeTargets({ addresses })
  for (const item of BLOCKED_HOSTS) {
    assert.ok(targets.inside.some((target) => target.label === `${item.id}-ip` && target.host === addresses[item.id]))
    assert.ok(targets.inside.some((target) => target.label === `${item.id}-name` && target.host === item.host))
  }
  assert.deepEqual(targets.inside.map((target) => target.label).sort(), [...MUST_FAIL_PROBE_LABELS].sort(), '命名空間量的目標 = 必須連不到的那一組')
  const greenInside = targets.inside.map((target) => ({ label: target.label, ok: false, error: target.label.endsWith('-name') ? 'EAI_AGAIN' : 'ENETUNREACH' }))
  assert.deepEqual(judgeIsolationProbes({ inside: greenInside, host }), { ok: true, problems: [] })
  // 弄壞:任一條路連得上 → 紅且指名
  for (const label of MUST_FAIL_PROBE_LABELS) {
    const inside = greenInside.map((result) => (result.label === label ? { label, ok: true, error: null } : result))
    assert.match(judgeIsolationProbes({ inside, host }).problems.join('\n'), new RegExp(`連上了 ${label}:`), label)
  }
  // 反面(BL-541 第 5 點「讓命名空間連得到外網要紅」):同一組目標全連得上(= 主機端跑)→ 判不成立,而且每個目標都被指名
  const connected = targets.inside.map((target) => ({ label: target.label, ok: true, error: null }))
  const reverse = judgeIsolationProbes({ inside: connected, host })
  assert.equal(reverse.ok, false)
  assert.deepEqual(unnamedInReverseIsolation(reverse), [], '反面逐一指名每個目標')
  // 反面的儀器失效兩種:判定漏指名(少一個目標)/ 讀不到判定
  const partly = judgeIsolationProbes({ inside: connected.map((result) => (result.label === 'github-name' ? { ...result, ok: false } : result)), host })
  assert.deepEqual(unnamedInReverseIsolation(partly), ['github-name'], '主機端連不到某一台 → 那一台沒被指名(反面不成立)')
  assert.equal(unnamedInReverseIsolation(null), null)
  // 主機端也連不上 → 量不到(不能當證據);少一格 → 量不到
  assert.match(judgeIsolationProbes({ inside: greenInside, host: [{ label: 'github-ip', ok: false, error: 'ENETUNREACH' }] }).problems.join(), /探針看不到網路/)
  assert.match(judgeIsolationProbes({ inside: greenInside.slice(1), host }).problems.join(), /量不到/)
  assert.throws(() => isolationProbeTargets({ addresses: { github: '1.1.1.1' } }), /cdn\.playwright\.dev/)
})

test('主機端的探針:沒連上的再量,連上一次就算;一直連不上照樣沒指名;讀不懂 = 量不到', () => {
  const targets = isolationProbeTargets({ addresses: { github: '1.1.1.1', sigstore: '2.2.2.2', playwright: '3.3.3.3' } })
  const host = [{ label: 'github-ip', ok: true, error: null }]
  // CI run 51012103424 那一趟:只有 playwright-name 第一次逾時
  const calls = []
  const slowOnce = (list) => { calls.push(list.map((item) => item.label)); return list.map(({ label }) => (label === 'playwright-name' && calls.length === 1 ? { label, ok: false, error: 'ETIMEDOUT' } : { label, ok: true, error: null })) }
  assert.deepEqual(unnamedInReverseIsolation(judgeIsolationProbes({ inside: probeReachable(slowOnce, targets.inside, 1), host })), ['playwright-name'], '只量一次 = 修前的誤紅')
  calls.length = 0
  assert.deepEqual(unnamedInReverseIsolation(judgeIsolationProbes({ inside: probeReachable(slowOnce, targets.inside), host })), [])
  assert.deepEqual(calls.slice(1), [['playwright-name']], '只再量沒連上的')
  // 真的連不到 → 三次後照樣沒指名(判定看不出「連得到外網」時照紅)
  let tries = 0
  const never = (list) => { tries += 1; return list.map(({ label }) => ({ label, ok: label !== 'github-name', error: label === 'github-name' ? 'EAI_AGAIN' : null })) }
  assert.deepEqual(unnamedInReverseIsolation(judgeIsolationProbes({ inside: probeReachable(never, targets.inside), host })), ['github-name'])
  assert.equal(tries, 3)
  assert.equal(probeReachable(() => null, targets.inside), null)
})

test('探針:連得上 ok、連不上回錯誤碼(本機兩面);子行程跑的就是同一段原始碼', async (t) => {
  const listener = net.createServer((socket) => socket.end())
  await new Promise((done) => listener.listen(0, '127.0.0.1', done))
  t.after(() => listener.close())
  const dead = net.createServer()
  await new Promise((done) => dead.listen(0, '127.0.0.1', done))
  const deadPort = dead.address().port
  await new Promise((done) => dead.close(done))
  const targets = [{ label: 'open', host: '127.0.0.1', port: listener.address().port }, { label: 'dead', host: '127.0.0.1', port: deadPort }]
  assert.ok(CONNECT_PROBE_SOURCE.includes(connectProbe.toString()), '子行程跑的探針 = connectProbe 的原始碼')
  const parsed = await connectProbe(targets, net)
  assert.deepEqual(parsed.find((item) => item.label === 'open'), { label: 'open', error: null, ok: true })
  assert.deepEqual(parsed.find((item) => item.label === 'dead'), { label: 'dead', error: 'ECONNREFUSED', ok: false })
})

test('對照組 (offline) 認得的是連線錯誤:npm 斷網時的錯誤碼都中;其他失敗不算', () => {
  for (const code of ['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'ENETUNREACH', 'EHOSTUNREACH', 'ETIMEDOUT']) assert.match(`npm error code ${code}\nnpm error syscall connect`, OFFLINE_FAILURE, code)
  for (const other of ['npm error code E404', 'npm error code E401', 'npm error code EINTEGRITY', 'ECONNREFUSEDX']) assert.doesNotMatch(other, OFFLINE_FAILURE, other)
})

test('BL-576 違規對照組(宣告受限 + typecheck 錯 → 紅):放型別錯的產品檔跑 verify:consumer,要紅在 typecheck 並指名;紅在別處、綠、沒指名都不算;跑完檔拿掉(真的 git)', (t) => {
  const dir = realpathSync(mkdtempSync(join(realpathSync(tmpdir()), 'verify-consumer-control-')))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const git = (...args) => { const result = spawnSync('git', args, { cwd: dir, encoding: 'utf8' }); assert.equal(result.status, 0, result.stderr) }
  git('init', '-q')
  writeFileSync(join(dir, 'package.json'), `${JSON.stringify({ name: 'acme-workspace', scripts: { 'verify:consumer': 'npm run governance:check && npm run typecheck' } }, null, 2)}\n`)
  mkdirSync(join(dir, 'apps', 'web', 'src'), { recursive: true })
  writeFileSync(join(dir, 'apps', 'web', 'src', 'main.ts'), 'export {}\n')
  git('add', '-A')
  git('-c', 'user.name=t', '-c', 'user.email=t@example.invalid', 'commit', '-q', '-m', 'init')
  const controlFile = join(dir, 'apps', 'web', 'src', 'verify-consumer-control.ts')
  const runWith = (answer) => {
    const notes = []
    const fails = []
    const seen = []
    const cell = {
      label: 'http-closed',
      note: (line) => notes.push(line),
      fail: (line) => fails.push(line),
      consumer: (label, argv) => { seen.push({ argv, content: readFileSync(controlFile, 'utf8') }); return answer },
    }
    controlVerifyConsumerViolation(cell, { setup: {} }, dir)
    return { notes, fails, seen }
  }
  // 紅在 typecheck、指名該檔(tsc 兩種格式)→ 記一行、不紅;違規檔是型別錯、跑完拿掉
  for (const output of [
    'apps/web/src/verify-consumer-control.ts(1,14): error TS2322: Type \'boolean\' is not assignable to type \'number\'.\n',
    'apps/web/src/verify-consumer-control.ts:1:14 - error TS2322: Type \'boolean\' is not assignable to type \'number\'.\n',
  ]) {
    const green = runWith({ status: 2, output })
    assert.deepEqual(green.fails, [], output)
    assert.match(green.notes.join('\n'), /紅在 typecheck\(TS2322\)並指名該檔/)
    assert.deepEqual(green.seen.map((x) => x.argv), [['npm', 'run', 'verify:consumer']])
    assert.match(green.seen[0].content, /: number = true/, '違規內容只有型別錯')
    assert.doesNotMatch(green.seen[0].content, /import|['"]/, '不碰 import 與字串(免得 governance:check 先因別的規則紅)')
  }
  // 對照組:紅在 governance:check(有指名、沒有 TS2322)/ 綠 / 紅但沒指名 → 都紅並說出缺哪一樣
  const governanceRed = runWith({ status: 1, output: 'GOV-X apps/web/src/verify-consumer-control.ts: something\n' })
  assert.match(governanceRed.fails.join('\n'), /不是紅在 typecheck/)
  const passed = runWith({ status: 0, output: '' })
  assert.match(passed.fails.join('\n'), /結束碼 0/)
  const unnamed = runWith({ status: 2, output: 'error TS2322 somewhere\n' })
  assert.match(unnamed.fails.join('\n'), /輸出沒有指名該檔/)
  // 每一次都把違規檔拿掉、工作樹回到乾淨
  assert.equal(spawnSync('git', ['status', '--porcelain', '--untracked-files=all'], { cwd: dir, encoding: 'utf8' }).stdout, '')
})

test('governance:check 不重跑(BL-541 第 6 點):setup:all 的收據指的那棵樹 = 現在的樹才不跑;中間改到工作樹就照跑(真的 git)', (t) => {
  const dir = realpathSync(mkdtempSync(join(realpathSync(tmpdir()), 'governance-dedupe-')))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const git = (...args) => { const result = spawnSync('git', args, { cwd: dir, encoding: 'utf8' }); assert.equal(result.status, 0, result.stderr) }
  git('init', '-q')
  const packageJson = { name: 'acme-workspace', scripts: { 'setup:all': 'node scripts/setup-workspace.mjs', 'setup:governance': CONSUMER_GOVERNANCE_SETUP_SCRIPT, 'governance:check': CONSUMER_GOVERNANCE_CHECK_SCRIPT } }
  writeFileSync(join(dir, 'package.json'), `${JSON.stringify(packageJson, null, 2)}\n`)
  writeFileSync(join(dir, 'README.md'), 'acme\n')
  git('add', '-A')
  // setup-governance.mjs 印的收據(格式釘在下面:那支 CLI 的原始碼必須照這個格式印)
  const checked = captureGitVisibleWorktree(dir)
  const steps = 'verified-exact-npm-runtime,locked-install,exact-npm-signature-audit,high-vulnerability-audit,installed-hooks-off-check,exact-playwright-runtime'
  const setupOutput = `✅ provider-neutral governance setup verified:${dir}\nsteps=${steps}\nworktree=${checked.digest} index=${checked.indexSha256}\n✅ local workspace bootstrap verified\nscope=local-bootstrap\n`
  const source = readFileSync(join(ROOT, 'scripts/setup-governance.mjs'), 'utf8')
  assert.ok(source.includes("console.log(`steps=${result.steps.join(',')}\\nworktree=${result.checkedWorktree.digest} index=${result.checkedWorktree.indexSha256}`)"), 'setup-governance.mjs 照這個格式印收據')
  assert.ok(source.includes('checkedWorktree: { digest: callerWorktree.digest, indexSha256: callerWorktree.indexSha256 }'), '收據的樹 = checker 驗過的那棵(callerWorktree)')
  const green = governanceCheckAlreadyVerified({ setupStatus: 0, setupOutput, packageJson, worktreeNow: captureGitVisibleWorktree(dir) })
  assert.deepEqual([green.verified, green.reasons], [true, []])
  assert.match(green.evidence, /installed-hooks-off-check/)
  // 對照組:兩步之間插一個改工作樹的步驟 → 照跑,原因指名樹變了
  writeFileSync(join(dir, 'README.md'), 'acme changed by an intervening step\n')
  const changed = governanceCheckAlreadyVerified({ setupStatus: 0, setupOutput, packageJson, worktreeNow: captureGitVisibleWorktree(dir) })
  assert.equal(changed.verified, false)
  assert.match(changed.reasons.join(), /checker 驗過的那棵樹.*不同/)
  writeFileSync(join(dir, 'README.md'), 'acme\n')
  // 只改 index(git add 一個新檔)也算變
  writeFileSync(join(dir, 'extra.txt'), 'x\n')
  assert.equal(governanceCheckAlreadyVerified({ setupStatus: 0, setupOutput, packageJson, worktreeNow: captureGitVisibleWorktree(dir) }).verified, false)
  const now = captureGitVisibleWorktree(dir)
  const base = { setupStatus: 0, setupOutput: setupOutput.replace(checked.digest, now.digest).replace(checked.indexSha256, now.indexSha256), packageJson, worktreeNow: now }
  assert.equal(governanceCheckAlreadyVerified(base).verified, true)
  // 其餘條件各弄壞一次 → 照跑、指名原因
  for (const [label, patch, pattern] of [
    ['setup:all 失敗', { setupStatus: 1 }, /結束碼 1/],
    ['沒有完成行', { setupOutput: base.setupOutput.replace('scope=local-bootstrap', '') }, /scope=local-bootstrap/],
    ['舊版 setup-governance 不印收據', { setupOutput: base.setupOutput.replace(/steps=.*\nworktree=.*\n/, '') }, /沒有 setup-governance 的收據/],
    ['checker 那一步沒跑', { setupOutput: base.setupOutput.replace(',installed-hooks-off-check', '') }, /沒有 installed-hooks-off-check/],
    ['設計系統 repo 自己(不同的檢查)', { packageJson: { scripts: { 'setup:governance': 'node scripts/setup-authority-governance.mjs', 'governance:check': 'node scripts/generators/governance-build-graph.mjs --check' } } }, /不是同一支 checker/],
    ['governance:check 參數不同', { packageJson: { scripts: { ...packageJson.scripts, 'governance:check': CONSUMER_GOVERNANCE_CHECK_SCRIPT.replace(' --hooks-off', '') } } }, /參數不同/],
    ['量不到現在的樹', { worktreeNow: null }, /量不到/],
  ]) {
    const result = governanceCheckAlreadyVerified({ ...base, ...patch })
    assert.equal(result.verified, false, label)
    assert.match(result.reasons.join(), pattern, label)
  }
})

// BL-592:套件附的相依鎖補上設計系統兩筆,其餘已鎖的一筆都不准動
test('補完鎖檔:多出來的不算,已鎖的少了 / 換版 / 換內容都點名', () => {
  const before = { '': { name: 'p' }, 'node_modules/clsx': { version: '2.1.1', integrity: 'sha512-A' }, 'node_modules/template-app': { link: true } }
  assert.deepEqual(movedLockEntries(before, { ...before, '': { name: 'q' }, 'node_modules/@qijenchen/design-system': { version: '1.0.0' } }), [])
  assert.deepEqual(movedLockEntries(before, { 'node_modules/clsx': { version: '2.1.2', integrity: 'sha512-B' } }), ['node_modules/clsx 2.1.1 → 2.1.2', 'node_modules/template-app (連結) → 沒了'])
  assert.deepEqual(movedLockEntries(before, { ...before, 'node_modules/clsx': { version: '2.1.1', integrity: 'sha512-B' } }), ['node_modules/clsx 2.1.1 → 2.1.1'])
})

test('各形狀裝出的套件內容一致(BL-525 第 3 點):npm ci 實際裝的 = 候選的位元組;版號或 integrity 不同、必要的沒裝 → 指名', () => {
  const expected = [
    { name: '@qijenchen/design-system', version: '0.1.0-beta.166', integrity: 'sha512-AAA', source: '候選的位元組', required: true },
    { name: '@qijenchen/governance', version: '0.1.0-beta.166', integrity: 'sha512-BBB', source: '候選的位元組', required: false },
  ]
  const installed = { 'node_modules/@qijenchen/design-system': { version: '0.1.0-beta.166', integrity: 'sha512-AAA' } }
  assert.deepEqual(installedCandidateProblems({ installed, expected }), [], '非必要的沒裝不算')
  assert.match(installedCandidateProblems({ installed: { 'node_modules/@qijenchen/design-system': { version: '0.1.0-beta.166', integrity: 'sha512-ZZZ' } }, expected }).join(), /integrity ≠ 候選的位元組/)
  assert.match(installedCandidateProblems({ installed: { 'node_modules/@qijenchen/design-system': { version: '0.1.0-beta.165', integrity: 'sha512-AAA' } }, expected }).join(), /是 0\.1\.0-beta\.165/)
  assert.match(installedCandidateProblems({ installed: {}, expected }).join(), /實際沒有裝 @qijenchen\/design-system/)
  for (const bad of [undefined, null, [], 'x']) assert.throws(() => installedCandidateProblems({ installed: bad, expected }), InstrumentFailure)
  // BL-544 合回(規格核對 M-B):產品的 init 套件只複製檔案、建出的 repo 沒宣告它('init-only')→ 本來就不在 node_modules,不報;
  // 設計系統角色漏裝照紅;產品宣告了 init 套件卻沒裝照紅;讀不到 package.json 判不了 = 儀器失效(與 ③ 同一支 candidateLockRole)
  const APP = '@qijenchen/app-examples'
  const product = {
    installed: { 'node_modules/@qijenchen/design-system': { version: '0.1.0-beta.166', integrity: 'sha512-AAA' } },
    expected: [{ name: APP, version: '0.3.4', integrity: 'sha512-APP', source: '候選的位元組', required: true }],
    kind: 'product', initPackage: APP, lock: { packages: {} },
    manifest: { name: 'my-product', dependencies: { '@qijenchen/design-system': '0.1.0-beta.166' } },
  }
  assert.deepEqual(installedCandidateProblems(product), [], '產品 init-only(@qijenchen/app-examples 0.3.3 那一型,workspace run 49469803608)不報「沒有裝」')
  assert.match(installedCandidateProblems({ ...product, manifest: { dependencies: { [APP]: '0.3.4' } } }).join(), /實際沒有裝 @qijenchen\/app-examples/, '產品宣告了 init 套件卻沒裝 → 照紅')
  assert.match(installedCandidateProblems({ ...product, kind: 'design-system', initPackage: '@qijenchen/design-system', installed: {}, expected }).join(), /實際沒有裝 @qijenchen\/design-system/, '設計系統角色漏裝照紅,不因為沒宣告就放行')
  assert.match(installedCandidateProblems({ ...product, initPackage: 'other-init' }).join(), /實際沒有裝 @qijenchen\/app-examples/, '不是 init 套件的候選沒裝 → 照紅')
  assert.throws(() => installedCandidateProblems({ ...product, manifest: null }), InstrumentFailure, '讀不到 package.json 判不了它有沒有宣告 → 儀器失效')
})

test('發布後讀回只留一支(BL-559):等傳播與 exit 3 分類留在第一步、(e) 搬進共用驗證的發布後對照組、同一個 job 先等再建', () => {
  // (e):共用驗證 https-open 發布後必跑;網址是每一版都擋的非 http(s) scheme(0.1.0-beta.163 起 http:// 照收,不能用 http)
  assert.ok(modeById('https-open').controls.published.includes('e'), '(e) 在 https-open 發布後的對照組')
  assert.match(CONTROL_E_REGISTRY, /^ftp:\/\//)
  const runner = readFileSync(join(ROOT, 'scripts/lib/registry-install-runner.mjs'), 'utf8')
  const controlE = runner.slice(runner.indexOf("if (controls.includes('e')) {"), runner.indexOf("if (controls.includes('i')) {"))
  assert.ok(controlE.length > 0, 'freshControls 有 (e) 那一段')
  assert.match(controlE, /registry: CONTROL_E_REGISTRY/)
  assert.match(controlE, /expectRed\(cell, dependenciesOnly\(cell, dir, envs\.setup, 'control-e'\)[^\n]*needles: \['GOV-NPM-REGISTRY-001'\]/, '(e) 要紅而且指名 GOV-NPM-REGISTRY-001')
  assert.match(controlE, /restoreConfig\(\)/, '(e) 做完還原設定檔')
  // 第一步(等傳播):只讀三個套件與 tarball,不再自己建全新專案;exit 3 分類、連不上網路 = 儀器失效 都還在
  const published = readFileSync(join(ROOT, 'scripts/gates/static/verify-fresh-consumer-from-packed-release.mjs'), 'utf8')
  const mainPublished = published.slice(published.indexOf('async function mainPublished('), published.indexOf('function reportOutcome('))
  for (const gone of ['setup:all', 'cli-init', 'control-e', 'control-f', 'npm run build']) assert.ok(!mainPublished.includes(gone), `等傳播那一步不再跑 ${gone}(只留共用驗證那一支)`)
  for (const kept of ['untilPropagated(', 'classifyNpmFetchFailure(', 'isNetworkFailure(', "'pack'", 'view.integrity']) assert.ok(mainPublished.includes(kept), `等傳播那一步留著 ${kept}`)
  // 連不上網路 = 儀器失效(exit 2,不指控套件;本機 HTTPS_PROXY 指到關著的埠實跑 exit 2),npm view 與 npm pack 兩處都要先問
  assert.match(mainPublished, /const unlessOffline = \(what, output\) => \{ if \(isNetworkFailure\(output\)\) instrument\(/)
  assert.equal(mainPublished.split('unlessOffline(`npm ').length - 1, 2, 'npm view 與 npm pack 失敗都先判是不是連不上網路')
  assert.match(published, /if \(error instanceof NotPropagatedError\) \{[\s\S]{0,200}reportOutcome\('not-propagated'[\s\S]{0,40}process\.exit\(3\)/, '還沒傳播到 = exit 3,與壞分開')
  // workflow:一個 job,先等(id verify,寫 version output)再跑共用驗證(讀同一步的 version);不再有第二個 job 重建一次
  const workflow = readFileSync(join(ROOT, '.github/workflows/verify-published-consumer.yml'), 'utf8')
  const jobIds = [...workflow.slice(workflow.indexOf('\njobs:\n')).matchAll(/^  ([a-z][a-z0-9-]*):\n/gm)].map((match) => match[1])
  assert.deepEqual(jobIds, ['verify', 'published-template-deploy', 'tool-advisories', 'report-scheduled-failure'])
  const verifyJob = workflow.slice(workflow.indexOf('\n  verify:\n'), workflow.indexOf('\n  published-template-deploy:'))
  const wait = verifyJob.indexOf('verify-fresh-consumer-from-packed-release.mjs --published="$REQUESTED_VERSION"')
  const shared = verifyJob.indexOf('node scripts/lib/registry-install-runner.mjs "${args[@]}"')
  assert.ok(wait > 0 && shared > wait, '同一個 job:先等傳播,再跑共用驗證')
  assert.match(verifyJob, /id: verify\n/)
  assert.match(verifyJob, /PUBLISHED_VERSION: \$\{\{ steps\.verify\.outputs\.version \}\}/)
  assert.match(verifyJob, /outcome: \$\{\{ steps\.verify\.outputs\.outcome \}\}/)
  assert.ok(verifyJob.indexOf('--isolation-self-check --mode=https-open') > 0, '對照組 (offline) 的命名空間自檢在同一個 job')
  assert.match(workflow, /needs: \[verify, tool-advisories\]\n\s+if: failure\(\) && github\.event_name == 'schedule'/)
  // 哪一個 job 紅就替哪一個開 issue(BL-1514:工具公告那個 job 紅了也要有人被通知)。取出那一步的 shell,gh 換成印參數
  const reportStep = workflow.slice(workflow.indexOf('- name: Open or update the issue'))
  const reportDir = mkdtempSync(join(tmpdir(), 'daily-report-step-'))
  const reportFile = join(reportDir, 'step.sh')
  writeFileSync(reportFile, `gh() { if [ "$2" = list ]; then echo "$EXISTING"; else echo "$2 $4" | head -1; fi; }\n${reportStep.slice(reportStep.indexOf('run: |\n') + 7).replace(/^ {10}/gm, '')}`)
  const reported = (verify, tools, existing = '') => {
    const result = spawnSync('bash', ['-eo', 'pipefail', '--', reportFile], { encoding: 'utf8', env: { PATH: process.env.PATH, VERIFY_RESULT: verify, TOOLS_RESULT: tools, RUN_URL: 'https://run.example', EXISTING: existing } })
    assert.equal(result.status, 0, result.stderr)
    return result.stdout.trim().split('\n').filter(Boolean)
  }
  const [TOOLS_ISSUE, VERIFY_ISSUE] = ['create 每日檢查:開發工具的安全公告要處理', 'create 每日檢查:npm 上最新發布版建不起全新專案']
  assert.deepEqual(reported('success', 'failure'), [TOOLS_ISSUE])
  assert.deepEqual(reported('failure', 'success'), [VERIFY_ISSUE])
  assert.deepEqual(reported('failure', 'failure'), [TOOLS_ISSUE, VERIFY_ISSUE])
  assert.deepEqual(reported('success', 'failure', '7').map((line) => line.split(' ')[0]), ['comment'], '已經有同一張就留言')
  rmSync(reportDir, { recursive: true, force: true })
})

test('沒逐則認列的弱點通報:候選版與發布後的讀回只提醒並抄進紀錄,每日排程判失敗(開 issue)', () => {
  const code = CONSUMER_RELEASE_ADVISORY_CODE
  const receipt = { untriagedRuntimeFindings: [{ name: 'ssri', severity: 'high', advisories: ['https://github.com/advisories/GHSA-new0-0000-0168'], unreviewedAdvisories: [{ url: 'https://github.com/advisories/GHSA-new0-0000-0168', severity: 'high' }], reason: 'fixture' }] }
  const output = ['前一行', ...consumerReleaseAdvisoryNotice(receipt), '✅ 完成行 scope=local-bootstrap'].join('\n')
  const candidate = judgeUnreviewedAdvisoryNotice(output, { code, failOnUnreviewedAdvisory: parseVerifyArgs(['--candidate=a.tgz']).failOnUnreviewedAdvisory })
  assert.equal(candidate.fail, false, '還沒發布的候選:不擋發版')
  assert.ok(candidate.notice.includes('[high] https://github.com/advisories/GHSA-new0-0000-0168'), '逐則的等級與網址抄進紀錄')
  assert.ok(!candidate.notice.includes('前一行') && !candidate.notice.includes('完成行'), '只抄提醒那一段')
  // 同一則新公告、同一個已發布的版本:發布後的讀回綠,每日排程紅
  const publishedArgs = ['--published=@qijenchen/design-system@0.1.0-beta.168']
  const judged = (argv) => judgeUnreviewedAdvisoryNotice(output, { code, failOnUnreviewedAdvisory: parseVerifyArgs(argv).failOnUnreviewedAdvisory })
  assert.equal(judged(publishedArgs).fail, false, '發布後的讀回:只提醒')
  assert.equal(judged([...publishedArgs, '--fail-on-unreviewed-advisory']).fail, true, '每日排程:照紅')
  assert.throws(() => parseVerifyArgs(['--candidate=a.tgz', '--fail-on-unreviewed-advisory']), UsageError, '候選版不收這個旗標')
  for (const failOnUnreviewedAdvisory of [false, true]) assert.equal(judgeUnreviewedAdvisoryNotice('✅ 完成行', { code, failOnUnreviewedAdvisory }), null, '沒印代號 = 沒事')
  // workflow 真的只在排程帶旗標:取出那一步的 shell,把 node 換成印參數,兩種事件各跑一次
  const workflow = readFileSync(join(ROOT, '.github/workflows/verify-published-consumer.yml'), 'utf8')
  const step = workflow.slice(workflow.indexOf('- name: Fresh consumer from the published npm version'))
  const script = step.slice(step.indexOf('run: |\n') + 7, step.search(/\n\n  \S*#?/)).replace(/^ {10}/gm, '')
  assert.match(step, /EVENT_NAME: \$\{\{ github\.event_name \}\}/)
  // 步驟原文寫成腳本檔再交給 bash(不用 `bash -c <字串>`:infra/governance/lib/harness-source-inventory.mjs「forbidden shell command evaluation」)
  const stepDir = mkdtempSync(join(tmpdir(), 'published-consumer-step-'))
  const stepFile = join(stepDir, 'step.sh')
  writeFileSync(stepFile, `node() { printf '%s\\n' "$@"; }\n${script}`)
  const passed = (event) => {
    const result = spawnSync('bash', ['-eo', 'pipefail', '--', stepFile], { encoding: 'utf8', env: { PATH: process.env.PATH, EVENT_NAME: event, PUBLISHED_VERSION: '0.1.0-beta.168' } })
    assert.equal(result.status, 0, result.stderr)
    return result.stdout.trim().split('\n').slice(1)
  }
  assert.deepEqual(passed('repository_dispatch'), publishedArgs, '發布後的讀回不帶旗標')
  assert.deepEqual(passed('workflow_dispatch'), publishedArgs, '手動跑不帶旗標')
  assert.deepEqual(passed('schedule'), [...publishedArgs, '--fail-on-unreviewed-advisory'], '每日排程帶旗標')
  rmSync(stepDir, { recursive: true, force: true })
  // 執行面真的用這支判、而且把旗標傳進去
  const runner = readFileSync(join(ROOT, 'scripts/lib/registry-install-runner.mjs'), 'utf8')
  assert.match(runner, /const advisory = judgeUnreviewedAdvisoryNotice\(result\.output, \{ code: CONSUMER_RELEASE_ADVISORY_CODE, failOnUnreviewedAdvisory: ctx\.options\.failOnUnreviewedAdvisory \}\)\n\s+if \(advisory\?\.fail\) cell\.fail\([^\n]+\n\s+else if \(advisory\) cell\.note\(/)
})

test('前進(BL-525 suggestion 1 括號「用候選版升到模擬的下一版驗」):模擬版號、候選彼此的相依一起改;只在一般網路發布前的全新回合跑;結束碼 / 鏡像沒送 / 裝進去的不是模擬版 → 指名', () => {
  assert.equal(simulatedNextVersion('0.1.0-beta.166'), '0.1.0-beta.167')
  assert.equal(simulatedNextVersion('1.2.3'), '1.2.4')
  assert.equal(simulatedNextVersion('1.0.0-rc.9'), '1.0.0-rc.10', '數字識別字照數字比')
  for (const bad of ['1.0.0-beta', '1.0.0-beta9', 'x', undefined]) assert.throws(() => simulatedNextVersion(bad), InstrumentFailure, `${bad}:做不出比原版新的版號 = 儀器失效`)
  const DS = '@qijenchen/design-system'
  const SB = '@qijenchen/storybook-config'
  const GOV = '@qijenchen/governance'
  const train = [
    { name: DS, version: '0.1.0-beta.166', bin: { 'qijenchen-ds-init': 'cli-init.mjs' } },
    { name: SB, version: '0.1.0-beta.166', peerDependencies: { [DS]: '>=0.1.0-beta.162' }, dependencies: { [GOV]: '0.1.0-beta.166', react: '^19.0.0' } },
    { name: GOV, version: '0.1.0-beta.166' },
  ]
  const next = simulateNextManifests(train)
  assert.deepEqual(next.map((item) => [item.name, item.from, item.to]), [DS, SB, GOV].map((name) => [name, '0.1.0-beta.166', '0.1.0-beta.167']))
  assert.equal(next[1].manifest.dependencies[GOV], '0.1.0-beta.167', '候選彼此的 exact 相依跟著改成下一版')
  assert.equal(next[1].manifest.peerDependencies[DS], '>=0.1.0-beta.162', '範圍寫法不動')
  assert.equal(next[1].manifest.dependencies.react, '^19.0.0', '候選以外的相依不動')
  assert.equal(train[1].version, '0.1.0-beta.166', '不改傳入的物件')
  assert.equal(train[1].dependencies[GOV], '0.1.0-beta.166', '不改傳入的物件')

  assert.equal(advanceRuns(modeById('https-open'), { round: 'fresh', published: false }), true)
  assert.equal(advanceRuns(modeById('https-open'), { round: 'fresh', published: true }), false, '發布後沒有鏡像送得出模擬版')
  assert.equal(advanceRuns(modeById('https-open'), { round: 'upgrade', published: false }), false)
  assert.equal(advanceRuns(modeById('http-closed'), { round: 'fresh', published: false }), false)
  assert.deepEqual(INSTALL_MODES.filter((mode) => mode.advance).map((mode) => mode.id), ['https-open'], '升級程式與網路形狀無關:只在一格跑一次')

  const product = { name: 'app-examples', version: '1.2.0', bin: { 'app-examples-init': 'bin/init.mjs', 'app-examples-update': 'bin/update.mjs' } }
  assert.deepEqual(planCandidates({ manifests: [product], firstRelease: true }).advance, { kind: 'update-bin', package: 'app-examples', bin: 'app-examples-update' }, '第一版也要能升到下一版')
  const missing = planCandidates({ manifests: [{ ...product, bin: { 'app-examples-init': 'bin/init.mjs' } }], firstRelease: true }).advance
  assert.equal(missing.kind, 'missing', '沒有升級程式不丟儀器失效(不跑前進的格照常),前進那一步指名紅')
  assert.match(missing.reason, /^app-examples 沒有可用的升級程式:候選裡名字以 -update 結尾的 bin 有 0 個.*升不到下一版.*補法:套件 package\.json 的 bin 留唯一一個名字以 -update 結尾的指令.*--update-bin=<名>.*What your package needs/, '紅燈指名缺哪一支、怎麼補(不是一般失敗)')
  assert.match(planCandidates({ manifests: [product], updateBin: 'nope', firstRelease: true }).advance.reason, /沒有 bin「nope」/)
  assert.deepEqual(planCandidates({ manifests: train }).advance, { kind: 'transaction', module: ADVANCE_MODULE })

  const simulated = [{ name: DS, version: '0.1.0-beta.167', integrity: 'sha512-NEXT-DS' }, { name: SB, version: '0.1.0-beta.167', integrity: 'sha512-NEXT-SB' }]
  const result = { dryRun: 'dependency-audit', baseFindings: 1, candidateFindings: 1, candidateCritical: 0, version: '0.1.0-beta.167', packages: simulated.map(({ name, version, integrity }) => ({ name, version, integrity })) }
  const green = { kind: 'design-system', from: '0.1.0-beta.166', to: '0.1.0-beta.167', program: ADVANCE_MODULE, step: { status: 0 }, served: true, result, simulated }
  assert.deepEqual(advanceProblems(green), [])
  assert.equal(upgradeAuditSummary(result), '弱點套件 1 → 1，候選 critical 0')
  assert.equal(upgradeAuditSummary({ ...result, candidateCritical: null }), null)
  assert.match(advanceProblems({ ...green, result: { ...result, candidateCritical: 1 } }).join(), /候選 critical 1/)
  assert.match(advanceProblems({ ...green, result: { ...result, candidateFindings: null } }).join(), /計數/)
  assert.match(advanceProblems({ ...green, step: { status: 1 } }).join(), /scripts\/verify-upgrade-evidence\.mjs.*0\.1\.0-beta\.166.*模擬的下一版 0\.1\.0-beta\.167:結束碼 1/)
  assert.match(advanceProblems({ ...green, served: false }).join(), /鏡像沒有送出模擬的下一版 0\.1\.0-beta\.167/)
  const stale = { ...result, version: '0.1.0-beta.166', packages: result.packages.map((item) => ({ ...item, version: '0.1.0-beta.166', integrity: 'sha512-CANDIDATE' })) }
  assert.match(advanceProblems({ ...green, result: stale }).join(), /升到模擬的下一版 0\.1\.0-beta\.167:升級 dry-run 的目標版號 0\.1\.0-beta\.166/, '停在候選、沒升上去 → 指名')
  assert.match(advanceProblems({ ...green, result: { ...result, packages: [{ ...result.packages[0], integrity: 'sha512-CANDIDATE' }, result.packages[1]] } }).join(), /@qijenchen\/design-system.*不是本 commit 打包的位元組/, '裝進去的不是模擬版的位元組 → 指名')
  const productGreen = { kind: 'product', from: '1.2.0', to: '1.2.1', program: 'app-examples-update', step: { status: 0 }, served: true }
  assert.deepEqual(advanceProblems(productGreen), [], '產品不比 result(升級程式自己的事),只看結束碼與鏡像')
  assert.match(advanceProblems({ ...productGreen, step: { status: 2 } }).join(), /app-examples-update.*1\.2\.0.*1\.2\.1:結束碼 2/)

  // 呼叫端真的消費這幾支(否則是兩份平行實作):全新回合在 CI 步驟與對照組之後呼叫前進;模擬版由 simulateNextManifests 做、判定走 advanceProblems
  const runner = readFileSync(join(ROOT, 'scripts/lib/registry-install-runner.mjs'), 'utf8')
  const fresh = runner.slice(runner.indexOf('async function freshRound('), runner.indexOf('async function advanceToSimulatedNext('))
  assert.match(fresh, /await freshControls\([^)]*\)\n\s*if \(cell\.failures\.length \|\| !advanceRuns\(cell\.mode, \{ round: 'fresh', published: Boolean\(ctx\.published\) \}\)\) return\n\s*await advanceToSimulatedNext\(/)
  for (const call of ['simulateNextManifests(ctx.candidates.map', 'advanceProblems({ kind: ctx.plan.kind', 'module: modulePath']) assert.ok(runner.includes(call), `runner 沒有 ${call}`)
})

test('registry-egress-gateway.mjs 已退場:受管檔留著(一般升級不准拿掉),只剩說明;直接執行以 2 結束', () => {
  const file = join(ROOT, 'scripts/lib/registry-egress-gateway.mjs')
  const text = readFileSync(file, 'utf8')
  assert.match(text, /已退場\(0\.1\.0-beta\.166,BL-541\)/)
  assert.doesNotMatch(text, /createServer|connect\(/, '不再開任何伺服器')
  const result = spawnSync(process.execPath, ['--', 'scripts/lib/registry-egress-gateway.mjs'], { cwd: ROOT, encoding: 'utf8' })
  assert.equal(result.status, 2)
  assert.match(result.stderr, /已在 0\.1\.0-beta\.166 退場/)
  // 執行面不再 import 它
  for (const reader of ['scripts/lib/registry-install-runner.mjs', 'scripts/lib/registry-install-verification.mjs']) {
    assert.doesNotMatch(readFileSync(join(ROOT, reader), 'utf8'), /from '\.\/registry-egress-gateway\.mjs'/, reader)
  }
})

test('④ 鎖檔逐筆:optional 而且 npm ci 實際沒裝 → 跳過;非 optional 沒下載、optional 裝了卻沒下載 → 照紅(PR #197 CI 讀回)', () => {
  const registry = 'http://10.231.2.1:4873/'
  const lock = { packages: {
    '': { name: 'demo' },
    'node_modules/react': { version: '19.0.0', resolved: `${registry}react/-/react-19.0.0.tgz` },
    // 只被 wasm32 binding 依賴、本身沒標平台:平台判定是「裝」,npm ci 實際不裝
    'node_modules/@emnapi/core': { version: '1.9.2', resolved: `${registry}@emnapi/core/-/core-1.9.2.tgz`, optional: true },
    'node_modules/@napi-rs/wasm-runtime': { version: '1.0.7', resolved: `${registry}@napi-rs/wasm-runtime/-/wasm-runtime-1.0.7.tgz`, optional: true },
    'node_modules/bundled/inner': { version: '1.0.0', resolved: `${registry}inner/-/inner-1.0.0.tgz`, inBundle: true },
  } }
  const served = (paths) => paths.map((path) => ({ method: 'GET', status: 200, path }))
  const installed = { 'node_modules/react': {} }
  const green = lockDownloadReport({ lock, registry, requests: served(['/react/-/react-19.0.0.tgz']), installed })
  assert.deepEqual([green.checked, green.downloaded, green.missing, green.outside], [3, 1, [], []])
  assert.deepEqual(green.optionalSkipped, ['node_modules/@emnapi/core', 'node_modules/@napi-rs/wasm-runtime'])
  // 弄壞:非 optional 沒下載 → 紅、指名它
  const notServed = lockDownloadReport({ lock, registry, requests: [], installed })
  assert.deepEqual(notServed.missing, ['node_modules/react(/react/-/react-19.0.0.tgz)'])
  // 弄壞:optional 卻真的裝了、鏡像沒送過 → 紅(裝進來的東西沒經這個 registry)
  const installedButNotServed = lockDownloadReport({ lock, registry, requests: served(['/react/-/react-19.0.0.tgz']), installed: { ...installed, 'node_modules/@emnapi/core': {} } })
  assert.deepEqual(installedButNotServed.missing, ['node_modules/@emnapi/core(/@emnapi/core/-/core-1.9.2.tgz)'])
  // 實際下載網址不在這個 registry 底下(別家 registry,npm 不會改向)→ outside。官方網址不算 outside(npm 改向這個 registry,見 BL-544 那一題)
  const outside = lockDownloadReport({ lock: { packages: { 'node_modules/x': { resolved: 'https://npm.pkg.github.com/x/-/x-1.0.0.tgz' } } }, registry, requests: [], installed })
  assert.deepEqual(outside.outside, ['node_modules/x → https://npm.pkg.github.com/x/-/x-1.0.0.tgz'])
  // 讀不到實際裝了什麼 = 儀器失效(不是當成全都沒裝)
  for (const bad of [undefined, null, [], 'x']) assert.throws(() => lockDownloadReport({ lock, registry, requests: [], installed: bad }), InstrumentFailure)
})

test('升級回合要保證會跑:產品沒給 --previous 也沒給 --first-release → 儀器失效、寫出兩種寫法;--first-release 才跳過', () => {
  const product = [{ name: 'acme-workspace', version: '2.0.0', bin: { 'acme-init': 'init.mjs', 'acme-update': 'update.mjs' } }]
  assert.throws(() => planCandidates({ manifests: product }), (error) => error instanceof InstrumentFailure && /--previous=/.test(error.message) && /--first-release/.test(error.message))
  assert.equal(planCandidates({ manifests: product, rounds: ['fresh'] }).previous.source, 'none', '只跑全新那一格不需要上一版')
  assert.equal(planCandidates({ manifests: product, firstRelease: true }).previous.source, 'first-release')
  assert.equal(planCandidates({ manifests: product, previousManifest: { name: 'acme-workspace', version: '1.9.0' } }).update.bin, 'acme-update')
  const designSystem = ['@qijenchen/design-system', '@qijenchen/storybook-config', '@qijenchen/design-system-template-react19'].map((name) => ({
    name, version: '0.1.0-beta.164', ...(name === '@qijenchen/design-system' ? { bin: { 'ds-init': 'x.mjs' } } : {}),
  }))
  assert.equal(planCandidates({ manifests: designSystem }).previous.source, 'npm', '設計系統照舊自動取上一版')
  assert.throws(() => planCandidates({ manifests: designSystem, firstRelease: true }), InstrumentFailure)
  // 參數兩面
  assert.equal(parseVerifyArgs(['--candidate=a.tgz', '--first-release']).firstRelease, true)
  assert.equal(parseVerifyArgs(['--candidate=a.tgz']).firstRelease, false)
  for (const [argv, pattern] of [
    [['--candidate=a.tgz', '--first-release', '--previous=b.tgz'], /擇一/],
    [['--candidate=a.tgz', '--first-release=yes'], /不認得/],
    [['--published=@qijenchen/design-system@0.1.0-beta.164', '--first-release'], /--first-release/],
    [['--isolation-self-check', '--first-release'], /--first-release/],
  ]) assert.throws(() => parseVerifyArgs(argv), (error) => error instanceof UsageError && pattern.test(error.message), argv.join(' '))
})

test('SHA512SUMS:sha512sum 的格式、照檔名排序、內容一動就不同', () => {
  const files = [{ name: 'b.tgz', bytes: Buffer.from('b') }, { name: 'a.tgz', bytes: Buffer.from('a') }]
  const text = sha512sumsText(files)
  assert.equal(text, `${createHash('sha512').update('a').digest('hex')}  a.tgz\n${createHash('sha512').update('b').digest('hex')}  b.tgz\n`)
  assert.notEqual(sha512sumsText([{ name: 'a.tgz', bytes: Buffer.from('A') }, files[0]]), text)
})
test('④ 實際下載網址照 npm replace-registry-host 預設換算:官方網址接到設定的 registry 同一段路徑;別家 registry 不換;registry 是官方就不換', () => {
  const mirror = 'http://10.231.2.1:4873/'
  const prefixed = 'https://mirror.example/artifactory/api/npm/npm-remote/'
  const official = CANONICAL_NPM_REGISTRY
  const table = [
    // [resolved, registry, url, path]
    [`${official}react/-/react-19.0.0.tgz`, mirror, `${mirror}react/-/react-19.0.0.tgz`, '/react/-/react-19.0.0.tgz'],
    [`${mirror}react/-/react-19.0.0.tgz`, mirror, `${mirror}react/-/react-19.0.0.tgz`, '/react/-/react-19.0.0.tgz'],
    [`${official}@qijenchen/design-system/-/design-system-0.1.0-beta.165.tgz`, mirror, `${mirror}@qijenchen/design-system/-/design-system-0.1.0-beta.165.tgz`, '/@qijenchen/design-system/-/design-system-0.1.0-beta.165.tgz'],
    // 鏡像帶路徑前綴(Artifactory):npm 把官方那段路徑接在前綴後面(arborist #registryResolved「prepend registry path」)
    [`${official}react/-/react-19.0.0.tgz`, prefixed, `${prefixed}react/-/react-19.0.0.tgz`, '/react/-/react-19.0.0.tgz'],
    // 別家 registry:npm 不換(replace-registry-host 只認 registry.npmjs.org)→ 不在這個 registry 底下
    ['https://npm.pkg.github.com/x/-/x-1.0.0.tgz', mirror, 'https://npm.pkg.github.com/x/-/x-1.0.0.tgz', null],
    // 只准連官方那兩格:registry 就是官方,不換
    [`${official}react/-/react-19.0.0.tgz`, official, `${official}react/-/react-19.0.0.tgz`, '/react/-/react-19.0.0.tgz'],
    [`${mirror}react/-/react-19.0.0.tgz`, official, `${mirror}react/-/react-19.0.0.tgz`, null],
  ]
  for (const [resolved, registry, url, path] of table) assert.deepEqual({ ...registryDownloadPath(resolved, registry) }, { url, path }, `${resolved} @ ${registry}`)
})

test('④ 鎖檔記 registry.npmjs.org(產品 init 附的鎖檔):逐筆照樣要本格鏡像 200 GET;沒下載的照紅、計數分開列', () => {
  const registry = 'http://10.231.2.1:4873/'
  const lock = { packages: {
    '': { name: 'made-by-init' },
    'node_modules/react': { version: '19.0.0', resolved: `${CANONICAL_NPM_REGISTRY}react/-/react-19.0.0.tgz` },
    'node_modules/@qijenchen/design-system': { version: '0.1.0-beta.165', resolved: `${CANONICAL_NPM_REGISTRY}@qijenchen/design-system/-/design-system-0.1.0-beta.165.tgz` },
    'node_modules/@emnapi/core': { version: '1.9.2', resolved: `${CANONICAL_NPM_REGISTRY}@emnapi/core/-/core-1.9.2.tgz`, optional: true },
  } }
  const installed = { 'node_modules/react': {}, 'node_modules/@qijenchen/design-system': {} }
  const served = ['/react/-/react-19.0.0.tgz', '/@qijenchen/design-system/-/design-system-0.1.0-beta.165.tgz'].map((path) => ({ method: 'GET', status: 200, path }))
  const green = lockDownloadReport({ lock, registry, requests: served, installed })
  assert.deepEqual([green.checked, green.downloaded, green.replaced, green.outside, green.missing, green.optionalSkipped], [3, 2, 3, [], [], ['node_modules/@emnapi/core']])
  // 弄壞:改向之後鏡像沒有那個 200 GET → 照紅、指名(不是因為網址改向就放行)
  const notServed = lockDownloadReport({ lock, registry, requests: served.slice(1), installed })
  assert.deepEqual(notServed.missing, ['node_modules/react(/react/-/react-19.0.0.tgz)'])
  // 弄壞:只有 401 / 404 的請求不算下載
  const rejected = lockDownloadReport({ lock, registry, requests: served.map((record) => ({ ...record, status: 401 })), installed })
  assert.equal(rejected.missing.length, 2)
})

test('③ 候選在建出 repo 的判法:只放寬「產品、init 套件、建出的 repo 沒宣告它」一種;其餘不在鎖檔照紅', () => {
  const app = { name: '@qijenchen/app-examples', version: '0.3.3', required: true }
  const product = { kind: 'product', initPackage: app.name }
  const entry = { version: '0.3.3', integrity: 'sha512-x' }
  const table = [
    // [說明, 參數, 預期]
    ['產品 init 套件在鎖檔', { ...product, item: app, entry, manifest: {} }, 'locked'],
    ['產品 init 只複製檔案、建出的 repo 沒宣告它', { ...product, item: app, entry: undefined, manifest: { dependencies: { '@qijenchen/design-system': '0.1.0-beta.165' } } }, 'init-only'],
    ['產品宣告在 dependencies 卻不在鎖檔', { ...product, item: app, entry: undefined, manifest: { dependencies: { [app.name]: '0.3.3' } } }, 'missing'],
    ['產品宣告在 devDependencies 卻不在鎖檔', { ...product, item: app, entry: undefined, manifest: { devDependencies: { [app.name]: '0.3.3' } } }, 'missing'],
    ['產品宣告在 optionalDependencies 卻不在鎖檔', { ...product, item: app, entry: undefined, manifest: { optionalDependencies: { [app.name]: '0.3.3' } } }, 'missing'],
    ['產品宣告在 peerDependencies 卻不在鎖檔', { ...product, item: app, entry: undefined, manifest: { peerDependencies: { [app.name]: '0.3.3' } } }, 'missing'],
    ['產品裡 required 卻不是 init 套件', { ...product, item: { ...app, name: '@qijenchen/other' }, entry: undefined, manifest: {} }, 'missing'],
    ['設計系統的套件不在鎖檔(範本一定依賴它)', { kind: 'design-system', initPackage: '@qijenchen/design-system', item: { name: '@qijenchen/design-system', version: '0.1.0-beta.166', required: true }, entry: undefined, manifest: {} }, 'missing'],
    ['設計系統的 storybook-config 不在鎖檔', { kind: 'design-system', initPackage: '@qijenchen/design-system', item: { name: '@qijenchen/storybook-config', version: '0.1.0-beta.166', required: true }, entry: undefined, manifest: {} }, 'missing'],
    ['不是 required 也不在鎖檔', { ...product, item: { name: 'extra', version: '1.0.0', required: false }, entry: undefined, manifest: {} }, 'absent'],
  ]
  for (const [label, input, expected] of table) assert.equal(candidateLockRole(input), expected, label)
  // 讀不到 package.json 又要靠它判 → 儀器失效(不知道有沒有宣告,就不能說它本來就不依賴);在鎖檔裡的不需要它
  for (const bad of [null, undefined, [], 'x']) assert.throws(() => candidateLockRole({ ...product, item: app, entry: undefined, manifest: bad }), InstrumentFailure)
  assert.equal(candidateLockRole({ ...product, item: app, entry, manifest: null }), 'locked')
})

test('③ 發布後的 init-only 證據:npm exec 裝進 _npx 的那一份(版號相同才算)', () => {
  const lock = (version) => ({ packages: { '': {}, 'node_modules/@qijenchen/app-examples': { version, integrity: `sha512-${version}` } } })
  assert.deepEqual(npxInstalledEntry([lock('0.3.2'), lock('0.3.3')], { name: '@qijenchen/app-examples', version: '0.3.3' }), { version: '0.3.3', integrity: 'sha512-0.3.3' })
  assert.equal(npxInstalledEntry([lock('0.3.2')], { name: '@qijenchen/app-examples', version: '0.3.3' }), null)
  assert.equal(npxInstalledEntry([], { name: '@qijenchen/app-examples', version: '0.3.3' }), null)
  assert.equal(npxInstalledEntry(undefined, { name: '@qijenchen/app-examples', version: '0.3.3' }), null)
})

// 執行面 assertLockThroughRegistry 的夾具:建出的 repo(package.json、鎖檔、npm ci 寫的隱藏鎖檔)+ 假的一格(收 fail / note)+ 假鏡像紀錄
function lockFixture(t, { manifest, packages, installed = null, npx = [] }) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'ri-lock-')))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const repo = join(dir, 'repo')
  mkdirSync(join(repo, 'node_modules'), { recursive: true })
  writeFileSync(join(repo, 'package.json'), JSON.stringify(manifest))
  writeFileSync(join(repo, 'package-lock.json'), JSON.stringify({ lockfileVersion: 3, packages }))
  const hidden = Object.fromEntries(Object.entries(packages).filter(([key, entry]) => key && !(entry.optional && !(installed ?? []).includes(key))))
  writeFileSync(join(repo, 'node_modules', '.package-lock.json'), JSON.stringify({ lockfileVersion: 3, packages: hidden }))
  const npmCache = join(dir, 'npm-cache')
  npx.forEach((lock, index) => {
    mkdirSync(join(npmCache, '_npx', `hash${index}`), { recursive: true })
    writeFileSync(join(npmCache, '_npx', `hash${index}`, 'package-lock.json'), JSON.stringify(lock))
  })
  return { repo, npmCache }
}
const fakeCell = () => ({ label: 'fixture/fresh', failures: [], notes: [], fail(message) { this.failures.push(message) }, note(message) { this.notes.push(message) } })
const fakeMirror = (records) => ({ requests: () => records })
const get200 = (path, local = false) => ({ method: 'GET', status: 200, path, ...(local ? { local: true } : {}) })
const DEPENDENCIES = Array.from({ length: 60 }, (_, index) => `dep-${index}`)

/** 產品(app-examples 0.3.3 的形狀):init 只複製檔案,建出的 repo 依賴設計系統、不依賴 app-examples;鎖檔記 registry.npmjs.org。 */
function productShape(registry, { lockBase = CANONICAL_NPM_REGISTRY } = {}) {
  const ds = { version: '0.1.0-beta.165', resolved: `${lockBase}@qijenchen/design-system/-/design-system-0.1.0-beta.165.tgz`, integrity: 'sha512-ds165' }
  const packages = {
    '': { name: 'made-by-app-examples', dependencies: { '@qijenchen/design-system': '0.1.0-beta.165' } },
    'node_modules/@qijenchen/design-system': ds,
    ...Object.fromEntries(DEPENDENCIES.map((name) => [`node_modules/${name}`, { version: '1.0.0', resolved: `${lockBase}${name}/-/${name}-1.0.0.tgz`, integrity: `sha512-${name}` }])),
    'node_modules/@emnapi/core': { version: '1.9.2', resolved: `${lockBase}@emnapi/core/-/core-1.9.2.tgz`, optional: true },
  }
  const candidate = { name: '@qijenchen/app-examples', version: '0.3.3', integrity: 'sha512-app033', source: '候選的位元組', local: true, required: true }
  const records = [
    get200('/@qijenchen/app-examples/-/app-examples-0.3.3.tgz', true),
    get200('/@qijenchen/design-system/-/design-system-0.1.0-beta.165.tgz'),
    ...DEPENDENCIES.map((name) => get200(`/${name}/-/${name}-1.0.0.tgz`)),
  ]
  return {
    manifest: { name: 'made-by-app-examples', private: true, dependencies: { '@qijenchen/design-system': '0.1.0-beta.165' } },
    packages,
    records,
    ctx: { plan: { kind: 'product', init: { package: candidate.name } }, expected: [candidate] },
    options: { registry, label: 'fresh' },
  }
}

test('③ ④ 產品角色(init 只複製檔案、鎖檔記 registry.npmjs.org)經鏡像:綠;弄壞任一證據照紅、指名', (t) => {
  const registry = 'http://10.231.2.1:4873/'
  const run = (shape, { manifest = shape.manifest, packages = shape.packages, records = shape.records } = {}) => {
    const { repo } = lockFixture(t, { manifest, packages })
    const cell = fakeCell()
    assertLockThroughRegistry(cell, shape.ctx, repo, { ...shape.options, mirror: fakeMirror(records) })
    return cell
  }
  const shape = productShape(registry)
  const green = run(shape)
  assert.deepEqual(green.failures, [], '產品角色(app-examples 0.3.3 的形狀)應該綠')
  assert.ok(green.notes.some((note) => note.includes('只用來建 repo(npm exec)') && note.includes('候選由鏡像從本機送出 /@qijenchen/app-examples/-/app-examples-0.3.3.tgz')), green.notes.join('\n'))
  assert.ok(green.notes.some((note) => note.includes('61 筆經這個 registry 下載') && note.includes(`其中 62 筆鎖檔記 ${CANONICAL_NPM_REGISTRY}`)), green.notes.join('\n'))
  assert.ok(green.notes.some((note) => note.includes('候選與設計系統(0.1.0-beta.165)的 tarball 都經這個 registry')))
  // 弄壞 ④:一筆相依鏡像沒送過 → 紅、指名那一筆
  const missingDep = run(shape, { records: shape.records.filter((record) => record.path !== '/dep-7/-/dep-7-1.0.0.tgz') })
  assert.ok(missingDep.failures.some((failure) => failure.startsWith('④(fresh)鎖檔有 1 筆在本格鏡像紀錄裡沒有 200 下載') && failure.includes('node_modules/dep-7')), missingDep.failures.join('\n'))
  // 弄壞 ④:一筆來自別家 registry(npm 不會改向)→ 紅、指名
  const foreign = run(shape, { packages: { ...shape.packages, 'node_modules/dep-3': { version: '1.0.0', resolved: 'https://npm.pkg.github.com/dep-3/-/dep-3-1.0.0.tgz' } } })
  assert.ok(foreign.failures.some((failure) => failure.includes('實際下載網址不在') && failure.includes('npm.pkg.github.com/dep-3')), foreign.failures.join('\n'))
  // 弄壞 ③:鏡像沒有從本機送出候選(只從上游轉送、或根本沒送)→ 紅
  const notLocal = run(shape, { records: shape.records.map((record) => (record.local ? { ...record, local: undefined } : record)) })
  assert.ok(notLocal.failures.some((failure) => failure.includes('鏡像紀錄卻沒有從本機送出 /@qijenchen/app-examples/-/app-examples-0.3.3.tgz')), notLocal.failures.join('\n'))
  // 弄壞 ③:建出的 repo 宣告了 init 套件卻不在鎖檔 → 照紅(只放寬「沒宣告」那一種)
  const declared = run(shape, { manifest: { ...shape.manifest, devDependencies: { '@qijenchen/app-examples': '0.3.3' } } })
  assert.ok(declared.failures.includes('③(fresh)鎖檔沒有 node_modules/@qijenchen/app-examples'), declared.failures.join('\n'))
  // 弄壞 ③:設計系統的 tarball 沒經這個 registry → 紅
  const noDs = run(shape, { records: shape.records.filter((record) => !record.path.startsWith('/@qijenchen/design-system/')) })
  assert.ok(noDs.failures.some((failure) => failure.includes('鏡像紀錄沒有設計系統的 tarball /@qijenchen/design-system/-/design-system-0.1.0-beta.165.tgz')), noDs.failures.join('\n'))
  // 同一份產品鎖檔改成在鏡像後面新建(記鏡像網址):一樣綠 —— 兩種鎖檔都是經這個 registry
  const mirrorLock = productShape(registry, { lockBase: registry })
  const mirrorGreen = run(mirrorLock)
  assert.deepEqual(mirrorGreen.failures, [])
  assert.ok(mirrorGreen.notes.some((note) => note.includes('61 筆經這個 registry 下載') && !note.includes('鎖檔記')), mirrorGreen.notes.join('\n'))
})

test('③ 產品角色發布後(沒有鏡像紀錄):init 套件看 npm exec 裝進 _npx 的那一份;integrity 不符照紅、找不到 = 儀器失效', (t) => {
  const registry = CANONICAL_NPM_REGISTRY
  const shape = productShape(registry)
  shape.ctx.expected = [{ name: '@qijenchen/app-examples', version: '0.3.3', integrity: 'sha512-app033', source: 'npm 讀回的 integrity', required: true }]
  const npxLock = (integrity, resolved = `${CANONICAL_NPM_REGISTRY}@qijenchen/app-examples/-/app-examples-0.3.3.tgz`) => ({ packages: { '': {}, 'node_modules/@qijenchen/app-examples': { version: '0.3.3', resolved, integrity } } })
  const run = (npx) => {
    const { repo, npmCache } = lockFixture(t, { manifest: shape.manifest, packages: shape.packages, npx })
    const cell = fakeCell()
    assertLockThroughRegistry(cell, shape.ctx, repo, { ...shape.options, mirror: null, npmCache })
    return cell
  }
  const green = run([npxLock('sha512-app033')])
  assert.deepEqual(green.failures, [])
  assert.ok(green.notes.some((note) => note.includes('npm exec 裝進 _npx 的 @qijenchen/app-examples@0.3.3') && note.includes('integrity = npm 讀回的 integrity')), green.notes.join('\n'))
  const tampered = run([npxLock('sha512-other')])
  assert.ok(tampered.failures.some((failure) => failure.includes('integrity ≠ npm 讀回的 integrity')), tampered.failures.join('\n'))
  const elsewhere = run([npxLock('sha512-app033', 'https://npm.pkg.github.com/@qijenchen/app-examples/-/app-examples-0.3.3.tgz')])
  assert.ok(elsewhere.failures.some((failure) => failure.includes('不在 https://registry.npmjs.org/ 底下')), elsewhere.failures.join('\n'))
  assert.throws(() => run([]), (error) => error instanceof InstrumentFailure && error.message.includes('找不到 @qijenchen/app-examples@0.3.3'))
})

test('③ 設計系統角色(範本依賴 init 套件、鎖檔記鏡像網址):綠;設計系統套件不在鎖檔照紅,不因為沒宣告就放行', (t) => {
  const registry = 'http://10.231.2.1:4873/'
  const candidates = ['@qijenchen/design-system', '@qijenchen/storybook-config'].map((name) => ({ name, version: '0.1.0-beta.166', integrity: `sha512-${name}`, source: '候選的位元組', local: true, required: true }))
  const fileOf = (name) => `/${name}/-/${name.split('/').at(-1)}-0.1.0-beta.166.tgz`
  const packages = {
    '': { name: 'made-by-ds-init' },
    ...Object.fromEntries(candidates.map((item) => [`node_modules/${item.name}`, { version: item.version, resolved: `${registry}${fileOf(item.name).slice(1)}`, integrity: item.integrity }])),
    ...Object.fromEntries(DEPENDENCIES.map((name) => [`node_modules/${name}`, { version: '1.0.0', resolved: `${registry}${name}/-/${name}-1.0.0.tgz` }])),
  }
  const records = [...candidates.map((item) => get200(fileOf(item.name), true)), ...DEPENDENCIES.map((name) => get200(`/${name}/-/${name}-1.0.0.tgz`))]
  const ctx = { plan: { kind: 'design-system', init: { package: '@qijenchen/design-system' } }, expected: candidates }
  const run = (lockPackages, manifest = { name: 'made-by-ds-init', dependencies: { '@qijenchen/design-system': '0.1.0-beta.166' } }) => {
    const { repo } = lockFixture(t, { manifest, packages: lockPackages })
    const cell = fakeCell()
    assertLockThroughRegistry(cell, ctx, repo, { registry, label: 'fresh', mirror: fakeMirror(records) })
    return cell
  }
  const green = run(packages)
  assert.deepEqual(green.failures, [])
  const withoutDs = Object.fromEntries(Object.entries(packages).filter(([key]) => key !== 'node_modules/@qijenchen/design-system'))
  const red = run(withoutDs, { name: 'made-by-ds-init' })
  assert.ok(red.failures.includes('③(fresh)鎖檔沒有 node_modules/@qijenchen/design-system'), red.failures.join('\n'))
})

test("前進:重打的模擬版不得留在受測專案的 npm 快取(npm pack 會寫進它用的快取;真 npm 兩面對照)", () => {
  const dir = mkdtempSync(join(tmpdir(), "advance-pack-cache-"))
  try {
    const source = join(dir, "pkg")
    mkdirSync(source, { recursive: true })
    writeFileSync(join(source, "package.json"), `${JSON.stringify({ name: "advance-pack-probe", version: "1.0.1" })}\n`)
    writeFileSync(join(source, "index.js"), "export {}\n")
    const exists = (path) => { try { readFileSync(path); return true } catch { return false } }
    const pack = (cache, out) => {
      mkdirSync(out, { recursive: true })
      const result = spawnSync("npm", ["pack", source, "--pack-destination", out, "--json", "--ignore-scripts"], { encoding: "utf8", env: { ...process.env, npm_config_cache: cache, npm_config_update_notifier: "false" } })
      assert.equal(result.status, 0, `npm pack 失敗:${result.stderr}`)
      return JSON.parse(result.stdout)[0].integrity
    }
    const consumerCache = join(dir, "consumer-cache")
    // 修前的做法(重打用受測專案的快取):內容寫進受測專案的快取 → 升級讀快取、鏡像收不到 tarball
    const before = pack(consumerCache, join(dir, "out-before"))
    assert.equal(npmCacheHoldsIntegrity(consumerCache, before, { exists }), true, "對照組:npm pack 用受測專案的快取時,快取裡要找得到那份內容(找不到 = 量具算錯路徑)")
    // 修後(registry-install-runner.mjs packSimulatedNext 用 advance/pack-cache):受測專案的快取沒有
    writeFileSync(join(source, "package.json"), `${JSON.stringify({ name: "advance-pack-probe", version: "1.0.2" })}\n`)
    const after = pack(join(dir, "pack-cache"), join(dir, "out-after"))
    assert.notEqual(after, before)
    assert.equal(npmCacheHoldsIntegrity(consumerCache, after, { exists }), false)
    assert.equal(npmCacheHoldsIntegrity(join(dir, "pack-cache"), after, { exists }), true)
    // 判不出 → null(呼叫端當成停下,不當成沒有)
    assert.equal(npmCacheHoldsIntegrity(consumerCache, "sha1-abc", { exists }), null)
    assert.equal(npmCacheHoldsIntegrity("", after, { exists }), null)
    assert.equal(npmCacheHoldsIntegrity(consumerCache, after, {}), null)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("升級回合的 base 先修產品自己的 critical(0.1.0-beta.168:上一版範本釘 vite 6.4.5,事後公布 GHSA-p4f5-76q4-ffq7):只修直接相依、不跨大版,其餘照舊交 CI 判", () => {
  // vite 那一則照本機實跑的形狀(package.json 只有 devDependencies.vite = "6.4.5",npm audit --json --package-lock-only)
  const vite = { name: "vite", severity: "critical", isDirect: true, via: [{ source: 1, url: "https://github.com/advisories/GHSA-p4f5-76q4-ffq7", severity: "critical", range: ">=4.0.0 <6.4.6" }], effects: [], range: "4.0.0 - 6.4.5", nodes: ["node_modules/vite"], fixAvailable: { name: "vite", version: "6.4.6", isSemVerMajor: false } }
  const report = (vulnerabilities) => ({ auditReportVersion: 2, vulnerabilities, metadata: { vulnerabilities: {} } })
  const manifest = { "": { dependencies: { "@qijenchen/design-system": "0.1.0-beta.167", react: "^19.0.0", left: "1.0.0" }, devDependencies: { vite: "6.4.5", npm: "11.21.3", tsx: "^4.0.0", "npm-runtime-tar-patch": `npm:tar@${NPM_RUNTIME_SECONDARY_OVERLAY_VERSION}`, big: "1.0.0" } } }
  assert.deepEqual(ownCriticalRemediations(report({ vite }), manifest), { fixes: [{ name: "vite", version: "6.4.6", targets: [{ location: "", dev: true }] }], left: [] })
  // 上一版範本是 workspace(本機實跑 0.1.0-beta.167:根目錄與 apps/template 都釘 vite 6.4.5):每個宣告處都要升,只升根目錄會留下 apps/template/node_modules/vite 6.4.5
  const workspace = { ...manifest, "apps/template": { devDependencies: { vite: "6.4.5" } } }
  assert.deepEqual(ownCriticalRemediations(report({ vite: { ...vite, nodes: ["apps/template/node_modules/vite", "node_modules/vite"] } }), workspace).fixes,
    [{ name: "vite", version: "6.4.6", targets: [{ location: "", dev: true }, { location: "apps/template", dev: true }] }])
  // 節點落在沒宣告它的 workspace = 不是這幾個宣告處管得到的,不代修
  assert.match(ownCriticalRemediations(report({ vite: { ...vite, nodes: ["apps/other/node_modules/vite", "node_modules/vite"] } }), workspace).left[0].reason, /節點不只宣告它的位置/)
  // workspace 寫的不是一般版號範圍也不代修(點名是哪個位置)
  assert.match(ownCriticalRemediations(report({ vite }), { ...manifest, "apps/template": { devDependencies: { vite: "workspace:*" } } }).left[0].reason, /apps\/template 的 package.json 寫的不是一般版號範圍/)
  // 一般相依(不是 dev)也修,記 dev: false;修法在宣告範圍內(fixAvailable true)→ version null(用 npm update)
  const reactFix = { ...vite, name: "react", nodes: ["node_modules/react"], fixAvailable: true }
  assert.deepEqual(ownCriticalRemediations(report({ react: reactFix }), manifest).fixes, [{ name: "react", version: null, targets: [{ location: "", dev: false }] }])
  // 不修、列原因:經由別的套件帶進來 / 設計系統的套件 / 治理認證的 npm / 別名 / 跨大版 / 沒修法 / 節點不只自己
  const cases = {
    transitive: [{ ...vite, name: "transitive", isDirect: false, nodes: ["node_modules/transitive"] }, /不是產品自己的相依帶進來的/],
    "@qijenchen/design-system": [{ ...vite, name: "@qijenchen/design-system", nodes: ["node_modules/@qijenchen/design-system"], fixAvailable: { name: "@qijenchen/design-system", version: "0.1.0-beta.168", isSemVerMajor: false } }, /只隨升級交易換/],
    npm: [{ ...vite, name: "npm", nodes: ["node_modules/npm"], fixAvailable: { name: "npm", version: "11.21.4", isSemVerMajor: false } }, /只隨升級交易換/],
    "npm-runtime-tar-patch": [{ ...vite, name: "npm-runtime-tar-patch", nodes: ["node_modules/npm-runtime-tar-patch"], fixAvailable: { name: "npm-runtime-tar-patch", version: "7.5.25", isSemVerMajor: false } }, /不是一般版號範圍/],
    big: [{ ...vite, name: "big", nodes: ["node_modules/big"], fixAvailable: { name: "big", version: "2.0.0", isSemVerMajor: true } }, /要跨大版/],
    tsx: [{ ...vite, name: "tsx", nodes: ["node_modules/tsx"], fixAvailable: false }, /npm 沒給這個套件自己的修法/],
    left: [{ ...vite, name: "left", nodes: ["node_modules/left", "node_modules/x/node_modules/left"], fixAvailable: { name: "left", version: "1.0.1", isSemVerMajor: false } }, /節點不只宣告它的位置/],
  }
  for (const [name, [finding, reason]] of Object.entries(cases)) {
    const result = ownCriticalRemediations(report({ [name]: finding }), manifest)
    assert.deepEqual(result.fixes, [], name)
    assert.equal(result.left.length, 1, name)
    assert.match(result.left[0].reason, reason, name)
  }
  assert.ok(UPGRADE_BASE_NOT_REMEDIATED.includes("npm") && UPGRADE_BASE_NOT_REMEDIATED.includes("@qijenchen/storybook-config"))
  // BL-618 (b):產品角色時,這次驗的候選套件自己被點名、npm 給的修法就是候選版 → 不代修(先升 = 升級回合空轉);不帶候選名單時會修(對照組)
  const candidate = { ...vite, name: "left", nodes: ["node_modules/left"], fixAvailable: { name: "left", version: "1.0.1", isSemVerMajor: false } }
  assert.equal(ownCriticalRemediations(report({ left: candidate }), manifest).fixes.length, 1)
  assert.match(ownCriticalRemediations(report({ left: candidate }), manifest, { candidates: ["left"] }).left[0].reason, /這次驗的候選套件/)
  // BL-618 (a):間接套件。產品的 vite 帶進 esbuild(樹上的位置照 package-lock.json 往下走)→ 修法在宣告範圍內就照 npm update 修;
  // 只由設計系統帶進來的不修;修法要動產品自己的直接相依 → 點名是哪一個;跨大版照樣不修、寫明要產品自己改
  const lock = { packages: {
    "": {}, "node_modules/vite": { version: "6.4.6", dependencies: { esbuild: "^0.25.0" } }, "node_modules/esbuild": { version: "0.25.0" },
    "node_modules/@qijenchen/design-system": { version: "0.1.0-beta.167", dependencies: { "ds-only": "^1.0.0", esbuild: "^0.25.0" } }, "node_modules/ds-only": { version: "1.0.0" },
    "apps/web": {}, "node_modules/web": { resolved: "apps/web", link: true }, "apps/web/node_modules/chart": { version: "1.0.0", dependencies: { deep: "^1.0.0" } }, "apps/web/node_modules/deep": { version: "1.0.0" },
  } }
  const app = { ...manifest, "apps/web": { dependencies: { chart: "1.0.0" } } }
  const indirect = (name, node, fixAvailable) => ({ [name]: { ...vite, name, isDirect: false, nodes: [node], fixAvailable } })
  assert.deepEqual(ownCriticalRemediations(report(indirect("esbuild", "node_modules/esbuild", true)), app, { lock }), { fixes: [{ name: "esbuild", version: null, targets: [{ location: "", dev: false }] }], left: [] })
  assert.equal(ownCriticalRemediations(report(indirect("deep", "apps/web/node_modules/deep", true)), app, { lock }).fixes.length, 1, "workspace 自己那層的節點也算產品的")
  assert.match(ownCriticalRemediations(report(indirect("ds-only", "node_modules/ds-only", true)), app, { lock }).left[0].reason, /經由設計系統或候選套件/)
  assert.match(ownCriticalRemediations(report(indirect("esbuild", "node_modules/esbuild", { name: "vite", version: "6.4.7", isSemVerMajor: false })), app, { lock }).left[0].reason, /直接相依 vite 的修法一起修\(6\.4\.7\)/)
  assert.match(ownCriticalRemediations(report(indirect("esbuild", "node_modules/esbuild", { name: "vite", version: "7.0.0", isSemVerMajor: true })), app, { lock }).left[0].reason, /vite.*跨大版,產品得自己改程式/)
  assert.match(ownCriticalRemediations(report(indirect("esbuild", "node_modules/esbuild", false)), app, { lock }).left[0].reason, /npm 沒給在宣告範圍內的修法/)
  // high / moderate 不在這裡處理(照舊交 setup 的政策判)
  assert.deepEqual(ownCriticalRemediations(report({ vite: { ...vite, severity: "high" } }), manifest), { fixes: [], left: [] })
  // 報告不是 v2(例:advisory 端點掛掉回錯誤物件)= 儀器失效,不當成「沒有要修的」
  assert.throws(() => ownCriticalRemediations({ message: "503 Service Unavailable" }, manifest), InstrumentFailure)

  // fixes → npm 指令:同一個套件的宣告處同一條;dev / 一般相依、只給範圍內更新的各自一條;options 插在套件名前
  const at0 = (location, dev = true) => ({ location, dev })
  assert.deepEqual(remediationCommands([{ name: "vite", version: "6.4.6", targets: [at0("apps/web"), at0("")] }], { options: ["--no-audit"] }),
    [["npm", "install", "--save-exact", "--save-dev", "--workspace=apps/web", "--include-workspace-root", "--no-audit", "vite@6.4.6"]])
  assert.deepEqual(remediationCommands([{ name: "vite", version: "6.4.6", targets: [at0("")] }, { name: "ws", version: "8.1.0", targets: [at0("", false)] }, { name: "esbuild", version: null, targets: [at0("", false)] }]),
    [["npm", "install", "--save-exact", "--save-dev", "vite@6.4.6"], ["npm", "install", "--save-exact", "ws@8.1.0"], ["npm", "update", "esbuild"]])
  assert.deepEqual(remediationCommands([]), [])

  // 呼叫端真的消費它,而且排在升級之前:base 建完、鎖檔檢查過 → 先修 → 才升級(設計系統的升級交易 / 產品的更新指令)
  const runner = readFileSync(join(ROOT, "scripts/lib/registry-install-runner.mjs"), "utf8")
  const round = runner.slice(runner.indexOf("async function upgradeRound("), runner.indexOf("/** 在消費端跑升級交易本身"))
  const at = (needle) => { const index = round.indexOf(needle); assert.ok(index > 0, `upgradeRound 沒有 ${needle}`); return index }
  assert.ok(at("if (!remediateBaseOwnCritical(cell, envs, state, base, ctx)) return") < at("if (!designSystem) {"))
  assert.ok(at("const base = buildRepo(") < at("remediateBaseOwnCritical("))
  const remediate = runner.slice(runner.indexOf("function remediateBaseOwnCritical("), runner.indexOf("async function upgradeRound("))
  for (const call of ["ownCriticalRemediations(before, manifests, { candidates: ctx.expected.map((item) => item.name), lock })", "remediationCommands(fixes, { options: common })", "base.sha = sha", "還是 critical"]) assert.ok(remediate.includes(call), `remediateBaseOwnCritical 沒有 ${call}`)
})

// 單步逾時:沒量到,不是產品的判定
const withTimeoutCell = async (work) => {
  const scratch = mkdtempSync(join(tmpdir(), 'registry-install-timeout-'))
  try { await work(new Cell({ mode: modeById('http-closed'), round: 'fresh', scratch }), scratch) } finally { rmSync(scratch, { recursive: true, force: true }) }
}
const timeoutStep = (cell, cwd, code, timeoutMs) => cell.consumer('步驟', [process.execPath, '-e', code], { cwd, env: { PATH: process.env.PATH }, timeoutMs })

test('單步逾時是儀器失效,不是產品紅,也不會放行', () => withTimeoutCell(async (cell, cwd) => {
  await assert.rejects(judgeCell(cell, [cell], () => timeoutStep(cell, cwd, 'setInterval(() => {}, 1000)', 300)),
    (error) => error instanceof InstrumentFailure && /超過單步上限 0\.3 秒/.test(error.message))
  assert.deepEqual(cell.failures, [])
}))

test('真的失敗、被訊號結束,都照舊是產品紅,不會被歸成逾時', () => withTimeoutCell(async (cell, cwd) => {
  for (const code of ['process.exit(1)', 'process.kill(process.pid, "SIGTERM")', 'console.error("ETIMEDOUT"); process.exit(1)'])
    assert.equal(cell.requireSuccess(timeoutStep(cell, cwd, code, 60_000), '步驟'), false)
  assert.equal(cell.failures.length, 3)
}))

test('步驟自己結束了、留下的背景程序占住輸出到上限:訊息寫出它的結束碼', () => withTimeoutCell(async (cell, cwd) => {
  const code = 'require("node:child_process").spawn("sleep", ["2"], { stdio: "inherit" }).unref(); process.exit(1)'
  assert.throws(() => timeoutStep(cell, cwd, code, 700), (error) => error instanceof InstrumentFailure && /結束碼 1 結束/.test(error.message))
}))

// 斷網那一格的步驟都走命名空間:換成假的 sudo,不用 root 也走得到同一段
test('走命名空間的步驟逾時,一樣是儀器失效', () => withTimeoutCell(async (cell, cwd) => {
  writeFileSync(join(cwd, 'sudo'), '#!/bin/sh\nexec sleep 30\n', { mode: 0o755 })
  cell.plan = { name: 'ri-timeout-test' }
  const path = process.env.PATH
  process.env.PATH = `${cwd}:${path}`
  try { assert.throws(() => timeoutStep(cell, cwd, '', 300), InstrumentFailure) } finally { process.env.PATH = path }
}))

test('別格先有真的失敗、這一格才逾時:仍判產品紅;主迴圈每一格都經過 judgeCell', () => withTimeoutCell(async (cell, cwd) => {
  await judgeCell(cell, [{ failures: ['別格的失敗'] }, cell], () => timeoutStep(cell, cwd, 'setInterval(() => {}, 1000)', 300))
  assert.equal(cell.failures.length, 1)
  const runner = readFileSync(join(ROOT, 'scripts/lib/registry-install-runner.mjs'), 'utf8')
  assert.deepEqual(runner.match(/.*\brunCell\(cell, ctx\).*/g)?.filter((line) => !line.includes('function ')).map((line) => line.trim()), ['await judgeCell(cell, cells, () => runCell(cell, ctx))'])
}))

test('先有真的失敗、後來才逾時:仍判產品紅,兩件都列出來', () => withTimeoutCell(async (cell, cwd) => {
  await judgeCell(cell, [cell], () => {
    cell.requireSuccess(timeoutStep(cell, cwd, 'process.exit(1)', 60_000), '前一步')
    timeoutStep(cell, cwd, 'setInterval(() => {}, 1000)', 300)
  })
  assert.equal(cell.failures.length, 2)
  assert.match(cell.failures[1], /沒量到/)
}))
