#!/usr/bin/env node
/**
 * @implements infra/governance/release-workflow.json#steps.id=readback 「npm-exact-version-fresh-consumer」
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
 *         --published / --latest-published(0.1.0-beta.167 起只等傳播,BL-559):npm registry 上的 exact 版號(三個套件)讀得到、
 *         tarball 拿得到且位元組 = registry 公布的 integrity;讀不到就有上限的重試等傳播。讀得到之後的全新專案(npm exec init → 那個 repo
 *         自己的 CI 步驟 → 對照組 offline / (c) / (a) / (e))由 verify-published-consumer.yml 同一個 job 的下一步(共用驗證 --published)接手;
 *         0.1.0-beta.166 以前本檔自己再建一次全新專案 → setup:all → build + 對照組 (e)(f),與共用驗證重複(兩支都不是對方的子集:
 *         等傳播與 exit 3 分類、version output、排程最新版留在本檔,(e) 搬進共用驗證,其餘只留共用那一支)。
 *   紅: --pack-only:沒先 build:lib、某個套件打出來不是恰好一個 tgz = 儀器失效(exit 2)。
 *       --published:讀得到之後 npm view / npm pack 失敗(不是傳播中)或 tarball 位元組 ≠ registry 公布的 integrity = exit 1;
 *       npm 上一直讀不到那一版(複寫傳播)= exit 3,與「壞」分開;連不上網路 = exit 2(儀器失效,不指控套件)。
 *   綠: --pack-only:三個 tgz + SHA512SUMS 三行,與檔案逐一相符(寫完立刻重讀重算)。
 *       --published:三個套件那一版在 npm 讀得到、tarball 拿得到(都有上限的重試等傳播)、位元組 = registry 公布的 integrity。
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
 *   - 等傳播:publish 成功不等於全新安裝讀得到(registry 複寫與 CDN);npm view / pack 遇到 E404 / ETARGET / 讀不到那一版,
 *     每 30 秒重試到 --propagation-timeout-minutes(預設 20)。期限到仍讀不到 = exit 3「還沒傳播到」;讀得到之後任何一步失敗 = exit 1「壞」。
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
import { fileURLToPath } from 'node:url'
import { compareReleaseVersions } from '../../lib/consumer-control-plane-policy.mjs'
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
const MINUTE = 60_000

// 與共用驗證同一個類別:lib 的 withoutDispositionRows 丟的儀器失效也走 exit 2。
const InstrumentError = InstrumentFailure
const instrument = (message) => { throw new InstrumentError(message) }
const failures = []
const fail = (message) => { failures.push(message); console.error(`❌ ${message}`) }
const sha512 = (bytes) => `sha512-${createHash('sha512').update(bytes).digest('base64')}`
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
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「npm 對套件頁的回應寫著快取 300 秒(`cache-control: public, max-age=300`,2026-12-22 讀到),更密地問多半拿到同一份;取它的十分之一 = 30000 毫秒,最多晚半分鐘發現(比例是 AI 推導)」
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

// 原對照組 (f)(拿掉放行中的豁免列 → 依賴檢查擋)= 共用驗證的對照組 (a),選列與拿列住在 scripts/lib/registry-install-verification.mjs
// (selectAdvisoryControlRows / withoutDispositionRows;沿革 0.1.0-beta.160 N13、BL-194 寫在那裡)。0.1.0-beta.167 起本檔不再自己跑。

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

/**
 * 發布後模式(0.1.0-beta.167 起只剩「等傳播」;BL-559:與共用安裝驗證重複的全新專案、setup:all、build、對照組 (f) 只留共用那一支,
 * (e) 搬進共用驗證的發布後對照組):三個套件那一版在 npm 讀得到(npm view 的 integrity)、從 registry 拿得到 tarball(npm pack)、
 * 拿到的位元組 = registry 公布的 integrity。三步都有上限的重試等傳播;期限到仍讀不到 = NotPropagatedError(exit 3「還沒傳播到」)。
 * 讀得到之後任何一步不對(別的錯、位元組不符)= 失敗(exit 1「壞」);連不上網路 = 儀器失效(exit 2,不指控套件)。
 * 讀得到之後的全新專案(README 那一行 npm exec init → 那個 repo 自己的 CI 步驟 → 對照組)由同一個 workflow job 的下一步
 * scripts/lib/registry-install-runner.mjs --published 接手(它讀這裡寫出的 version output)。
 */
async function mainPublished(options) {
  if (!lstatSync(NPM_CLI, { throwIfNoEntry: false })?.isFile()) instrument('node_modules/npm 不在:先跑 npm run setup:dependencies')
  const scratch = realpathSync(mkdtempSync(join(realpathSync(tmpdir()), 'published-consumer-')))
  const packDir = join(scratch, 'pack')
  const logDir = join(scratch, 'logs')
  for (const dir of [packDir, logDir]) mkdirSync(dir)
  console.log(`暫存資料夾:${scratch}`)
  // 全新的 npm 快取、不帶 CI 的 npm_config_*:不吃這台機器先前裝過的任何東西。官方 registry,不設鏡像。
  const consumerEnv = {
    ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^npm_config_/i.test(key))),
    npm_config_cache: join(scratch, 'npm-cache'),
  }
  const version = options.latestPublished ? resolveLatestPublished(consumerEnv, logDir) : options.published
  publishedTarget = version
  const targets = PUBLISHED_PACKAGES.map((name) => `${name}@${version}`)
  console.log(`· 對象:npm 上的 ${targets.join(' / ')}`)
  const deadline = Date.now() + options.propagationMinutes * MINUTE
  // 連不上網路不是「還沒傳播到」也不是「壞」:檢查本身沒跑完(M32 第四題:指控不存在的問題比沉默更貴)
  const unlessOffline = (what, output) => { if (isNetworkFailure(output)) instrument(`${what} 連不上網路(不是通過,也不能判成壞):\n${tail(output, 12)}`) }
  try {
    for (const name of PUBLISHED_PACKAGES) {
      // 1. 那一版在 npm 讀得到,拿 registry 公布的 integrity(npm view 對不存在的版號是 exit 0、空輸出 → 也算傳播中)
      const view = untilPropagated(`${name}@${version}`, deadline, (attempt) => {
        const step = npmRead(`npm view ${name}@${version} try ${attempt}`, ['view', `${name}@${version}`, 'dist.integrity', '--json'], consumerEnv, logDir)
        let integrity = null
        try { integrity = JSON.parse(step.stdout || 'null') } catch { integrity = null }
        const ok = step.status === 0 && typeof integrity === 'string' && integrity.startsWith('sha512-')
        if (!ok && step.status !== 0) unlessOffline(`npm view ${name}@${version}`, step.output)
        return { ok, integrity, output: step.output, notPropagated: !ok && (step.status === 0 || classifyNpmFetchFailure(step.output, targets) === 'not-propagated') }
      })
      if (!view.ok) { fail(`npm view ${name}@${version} 失敗(不是傳播中):\n${tail(view.output)}`); continue }
      // 2. tarball 也拿得到(複寫與 CDN 不同步:npm view 讀得到不等於 tarball 下得到),位元組 = registry 公布的 integrity
      const destination = join(packDir, name.replace(/[@/]/g, '_'))
      mkdirSync(destination)
      const pack = untilPropagated(`npm pack ${name}@${version}`, deadline, (attempt) => {
        const step = run(`npm pack ${name} try ${attempt}`, process.execPath, ['--', NPM_CLI, 'pack', `${name}@${version}`, '--pack-destination', destination, '--json', `--registry=${OFFICIAL_REGISTRY}`], { cwd: scratch, env: consumerEnv, logDir })
        if (step.status !== 0) unlessOffline(`npm pack ${name}@${version}`, step.output)
        return { ok: step.status === 0, output: step.output, notPropagated: step.status !== 0 && classifyNpmFetchFailure(step.output, targets) === 'not-propagated' }
      })
      if (!requireSuccess({ status: pack.ok ? 0 : 1, output: pack.output }, `npm pack ${name}@${version}`)) continue
      const tarballs = readdirSync(destination).filter((file) => file.endsWith('.tgz'))
      if (tarballs.length !== 1) instrument(`npm pack ${name}@${version} 應恰好產出一個 tgz,實際 ${tarballs.length} 個`)
      if (sha512(readFileSync(join(destination, tarballs[0]))) !== view.integrity) fail(`npm pack 拿到的 ${name}@${version} tarball ≠ registry 公布的 integrity(${view.integrity})`)
      else console.log(`· ${name}@${version}:npm 讀得到、tarball 拿得到,位元組 = registry 公布的 integrity(${view.integrity.slice(0, 22)}…)`)
    }
  } finally {
    if (options.keep || failures.length) console.log(`暫存資料夾保留在 ${scratch}(logs/ 有每一步的完整輸出)`)
    else rmSync(scratch, { recursive: true, force: true })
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
      const message = `npm 上的 ${version ?? '(版號)'} 讀不對(${failures.length} 項;不是傳播中):tarball 拿不到或位元組 ≠ registry 公布的 integrity —— 下游照 README 建專案會停在同一步`
      console.error(`❌ FAIL:${message}`)
      reportOutcome('broken', `${message}\n\n${failures.map((item) => `- ${item.split('\n')[0]}`).join('\n')}`)
      process.exit(1)
    }
    const passMessage = `npm 上的 ${version} 三個套件都讀得到、tarball 位元組 = registry 公布的 integrity;全新專案由同一個 job 的共用安裝驗證(registry-install-runner.mjs --published)接手`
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
