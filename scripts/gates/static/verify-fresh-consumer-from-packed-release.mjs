#!/usr/bin/env node
/**
 * @implements infra/governance/release-workflow.json#steps.id=readback 「npm-exact-version-fresh-consumer」 sha:df23858d45ae
 * @implements-reviewed 2026-12-15: readback 的完成條件加了「session-project-folder-synced」(BL-542 第 1 點;執行面 release-orchestrator.mjs sessionFolderSyncPlan / syncSessionFolder);本檔實作的那一條沒變,判定不用改
 * scripts/gates/static/verify-fresh-consumer-from-packed-release.mjs — 設計系統這一側的全新消費端檢查:打包候選、發布後讀回(BL-220 → 0.1.0-beta.164 BL-514 / BL-516)
 *
 * 0.1.0-beta.164 起,「經各種 registry 形狀建全新專案、跑它自己的 CI 步驟、升級」全部住在共用安裝驗證(產品與設計系統同一支):
 *   scripts/lib/registry-install-runner.mjs(執行面)+ scripts/lib/registry-install-verification.mjs(純函式)。
 *   本檔只留設計系統專屬的兩段,不再有第二份 http / 封閉網路 / 要 token / 只開 npm 的回合(原 mainPacked、tokenMirrorRound、
 *   registryModeRound、mainUpgradeDryRun、npmOnlyUpgradeRound 已併進共用那一支;對照組 (a)(c)(d)(g)(h1–h3)(i)(j) 定義在 runner 檔頭)。
 *
 * @gate-contract
 *   保證: --pack-only:照 release.yml「Pack the exact three-package release train」打出三個套件(同一支鎖檔釘的 npm、同一組參數),
 *         外加一份 SHA512SUMS(`sha512sum` 格式:<hex>  <檔名>,每個 .tgz 一行)並印在 job summary —— CI 的打包 job 把這個資料夾上傳成 artifact,
 *         共用驗證的每一格與下游(TT 的 workspace)都從 artifact 下載同一份位元組,不各自重打。
 *         --published / --latest-published:npm registry 上的 exact 版號(三個套件)在空資料夾以一般網路建全新專案 → setup:all → build,
 *         對照組 (e)(f)(下方)照預期紅;讀不到那一版就有上限的重試等傳播。真斷網、官方直連 / 經代理的發布後回合在共用驗證的 --published
 *        (verify-published-consumer.yml 另一個 job)。
 *   紅: --pack-only:沒先 build:lib、某個套件打出來不是恰好一個 tgz = 儀器失效(exit 2)。
 *       --published:對照組 (e) 網址改 ftp://(每一版都擋的 scheme)→ GOV-NPM-REGISTRY-001、(f) 拿掉那一版消費端副本裡現在放行的豁免列
 *      (exposure-0 與還沒到期的 accepted-risk)→ 依賴檢查擋、指名的 not-in-allowlist 全在拿掉的列裡;任一沒紅 = exit 1。
 *       npm 上一直讀不到那一版(複寫傳播)= exit 3,與「裝了但壞」分開。
 *   綠: --pack-only:三個 tgz + SHA512SUMS 三行,與檔案逐一相符(寫完立刻重讀重算)。
 *       --published:三個套件那一版在 npm 讀得到(有上限的重試等傳播)、鎖檔兩個 @qijenchen 套件的 integrity = registry 公布的值、
 *       setup:all 與 build 通過、兩個對照組照預期紅。
 *
 * 為何存在(user 2026-12-03:「要確保 npm package 也能正常建置等價環境」):tar 新公告讓下游 setup:all 紅,DS 的 CI 卻全綠 ——
 * 發布前沒有任何一道真的「打包 → 全新專案 → 真 npm 安裝 → setup:all(含依賴安全檢查)→ build」。
 *
 * 打包(--pack-only=<資料夾>):同一支 npm(鎖檔釘的 11.19.0,node_modules/npm)、同一組參數
 *   `pack ./packages/<x> --pack-destination <dir> --json --ignore-scripts`、剝掉 npm_config_*;只有輸出資料夾不同
 *  (run-verified-npm.mjs 把目的地鎖死在 release-artifacts/,這裡由呼叫端指定)。
 *
 * 發布後模式(2026-12-04,user:「此外，每次發版都要確保 npm package 可以如期建置等價環境，且不會壞掉不會被阻擋」):
 *   - 發布後:.github/workflows/verify-published-consumer.yml 由 release:auto 以 exact 版號派工;release-orchestrator.mjs 讀它的結論,
 *     沒過 = readback 未完成(infra/governance/release-workflow.json readback 的 npm-exact-version-fresh-consumer)。
 *   - 每天:同一個 workflow 排程對 npm 上最新發布的那一版(latest / beta 通道較新者)跑,紅了開 issue —— 抓「發版之間才出現的安全公告擋住下游 setup:all」(tar 那次)。
 *   - 等傳播:publish 成功不等於全新安裝讀得到(registry 複寫與 CDN);npm view / pack / 建鎖檔遇到 E404 / ETARGET / 讀不到那一版,
 *     每 30 秒重試到 --propagation-timeout-minutes(預設 20)。期限到仍讀不到 = exit 3「還沒傳播到」;讀得到之後任何一步失敗 = exit 1「裝了但壞」。
 *     參照:@octorelease/npm 發布後驗新版裝得起來、Flavio Copes「publish 成功不是最終證明,從 npm 全新安裝才是」(建議 CI 重試)。
 *
 * 退出碼:0 = 全綠;1 = 任何一步不如預期;2 = 儀器失效 —— 不讀成通過;3 = (--published)等複寫傳播的期限內 npm 一直讀不到那一版。
 *
 * 用法:node scripts/gates/static/verify-fresh-consumer-from-packed-release.mjs --pack-only=<輸出資料夾>
 *       node scripts/gates/static/verify-fresh-consumer-from-packed-release.mjs (--published=<exact 版號> | --latest-published) [--propagation-timeout-minutes=N] [--keep]
 *       node scripts/gates/static/verify-fresh-consumer-from-packed-release.mjs --print-latest-published
 *       共用驗證(CI 每一格):node scripts/lib/registry-install-runner.mjs --candidate=<三個 tgz,逗號分隔> --mode=<m> --round=<r>
 */

import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { compareReleaseVersions } from '../../lib/consumer-control-plane-policy.mjs'
import { extractNpmTarball } from '../../tests/test-product-template-init.mjs'
import { isDirectRun } from '../../lib/direct-run.mjs'
import {
  InstrumentFailure,
  previousPublishedVersion,
  selectAdvisoryControlRows,
  upgradeDryRunProblems,
  withoutDispositionRows,
} from '../../lib/registry-install-verification.mjs'
import { UPGRADE_CONTROL_DEPENDENCY } from '../../lib/registry-install-runner.mjs'

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const NPM_CLI = join(REPO_ROOT, 'node_modules/npm/bin/npm-cli.js')
// release.yml「Pack the exact three-package release train」的三個套件,順序照該步驟。
const RELEASE_PACKAGES = Object.freeze(['packages/design-system', 'packages/storybook-config', 'packages/governance'])
// 消費端專案一定會裝到的兩個(範本 package.json dependencies);governance 套件也由鏡像供應,有裝到就同樣核對位元組。
const REQUIRED_CONSUMER_PACKAGES = Object.freeze(['@qijenchen/design-system', '@qijenchen/storybook-config'])
const BOOTSTRAP_LIB = 'scripts/lib/governance-dependency-bootstrap.mjs'
const REGISTRY_CONFIG = 'governance/npm-registry.json'
const MINUTE = 60_000

// 與共用驗證同一個類別:lib 的 withoutDispositionRows 丟的儀器失效也走 exit 2。
const InstrumentError = InstrumentFailure
const instrument = (message) => { throw new InstrumentError(message) }
const failures = []
const fail = (message) => { failures.push(message); console.error(`❌ ${message}`) }
const sha512 = (bytes) => `sha512-${createHash('sha512').update(bytes).digest('base64')}`
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')
const tail = (text, lines = 60) => String(text || '').split('\n').slice(-lines).join('\n')

const EXACT_VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/

function parseArgs(argv) {
  const options = { packOnly: null, keep: false, published: null, latestPublished: false, printLatestPublished: false, propagationMinutes: 20 }
  for (const arg of argv) {
    if (arg.startsWith('--pack-only=')) options.packOnly = resolve(arg.slice('--pack-only='.length))
    else if (arg === '--keep') options.keep = true
    else if (arg.startsWith('--published=')) options.published = arg.slice('--published='.length)
    else if (arg === '--latest-published') options.latestPublished = true
    else if (arg === '--print-latest-published') options.printLatestPublished = true
    else if (arg.startsWith('--propagation-timeout-minutes=')) options.propagationMinutes = Number(arg.slice('--propagation-timeout-minutes='.length))
    else instrument(`不認得的參數:${arg}(用法見檔頭;0.1.0-beta.164 起 --tls-dir / --upgrade-dry-run 併進 scripts/lib/registry-install-runner.mjs 的 --mode / --round)`)
  }
  if (options.printLatestPublished) return options
  if (options.packOnly) {
    if (options.published !== null || options.latestPublished) instrument('--pack-only 只打包,不能與 --published / --latest-published 併用')
    return options
  }
  if (options.published === null && !options.latestPublished) instrument('缺模式:--pack-only=<資料夾> / --published=<版號> / --latest-published / --print-latest-published 擇一')
  if (options.published !== null && options.latestPublished) instrument('--published 與 --latest-published 只能擇一')
  if (options.published !== null && !EXACT_VERSION.test(options.published)) instrument(`--published 要 exact 版號(例 0.1.0-beta.160),實際:${options.published}`)
  if (!Number.isInteger(options.propagationMinutes) || options.propagationMinutes < 1 || options.propagationMinutes > 60) instrument('--propagation-timeout-minutes 要 1–60 的整數')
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

function lockAssertions(consumer, registry, packed, source = '本 commit 打包') {
  const lock = JSON.parse(readFileSync(join(consumer, 'package-lock.json'), 'utf8'))
  const outside = Object.entries(lock.packages || {})
    .filter(([, entry]) => entry?.link !== true && typeof entry?.resolved === 'string' && !entry.resolved.startsWith(registry))
    .map(([key, entry]) => `${key} → ${entry.resolved}`)
  if (outside.length) fail(`鎖檔有 ${outside.length} 筆 resolved 不在 ${registry} 底下(前 5 筆):\n  ${outside.slice(0, 5).join('\n  ')}`)
  const resolvedCount = Object.values(lock.packages || {}).filter((entry) => entry?.link !== true && typeof entry?.resolved === 'string').length
  if (resolvedCount < 50) instrument(`鎖檔只有 ${resolvedCount} 筆 resolved(全新專案應有數百筆)—— 不是真的安裝結果`)
  for (const item of packed) {
    const entry = lock.packages?.[`node_modules/${item.name}`]
    if (!entry) {
      if (REQUIRED_CONSUMER_PACKAGES.includes(item.name)) fail(`鎖檔沒有 node_modules/${item.name}`)
      continue
    }
    const expectedResolved = `${registry}${item.name}/-/${item.name.split('/').at(-1)}-${item.version}.tgz`
    if (entry.version !== item.version) fail(`鎖檔 ${item.name} 版號 ${entry.version} ≠ ${source}的 ${item.version}`)
    if (entry.resolved !== expectedResolved) fail(`鎖檔 ${item.name} resolved ${entry.resolved} ≠ ${expectedResolved}`)
    if (entry.integrity !== item.integrity) fail(`鎖檔 ${item.name} integrity ≠ ${source}的位元組(裝到的不是這次的套件)`)
  }
  console.log(`· 鎖檔 ${resolvedCount} 筆 resolved 全在 ${registry} 底下;${packed.filter((item) => lock.packages?.[`node_modules/${item.name}`]).map((item) => item.name).join(' / ')} 的 integrity = ${source}的位元組`)
}

function assertCleanWorktree(consumer, label) {
  const status = spawnSync('git', ['status', '--porcelain', '--untracked-files=all'], { cwd: consumer, encoding: 'utf8' })
  if (status.status !== 0) instrument(`git status 失敗:${status.stderr}`)
  if (status.stdout.trim()) fail(`${label}後消費端 worktree 不乾淨:\n${status.stdout}`)
}

/** SHA512SUMS 的內容(`sha512sum` / `shasum -a 512 -c` 讀得懂的格式:<小寫 hex>  <檔名>,照檔名排序、結尾換行)。 */
export function sha512sumsText(files) {
  return [...files].sort((a, b) => a.name.localeCompare(b.name)).map((file) => `${createHash('sha512').update(file.bytes).digest('hex')}  ${file.name}`).join('\n') + '\n'
}

/** --pack-only:三個 tgz + SHA512SUMS 寫進 outDir(必須是空的或不存在),寫完重讀重算一次;印到 job summary。 */
function mainPackOnly(options) {
  if (!lstatSync(NPM_CLI, { throwIfNoEntry: false })?.isFile()) instrument('node_modules/npm 不在:先跑 npm run setup:dependencies')
  const outDir = options.packOnly
  mkdirSync(outDir, { recursive: true })
  if (readdirSync(outDir).length) instrument(`${outDir} 不是空的:打包輸出要一個全新的資料夾(不混到舊的 tgz)`)
  const logDir = realpathSync(mkdtempSync(join(realpathSync(tmpdir()), 'pack-release-train-logs-')))
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^npm_config_/i.test(key)))
  const packed = packReleaseTrain(outDir, logDir, env)
  const sums = sha512sumsText(packed.map((item) => ({ name: item.path.split('/').at(-1), bytes: readFileSync(item.path) })))
  writeFileSync(join(outDir, 'SHA512SUMS'), sums)
  const reread = sha512sumsText(readdirSync(outDir).filter((name) => name.endsWith('.tgz')).map((name) => ({ name, bytes: readFileSync(join(outDir, name)) })))
  if (reread !== readFileSync(join(outDir, 'SHA512SUMS'), 'utf8') || reread.trim().split('\n').length !== packed.length) instrument('SHA512SUMS 重讀重算不相符')
  for (const item of packed) console.log(`· ${item.name}@${item.version} → ${item.path}(${item.integrity.slice(0, 22)}…)`)
  console.log(`SHA512SUMS:\n${sums}`)
  if (process.env.GITHUB_STEP_SUMMARY) {
    writeFileSync(process.env.GITHUB_STEP_SUMMARY, [
      '### 候選套件(本 commit 打包,artifact 內含這三個 .tgz 與 SHA512SUMS)', '',
      '| 套件 | 版號 | 檔名 |', '|---|---|---|',
      ...packed.map((item) => `| ${item.name} | ${item.version} | ${item.path.split('/').at(-1)} |`), '',
      '下載後驗:`sha512sum -c SHA512SUMS`(macOS:`shasum -a 512 -c SHA512SUMS`)', '',
      '```', sums.trimEnd(), '```', '',
    ].join('\n'), { flag: 'a' })
  }
}

const OFFICIAL_REGISTRY = 'https://registry.npmjs.org/'
const PUBLISHED_PACKAGES = Object.freeze(['@qijenchen/design-system', '@qijenchen/storybook-config', '@qijenchen/governance'])
const PROPAGATION_INTERVAL_MS = 30_000
class NotPropagatedError extends Error {}
let publishedTarget = null
const sleepSync = (ms) => { if (ms > 0) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms) }

/**
 * npm 讀不到「我們這一版」的樣子(傳播中)vs 其他失敗。npm view 對不存在的版號是 exit 0、空輸出,由呼叫端另判。
 * 只有輸出指名我們發布的 <套件>@<版號> 才算傳播中:別的套件 ETARGET(例 2026-12-03 上游 @tanstack/virtual-core 空窗)
 * 是下游當下真的裝不起來 = 壞,不是「我們這一版還沒傳播到」。
 */
export function classifyNpmFetchFailure(output, targets = []) {
  const text = String(output || '')
  if (!/\bE404\b|\bETARGET\b|No matching version found|is not in this registry|notarget/i.test(text)) return 'other'
  return targets.some((target) => text.includes(target)) ? 'not-propagated' : 'other'
}

/**
 * `npm view <pkg> dist-tags --json` 的輸出 → 最新發布的那一版:發布通道 latest / beta 兩個 tag 裡版號較新的那個
 *(發布只准這兩個通道,哪一版掛哪個由 scripts/tools/release-npm-lib.mjs releaseNpmDistTag 決定。兩個都看、取較新的:
 * 0.1.0-beta.167 之前試用版只掛 beta,latest 停在很舊的版號(2026-12-04 實測 latest=0.1.0-beta.96、beta=0.1.0-beta.159);
 * BL-508 起沒有正式版之前試用版改掛 latest,beta 由發布後另移、可能沒跟上)。只接受 exact 版號;兩個都沒有 = null。
 */
export function newestFromDistTags(json) {
  let tags
  try { tags = JSON.parse(json) } catch { return null }
  if (!tags || typeof tags !== 'object') return null
  const candidates = ['latest', 'beta'].map((name) => tags[name]).filter((value) => typeof value === 'string' && EXACT_VERSION.test(value))
  return candidates.sort(compareReleaseVersions).at(-1) ?? null
}

// 對照組 (f) 的選列與拿列(selectAdvisoryControlRows / withoutDispositionRows)住在 scripts/lib/registry-install-verification.mjs,
// 共用驗證的對照組 (a) 用同一支;沿革(0.1.0-beta.160 N13、BL-194 採「升版時把不再被報出的列移出清單」)寫在那裡。

function npmRead(label, args, env, logDir) {
  return run(label, process.execPath, ['--', NPM_CLI, ...args, `--registry=${OFFICIAL_REGISTRY}`], { cwd: tmpdir(), env, timeoutMs: 3 * MINUTE, logDir })
}

/**
 * 這台機器連不上網路的樣子(DNS / 連線 / 逾時)。發布後模式在 GitHub Actions 有網路的 runner 上跑;這種失敗是檢查本身沒跑完
 *(exit 2 儀器失效),不能寫成「裝了但壞」—— 那會讓每日 issue 指控一個不存在的問題(M32 第四題)。依賴檢查擋下的
 * not-in-allowlist / 簽章 / 治理診斷碼都不會長這樣。2026-12-04 本機沙箱實測:setup:all 在 `getaddrinfo ENOTFOUND registry.npmjs.org` 停下。
 */
export function isNetworkFailure(output) {
  const text = String(output || '')
  return /\b(?:ENOTFOUND|EAI_AGAIN|ECONNRESET|ECONNREFUSED|ETIMEDOUT|ENETUNREACH|EHOSTUNREACH)\b/.test(text) && !/not-in-allowlist:|GOV-[A-Z-]+-\d{3}:(?!role-specific governance setup failed)/.test(text)
}

/** 有上限的重試:step() 回 { ok, output, notPropagated };期限內讀不到 → NotPropagatedError;其他失敗立刻回傳。 */
function untilPropagated(what, deadline, step) {
  for (let attempt = 1; ; attempt += 1) {
    const result = step(attempt)
    if (result.ok || !result.notPropagated) return result
    if (Date.now() + PROPAGATION_INTERVAL_MS > deadline) {
      throw new NotPropagatedError(`${what}:等複寫傳播的期限內(${attempt} 次)npm 一直讀不到。最後一次輸出:\n${tail(result.output, 12)}`)
    }
    console.log(`  … ${what} 還讀不到(第 ${attempt} 次),${PROPAGATION_INTERVAL_MS / 1000} 秒後重試`)
    sleepSync(PROPAGATION_INTERVAL_MS)
  }
}

export function resolveLatestPublished(env = process.env, logDir = undefined) {
  const step = npmRead('npm view dist-tags', ['view', '@qijenchen/design-system', 'dist-tags', '--json'], env, logDir)
  if (step.status !== 0) instrument(`讀不到 @qijenchen/design-system 的 dist-tags:\n${tail(step.output, 12)}`)
  const newest = newestFromDistTags(step.stdout)
  if (!newest) instrument(`@qijenchen/design-system 的 dist-tags(latest / beta)沒有 exact 版號:${step.stdout.slice(0, 200)}`)
  return newest
}

async function mainPublished(options) {
  if (!lstatSync(NPM_CLI, { throwIfNoEntry: false })?.isFile()) instrument('node_modules/npm 不在:先跑 npm run setup:dependencies')
  const scratch = realpathSync(mkdtempSync(join(realpathSync(tmpdir()), 'published-consumer-')))
  const packDir = join(scratch, 'pack')
  const extractDir = join(scratch, 'extract')
  const logDir = join(scratch, 'logs')
  const consumer = join(scratch, 'consumer')
  for (const dir of [packDir, extractDir, logDir]) mkdirSync(dir)
  console.log(`暫存資料夾:${scratch}`)
  // 全新的 npm 快取、不帶 CI 的 npm_config_*:不吃這台機器先前裝過的任何東西。官方 registry,不設鏡像。
  const consumerEnv = {
    ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^npm_config_/i.test(key))),
    npm_config_cache: join(scratch, 'npm-cache'),
  }
  const version = options.latestPublished ? resolveLatestPublished(consumerEnv, logDir) : options.published
  publishedTarget = version
  const targets = PUBLISHED_PACKAGES.map((name) => `${name}@${version}`)
  console.log(`· 對象:npm 上的 ${PUBLISHED_PACKAGES.map((name) => `${name}@${version}`).join(' / ')}`)
  const deadline = Date.now() + options.propagationMinutes * MINUTE
  try {
    // 1. 三個套件那一版在 npm 讀得到(等傳播),拿 registry 公布的 integrity
    const published = []
    for (const name of PUBLISHED_PACKAGES) {
      const view = untilPropagated(`${name}@${version}`, deadline, (attempt) => {
        const step = npmRead(`npm view ${name}@${version} try ${attempt}`, ['view', `${name}@${version}`, 'dist.integrity', '--json'], consumerEnv, logDir)
        let integrity = null
        try { integrity = JSON.parse(step.stdout || 'null') } catch { integrity = null }
        const ok = step.status === 0 && typeof integrity === 'string' && integrity.startsWith('sha512-')
        return { ok, integrity, output: step.output, notPropagated: !ok && (step.status === 0 || classifyNpmFetchFailure(step.output, targets) === 'not-propagated') }
      })
      if (!view.ok) { fail(`npm view ${name}@${version} 失敗(不是傳播中):\n${tail(view.output)}`); return }
      published.push(Object.freeze({ name, version, integrity: view.integrity }))
    }
    console.log(`· npm 上讀得到:${published.map((item) => `${item.name}@${item.version}`).join(' / ')}`)

    // 2. 從 registry 拿 design-system 那一版的 tarball,解開、跑它附的 qijenchen-ds-init(= 使用者 npx 拿到的那一份)
    const pack = untilPropagated(`npm pack @qijenchen/design-system@${version}`, deadline, (attempt) => {
      const step = run(`npm pack design-system try ${attempt}`, process.execPath, ['--', NPM_CLI, 'pack', `@qijenchen/design-system@${version}`, '--pack-destination', packDir, '--json', `--registry=${OFFICIAL_REGISTRY}`], { cwd: scratch, env: consumerEnv, logDir })
      return { ok: step.status === 0, output: step.output, notPropagated: step.status !== 0 && classifyNpmFetchFailure(step.output, targets) === 'not-propagated' }
    })
    if (!requireSuccess({ status: pack.ok ? 0 : 1, output: pack.output }, `npm pack @qijenchen/design-system@${version}`)) return
    const tarballs = readdirSync(packDir).filter((name) => name.endsWith('.tgz'))
    if (tarballs.length !== 1) instrument(`npm pack 應恰好產出一個 tgz,實際 ${tarballs.length} 個`)
    const tarball = readFileSync(join(packDir, tarballs[0]))
    const designSystem = published.find((item) => item.name === '@qijenchen/design-system')
    if (sha512(tarball) !== designSystem.integrity) fail(`npm pack 拿到的 tarball ≠ registry 公布的 integrity(${designSystem.integrity})`)
    try {
      extractNpmTarball(tarball, extractDir)
    } catch (error) {
      instrument(`解不開 ${tarballs[0]}:${error.message}`)
    }
    const cliInit = join(extractDir, 'package', 'cli-init.mjs')
    if (!lstatSync(cliInit, { throwIfNoEntry: false })?.isFile()) instrument('解開的套件沒有 cli-init.mjs')

    // 3. 照 cli-init「下一步」:git init → npm install --package-lock-only → 提交 → setup:all → build
    const init = run('qijenchen-ds-init', process.execPath, ['--', cliInit, consumer], { cwd: scratch, env: consumerEnv, logDir })
    if (!requireSuccess(init, '解出來的 qijenchen-ds-init')) return
    if (!requireSuccess(run('git init', 'git', ['init', '-q'], { cwd: consumer, env: consumerEnv, logDir }), 'git init')) return
    const lockStep = untilPropagated('npm install --package-lock-only', deadline, (attempt) => {
      const step = run(`npm install --package-lock-only try ${attempt}`, process.execPath, ['--', NPM_CLI, 'install', '--package-lock-only', '--no-audit', '--no-fund', `--registry=${OFFICIAL_REGISTRY}`], { cwd: consumer, env: consumerEnv, timeoutMs: 15 * MINUTE, logDir })
      return { ok: step.status === 0, output: step.output, notPropagated: step.status !== 0 && classifyNpmFetchFailure(step.output, targets) === 'not-propagated' }
    })
    if (!requireSuccess({ status: lockStep.ok ? 0 : 1, output: lockStep.output }, 'npm install --package-lock-only')) return
    lockAssertions(consumer, OFFICIAL_REGISTRY, published, `npm 上 ${version} `)
    const gitIdentity = ['-c', 'user.name=published-consumer', '-c', 'user.email=published-consumer@invalid', '-c', 'commit.gpgsign=false']
    if (!requireSuccess(run('git add', 'git', ['add', '-A'], { cwd: consumer, env: consumerEnv, logDir }), 'git add')) return
    if (!requireSuccess(run('git commit', 'git', [...gitIdentity, 'commit', '-q', '-m', `fresh consumer from npm ${version}`], { cwd: consumer, env: consumerEnv, logDir }), 'git commit')) return
    const setup = run('npm run setup:all', process.execPath, ['--', NPM_CLI, 'run', 'setup:all'], { cwd: consumer, env: consumerEnv, timeoutMs: 20 * MINUTE, logDir })
    if (setup.status !== 0 && isNetworkFailure(setup.output)) instrument(`setup:all 連不上網路(不是通過,也不能判成壞):\n${tail(setup.output, 12)}`)
    if (!requireSuccess(setup, 'npm run setup:all(鎖定安裝 + 簽章 + 弱點 + 治理檢查)—— 裝了但被擋:下游照 README 建專案會停在這裡')) return
    if (!setup.output.includes('scope=local-bootstrap')) fail('setup:all 結束碼 0 卻沒有印出 scope=local-bootstrap 的完成行')
    const build = run('npm run build', process.execPath, ['--', NPM_CLI, 'run', 'build'], { cwd: consumer, env: consumerEnv, timeoutMs: 10 * MINUTE, logDir })
    if (!requireSuccess(build, 'npm run build —— 裝了但建置失敗')) return
    if (!lstatSync(join(consumer, 'apps/template/dist/index.html'), { throwIfNoEntry: false })?.isFile()) fail('build 結束碼 0 卻沒有 apps/template/dist/index.html')
    assertCleanWorktree(consumer, '綠面')
    console.log(`✓ 綠面:npm 上的 ${version} 在空資料夾 npm 安裝、setup:all、build 都通過`)

    // 4. 對照組(一次只改一處,--dependencies-only 跑到依賴檢查為止;改完還原)
    const dependenciesOnly = (label) => run(label, process.execPath, ['--', join(consumer, 'scripts/setup-governance.mjs'), '--dependencies-only', '--root', consumer], { cwd: consumer, env: consumerEnv, timeoutMs: 20 * MINUTE, logDir })
    const configPath = join(consumer, REGISTRY_CONFIG)
    const configBefore = lstatSync(configPath, { throwIfNoEntry: false }) ? readFileSync(configPath) : null
    // 0.1.0-beta.163 起 http:// 照收(BL-511),所以改用每一版都擋的非 http(s) scheme:ftp:// 在 ≤ beta.162(只收 https)與
    // ≥ beta.163(收 https / http)都是 GOV-NPM-REGISTRY-001 —— 發布後與每天對最新版跑的這一段,換版不會誤紅。
    writeFileSync(configPath, `${JSON.stringify({ schemaVersion: 1, registry: 'ftp://127.0.0.1:9/' }, null, 2)}\n`)
    const schemeControl = dependenciesOnly('control-e-scheme')
    if (schemeControl.status === 0) fail('對照組 (e) 網址改 ftp:// 應該紅卻綠了')
    else if (!schemeControl.output.includes('GOV-NPM-REGISTRY-001')) fail(`對照組 (e) 紅了,但沒有指名 GOV-NPM-REGISTRY-001:\n${tail(schemeControl.output, 30)}`)
    else console.log('✓ 對照組 (e) 網址改 ftp://:照預期紅,指名 GOV-NPM-REGISTRY-001')
    if (configBefore) writeFileSync(configPath, configBefore)
    else rmSync(configPath)

    const bootstrapPath = join(consumer, BOOTSTRAP_LIB)
    const bootstrapBytes = readFileSync(bootstrapPath)
    const module = await import(`${pathToFileURL(bootstrapPath).href}?arm=published-original`)
    if (!Array.isArray(module.TAR_ADVISORY_DISPOSITIONS)) instrument(`${BOOTSTRAP_LIB} 沒有匯出 TAR_ADVISORY_DISPOSITIONS`)
    const today = new Date().toISOString().slice(0, 10)
    const controlRows = selectAdvisoryControlRows(module.TAR_ADVISORY_DISPOSITIONS, today)
    if (controlRows.length === 0) instrument(`對照組 (f) 做不出來:${version} 的消費端副本沒有任何放行中的豁免列(exposure-0 / 還沒到期的 accepted-risk)—— 換一個會讓依賴檢查擋的對照組再跑`)
    writeFileSync(bootstrapPath, withoutDispositionRows(bootstrapBytes.toString('utf8'), controlRows))
    const advisoryControl = dependenciesOnly('control-f-without-accepted-risk')
    writeFileSync(bootstrapPath, bootstrapBytes)
    const removedUrls = new Set(controlRows.map((row) => row.url))
    const named = [...advisoryControl.output.matchAll(/not-in-allowlist:(https:\/\/github\.com\/advisories\/GHSA-[0-9a-z-]+)/g)].map((match) => match[1])
    if (advisoryControl.status === 0) fail(`對照組 (f) 拿掉 ${controlRows.length} 列放行中的豁免 應該紅卻綠了`)
    else if (named.length === 0 || named.some((url) => !removedUrls.has(url))) fail(`對照組 (f) 紅了,但指名的 not-in-allowlist 不是拿掉的那幾列(指名 ${named.length} 則):\n${tail(advisoryControl.output, 30)}`)
    else console.log(`✓ 對照組 (f) 拿掉 ${controlRows.length} 列放行中的豁免(exposure-0 / 還沒到期的 accepted-risk):照預期紅,指名 ${new Set(named).size} 則 not-in-allowlist,全在拿掉的列裡`)
    if (sha256(readFileSync(bootstrapPath)) !== sha256(bootstrapBytes)) fail('對照組 (f) 還原後位元組不同')
    assertCleanWorktree(consumer, '對照組還原')
  } finally {
    if (options.keep || failures.length) console.log(`暫存資料夾保留在 ${scratch}(logs/ 有每一步的完整輸出)`)
  }
  return version
}

/** GitHub Actions 讀得到的結論(workflow 依它分「還沒傳播到 / 裝了但壞 / 儀器失效」;本機沒有這兩個環境變數就不寫)。 */
function reportOutcome(outcome, message) {
  if (process.env.GITHUB_OUTPUT) writeFileSync(process.env.GITHUB_OUTPUT, `outcome=${outcome}\nversion=${publishedTarget ?? ''}\n`, { flag: 'a' })
  if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, `### 全新專案檢查:${outcome}\n\n${message}\n`, { flag: 'a' })
}


const isMain = isDirectRun(import.meta.url)
if (isMain) {
  let mode = 'published'
  try {
    const options = parseArgs(process.argv.slice(2))
    if (options.printLatestPublished) {
      // 自己的一次性 npm 快取(不讀寫這台機器的 ~/.npm)
      const cache = realpathSync(mkdtempSync(join(realpathSync(tmpdir()), 'latest-published-cache-')))
      try {
        console.log(resolveLatestPublished({ ...process.env, npm_config_cache: cache }))
      } finally {
        rmSync(cache, { recursive: true, force: true })
      }
      process.exit(0)
    }
    if (options.packOnly) {
      mode = 'pack'
      mainPackOnly(options)
      console.log(`✅ PASS:三個套件打包完成,SHA512SUMS 已寫進 ${options.packOnly}`)
      process.exit(0)
    }
    await mainPublished(options)
    const version = publishedTarget
    if (failures.length) {
      const message = `npm 上的 ${version ?? '(版號)'} 讀得到,但全新專案沒過(${failures.length} 項):裝了但壞 / 被擋 —— 下游照 README 建專案會停在同一步`
      console.error(`❌ FAIL:${message}`)
      reportOutcome('broken', `${message}\n\n${failures.map((item) => `- ${item.split('\n')[0]}`).join('\n')}`)
      process.exit(1)
    }
    const passMessage = `npm 上的 ${version} 在空資料夾建全新專案 —— npm 安裝、setup:all(含簽章與弱點檢查)、build 全通過,兩個對照組都照預期紅`
    console.log(`✅ PASS:${passMessage}`)
    reportOutcome('pass', passMessage)
  } catch (error) {
    if (error instanceof NotPropagatedError) {
      console.error(`⏳ 還沒傳播到(不是建置失敗):${error.message}`)
      reportOutcome('not-propagated', error.message)
      process.exit(3)
    }
    if (error instanceof InstrumentError) {
      console.error(`⚠️ 儀器失效(不是通過):${error.message}`)
      if (mode === 'published') reportOutcome('instrument', error.message)
      process.exit(2)
    }
    throw error
  }
}

// 升級 dry-run 的判定與上一版選法搬進共用驗證;這裡照舊匯出給 infra/governance/test/release-workflow.test.mjs(同一支、不是副本)。
export { EXACT_VERSION, previousPublishedVersion, selectAdvisoryControlRows, upgradeDryRunProblems, withoutDispositionRows, UPGRADE_CONTROL_DEPENDENCY }
