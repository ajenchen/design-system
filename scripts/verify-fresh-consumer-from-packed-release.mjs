#!/usr/bin/env node
/**
 * scripts/verify-fresh-consumer-from-packed-release.mjs — 發布前從「本 commit 打包好的 npm 套件」建全新專案(BL-220,與 BL-217 (5) 同批)
 *
 * @gate-contract
 *   保證: 用本 commit 打包的三個套件,經公司鏡像設定(governance/npm-registry.json → 本機 TLS 假鏡像)建出的全新產品專案,
 *         真 npm 安裝 → setup:all(鎖定安裝 + 簽章 + 來源證明 + 弱點 + 治理檢查)→ build 全部通過;鎖檔每筆 resolved 都在鏡像底下,
 *         兩個 @qijenchen 套件的 integrity 等於本 commit 打出的位元組。發布前就抓到「下游一裝就擋」(tar 公告那次 CI 全綠)。
 *   紅: 下方步驟 5 的四個對照組每次都跑、各自必紅且指名:(a) 拿掉 round9 兩列 accepted-risk → not-in-allowlist 兩個網址;
 *       (b) http:// → GOV-NPM-REGISTRY-001;(c) 網址帶帳密 → GOV-NPM-REGISTRY-001 且不印密碼;(d) 鏡像送竄改過的 tarball → SHA-512 擋。
 *       任一對照組沒紅 = 本閘紅(exit 1);要改的列不在消費端副本、打包不是恰好一個 tgz = 儀器失效(exit 2),不讀成通過。
 *   綠: 沒弄壞時主流程全過、四個對照組照預期紅、worktree 回到乾淨;鎖檔與打包位元組固定,重跑結果相同
 *       (上游 registry 暫時缺套件時 npm 原文照印、紅在安裝那一步,不會被讀成通過)。
 *
 * 為何存在(user 2026-12-03:「要確保 npm package 也能正常建置等價環境」):tar 新公告讓下游 setup:all 紅,DS 的 CI 卻全綠 ——
 * 發布前沒有任何一道真的「打包 → 全新專案 → 真 npm 安裝 → setup:all(含依賴安全檢查)→ build」。
 * test-product-template-init.mjs 只比對檔案、git / npm 是替身;夜間 harness 只驗 DS 自己;範本 repo 的 audit.yml 不跑依賴稽核;
 * 發版第 5 步的範本 PR 在發布之後。
 *
 * 流程(全部在一個空的暫存資料夾):
 *   1. 照 release.yml「Pack the exact three-package release train」打出三個套件:同一支 npm(鎖檔釘的 11.19.0,node_modules/npm)、
 *      同一組參數 `pack ./packages/<x> --pack-destination <dir> --json --ignore-scripts`、剝掉 npm_config_*;只有輸出資料夾不同
 *      (run-verified-npm.mjs 把目的地鎖死在 release-artifacts/,這裡不寫進 repo 工作目錄)。與 test-product-template-init.mjs 同一個打包法。
 *   2. 起本機假鏡像(scripts/lib/fake-npm-mirror.mjs,TLS、子行程):三個套件由鏡像自己供應,其餘轉送 registry.npmjs.org。
 *      測試 CA 由 CI 放進系統憑證庫 —— 與公司鏡像「憑證鏈到主機系統憑證庫」同一條路(README「Company npm registry mirror」)。
 *   3. 解開 design-system 套件、跑解出來的 qijenchen-ds-init 建專案,放 governance/npm-registry.json 指向鏡像。
 *   4. 照 cli-init 的「下一步」:git init → npm install --package-lock-only(--registry=鏡像)→ 提交 → npm run setup:all → npm run build。
 *      鎖檔每一筆 resolved 都必須在鏡像底下;兩個 @qijenchen 套件的 integrity 必須等於步驟 1 打出的位元組
 *      (裝到的是本 commit,不是 npm 上同版號的那一份);鏡像紀錄必須看到公鑰、弱點端點與本 commit 套件的下載(檢查真的經過鏡像、沒被跳過)。
 *   5. 對照組(同一個專案、同一個鏡像,一次只改一處,各自必紅且指名原因;改完還原,worktree 必須回到乾淨):
 *      (a) 消費端副本拿掉 round9 兩列 accepted-risk(GHSA-xm6h / GHSA-9hmx)→ 依賴安全檢查擋 not-in-allowlist,兩個網址都出現;
 *      (b) 鏡像網址改 http:// → GOV-NPM-REGISTRY-001(連網前就擋);
 *      (c) 鏡像網址帶帳密 → GOV-NPM-REGISTRY-001,而且輸出不得出現那個密碼;
 *      (d) 同一個網址改送竄改過的 npm tarball → 以鎖檔 SHA-512 擋下;鏡像紀錄必須真的送出竄改版(儀器看得到)。
 *
 * 退出碼:0 = 全綠且每個對照組照預期紅;1 = 任何一步不如預期;2 = 儀器失效(沒先 build:lib、打包不是恰好一個 tgz、憑證檔缺、
 *        對照組要改的那幾列不在消費端副本)—— 不讀成通過。
 * 只在 CI 跑(.github/workflows/ci.yml 的 verify-fresh-consumer job):要連 registry、要 git、要 sudo 把測試 CA 放進系統憑證庫。
 * 本機沒有把 CA 放進系統憑證庫時,setup:all 會停在 TLS(預期;那正是「不信任的鏡像憑證 → 失敗」)。
 * 用法:node scripts/verify-fresh-consumer-from-packed-release.mjs --tls-dir=<含 ca.pem / leaf.pem / leaf.key> [--keep]
 */

import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { spawnFakeNpmMirror } from './lib/fake-npm-mirror.mjs'
import { extractNpmTarball } from './test-product-template-init.mjs'

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const NPM_CLI = join(REPO_ROOT, 'node_modules/npm/bin/npm-cli.js')
// release.yml「Pack the exact three-package release train」的三個套件,順序照該步驟。
const RELEASE_PACKAGES = Object.freeze(['packages/design-system', 'packages/storybook-config', 'packages/governance'])
// 消費端專案一定會裝到的兩個(範本 package.json dependencies);governance 套件也由鏡像供應,有裝到就同樣核對位元組。
const REQUIRED_CONSUMER_PACKAGES = Object.freeze(['@qijenchen/design-system', '@qijenchen/storybook-config'])
// 對照組 (a):2026-12-03 晚間兩則(scripts/lib/governance-dependency-bootstrap.mjs TAR_ADVISORY_DISPOSITIONS;
// governance/planning/2026-12-02-tar-advisories-evidence.md「round9」)。這兩列被移除或到期後,改成當時仍在 accepted-risk 的列。
const CONTROL_ROWS = Object.freeze([
  Object.freeze({ source: 1251319, url: 'https://github.com/advisories/GHSA-xm6h-2993-3ch9' }),
  Object.freeze({ source: 1251320, url: 'https://github.com/advisories/GHSA-9hmx-4f52-v64x' }),
])
const BOOTSTRAP_LIB = 'scripts/lib/governance-dependency-bootstrap.mjs'
const REGISTRY_CONFIG = 'governance/npm-registry.json'
const MINUTE = 60_000

class InstrumentError extends Error {}
const instrument = (message) => { throw new InstrumentError(message) }
const failures = []
const fail = (message) => { failures.push(message); console.error(`❌ ${message}`) }
const sha512 = (bytes) => `sha512-${createHash('sha512').update(bytes).digest('base64')}`
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')
const tail = (text, lines = 60) => String(text || '').split('\n').slice(-lines).join('\n')

function parseArgs(argv) {
  const options = { tlsDir: null, keep: false }
  for (const arg of argv) {
    if (arg.startsWith('--tls-dir=')) options.tlsDir = resolve(arg.slice('--tls-dir='.length))
    else if (arg === '--keep') options.keep = true
    else instrument(`不認得的參數:${arg}(用法見檔頭)`)
  }
  if (!options.tlsDir) instrument('缺 --tls-dir=<含 ca.pem / leaf.pem / leaf.key 的資料夾>(CI 以 openssl 產生,CA 放進系統憑證庫)')
  for (const name of ['ca.pem', 'leaf.pem', 'leaf.key']) {
    if (!lstatSync(join(options.tlsDir, name), { throwIfNoEntry: false })?.isFile()) instrument(`--tls-dir 缺 ${name}`)
  }
  return options
}

function run(label, command, args, { cwd, env = process.env, timeoutMs = 10 * MINUTE, logDir }) {
  const started = Date.now()
  const result = spawnSync(command, args, { cwd, env, encoding: 'utf8', maxBuffer: 512 * 1024 * 1024, timeout: timeoutMs })
  const stdout = result.stdout || ''
  const stderr = result.stderr || ''
  if (logDir) writeFileSync(join(logDir, `${label.replace(/[^A-Za-z0-9._-]+/g, '_')}.log`), `${stdout}\n--- stderr ---\n${stderr}`)
  const seconds = ((Date.now() - started) / 1000).toFixed(0)
  const outcome = result.error ? `spawn ${result.error.code || result.error.message}` : result.signal ? `signal ${result.signal}` : `exit ${result.status}`
  console.log(`${result.status === 0 ? '·' : '!'} ${label}(${outcome},${seconds} 秒)`)
  return { status: result.status, stdout, stderr, output: `${stdout}\n${stderr}`, error: result.error }
}

function requireSuccess(step, label) {
  if (step.status === 0) return true
  fail(`${label} 失敗,輸出最後幾行:\n${tail(step.output)}`)
  return false
}

function packReleaseTrain(packDir, logDir, env) {
  for (const required of ['packages/design-system/dist', 'packages/storybook-config/dist']) {
    const info = lstatSync(join(REPO_ROOT, required), { throwIfNoEntry: false })
    if (!info?.isDirectory() || readdirSync(join(REPO_ROOT, required)).length === 0) instrument(`${required} 不存在或是空的:先跑 npm run build:lib(release 同樣先建再打包)`)
  }
  const packed = []
  for (const workspace of RELEASE_PACKAGES) {
    const before = new Set(readdirSync(packDir))
    const step = run(`pack ${workspace}`, process.execPath, ['--', NPM_CLI, 'pack', `./${workspace}`, '--pack-destination', packDir, '--json', '--ignore-scripts'], { cwd: REPO_ROOT, env, logDir })
    if (step.status !== 0) instrument(`npm pack ./${workspace} 失敗:\n${tail(step.output, 30)}`)
    const created = readdirSync(packDir).filter((name) => name.endsWith('.tgz') && !before.has(name))
    if (created.length !== 1) instrument(`npm pack ./${workspace} 應恰好產出一個 tgz,實際 ${created.length} 個`)
    const manifest = JSON.parse(readFileSync(join(REPO_ROOT, workspace, 'package.json'), 'utf8'))
    const path = join(packDir, created[0])
    const bytes = readFileSync(path)
    packed.push(Object.freeze({ name: manifest.name, version: manifest.version, path, integrity: sha512(bytes) }))
  }
  return packed
}

function lockAssertions(consumer, registry, packed) {
  const lock = JSON.parse(readFileSync(join(consumer, 'package-lock.json'), 'utf8'))
  const outside = Object.entries(lock.packages || {})
    .filter(([, entry]) => entry?.link !== true && typeof entry?.resolved === 'string' && !entry.resolved.startsWith(registry))
    .map(([key, entry]) => `${key} → ${entry.resolved}`)
  if (outside.length) fail(`鎖檔有 ${outside.length} 筆 resolved 不在鏡像底下(前 5 筆):\n  ${outside.slice(0, 5).join('\n  ')}`)
  const resolvedCount = Object.values(lock.packages || {}).filter((entry) => entry?.link !== true && typeof entry?.resolved === 'string').length
  if (resolvedCount < 50) instrument(`鎖檔只有 ${resolvedCount} 筆 resolved(全新專案應有數百筆)—— 不是真的安裝結果`)
  for (const item of packed) {
    const entry = lock.packages?.[`node_modules/${item.name}`]
    if (!entry) {
      if (REQUIRED_CONSUMER_PACKAGES.includes(item.name)) fail(`鎖檔沒有 node_modules/${item.name}`)
      continue
    }
    const expectedResolved = `${registry}${item.name}/-/${item.name.split('/').at(-1)}-${item.version}.tgz`
    if (entry.version !== item.version) fail(`鎖檔 ${item.name} 版號 ${entry.version} ≠ 本 commit 打包的 ${item.version}`)
    if (entry.resolved !== expectedResolved) fail(`鎖檔 ${item.name} resolved ${entry.resolved} ≠ 鏡像上的 ${expectedResolved}`)
    if (entry.integrity !== item.integrity) fail(`鎖檔 ${item.name} integrity ≠ 本 commit 打包出的位元組(裝到的不是這次的套件)`)
  }
  console.log(`· 鎖檔 ${resolvedCount} 筆 resolved 全在鏡像底下;${packed.filter((item) => lock.packages?.[`node_modules/${item.name}`]).map((item) => item.name).join(' / ')} 的 integrity = 本 commit 打包的位元組`)
}

function mirrorRouteAssertions(requests, packed) {
  const served = (predicate) => requests.some((record) => record.status === 200 && predicate(record))
  for (const item of packed.filter((entry) => REQUIRED_CONSUMER_PACKAGES.includes(entry.name))) {
    const file = `/${item.name}/-/${item.name.split('/').at(-1)}-${item.version}.tgz`
    if (!served((record) => record.method === 'GET' && decodeURIComponent(record.path) === file)) fail(`鏡像沒有送出 ${file}(鎖定安裝沒有經過鏡像拿本 commit 的套件)`)
  }
  if (!served((record) => record.path === '/-/npm/v1/keys')) fail('鏡像沒有被問過 /-/npm/v1/keys(簽章稽核沒有經過鏡像)')
  if (!served((record) => record.method === 'POST' && record.path.startsWith('/-/npm/v1/security/advisories/'))) fail('鏡像沒有被問過 /-/npm/v1/security/advisories/bulk(弱點稽核沒有經過鏡像)')
  console.log(`· 鏡像共處理 ${requests.length} 個請求;公鑰、弱點端點與本 commit 套件下載都經過鏡像`)
}

function withoutControlRows(text) {
  let next = text
  for (const row of CONTROL_ROWS) {
    const pattern = new RegExp(`\\n  Object\\.freeze\\(\\{ source: ${row.source}, url: '${row.url.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}'[\\s\\S]*?\\}\\),(?=\\n)`)
    if (!pattern.test(next)) instrument(`對照組 (a) 要拿掉的 source ${row.source}(${row.url})不在消費端 ${BOOTSTRAP_LIB}:更新本檔 CONTROL_ROWS`)
    next = next.replace(pattern, '')
  }
  return next
}

async function dispositionSources(path, tag) {
  const module = await import(`${pathToFileURL(path).href}?arm=${tag}`)
  if (!Array.isArray(module.TAR_ADVISORY_DISPOSITIONS)) instrument(`${BOOTSTRAP_LIB} 沒有匯出 TAR_ADVISORY_DISPOSITIONS`)
  return module.TAR_ADVISORY_DISPOSITIONS.map((row) => row.source)
}

function assertCleanWorktree(consumer, label) {
  const status = spawnSync('git', ['status', '--porcelain', '--untracked-files=all'], { cwd: consumer, encoding: 'utf8' })
  if (status.status !== 0) instrument(`git status 失敗:${status.stderr}`)
  if (status.stdout.trim()) fail(`${label}後消費端 worktree 不乾淨:\n${status.stdout}`)
}

async function main() {
  const options = parseArgs(process.argv.slice(2))
  if (!lstatSync(NPM_CLI, { throwIfNoEntry: false })?.isFile()) instrument('node_modules/npm 不在:先跑 npm run setup:dependencies')
  const scratch = realpathSync(mkdtempSync(join(realpathSync(tmpdir()), 'fresh-consumer-')))
  const packDir = join(scratch, 'pack')
  const extractDir = join(scratch, 'extract')
  const logDir = join(scratch, 'logs')
  const consumer = join(scratch, 'consumer')
  for (const dir of [packDir, extractDir, logDir]) mkdirSync(dir)
  console.log(`暫存資料夾:${scratch}`)
  const caPath = join(options.tlsDir, 'ca.pem')
  // 這條路只連本機鏡像:主機若有代理(沙箱 / 公司網路),127.0.0.1 一律直連;CI 的 npm_config_* 不帶進消費端。
  const noProxy = ['127.0.0.1', 'localhost', process.env.NO_PROXY || process.env.no_proxy].filter(Boolean).join(',')
  // npm 快取也是全新的一份(暫存資料夾內):不吃這台機器先前裝過的任何東西。
  const consumerEnv = {
    ...Object.fromEntries(Object.entries({ ...process.env, NO_PROXY: noProxy, no_proxy: noProxy }).filter(([key]) => !/^npm_config_/i.test(key))),
    npm_config_cache: join(scratch, 'npm-cache'),
  }
  // 使用者自己跑的 npm(建鎖檔、build)信任公司 CA 的常見設定;setup:all 不給,它只能經主機系統憑證庫信任鏡像。
  const plainNpmEnv = { ...consumerEnv, NODE_EXTRA_CA_CERTS: caPath }

  const packed = packReleaseTrain(packDir, logDir, consumerEnv)
  console.log(`· 打包:${packed.map((item) => `${item.name}@${item.version}`).join(' / ')}`)
  const designSystem = packed.find((item) => item.name === '@qijenchen/design-system')
  try {
    extractNpmTarball(readFileSync(designSystem.path), extractDir)
  } catch (error) {
    instrument(`解不開 ${designSystem.path}:${error.message}`)
  }
  const cliInit = join(extractDir, 'package', 'cli-init.mjs')
  if (!lstatSync(cliInit, { throwIfNoEntry: false })?.isFile()) instrument('解開的套件沒有 cli-init.mjs')

  const mirrorOptions = {
    tls: { keyPath: join(options.tlsDir, 'leaf.key'), certPath: join(options.tlsDir, 'leaf.pem') },
    localTarballs: packed.map((item) => item.path),
  }
  // 鏡像向上游拿資料時走主機的代理(有的話);CI 直連。
  const mirrorEnv = { ...process.env, NODE_USE_ENV_PROXY: '1' }
  let mirror = await spawnFakeNpmMirror(mirrorOptions, { workDir: scratch, env: mirrorEnv })
  const port = Number(new URL(mirror.origin).port)
  console.log(`· 本機鏡像:${mirror.registry}`)
  try {
    // ── 綠面:照 cli-init「下一步」──
    const init = run('qijenchen-ds-init', process.execPath, ['--', cliInit, consumer], { cwd: scratch, env: plainNpmEnv, logDir })
    if (!requireSuccess(init, '解出來的 qijenchen-ds-init')) return
    writeFileSync(join(consumer, REGISTRY_CONFIG), `${JSON.stringify({ schemaVersion: 1, registry: mirror.registry }, null, 2)}\n`)
    if (!requireSuccess(run('git init', 'git', ['init', '-q'], { cwd: consumer, env: consumerEnv, logDir }), 'git init')) return
    const lockStep = run('npm install --package-lock-only', process.execPath, ['--', NPM_CLI, 'install', '--package-lock-only', '--no-audit', '--no-fund', `--registry=${mirror.registry}`], { cwd: consumer, env: plainNpmEnv, timeoutMs: 15 * MINUTE, logDir })
    if (!requireSuccess(lockStep, 'npm install --package-lock-only(經鏡像)')) return
    lockAssertions(consumer, mirror.registry, packed)
    const gitIdentity = ['-c', 'user.name=fresh-consumer', '-c', 'user.email=fresh-consumer@invalid', '-c', 'commit.gpgsign=false']
    if (!requireSuccess(run('git add', 'git', ['add', '-A'], { cwd: consumer, env: consumerEnv, logDir }), 'git add')) return
    if (!requireSuccess(run('git commit', 'git', [...gitIdentity, 'commit', '-q', '-m', 'fresh consumer from packed release'], { cwd: consumer, env: consumerEnv, logDir }), 'git commit')) return
    const setup = run('npm run setup:all', process.execPath, ['--', NPM_CLI, 'run', 'setup:all'], { cwd: consumer, env: consumerEnv, timeoutMs: 20 * MINUTE, logDir })
    if (!requireSuccess(setup, 'npm run setup:all(鎖定安裝 + 簽章 + 弱點 + 治理檢查,經鏡像)')) return
    if (!setup.output.includes('scope=local-bootstrap')) fail('setup:all 結束碼 0 卻沒有印出 scope=local-bootstrap 的完成行')
    mirrorRouteAssertions(mirror.requests(), packed)
    const build = run('npm run build', process.execPath, ['--', NPM_CLI, 'run', 'build'], { cwd: consumer, env: plainNpmEnv, timeoutMs: 10 * MINUTE, logDir })
    if (!requireSuccess(build, 'npm run build')) return
    if (!lstatSync(join(consumer, 'apps/template/dist/index.html'), { throwIfNoEntry: false })?.isFile()) fail('build 結束碼 0 卻沒有 apps/template/dist/index.html')
    assertCleanWorktree(consumer, '綠面')
    console.log('✓ 綠面:全新專案經鏡像 npm 安裝、setup:all、build 都通過')

    // ── 對照組(一次只改一處,--dependencies-only 跑到依賴檢查為止)──
    const dependenciesOnly = (label) => run(label, process.execPath, ['--', join(consumer, 'scripts/setup-governance.mjs'), '--dependencies-only', '--root', consumer], { cwd: consumer, env: consumerEnv, timeoutMs: 20 * MINUTE, logDir })
    const configPath = join(consumer, REGISTRY_CONFIG)
    const configBytes = readFileSync(configPath)
    const expectRed = (step, label, mustInclude, mustNotInclude = []) => {
      if (step.status === 0) { fail(`對照組 ${label} 應該紅卻綠了`); return }
      const missing = mustInclude.filter((needle) => !step.output.includes(needle))
      const leaked = mustNotInclude.filter((needle) => step.output.includes(needle))
      if (missing.length) fail(`對照組 ${label} 紅了,但沒有指名 ${missing.join(' / ')}:\n${tail(step.output, 30)}`)
      if (leaked.length) fail(`對照組 ${label} 的輸出洩漏了 ${leaked.length} 個不該出現的字串`)
      if (!missing.length && !leaked.length) console.log(`✓ 對照組 ${label}:照預期紅,指名 ${mustInclude.join(' / ')}`)
    }

    writeFileSync(configPath, `${JSON.stringify({ schemaVersion: 1, registry: `http://127.0.0.1:${port}/` }, null, 2)}\n`)
    expectRed(dependenciesOnly('control-b-http'), '(b) 鏡像改 http://', ['GOV-NPM-REGISTRY-001'])
    const secret = `s3cret-${sha256(Buffer.from(String(Date.now()))).slice(0, 12)}`
    writeFileSync(configPath, `${JSON.stringify({ schemaVersion: 1, registry: `https://ci-user:${secret}@127.0.0.1:${port}/` }, null, 2)}\n`)
    expectRed(dependenciesOnly('control-c-credential-url'), '(c) 鏡像網址帶帳密', ['GOV-NPM-REGISTRY-001'], [secret])
    writeFileSync(configPath, configBytes)

    const bootstrapPath = join(consumer, BOOTSTRAP_LIB)
    const bootstrapBytes = readFileSync(bootstrapPath)
    const beforeSources = await dispositionSources(bootstrapPath, 'original')
    writeFileSync(bootstrapPath, withoutControlRows(bootstrapBytes.toString('utf8')))
    const afterSources = await dispositionSources(bootstrapPath, 'control-a')
    const removed = CONTROL_ROWS.map((row) => row.source)
    if (afterSources.length !== beforeSources.length - removed.length || afterSources.some((source) => removed.includes(source))) {
      writeFileSync(bootstrapPath, bootstrapBytes)
      instrument(`對照組 (a) 改完的副本仍有要拿掉的列,或拿掉的不只兩列(前 ${beforeSources.length} / 後 ${afterSources.length})`)
    }
    expectRed(dependenciesOnly('control-a-without-round9-rows'), '(a) 拿掉 round9 兩列 accepted-risk', CONTROL_ROWS.map((row) => `not-in-allowlist:${row.url}`))
    writeFileSync(bootstrapPath, bootstrapBytes)
    if (sha256(readFileSync(bootstrapPath)) !== sha256(bootstrapBytes)) fail('對照組 (a) 還原後位元組不同')

    await mirror.stop()
    mirror = await spawnFakeNpmMirror({ ...mirrorOptions, port, tamper: ['npm'] }, { workDir: scratch, env: mirrorEnv })
    expectRed(dependenciesOnly('control-d-tampered-npm'), '(d) 同網址改送竄改過的 npm tarball', ['SHA-512 differs from the committed lock'])
    const lockedNpm = JSON.parse(readFileSync(join(consumer, 'package-lock.json'), 'utf8')).packages?.['node_modules/npm']?.version
    if (!mirror.requests().some((record) => record.tampered === true && record.path === `/npm/-/npm-${lockedNpm}.tgz`)) {
      instrument('對照組 (d) 的鏡像紀錄沒有送出竄改過的 npm tarball —— 量不到就不能說擋下了')
    }
    assertCleanWorktree(consumer, '對照組還原')
  } finally {
    await mirror.stop()
    if (options.keep || failures.length) console.log(`暫存資料夾保留在 ${scratch}(logs/ 有每一步的完整輸出)`)
  }
}

const isMain = Boolean(process.argv[1]) && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))
if (isMain) {
  try {
    await main()
    if (failures.length) {
      console.error(`❌ FAIL:${failures.length} 項不如預期`)
      process.exit(1)
    }
    console.log('✅ PASS:本 commit 打包的三個套件經本機鏡像建全新專案 —— npm 安裝、setup:all(含簽章與弱點檢查)、build 全通過,四個對照組都照預期紅')
  } catch (error) {
    if (error instanceof InstrumentError) {
      console.error(`⚠️ 儀器失效(不是通過):${error.message}`)
      process.exit(2)
    }
    throw error
  }
}

export { withoutControlRows, CONTROL_ROWS }
