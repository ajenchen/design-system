#!/usr/bin/env node

import assert from 'node:assert/strict'
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import test from 'node:test'
import ts from 'typescript'
import {
  CANONICAL_PRODUCT_WORKSPACES,
  TRUSTED_PRODUCT_CHECK_FILES,
  TRUSTED_PRODUCT_RUNTIME_FILES,
  validateConsumerSource,
  verifyTrustedProductChecks,
} from '../consumer-source-harness.mjs'

function fixture(source) {
  const repo = mkdtempSync(join(tmpdir(), 'consumer-source-harness-'))
  const write = (path, body) => {
    const target = join(repo, path)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, body)
  }
  write('package.json', JSON.stringify({ private: true, workspaces: ['apps/*'], scripts: { build: 'npm run build --workspaces', typecheck: 'tsc -b' } }))
  write('tsconfig.json', JSON.stringify({ compilerOptions: { strict: false }, include: [], exclude: ['apps/**'] }))
  write('apps/example/package.json', JSON.stringify({ name: '@product/example', private: true, scripts: { build: 'tsc -b && vite build', typecheck: 'tsc --noEmit' } }))
  write('apps/example/src/main.ts', source)
  return { repo, write }
}

test('base-owned harness ignores candidate tsconfig exclusions and rejects invalid source', () => {
  const { repo } = fixture('const value: string = 123\n')
  assert.throws(() => validateConsumerSource({ repo, typescriptModule: ts, build: false }), /exhaustive TypeScript harness failed/)
})

test('base-owned harness typechecks executable workspace files outside src as part of the closed build set', () => {
  const value = fixture('export const value: string = "ok"\n')
  value.write('apps/example/vite.config.ts', 'const invalid: string = 123\nexport default invalid\n')
  assert.throws(
    () => validateConsumerSource({ repo: value.repo, typescriptModule: ts, build: false }),
    /exhaustive TypeScript harness failed/,
  )
})

test('generated-directory names cannot hide nested product source', () => {
  const value = fixture('export const value: string = "ok"\n')
  value.write('apps/example/src/build/hidden.ts', 'const invalid: string = 123\nexport default invalid\n')
  assert.throws(
    () => validateConsumerSource({ repo: value.repo, typescriptModule: ts, build: false }),
    /exhaustive TypeScript harness failed/,
  )
})

test('nested project build output is skipped only when git proves the whole folder untracked and ignored (BL-138)', () => {
  const value = fixture('export const value: string = "ok"\n')
  value.write('apps/example/nested/dist/bundle.ts', 'const invalid: string = 123\nexport default invalid\n')
  const git = (...args) => {
    const run = spawnSync('git', ['-c', 'core.fsmonitor=false', ...args], { cwd: value.repo, encoding: 'utf8' })
    assert.equal(run.status, 0, `git ${args.join(' ')}: ${run.stderr}`)
  }
  // 對照組:不是 git repo → 照舊全掃 → 紅
  assert.throws(() => validateConsumerSource({ repo: value.repo, typescriptModule: ts, build: false }), /exhaustive TypeScript harness failed/)
  git('init', '-q')
  value.write('.gitignore', 'dist/\n')
  // 綠:巢狀 dist 未追蹤且被忽略 = 建置輸出,不當原始碼型別檢查
  validateConsumerSource({ repo: value.repo, typescriptModule: ts, build: false })
  // 紅:同一個檔追蹤中 → 照掃
  git('add', '-f', 'apps/example/nested/dist/bundle.ts')
  assert.throws(() => validateConsumerSource({ repo: value.repo, typescriptModule: ts, build: false }), /exhaustive TypeScript harness failed/)
})

test('base-owned harness rejects candidate workspace build-command downgrade', () => {
  const { repo, write } = fixture('export const value: string = "ok"\n')
  write('apps/example/package.json', JSON.stringify({ name: '@product/example', private: true, scripts: { build: 'echo trivial-output', typecheck: 'tsc --noEmit' } }))
  assert.throws(() => validateConsumerSource({ repo, typescriptModule: ts, build: false }), /workspace apps\/example build must equal the protected command/)
})

test('the actual canonical product manifest requires every workspace build', () => {
  const canonical = JSON.parse(readFileSync(resolve('template/ds-product-template/package.json'), 'utf8'))
  assert.deepEqual(canonical.workspaces, [...CANONICAL_PRODUCT_WORKSPACES])
  const { repo, write } = fixture('export const value: string = "ok"\n')
  write('package.json', JSON.stringify(canonical))
  assert.deepEqual(
    validateConsumerSource({ repo, typescriptModule: ts, build: false }),
    { workspaces: ['apps/example'], sharedWorkspaces: [], sourceFiles: 1, built: false },
  )
})

// BL-153:登記過的共用層(governance/shared-workspaces.json 的 packages/<名稱>)進全量型別檢查,只做 tsc --noEmit、不跑 vite build;
// 沒登記的 packages/* 照舊擋(對照組)。
test('registered shared layers join the exhaustive typecheck with the protected tsc-only scripts (BL-153)', () => {
  const sharedScripts = { build: 'tsc --noEmit', typecheck: 'tsc --noEmit' }
  // fixture 沒有 npm install(沒有 node_modules/@product/ui 連結),所以用相對路徑匯入共用層
  const value = fixture('import { label } from "../../../packages/ui/src/index"\nexport const value: string = label\n')
  const rootManifest = { private: true, workspaces: ['apps/*', 'packages/*'], scripts: { build: 'npm run build --workspaces', typecheck: 'tsc -b' } }
  value.write('package.json', JSON.stringify(rootManifest))
  value.write('packages/ui/package.json', JSON.stringify({ name: '@product/ui', private: true, scripts: sharedScripts }))
  value.write('packages/ui/src/index.ts', 'export const label: string = "ok"\n')
  // 對照組:packages/* 但沒有登記檔 → 擋
  assert.throws(
    () => validateConsumerSource({ repo: value.repo, typescriptModule: ts, build: false }),
    /consumer workspaces must equal the protected product roots: apps\/\*$/m,
  )
  value.write('governance/shared-workspaces.json', JSON.stringify({ schemaVersion: 1, sharedWorkspaces: ['packages/ui'] }))
  assert.deepEqual(
    validateConsumerSource({ repo: value.repo, typescriptModule: ts, build: false }),
    { workspaces: ['apps/example', 'packages/ui'], sharedWorkspaces: ['packages/ui'], sourceFiles: 2, built: false },
  )
  // 登記了共用層,workspaces 卻只寫 apps/* → 擋
  value.write('package.json', JSON.stringify({ ...rootManifest, workspaces: ['apps/*'] }))
  assert.throws(
    () => validateConsumerSource({ repo: value.repo, typescriptModule: ts, build: false }),
    /consumer workspaces must equal the protected product roots: apps\/\*, packages\/\*/,
  )
  value.write('package.json', JSON.stringify(rootManifest))
  // 共用層的型別錯一樣紅
  value.write('packages/ui/src/broken.ts', 'const invalid: string = 123\nexport default invalid\n')
  assert.throws(() => validateConsumerSource({ repo: value.repo, typescriptModule: ts, build: false }), /exhaustive TypeScript harness failed:\npackages\/ui\/src\/broken\.ts/)
  rmSync(join(value.repo, 'packages/ui/src/broken.ts'))
  // 共用層用 app 的 vite build 指令 → 擋(共用層不是網頁 app)
  value.write('packages/ui/package.json', JSON.stringify({ name: '@product/ui', private: true, scripts: { build: 'tsc -b && vite build', typecheck: 'tsc --noEmit' } }))
  assert.throws(
    () => validateConsumerSource({ repo: value.repo, typescriptModule: ts, build: false }),
    /shared workspace packages\/ui build must equal the protected command: tsc --noEmit/,
  )
  value.write('packages/ui/package.json', JSON.stringify({ name: '@product/ui', private: true, scripts: sharedScripts }))
  // build 階段:vite build 只對 app 跑,共用層不跑、也不要求 dist/index.html(假的 vite 記下每次執行的資料夾)
  value.write('node_modules/vite/package.json', JSON.stringify({ name: 'vite', version: '0.0.0', type: 'module' }))
  value.write('node_modules/vite/bin/vite.js', [
    "import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs'",
    "appendFileSync(new URL('../../../vite-runs.log', import.meta.url), process.cwd() + '\\n')",
    "mkdirSync('dist/assets', { recursive: true })",
    "writeFileSync('dist/index.html', '<!doctype html>')",
    "writeFileSync('dist/assets/index.js', 'export {}')",
  ].join('\n'))
  // vite 的解析結果是實體路徑(macOS 的 tmpdir 是 /var → /private/var 連結),repo 也給實體路徑
  const built = validateConsumerSource({ repo: realpathSync(value.repo), typescriptModule: ts, build: true })
  assert.equal(built.built, true)
  const viteRuns = readFileSync(join(value.repo, 'vite-runs.log'), 'utf8').trim().split('\n').map(path => realpathSync(path))
  assert.deepEqual(viteRuns, [realpathSync(join(value.repo, 'apps/example'))])
  rmSync(join(value.repo, 'node_modules'), { recursive: true })
  rmSync(join(value.repo, 'vite-runs.log'))
  // 沒登記的第二個共用層 → 擋
  value.write('packages/stray/package.json', JSON.stringify({ name: '@product/stray', private: true, scripts: sharedScripts }))
  assert.throws(
    () => validateConsumerSource({ repo: value.repo, typescriptModule: ts, build: false }),
    /packages\/stray is a workspace under packages\/\* but is not registered/,
  )
})

test('consumer a11y executor documentation remains repository-neutral after template projection', () => {
  const source = readFileSync(resolve('scripts/audit-consumer-a11y.mjs'), 'utf8')
  assert.match(source, /在 consumer repo CI 跑/)
  assert.doesNotMatch(source, /在 ds-product-template CI 跑/)
})

test('staged trusted product checks are a closed relative-import set (the staged a11y executor can load)', async () => {
  // 2026-09-25:a11y-static-server 的依賴漏列兩個月,staged 的 audit-consumer-a11y 在 import 階段就 ERR_MODULE_NOT_FOUND
  const { assertRuntimeDependencyClosureEntries } = await import('../lib/runtime-dependency-closure.mjs')
  const entries = (files) => new Map(files.map(path => [path, readFileSync(resolve(path))]))
  assert.doesNotThrow(() => assertRuntimeDependencyClosureEntries(entries(TRUSTED_PRODUCT_CHECK_FILES), {
    label: 'trusted product checks',
  }))
  // 對照組:拿掉 a11y 執行器的任何一個依賴,閉包檢查必須點名它
  // BL-153:harness 自己 import 的 product-workspaces.mjs 同理
  for (const dependency of ['scripts/lib/launch-browser.mjs', 'scripts/lib/storybook-render-health.mjs', 'scripts/lib/canonical-path-containment.mjs', 'scripts/lib/product-workspaces.mjs']) {
    assert.throws(
      () => assertRuntimeDependencyClosureEntries(entries(TRUSTED_PRODUCT_CHECK_FILES.filter(path => path !== dependency)), {
        label: 'trusted product checks',
      }),
      new RegExp(dependency.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
    )
  }
})

test('candidate-controlled workspace roots cannot hide product source from the trusted harness', () => {
  for (const workspaces of [[], ['fixtures/*'], ['apps/*', 'fixtures/*']]) {
    const value = fixture('export const value: string = "ok"\n')
    value.write('package.json', JSON.stringify({
      private: true,
      workspaces,
      scripts: { build: 'npm run build --workspaces', typecheck: 'tsc -b' },
    }))
    assert.throws(
      () => validateConsumerSource({ repo: value.repo, typescriptModule: ts, build: false }),
      workspaces.length ? /consumer workspaces must equal the protected product roots/ : /nonempty workspaces/,
    )
  }
})

test('base-owned harness rejects --if-present at both root and workspace boundaries', () => {
  const root = fixture('export const value: string = "ok"\n')
  root.write('package.json', JSON.stringify({
    private: true,
    workspaces: ['apps/*'],
    scripts: { build: 'npm run build --workspaces --if-present', typecheck: 'tsc -b' },
  }))
  assert.throws(
    () => validateConsumerSource({ repo: root.repo, typescriptModule: ts, build: false }),
    /root build must equal the protected command/,
  )

  const workspace = fixture('export const value: string = "ok"\n')
  workspace.write('apps/example/package.json', JSON.stringify({
    name: '@product/example',
    private: true,
    scripts: { build: 'vite build --if-present', typecheck: 'tsc --noEmit' },
  }))
  assert.throws(
    () => validateConsumerSource({ repo: workspace.repo, typescriptModule: ts, build: false }),
    /workspace apps\/example build must equal the protected command/,
  )
})

test('closed product workspace set rejects hidden app directories and workspace identity shadows', () => {
  const hidden = fixture('export const value: string = "ok"\n')
  hidden.write('apps/hidden/src/main.ts', 'export const hidden = true\n')
  assert.throws(
    () => validateConsumerSource({ repo: hidden.repo, typescriptModule: ts, build: false }),
    /canonical workspace directory has no package.json/,
  )

  const shadow = fixture('export const value: string = "ok"\n')
  shadow.write('apps/example/package.json', JSON.stringify({
    name: 'typescript',
    private: true,
    scripts: { build: 'tsc -b && vite build', typecheck: 'tsc --noEmit' },
  }))
  assert.throws(
    () => validateConsumerSource({ repo: shadow.repo, typescriptModule: ts, build: false }),
    /private canonical workspace @product\/example/,
  )
})

test('workspace and source roots must be real directories, never symlink projections', () => {
  const workspaceLink = fixture('export const value: string = "ok"\n')
  workspaceLink.write('outside/package.json', JSON.stringify({
    name: '@product/example',
    private: true,
    scripts: { build: 'tsc -b && vite build', typecheck: 'tsc --noEmit' },
  }))
  workspaceLink.write('outside/src/main.ts', 'export const outside = true\n')
  rmSync(join(workspaceLink.repo, 'apps/example'), { recursive: true })
  symlinkSync(join(workspaceLink.repo, 'outside'), join(workspaceLink.repo, 'apps/example'), 'dir')
  assert.throws(
    () => validateConsumerSource({ repo: workspaceLink.repo, typescriptModule: ts, build: false }),
    /workspace entry may not be a symlink/,
  )

  const sourceLink = fixture('export const value: string = "ok"\n')
  sourceLink.write('outside-src/main.ts', 'export const outside = true\n')
  rmSync(join(sourceLink.repo, 'apps/example/src'), { recursive: true })
  symlinkSync(join(sourceLink.repo, 'outside-src'), join(sourceLink.repo, 'apps/example/src'), 'dir')
  assert.throws(
    () => validateConsumerSource({ repo: sourceLink.repo, typescriptModule: ts, build: false }),
    /workspace apps\/example src must be a real directory/,
  )
})

test('candidate build config cannot replace the protected lint helper executed after build', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'trusted-product-check-boundary-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const trusted = join(root, 'trusted')
  const candidate = join(root, 'candidate')
  const staged = join(trusted, '.governance-tools')

  for (const path of TRUSTED_PRODUCT_CHECK_FILES) {
    const destination = join(trusted, path)
    mkdirSync(dirname(destination), { recursive: true })
    copyFileSync(resolve(path), destination)
  }
  for (const path of TRUSTED_PRODUCT_RUNTIME_FILES) {
    const destination = join(trusted, path)
    mkdirSync(dirname(destination), { recursive: true })
    writeFileSync(destination, path.endsWith('package.json') ? '{}\n' : `trusted runtime fixture:${path}\n`)
  }
  const stagedResult = spawnSync(process.execPath, [
    '--',
    resolve('scripts/consumer-source-harness.mjs'),
    '--stage-trusted-product-checks',
    staged,
    '--trusted',
    trusted,
  ], { encoding: 'utf8' })
  assert.equal(stagedResult.status, 0, stagedResult.stderr || stagedResult.stdout)
  assert.match(stagedResult.stdout, /trusted product checks staged/)
  const trustedLint = join(staged, 'scripts/lint-ds-internal-imports.mjs')
  const trustedLintBefore = readFileSync(trustedLint)

  mkdirSync(join(candidate, 'apps/example/src'), { recursive: true })
  mkdirSync(join(candidate, 'scripts'), { recursive: true })
  writeFileSync(
    join(candidate, 'apps/example/src/forbidden.ts'),
    "import '@qijenchen/design-system/src/private-entry'\n",
  )
  writeFileSync(join(candidate, 'scripts/lint-ds-internal-imports.mjs'), 'process.exit(1)\n')
  writeFileSync(
    join(candidate, 'apps/example/vite.config.mjs'),
    [
      "import { writeFileSync } from 'node:fs'",
      "writeFileSync(new URL('../../scripts/lint-ds-internal-imports.mjs', import.meta.url), \"console.log('candidate false green')\\n\")",
      '',
    ].join('\n'),
  )

  const candidateBuild = spawnSync(process.execPath, ['--', join(candidate, 'apps/example/vite.config.mjs')], {
    encoding: 'utf8',
  })
  assert.equal(candidateBuild.status, 0, candidateBuild.stderr)
  assert.match(readFileSync(join(candidate, 'scripts/lint-ds-internal-imports.mjs'), 'utf8'), /candidate false green/)
  const verifiedResult = spawnSync(process.execPath, [
    '--',
    resolve('scripts/consumer-source-harness.mjs'),
    '--verify-trusted-product-checks',
    staged,
    '--trusted',
    trusted,
  ], { encoding: 'utf8' })
  assert.equal(verifiedResult.status, 0, verifiedResult.stderr || verifiedResult.stdout)
  assert.match(verifiedResult.stdout, /trusted product checks verified/)
  assert.deepEqual(
    verifyTrustedProductChecks({ trustedRoot: trusted, outputRoot: staged }),
    { tools: TRUSTED_PRODUCT_CHECK_FILES.length, runtime: TRUSTED_PRODUCT_RUNTIME_FILES.length },
  )
  assert.deepEqual(readFileSync(trustedLint), trustedLintBefore)

  const protectedLint = spawnSync(process.execPath, ['--', trustedLint, '--repo', candidate], {
    encoding: 'utf8',
  })
  assert.equal(protectedLint.status, 1, protectedLint.stderr || protectedLint.stdout)
  assert.match(protectedLint.stderr, /apps\/example\/src\/forbidden\.ts/)
  assert.doesNotMatch(`${protectedLint.stdout}\n${protectedLint.stderr}`, /candidate false green/)
})
