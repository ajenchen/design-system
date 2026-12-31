#!/usr/bin/env node

import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import {
  chmodSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import Ajv2020 from 'ajv/dist/2020.js'
import {
  PRODUCT_TEMPLATE_SCAFFOLD_LOCK_JSON_SCHEMA,
  PRODUCT_TEMPLATE_GENERATED_ENTRIES,
  PRODUCT_TEMPLATE_PACKAGE_LOCK_GENERATOR,
  PRODUCT_TEMPLATE_PACKAGE_LOCK_NPM_COMMAND,
  PRODUCT_TEMPLATE_PACKAGE_LOCK_NPM_VERSION,
  assertProductTemplateScaffoldLockSchemaMirror,
  buildProductTemplateScaffoldLock,
  productTemplatePackageLockNpmArgs,
  validateProductTemplateScaffoldLock,
  verifyProductTemplateScaffold,
} from '../product-template-scaffold-lock.mjs'
import { buildMirrorQuietly, productTemplateDependencyLockText } from '../generators/build-product-template-payload.mjs'
import { generateProductTemplatePackageLock, assertProductTemplateLockPinsVersion } from '../tools/generate-product-template-package-lock.mjs'
import {
  assertRuntimeDependencyClosureDirectory,
  assertRuntimeDependencyClosureEntries,
  relativeRuntimeImports,
} from '../lib/runtime-dependency-closure.mjs'
import { publishedCompatibilitySourcePaths } from '../lib/published-template-provider-surfaces.mjs'
import {
  NPM_RUNTIME_CERTIFIED_NPM_VERSIONS,
  NPM_RUNTIME_CONSUMER_CONTRACT_NPM_VERSION,
  NPM_RUNTIME_OVERLAY_VERSION,
  NPM_RUNTIME_SECONDARY_OVERLAY_VERSION,
} from '../lib/verified-exact-npm-runtime.mjs'

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const NESTED_QUANTIFIER_CONTROL = 'scripts/test-fixtures/transitive-execution/nested-quantifier-control.mjs'

const version = '1.2.3-beta.4'
const sri = value => `sha512-${createHash('sha512').update(value).digest('base64')}`
const temporary = []
const fixture = () => {
  const root = mkdtempSync(join(tmpdir(), 'product-template-scaffold-'))
  temporary.push(root)
  const write = (path, body, mode = 0o644) => {
    const absolute = join(root, path)
    mkdirSync(dirname(absolute), { recursive: true })
    writeFileSync(absolute, body)
    chmodSync(absolute, mode)
  }
  write('package.json', `${JSON.stringify({
    name: 'ds-product-template', version: '0.0.0', workspaces: ['apps/*'],
    dependencies: { '@qijenchen/design-system': version, '@qijenchen/storybook-config': version },
    devDependencies: { typescript: '5.9.3' }, engines: { node: '>=22' },
  }, null, 2)}\n`)
  write('apps/template/package.json', `${JSON.stringify({
    name: '@product/template', version: '0.0.0',
    dependencies: { '@qijenchen/design-system': version },
  }, null, 2)}\n`)
  write('apps/template/src/main.ts', 'export {}\n')
  write('scripts/create-app.mjs', '#!/usr/bin/env node\n', 0o755)
  return { root, write }
}

test.after(() => {
  for (const root of temporary) rmSync(root, { recursive: true, force: true })
})

test('schema mirror and deterministic byte-sorted full static inventory are closed', () => {
  assert.equal(assertProductTemplateScaffoldLockSchemaMirror(), true)
  const { root, write } = fixture()
  write('docs/\uE000.md', 'bmp\n')
  write('docs/\u{10000}.md', 'non-bmp\n')
  const first = buildProductTemplateScaffoldLock({ root, releaseVersion: version })
  const second = buildProductTemplateScaffoldLock({ root, releaseVersion: version })
  assert.deepEqual(first, second)
  assert.equal(first.publishedPathCount, first.entries.length + 1)
  assert.deepEqual(first.entries.map(item => item.path), [
    'apps/template/package.json',
    'apps/template/src/main.ts',
    'docs/\uE000.md',
    'docs/\u{10000}.md',
    'package.json',
    'scripts/create-app.mjs',
  ])
  assert.equal(first.entries.find(item => item.path === 'scripts/create-app.mjs').mode, '755')
  const ajv = new Ajv2020({ allErrors: true, strict: true })
  assert.equal(ajv.validate(PRODUCT_TEMPLATE_SCAFFOLD_LOCK_JSON_SCHEMA, first), true, JSON.stringify(ajv.errors))
})

test('generated lock must pin the exact released version(registry propagation fail-closed)', async () => {
  // 2026-08-05 anchor:beta.112 / beta.113 兩次實證 —— npm 傳播未完成時 `--package-lock-only`
  // 靜默解析到前一版,mirror 仍開 PR,直到 consumer `npm ci` 才炸。
  const { mkdtempSync, writeFileSync: write } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const dir = mkdtempSync(join(tmpdir(), 'lock-pin-'))
  const lockFor = version => JSON.stringify({
    name: 'product-template',
    packages: {
      '': { name: 'product-template' },
      'node_modules/@qijenchen/design-system': { version },
      'node_modules/@qijenchen/storybook-config': { version },
    },
  })

  write(join(dir, 'package-lock.json'), lockFor('0.1.0-beta.113'))
  const ok = assertProductTemplateLockPinsVersion({ prefix: dir, expectedVersion: '0.1.0-beta.113' })
  assert.equal(ok.packages['@qijenchen/design-system'], '0.1.0-beta.113')

  // stale lock(傳播延遲)必 fail-closed
  write(join(dir, 'package-lock.json'), lockFor('0.1.0-beta.112'))
  assert.throws(
    () => assertProductTemplateLockPinsVersion({ prefix: dir, expectedVersion: '0.1.0-beta.113' }),
    /pins @qijenchen\/design-system@0\.1\.0-beta\.112, expected 0\.1\.0-beta\.113/,
  )

  // 套件缺席 / 版本格式錯亦 fail-closed
  write(join(dir, 'package-lock.json'), JSON.stringify({ packages: { '': {} } }))
  assert.throws(() => assertProductTemplateLockPinsVersion({ prefix: dir, expectedVersion: '0.1.0-beta.113' }), /missing @qijenchen/)
  assert.throws(() => assertProductTemplateLockPinsVersion({ prefix: dir, expectedVersion: 'latest' }), /expected exact version is invalid/)
})

test('lock declaration and executable package-lock generator share one exact npm argv authority', async () => {
  const prefix = '/tmp/reviewed-product-template'
  const observed = []
  const result = await generateProductTemplatePackageLock({
    prefix,
    seedLock: false,
    npmRunner: async ({ args, npmVersion }) => {
      observed.push([...args])
      return { status: 'passed', npm: npmVersion }
    },
  })
  assert.deepEqual(observed, [[
    PRODUCT_TEMPLATE_PACKAGE_LOCK_NPM_COMMAND[0],
    '--prefix',
    prefix,
    ...PRODUCT_TEMPLATE_PACKAGE_LOCK_NPM_COMMAND.slice(1),
  ]])
  assert.deepEqual(result.args, productTemplatePackageLockNpmArgs(prefix))
  assert.equal(result.generator, PRODUCT_TEMPLATE_PACKAGE_LOCK_GENERATOR)
  assert.equal(PRODUCT_TEMPLATE_GENERATED_ENTRIES[0].generator, PRODUCT_TEMPLATE_PACKAGE_LOCK_GENERATOR)
  await assert.rejects(
    generateProductTemplatePackageLock({ prefix, seedLock: false, npmRunner: async () => ({ status: 'failed' }) }),
    /did not report success/,
  )
})

// BL-592:GitHub 範本 repo 與 npm 入口從同一份相依鎖開始 —— npm 跑之前,鏡像裡的 package-lock.json 必須逐位元等於套件附的那一份。
test('BL-592: the mirror lock starts from the dependency lock shipped to qijenchen-ds-init', async () => {
  const work = mkdtempSync(join(tmpdir(), 'template-dependency-lock-'))
  try {
    const mirrorRoot = join(work, 'mirror')
    buildMirrorQuietly(mirrorRoot)
    let seeded = null
    await generateProductTemplatePackageLock({
      prefix: mirrorRoot,
      npmRunner: async ({ npmVersion }) => { seeded = readFileSync(join(mirrorRoot, 'package-lock.json'), 'utf8'); return { status: 'passed', npm: npmVersion } },
    })
    const payload = JSON.parse(readFileSync(join(REPO_ROOT, 'packages/design-system/product-template/manifest.json'), 'utf8'))
    const shipped = payload.files.find((file) => file.path === 'package-lock.json')
    assert.equal(seeded, readFileSync(join(REPO_ROOT, 'packages/design-system/product-template/blobs', `${shipped.sha256}.blob`), 'utf8'))
    const { packages } = JSON.parse(seeded)
    assert.ok(Object.keys(packages).length > 300 && !Object.keys(packages).some((path) => path.includes('node_modules/@qijenchen/')), '完整相依樹,只缺設計系統自己的套件')

    // 對照組:相依宣告變了鎖沒重解、或鎖裡混進設計系統自己的一筆 → 產生就紅並說怎麼重解
    const source = JSON.parse(readFileSync(join(REPO_ROOT, 'scripts/data/product-template-dependency-lock.json'), 'utf8'))
    assert.equal(productTemplateDependencyLockText({ mirrorRoot, source }), seeded)
    const drifted = structuredClone(source)
    drifted.inputs['@qijenchen/design-system'].dependencies.clsx = '^0.0.1'
    assert.throws(() => productTemplateDependencyLockText({ mirrorRoot, source: drifted }), /PAYLOAD-LOCK-001:@qijenchen\/design-system .*--refresh-dependency-lock/)
    const internal = structuredClone(source)
    internal.lock.packages['node_modules/@qijenchen/design-system/node_modules/clsx'] = { version: '1.0.0' }
    assert.throws(() => productTemplateDependencyLockText({ mirrorRoot, source: internal }), /PAYLOAD-LOCK-002/)
    // 升版不必重解:根宣告跟著範本的版號走
    const app = JSON.parse(readFileSync(join(mirrorRoot, 'package.json'), 'utf8'))
    app.dependencies['@qijenchen/design-system'] = '9.9.9'
    writeFileSync(join(mirrorRoot, 'package.json'), JSON.stringify(app))
    assert.equal(JSON.parse(productTemplateDependencyLockText({ mirrorRoot, source })).packages[''].dependencies['@qijenchen/design-system'], '9.9.9')
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
})

// BL-582 規格核對必修 1(0.1.0-beta.167):產生器字串寫的 npm 與實際產鎖檔的 npm 是同一個值(M37)。
// 字串 = 消費端契約那一版(167 是 11.19.0、與 DS 自己的治理版不同;168 起兩者同為 11.21.3);產鎖檔時把這一版交給 runner,
// runner 實測回報的版本不同就紅。
test('BL-582: the scaffold lock names the npm that actually produces package-lock.json — the consumer contract', async () => {
  assert.equal(PRODUCT_TEMPLATE_PACKAGE_LOCK_NPM_VERSION, NPM_RUNTIME_CONSUMER_CONTRACT_NPM_VERSION)
  assert.equal(PRODUCT_TEMPLATE_PACKAGE_LOCK_GENERATOR, `npm@${NPM_RUNTIME_CONSUMER_CONTRACT_NPM_VERSION} ${PRODUCT_TEMPLATE_PACKAGE_LOCK_NPM_COMMAND.join(' ')}`)
  const prefix = '/tmp/reviewed-product-template'
  const asked = []
  const result = await generateProductTemplatePackageLock({
    prefix,
    seedLock: false,
    npmRunner: async ({ npmVersion }) => { asked.push(npmVersion); return { status: 'passed', npm: npmVersion } },
  })
  assert.deepEqual(asked, [PRODUCT_TEMPLATE_PACKAGE_LOCK_NPM_VERSION], 'the runner is told to run the declared npm')
  assert.equal(result.result.npm, PRODUCT_TEMPLATE_PACKAGE_LOCK_NPM_VERSION)
  // 對照組:runner 實際跑的是另一版 npm(167 第一版的做法 = 治理版替宣告 11.19.0 的範本產)→ 字串與做法不一致,紅。
  await assert.rejects(
    generateProductTemplatePackageLock({ prefix, seedLock: false, npmRunner: async () => ({ status: 'passed', npm: '11.19.0' }) }),
    /was produced by npm 11\.19\.0, not the npm the scaffold lock declares/,
  )
  await assert.rejects(
    generateProductTemplatePackageLock({ prefix, seedLock: false, npmRunner: async () => ({ status: 'passed' }) }),
    /was produced by npm undefined/,
  )
})

// 驗證收整份認證清單(其餘欄位照舊逐字);清單外(含 BL-591 拿掉的 11.19.0)一律擋。
test('BL-582: scaffold lock validation accepts the generator of every certified npm and nothing else', () => {
  const { root } = fixture()
  const lock = buildProductTemplateScaffoldLock({ root, releaseVersion: version })
  assert.equal(lock.generatedEntries[0].generator, PRODUCT_TEMPLATE_PACKAGE_LOCK_GENERATOR)
  const withNpm = (npmVersion) => {
    const value = structuredClone(lock)
    value.generatedEntries[0].generator = `npm@${npmVersion} ${PRODUCT_TEMPLATE_PACKAGE_LOCK_NPM_COMMAND.join(' ')}`
    return value
  }
  for (const npmVersion of NPM_RUNTIME_CERTIFIED_NPM_VERSIONS) {
    assert.equal(validateProductTemplateScaffoldLock(withNpm(npmVersion)).generatedEntries[0].generator.split(' ')[0], `npm@${npmVersion}`)
  }
  for (const npmVersion of ['11.20.0', '12.2.3', '11.19.0', '11.21.3 ']) {
    assert.throws(() => validateProductTemplateScaffoldLock(withNpm(npmVersion)), /SCAFFOLD-LOCK-003/, `uncertified npm ${JSON.stringify(npmVersion)} must stay closed`)
  }
  const flags = structuredClone(lock)
  flags.generatedEntries[0].generator = `${flags.generatedEntries[0].generator} --foreground-scripts`
  assert.throws(() => validateProductTemplateScaffoldLock(flags), /SCAFFOLD-LOCK-003/, 'the npm argv stays exact')
  const mode = structuredClone(lock)
  mode.generatedEntries[0].mode = '755'
  assert.throws(() => validateProductTemplateScaffoldLock(mode), /SCAFFOLD-LOCK-003/, 'the generated mode stays exact')
})

test('source and published phases close exact path, bytes and mode inventories', () => {
  const { root, write } = fixture()
  const lock = buildProductTemplateScaffoldLock({ root, releaseVersion: version })
  assert.equal(verifyProductTemplateScaffold({ root, lock, phase: 'source' }).entries.length, lock.entries.length)

  write('package-lock.json', `${JSON.stringify({
    name: 'ds-product-template', version: '0.0.0', lockfileVersion: 3, requires: true,
    packages: {
      '': {
        name: 'ds-product-template', version: '0.0.0', workspaces: ['apps/*'],
        dependencies: { '@qijenchen/design-system': version, '@qijenchen/storybook-config': version },
        devDependencies: { typescript: '5.9.3' }, engines: { node: '>=22' },
      },
      'apps/template': {
        name: '@product/template', version: '0.0.0',
        dependencies: { '@qijenchen/design-system': version },
      },
      'node_modules/@qijenchen/design-system': { version, resolved: `https://registry.npmjs.org/@qijenchen/design-system/-/design-system-${version}.tgz`, integrity: sri('design-system') },
      'node_modules/@qijenchen/storybook-config': { version, resolved: `https://registry.npmjs.org/@qijenchen/storybook-config/-/storybook-config-${version}.tgz`, integrity: sri('storybook-config') },
    },
  }, null, 2)}\n`)
  const releaseBom = {
    releaseVersion: version,
    packages: [
      { name: '@qijenchen/design-system', version, integrity: sri('design-system') },
      { name: '@qijenchen/storybook-config', version, integrity: sri('storybook-config') },
    ],
  }
  assert.equal(verifyProductTemplateScaffold({ root, lock, phase: 'published', releaseBom }).entries.length, lock.publishedPathCount)
  assert.throws(() => verifyProductTemplateScaffold({ root, lock, phase: 'source' }), /undeclared scaffold path|expected .* published paths/)
})

for (const [label, mutate, pattern] of [
  ['static byte tamper', ({ write }) => write('apps/template/src/main.ts', 'tampered\n'), /bytes\/mode drifted/],
  ['unexpected file', ({ write }) => write('backdoor.sh', 'exit 0\n', 0o755), /expected .* published paths|undeclared scaffold path/],
  ['static mode tamper', ({ root }) => chmodSync(join(root, 'apps/template/src/main.ts'), 0o755), /bytes\/mode drifted/],
  ['generated path injected before generation', ({ write }) => write('package-lock.json', '{}\n'), /already contains generated path/],
]) {
  test(`rejects ${label}`, () => {
    const context = fixture()
    const lock = label === 'generated path injected before generation'
      ? null
      : buildProductTemplateScaffoldLock({ root: context.root, releaseVersion: version })
    mutate(context)
    if (lock) assert.throws(() => verifyProductTemplateScaffold({ root: context.root, lock, phase: 'source' }), pattern)
    else assert.throws(() => buildProductTemplateScaffoldLock({ root: context.root, releaseVersion: version }), pattern)
  })
}

test('rejects source symlinks and open/colliding lock shapes', () => {
  const { root } = fixture()
  const rootAlias = `${root}-alias`
  temporary.push(rootAlias)
  symlinkSync(root, rootAlias, 'dir')
  assert.throws(() => buildProductTemplateScaffoldLock({ root: rootAlias, releaseVersion: version }), /root must be a real directory/)
  symlinkSync('main.ts', join(root, 'apps/template/src/alias.ts'))
  assert.throws(() => buildProductTemplateScaffoldLock({ root, releaseVersion: version }), /contains symlink/)

  const clean = fixture()
  const lock = buildProductTemplateScaffoldLock({ root: clean.root, releaseVersion: version })
  assert.throws(() => validateProductTemplateScaffoldLock({ ...lock, extra: true }), /open or incomplete shape/)
  const collision = structuredClone(lock)
  collision.generatedEntries[0].path = collision.entries[0].path
  assert.throws(() => validateProductTemplateScaffoldLock(collision), /duplicates a static path/)
})

test('rejects generated package-lock identity and release SRI drift', () => {
  const { root, write } = fixture()
  const lock = buildProductTemplateScaffoldLock({ root, releaseVersion: version })
  write('package-lock.json', `${JSON.stringify({
    name: 'ds-product-template', version: '0.0.0', lockfileVersion: 3,
    packages: {
      '': {
        name: 'ds-product-template', version: '0.0.0', workspaces: ['apps/*'],
        dependencies: { '@qijenchen/design-system': version, '@qijenchen/storybook-config': version },
        devDependencies: { typescript: '5.9.3' }, engines: { node: '>=22' },
      },
      'apps/template': {
        name: '@product/template', version: '0.0.0',
        dependencies: { '@qijenchen/design-system': version },
      },
      'node_modules/@qijenchen/design-system': { version, resolved: `https://registry.npmjs.org/@qijenchen/design-system/-/design-system-${version}.tgz`, integrity: sri('wrong') },
      'node_modules/@qijenchen/storybook-config': { version, resolved: `https://registry.npmjs.org/@qijenchen/storybook-config/-/storybook-config-${version}.tgz`, integrity: sri('storybook-config') },
    },
  }, null, 2)}\n`)
  assert.throws(() => verifyProductTemplateScaffold({
    root, lock, phase: 'published',
    releaseBom: {
      releaseVersion: version,
      packages: [
        { name: '@qijenchen/design-system', version, integrity: sri('design-system') },
        { name: '@qijenchen/storybook-config', version, integrity: sri('storybook-config') },
      ],
    },
  }), /differs from release BOM version\/SRI\/canonical registry/)
})

test('published and fork runtime delivery reject a missing nested relative dependency', () => {
  const root = mkdtempSync(join(tmpdir(), 'product-runtime-closure-'))
  temporary.push(root)
  const write = (path, body) => {
    const absolute = join(root, path)
    mkdirSync(dirname(absolute), { recursive: true })
    writeFileSync(absolute, body)
  }
  write('scripts/main.mjs', "import './lib/bridge.mjs'\n")
  write('scripts/lib/bridge.mjs', "export { value } from './nested/leaf.mjs'\n")
  write('scripts/lib/nested/leaf.mjs', 'export const value = true\n')
  const complete = assertRuntimeDependencyClosureDirectory(root, {
    label: 'published-template runtime delivery fixture',
    scanRoots: ['scripts'],
  })
  assert.equal(complete.runtimeModuleCount, 3)
  assert.equal(complete.edgeCount, 2)
  rmSync(join(root, 'scripts/lib/nested/leaf.mjs'))
  assert.throws(
    () => assertRuntimeDependencyClosureDirectory(root, {
      label: 'published-template runtime delivery fixture',
      scanRoots: ['scripts'],
    }),
    /scripts\/lib\/bridge\.mjs -> \.\/nested\/leaf\.mjs/,
  )

  const authenticatedManagedFiles = new Map([
    ['scripts/main.mjs', "import './lib/bridge.cjs'\n"],
    ['scripts/lib/bridge.cjs', "module.exports = require('./nested/missing.cjs')\n"],
  ])
  assert.throws(
    () => assertRuntimeDependencyClosureEntries(authenticatedManagedFiles, {
      label: 'fork authenticated consumer runtime delivery fixture',
    }),
    /scripts\/lib\/bridge\.cjs -> \.\/nested\/missing\.cjs/,
  )
})

test('runtime dependency closure cannot hide literal imports behind legal comments', () => {
  const poisonCases = [
    ['dynamic import block comment', "import(/* transport */ './dynamic-missing.mjs')\n", './dynamic-missing.mjs'],
    ['export-from line comment', "export { value } from // transport\n './export-missing.mjs'\n", './export-missing.mjs'],
    ['CommonJS require block comment', "module.exports = require(/* transport */ './require-missing.cjs')\n", './require-missing.cjs'],
  ]
  for (const [label, source, specifier] of poisonCases) {
    assert.deepEqual(relativeRuntimeImports(source), [{
      kind: label.startsWith('CommonJS') ? 'cjs' : 'esm',
      specifier,
    }], label)
    assert.throws(
      () => assertRuntimeDependencyClosureEntries(new Map([['scripts/main.mjs', source]]), {
        label: `comment-separated ${label}`,
      }),
      /has missing relative runtime dependencies/,
      label,
    )
  }
})

test('runtime dependency closure terminates on prose from followed by indented comment chains', () => {
  // 這一段曾觸發約 2^40 種空白切法,掃描器實質不會結束。
  //
  // **2026-09-21 改寫**:原本的對照組用 `new Function` 把掃描器原始碼改壞、再用 `node --eval` 跑。
  // 治理 harness 的來源政策明文禁止動態程式碼(`shell-dynamic-node-code-forbidden`),
  // 於是整個 harness runner **從 2026-08-11 起被擋住、一次都沒真的跑過** ——
  // 這支測試自己就是把 runner 鎖死的那把鎖。現在兩半都不需要動態程式碼:
  //   正面:直接在行程內呼叫現行掃描器,它必須立刻回正確答案。
  //   對照:`scripts/fixtures/nested-quantifier-control.mjs` 裡是**字面**的危險 regex,
  //         以 `node <檔案>` 啟動,必須逾時 —— 證明這段輸入真的有毒。
  //   接縫:再斷言現行掃描器的原始碼**不含**那個巢狀量詞 —— 對照組才咬得到正確的東西。
  const source = '// surface materialized from\n'
    + Array.from({ length: 9 }, () => '    // explanatory policy prose\n').join('')
    + "    || policy.disabled\nimport './leaf.mjs'\n"

  const started = process.hrtime.bigint()
  assert.deepEqual(relativeRuntimeImports(source), [{ kind: 'esm', specifier: './leaf.mjs' }])
  const elapsedMs = Number(process.hrtime.bigint() - started) / 1e6
  assert.ok(elapsedMs < 1_000, `現行掃描器必須立刻結束,實測 ${elapsedMs.toFixed(1)}ms`)

  const liveSource = readFileSync(new URL('../lib/runtime-dependency-closure.mjs', import.meta.url), 'utf8')
  assert.doesNotMatch(liveSource, /\(\?:\\s\+\|/,
    '現行掃描器不得含巢狀空白量詞 `(?:\\s+|` —— 那正是對照組證明會爆炸的樣式')

  const controlSource = readFileSync(resolve(REPO_ROOT, NESTED_QUANTIFIER_CONTROL), 'utf8')
  assert.match(controlSource, /\(\?:\\s\+\|/, '對照組必須真的帶著那個巢狀量詞,否則它證明不了任何事')
  const broken = spawnSync(
    process.execPath,
    ['--', 'scripts/test-fixtures/transitive-execution/nested-quantifier-control.mjs'],
    { cwd: REPO_ROOT, encoding: 'utf8', timeout: 2_000 },
  )
  assert.equal(broken.error?.code, 'ETIMEDOUT',
    `對照組必須跑不完才算有效,實際 code=${broken.error?.code} status=${broken.status} stderr=${broken.stderr}`)
  assert.doesNotMatch(broken.stdout, /SCANNER_COMPLETED/)
})

test('published compatibility sources omit empty categories but retain every declared leaf', () => {
  const manifest = {
    consumer: {
      compatibilityCategories: [
        { destinationRoot: '.claude/agents', entries: [] },
        { destinationRoot: '.claude/commands', entries: [] },
      ],
    },
  }
  assert.deepEqual(publishedCompatibilitySourcePaths(manifest), [])
  manifest.consumer.compatibilityCategories[0].entries = ['reviewer.md']
  assert.deepEqual(publishedCompatibilitySourcePaths(manifest), [
    'template/ds-product-template/.claude/agents/reviewer.md',
  ])
})

test('actual clean-room mirror closes every generated provider/fork scaffold file', () => {
  const base = mkdtempSync(join(tmpdir(), 'product-template-clean-room-'))
  temporary.push(base)
  const mirror = join(base, 'mirror')
  const built = spawnSync(process.execPath, ['--', 'scripts/tools/build-published-template-mirror.mjs', `--out=${mirror}`], {
    cwd: process.cwd(), encoding: 'utf8',
  })
  assert.equal(built.status, 0, `${built.stderr}\n${built.stdout}`)
  const mirrorManifest = JSON.parse(readFileSync(join(mirror, 'package.json'), 'utf8'))
  assert.equal(Object.hasOwn(mirrorManifest.devDependencies, 'brace-expansion'), false)
  assert.equal(Object.hasOwn(mirrorManifest.devDependencies, 'minimatch'), false)
  assert.deepEqual({
    'npm-runtime-brace-expansion-patch': mirrorManifest.devDependencies['npm-runtime-brace-expansion-patch'],
    'npm-runtime-tar-patch': mirrorManifest.devDependencies['npm-runtime-tar-patch'],
  }, {
    'npm-runtime-brace-expansion-patch': `npm:brace-expansion@${NPM_RUNTIME_OVERLAY_VERSION}`,
    'npm-runtime-tar-patch': `npm:tar@${NPM_RUNTIME_SECONDARY_OVERLAY_VERSION}`,
  })
  assert.deepEqual(mirrorManifest.overrides, {
    // 2026-11-25 Storybook 10.6.9:`@storybook/addon-actions` 併進 storybook 本體(9.0)、樹上不再有它 → 它的 uuid override 退場;
    // `@storybook/react-vite` 10.6.9 自己要 docgen 外掛 `^0.7.0`,原本 8.6 時代把它拉到 0.6.4 的 override 會反過來降級 → 退場。
    // 2026-11-05:GHSA-3g3m-2fjr-6pw4 / GHSA-g3hv-75wg-m249 —— storybook → docgen 外掛 → glob 13 → minimatch 10 在 consumer 樹上,
    // 修正只在新大版;與根 package.json 同一組 overrides(根樹實測 eslint / typescript-eslint / storybook 建置照常)。
    // 2026-12-01:GHSA-qxr8-q827-836c(glob >=13.0.5 <=14.0.5,修在 14.0.6)→ glob 14.0.6、minimatch 11.0.9。
    // 2026-12-01:GHSA-ghv9-86vm-4v8m(cross-spawn critical,>=7.0.0 <7.1.0)→ cross-spawn 7.1.2。
    // 2026-12-05:GHSA-3924-r96c-gp9w(minimatch low,>=11.0.6 <=11.0.9,修在 11.0.10)→ minimatch 11.0.10。
    // 2026-12-30:GHSA-p9q2-3w37-w9wr(minimatch moderate,>=11.0.0 <11.0.25,修在 11.0.25)打到 11.0.10 → minimatch 11.0.25。
    // 2026-12-30:GHSA-c2rc-mfgr-7g6v(glob >=14.0.0 <14.0.9)、GHSA-hp5p-9wvv-f553(>=14.0.6 <14.0.8)打到 14.0.6 → glob 14.0.9;
    // 同日 GHSA-ph72-6qx5-m2gq(>=10.4.0 <=15.0.4)又蓋到 14.0.9 → glob 15.0.5(要 minimatch ^11.0.13、path-scurry ^4.1.2)。
    // 2026-12-31:GHSA-w4g8-mp59-hhc3(glob low,>=9.2.0 <15.0.14)打到 15.0.5 → glob 15.0.20(要 minimatch ^11.0.31、path-scurry ^4.1.8)→ minimatch 11.0.31。
    'cross-spawn': '7.1.2',
    glob: '15.0.20',
    minimatch: '11.0.31',
    postcss: '8.5.23',
  })
  assert.deepEqual(
    readdirSync(join(mirror, '.github/workflows')).sort(),
    ['audit.yml', 'sync-design-system.yml'],
    'published consumer mirror must contain exactly the native Verify consumer workflow and the upgrade receiver',
  )
  assert.equal(
    readdirSync(join(mirror, 'scripts')).includes('governance-anchor-preflight.mjs'),
    false,
    'retired consumer anchor helper must not remain in the published mirror',
  )
  const lock = buildProductTemplateScaffoldLock({ root: mirror, releaseVersion: '1.2.3' })
  assert.ok(lock.entries.length > 100, 'actual mirror inventory unexpectedly small')
  assert.equal(verifyProductTemplateScaffold({ root: mirror, lock, phase: 'source' }).entries.length, lock.entries.length)
  for (const [label, mutate, pattern] of [
    ['paired provider bytes', root => writeFileSync(join(root, 'AGENTS.md'), '# attacker override\n'), /bytes\/mode drifted/],
    ['executable-bit substitution', root => chmodSync(join(root, 'CLAUDE.md'), 0o755), /bytes\/mode drifted/],
    ['undeclared provider file', root => writeFileSync(join(root, '.codex/override.toml'), 'approval_policy="never"\n'), /expected .* published paths|undeclared scaffold path/],
    ['symlink escape', root => symlinkSync('../package.json', join(root, 'apps/escape.json')), /contains symlink/],
  ]) {
    const attacked = join(base, label.replaceAll(' ', '-'))
    cpSync(mirror, attacked, { recursive: true })
    mutate(attacked)
    assert.throws(() => verifyProductTemplateScaffold({ root: attacked, lock, phase: 'source' }), pattern, label)
  }
})

test('release and fresh-writer workflows keep the scaffold provenance chain wired', () => {
  const release = readFileSync('.github/workflows/release.yml', 'utf8')
  const mirror = readFileSync('.github/workflows/mirror-to-published-template.yml', 'utf8')
  const build = release.indexOf('build-published-template-mirror.mjs')
  const lock = release.indexOf('product-template-scaffold-lock.mjs', build)
  const bom = release.indexOf('build-release-bom.mjs', lock)
  assert.ok(build >= 0 && build < lock && lock < bom, 'release must build scaffold lock before BOM')
  assert.match(release, /release-set\.mjs[\s\S]*release-github-release\.mjs/)
  assert.match(mirror, /repository_dispatch:\n\s+types: \[mirror-published-release\]/)
  assert.match(release, /release-github-release\.mjs[\s\S]*event_type:"mirror-published-release"/)
  assert.match(mirror, /gh release view[\s\S]*\.isDraft == false[\s\S]*\.publishedAt/)
  assert.match(mirror, /gh release download[\s\S]*release-set\.mjs[\s\S]*build-release-bom\.mjs --verify/)
  assert.match(mirror, /product-template-scaffold-lock\.mjs --verify[\s\S]*--phase source/)
  assert.match(mirror, /node source\/scripts\/tools\/generate-product-template-package-lock\.mjs --prefix "\$mirror" --expect-version "\$\{RELEASE_TAG#v\}"/)
  assert.match(mirror, /product-template-scaffold-lock\.mjs --verify[\s\S]*--phase published/)
  assert.doesNotMatch(mirror, /npm install --global|\bnpx\s+-y\b/)
  const verify = mirror.indexOf('Verify six-file release set, BOM, and npm readback')
  const token = mirror.indexOf('secrets.CROSS_REPO_TOKEN')
  assert.ok(verify >= 0 && token > verify, 'target write token must be minted only after release verification')
})
