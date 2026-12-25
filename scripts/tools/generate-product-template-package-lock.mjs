#!/usr/bin/env node

// Sole executable adapter for the published product-template package-lock generator.
// The lock metadata and the exact npm argv both derive from product-template-scaffold-lock.mjs.
//
// 兩種用法(BL-592):
//   --prefix <鏡像> [--expect-version <版號>]  發版後產 GitHub 範本 repo 的 package-lock.json:先放進與 npm 入口同一份相依鎖
//                                            (build-product-template-payload.mjs productTemplateDependencyLockText),npm 只補設計系統自己的兩筆。
//   --refresh-dependency-lock                 重解那份相依鎖(要連網):打包 repo 現在的設計系統兩個套件、放進本機鏡像、其餘向官方 registry 解,
//                                            拿掉設計系統兩筆後寫回 scripts/data/product-template-dependency-lock.json。改了範本或設計系統的相依、
//                                            或鎖住的版本有新通報時跑,之後 npm run governance:generate。

import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  PRODUCT_TEMPLATE_DEPENDENCY_LOCK,
  PRODUCT_TEMPLATE_INTERNAL_PACKAGES,
  buildMirrorQuietly,
  productTemplateDependencyInputs,
  productTemplateDependencyLockText,
  withoutInternalPackages,
} from '../generators/build-product-template-payload.mjs'
import { spawnFakeNpmMirror } from '../lib/fake-npm-mirror.mjs'
import { CANONICAL_NPM_REGISTRY } from '../lib/npm-registry-mirror.mjs'
import {
  PRODUCT_TEMPLATE_PACKAGE_LOCK_GENERATOR,
  PRODUCT_TEMPLATE_PACKAGE_LOCK_NPM_VERSION,
  productTemplatePackageLockNpmArgs,
} from '../product-template-scaffold-lock.mjs'
import { runVerifiedNpm } from './run-verified-npm.mjs'
import { isDirectRun } from '../lib/direct-run.mjs'

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const invariant = (condition, message) => { if (!condition) throw new Error(`SCAFFOLD-GENERATOR-001:${message}`) }

// 產出的 lock 必須真的釘住本次發版的 exact version。npm registry 傳播延遲時 `npm install
// --package-lock-only` 會靜默解析到「當下 registry 上的最新可解版本」(= 前一版),流程仍
// 一路成功、開出 consumer PR,直到 consumer 的 `npm ci` 才炸(lock 與 package.json 不同版)。
// 2026-08-05 beta.112 / beta.113 兩次實證 → 此處 fail-closed,讓 mirror job 紅、可重跑。
const LOCK_PINNED_PACKAGES = Object.freeze(['@qijenchen/design-system', '@qijenchen/storybook-config'])

export function assertProductTemplateLockPinsVersion({ prefix, expectedVersion }) {
  invariant(/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(expectedVersion || ''), `expected exact version is invalid: ${expectedVersion}`)
  const lockPath = join(prefix, 'package-lock.json')
  const lock = JSON.parse(readFileSync(lockPath, 'utf8'))
  const seen = new Map()
  for (const [entryPath, entry] of Object.entries(lock.packages || {})) {
    const match = entryPath.match(/(?:^|\/)node_modules\/(@qijenchen\/[a-z-]+)$/)
    if (match && LOCK_PINNED_PACKAGES.includes(match[1])) seen.set(match[1], entry?.version)
  }
  for (const name of LOCK_PINNED_PACKAGES) {
    const actual = seen.get(name)
    invariant(actual !== undefined, `generated lock is missing ${name}`)
    invariant(actual === expectedVersion, `generated lock pins ${name}@${actual}, expected ${expectedVersion} — npm registry propagation likely incomplete; rerun the mirror`)
  }
  return Object.freeze({ lockPath, expectedVersion, packages: Object.fromEntries(seen) })
}

export async function generateProductTemplatePackageLock({ prefix, expectedVersion = null, npmRunner = runVerifiedNpm, seedLock = true } = {}) {
  invariant(typeof npmRunner === 'function', 'verified npm runner is missing')
  const args = productTemplatePackageLockNpmArgs(prefix)
  if (seedLock) writeFileSync(join(prefix, 'package-lock.json'), productTemplateDependencyLockText({ mirrorRoot: prefix }), { flag: 'wx', mode: 0o644 })
  // 用 scaffold lock 產生器字串寫的那一版 npm 跑,並以 runtime 實測的版本(npm --version)確認真的是它(BL-582 規格核對必修 1;M37)。
  const result = await npmRunner({ args, npmVersion: PRODUCT_TEMPLATE_PACKAGE_LOCK_NPM_VERSION })
  invariant(result?.status === 'passed', 'verified npm runner did not report success')
  invariant(
    result.npm === PRODUCT_TEMPLATE_PACKAGE_LOCK_NPM_VERSION,
    `package-lock.json was produced by npm ${String(result.npm)}, not the npm the scaffold lock declares (${PRODUCT_TEMPLATE_PACKAGE_LOCK_GENERATOR})`,
  )
  const pinned = expectedVersion ? assertProductTemplateLockPinsVersion({ prefix, expectedVersion }) : null
  return Object.freeze({ generator: PRODUCT_TEMPLATE_PACKAGE_LOCK_GENERATOR, args, result, pinned })
}

/** 重解相依鎖(見檔頭)。回 { path, packages }。 */
export async function refreshProductTemplateDependencyLock({ repoRoot = REPO_ROOT } = {}) {
  const scratch = mkdtempSync(join(tmpdir(), 'product-template-dependency-lock-'))
  const npmCli = join(repoRoot, 'node_modules/npm/bin/npm-cli.js')
  const npm = (args, cwd) => {
    const result = spawnSync(process.execPath, ['--', npmCli, ...args], { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, env: { ...process.env, npm_config_cache: join(scratch, 'cache'), npm_config_userconfig: join(scratch, 'userconfig') } })
    invariant(result.status === 0, `npm ${args[0]} failed (${result.status ?? result.error?.message}):\n${result.stderr}`)
    return result.stdout
  }
  let mirror = null
  try {
    writeFileSync(join(scratch, 'userconfig'), '')
    invariant(npm(['--version'], scratch).trim() === PRODUCT_TEMPLATE_PACKAGE_LOCK_NPM_VERSION, `node_modules/npm is not npm ${PRODUCT_TEMPLATE_PACKAGE_LOCK_NPM_VERSION}(先 npm ci)`)
    const packed = join(scratch, 'packed')
    mkdirSync(packed)
    for (const manifest of Object.values(PRODUCT_TEMPLATE_INTERNAL_PACKAGES)) npm(['pack', `./${dirname(manifest)}`, '--pack-destination', packed, '--ignore-scripts', '--json'], repoRoot)
    const root = join(scratch, 'template')
    buildMirrorQuietly(root)
    mirror = await spawnFakeNpmMirror({ localTarballs: readdirSync(packed).map((name) => join(packed, name)) }, { workDir: scratch, env: { ...process.env, NODE_USE_ENV_PROXY: '1' } })
    npm([...productTemplatePackageLockNpmArgs(root), `--registry=${mirror.registry}`], root)
    const lock = withoutInternalPackages(JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8').replaceAll(mirror.registry, CANONICAL_NPM_REGISTRY)))
    const source = { inputs: productTemplateDependencyInputs({ mirrorRoot: root, repoRoot }), lock }
    productTemplateDependencyLockText({ mirrorRoot: root, repoRoot, source })
    const path = join(repoRoot, PRODUCT_TEMPLATE_DEPENDENCY_LOCK)
    writeFileSync(path, `${JSON.stringify(source, null, 2)}\n`)
    return Object.freeze({ path, packages: Object.keys(lock.packages).length })
  } finally {
    await mirror?.stop()
    rmSync(scratch, { recursive: true, force: true })
  }
}

function parseArgs(argv) {
  invariant(argv.length >= 2 && argv[0] === '--prefix' && argv[1] && !argv[1].startsWith('--'), 'usage: generate-product-template-package-lock.mjs --prefix <RUNNER_TEMP scaffold> [--expect-version <exact>] | --refresh-dependency-lock')
  const rest = argv.slice(2)
  invariant(rest.length === 0 || (rest.length === 2 && rest[0] === '--expect-version' && rest[1] && !rest[1].startsWith('--')),
    'usage: generate-product-template-package-lock.mjs --prefix <RUNNER_TEMP scaffold> [--expect-version <exact>] | --refresh-dependency-lock')
  return { prefix: argv[1], expectedVersion: rest.length === 2 ? rest[1] : null }
}

if (isDirectRun(import.meta.url)) {
  try {
    const argv = process.argv.slice(2)
    if (argv.length === 1 && argv[0] === '--refresh-dependency-lock') {
      const { path, packages } = await refreshProductTemplateDependencyLock()
      console.log(`✓ ${path}:${packages} 筆(不含設計系統自己的套件);接著 npm run governance:generate`)
    } else {
      const result = await generateProductTemplatePackageLock(parseArgs(argv))
      console.log(`product-template package-lock generated with ${result.generator}`)
      if (result.pinned) console.log(`  ✓ lock pins the exact released version ${result.pinned.expectedVersion}`)
    }
  } catch (error) {
    console.error(error.message)
    process.exit(1)
  }
}
