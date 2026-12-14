#!/usr/bin/env node
/**
 * @implements infra/governance/release-workflow.json#steps.id=readback 「npm-exact-version-fresh-consumer」 sha:adbe21f60090
 * scripts/gates/static/verify-fresh-consumer-from-packed-release.mjs — 發布前從「本 commit 打包好的 npm 套件」建全新專案(BL-220,與 BL-217 (5) 同批)
 *
 * @gate-contract
 *   保證: 用本 commit 打包的三個套件,經公司鏡像設定(governance/npm-registry.json → 本機 TLS 假鏡像)建出的全新產品專案,
 *         真 npm 安裝 → setup:all(鎖定安裝 + 簽章 + 來源證明 + 弱點 + 治理檢查)→ build 全部通過;鎖檔每筆 resolved 都在鏡像底下,
 *         兩個 @qijenchen 套件的 integrity 等於本 commit 打出的位元組。發布前就抓到「下游一裝就擋」(tar 公告那次 CI 全綠)。
 *   紅: 下方步驟 5 的三個對照組每次都跑、各自必紅且指名:(a) 拿掉 round9 兩列 accepted-risk → not-in-allowlist 兩個網址;
 *       (c) 網址帶帳密 → GOV-NPM-REGISTRY-001 且不印密碼;(d) 鏡像送竄改過的 tarball → SHA-512 擋。
 *       要 token 的鏡像那一輪(BL-275)另有三個:(h1) 使用者的 npm 沒設 token 變數 → E401;(h2) setup 沒設 → GOV-NPM-REGISTRY-001 指名變數、
 *       鏡像沒收到請求;(h3) setup 給錯值 → HTTP 401;三個都不得印出 token 值。
 *       明文 http / 封閉網路兩輪(BL-511)另有:(d-http)(d-closed) 竄改過的 tarball → SHA-512 擋;(i) 封閉網路拿掉 closedNetwork 宣告
 *       → GOV-NPM-REGISTRY-002(沒宣告不自動降級)。
 *       任一對照組沒紅 = 本閘紅(exit 1);要改的列不在消費端副本、打包不是恰好一個 tgz = 儀器失效(exit 2),不讀成通過。
 *       --published=<版號>(發布後;--latest-published = npm 上最新發布的那一版(latest / beta 通道較新者)):同一段改從 npm registry 的 exact 版號建,
 *       對照組 (e) 網址改 ftp://(每一版都擋的 scheme;http:// 自 0.1.0-beta.163 照收)→ GOV-NPM-REGISTRY-001、(f) 拿掉那一版消費端副本裡現在放行的豁免列(exposure-0 與還沒到期的
 *       accepted-risk)→ 依賴檢查擋、指名的 not-in-allowlist 全在拿掉的列裡;任一沒紅 = exit 1。npm 上一直讀不到那一版(複寫傳播)= exit 3,與「裝了但壞」分開。
 *       --upgrade-dry-run(發布前的下游「升級」實證,BL-197):npm 上比候選舊的最新一版建出的專案 = protected base,
 *       升級交易本身(verify-upgrade-evidence.mjs reconstructExpectedUpgrade,stopAfterDependencyAudit)升到本 commit 打包的候選,
 *       跑到弱點差集為止;對照組 (g) 候選的 package.json 多一個有弱點的相依(暫存副本重打)→ GOV-UPGRADE-DEPENDENCY-001 指名它,沒紅 = exit 1。
 *       同一模式再一輪「只連得到 npm 的升級」(BL-516,0.1.0-beta.164):對照組 (j) 消費端只連得到 npm 鏡像、protected base 沒宣告
 *       closedNetwork → 升級交易必紅且指名 Sigstore(沒宣告不自動降級),沒紅 = exit 1;內附的 npm 官方公鑰清單與官方 -/npm/v1/keys
 *       不一致(npm 加了新金鑰)= exit 1;讀不到官方公鑰 = 儀器失效(exit 2)。
 *   綠: 沒弄壞時主流程全過、三個對照組照預期紅、worktree 回到乾淨;要 token 的鏡像那一輪(另一個全新專案)setup:all 與 build 通過、
 *       鏡像紀錄 0 個 401、三個對照組照預期紅;明文 http 與封閉網路兩輪(各一個全新專案)setup:all 與 build 通過、setup:all 印出安裝提醒
 *       GOV-NPM-REGISTRY-NOTICE(封閉網路另列出這次沒做的檢查)、對照組照預期紅;鎖檔與打包位元組固定,重跑結果相同
 *       (上游 registry 暫時缺套件時 npm 原文照印、紅在安裝那一步,不會被讀成通過)。
 *       --published:三個套件那一版在 npm 讀得到(有上限的重試等傳播)、鎖檔兩個 @qijenchen 套件的 integrity = registry 公布的值、
 *       setup:all 與 build 通過、兩個對照組照預期紅。
 *       --upgrade-dry-run:base 鎖檔的兩個 @qijenchen 套件是 npm 上那一版(經鏡像轉送);升級交易重建的鎖檔裡兩個套件的 integrity
 *       = 本 commit 打包的位元組(鏡像紀錄:候選由本機送出、base 由上游轉送);差集沒有新引入;對照組 (g) 照預期紅。
 *       只連得到 npm 的那一輪:同一個 base 專案宣告 closedNetwork 後,升級交易整段跑完(出處 lane = npm-registry-signature、兩個套件
 *       integrity = 本 commit 打包、輸出列出沒驗的 GitHub / Sigstore),重建的 patch 套上 → setup:all → build 通過;對照組 (j) 照預期紅。
 *       細節與模擬的極限見 npmOnlyUpgradeRound。
 *
 * 升級 dry-run 模式(2026-12-06,BL-197「發版前的下游升級實證改用本 commit 打包的候選」):
 *   以前發布前的升級實證只有 scripts/tests/test-verify-upgrade-evidence.mjs(稽核 JSON 夾具,不裝任何套件)與夜間的
 *   scripts/tests/test-sync-all-transaction.mjs(假 npm 現做的套件);真的「上一版專案 → 這次的候選」只在發布後第 5 步的範本 PR 才第一次發生。
 *   這個模式把同一段搬到合併前:base 用 npm 上的上一版建(= 下游現在的樣子),候選用本 commit 的打包位元組(同一個鏡像,
 *   upstreamVersions 讓同名套件的舊版照樣轉送)。跑的是本 commit 的交易程式:上一版(≤ 0.1.0-beta.159)的交易把 registry 寫死官方
 *  (v0.1.0-beta.159 scripts/verify-upgrade-evidence.mjs `--registry=${NPM_REGISTRY}`),指不到發布前的候選。
 *   停在差集:之後的出處驗證(GitHub Release BOM、npm SLSA attestation)要已發布才有,發布後由第 5 步的真升級驗。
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
 *      ((b) 原本是「鏡像網址改 http:// → GOV-NPM-REGISTRY-001」;0.1.0-beta.163 起 http 照收,改成步驟 7 的完整一輪)
 *      (c) 鏡像網址帶帳密 → GOV-NPM-REGISTRY-001,而且輸出不得出現那個密碼;
 *      (d) 同一個網址改送竄改過的 npm tarball → 以鎖檔 SHA-512 擋下;鏡像紀錄必須真的送出竄改版(儀器看得到)。
 *   6. 要 token 的鏡像(BL-275,2026-12-06;Artifactory / Nexus 常見):另起 requireToken 的鏡像、另一個全新專案、另一份全新 npm 快取,
 *      governance/npm-registry.json 的 auth 指名環境變數 FRESH_CONSUMER_MIRROR_TOKEN(值每次隨機;只進子行程環境與假鏡像暫存資料夾裡的 config.json),同一段 4. 走完;
 *      鏡像紀錄沒有任何 401。對照組 (h1) 使用者的 npm 沒設變數 → E401、不寫鎖檔;(h2) setup 沒設變數 → GOV-NPM-REGISTRY-001 指名變數、
 *      鏡像沒收到請求;(h3) setup 給錯值 → 鏡像回 401、輸出指名 HTTP 401。全部輸出不得出現 token 值。細節見 tokenMirrorRound。
 *   7. 明文 http 的鏡像、封閉網路(BL-511,0.1.0-beta.163 hotfix):各另起 http 鏡像、另一個全新專案,同一段 4. 走完;封閉網路那一輪
 *      鏡像不轉送公鑰 / attestation / 弱點端點、消費端連不到官方與 Sigstore、設定檔宣告 closedNetwork。對照組 (d-http)(d-closed)(i)。
 *      細節見 registryModeRound。
 *
 * 退出碼:0 = 全綠且每個對照組照預期紅;1 = 任何一步不如預期;2 = 儀器失效(沒先 build:lib、打包不是恰好一個 tgz、憑證檔缺、
 *        對照組要改的那幾列不在消費端副本)—— 不讀成通過;3 = (--published)等複寫傳播的期限內 npm 一直讀不到那一版。
 * 打包模式只在 CI 跑(.github/workflows/ci.yml 的 verify-fresh-consumer job):要連 registry、要 git、要 sudo 把測試 CA 放進系統憑證庫。
 * 本機沒有把 CA 放進系統憑證庫時,setup:all 會停在 TLS(預期;那正是「不信任的鏡像憑證 → 失敗」)。
 *
 * 發布後模式(2026-12-04,user:「此外，每次發版都要確保 npm package 可以如期建置等價環境，且不會壞掉不會被阻擋」):
 *   - 發布後:.github/workflows/verify-published-consumer.yml 由 release:auto 以 exact 版號派工;release-orchestrator.mjs 讀它的結論,
 *     沒過 = readback 未完成(infra/governance/release-workflow.json readback 的 npm-exact-version-fresh-consumer)。
 *   - 每天:同一個 workflow 排程對 npm 上最新發布的那一版(latest / beta 通道較新者)跑,紅了開 issue —— 抓「發版之間才出現的安全公告擋住下游 setup:all」(tar 那次)。
 *   - 等傳播:publish 成功不等於全新安裝讀得到(registry 複寫與 CDN);npm view / pack / 建鎖檔遇到 E404 / ETARGET / 讀不到那一版,
 *     每 30 秒重試到 --propagation-timeout-minutes(預設 20)。期限到仍讀不到 = exit 3「還沒傳播到」;讀得到之後任何一步失敗 = exit 1「裝了但壞」。
 *     參照:@octorelease/npm 發布後驗新版裝得起來、Flavio Copes「publish 成功不是最終證明,從 npm 全新安裝才是」(建議 CI 重試)。
 *
 * 用法:node scripts/gates/static/verify-fresh-consumer-from-packed-release.mjs --tls-dir=<含 ca.pem / leaf.pem / leaf.key> [--upgrade-dry-run] [--keep]
 *       node scripts/gates/static/verify-fresh-consumer-from-packed-release.mjs (--published=<exact 版號> | --latest-published) [--propagation-timeout-minutes=N] [--keep]
 *       node scripts/gates/static/verify-fresh-consumer-from-packed-release.mjs --print-latest-published
 */

import { spawnSync } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { compareReleaseVersions } from '../../lib/consumer-control-plane-policy.mjs'
import { spawnFakeNpmMirror } from '../../lib/fake-npm-mirror.mjs'
import { extractNpmTarball } from '../../tests/test-product-template-init.mjs'
import { isDirectRun } from '../../lib/direct-run.mjs'
import { pinnedNpmRegistryKeysProblems } from '../../verify-upgrade-provenance.mjs'

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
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
// BL-275:要 token 的鏡像那一輪,設定檔 auth 指名的環境變數。值每次執行隨機產生,只進子行程環境(等同 CI 注入 secret)
// 與假鏡像暫存資料夾裡的 config.json(scripts/lib/fake-npm-mirror.mjs spawnFakeNpmMirror 把 requireToken 連同其他設定寫進去);
// 不進消費端專案的任何檔(設定檔只寫變數名、使用者 npmrc 只寫 ${變數} 參照)、不出現在輸出;ci.yml 不需要 secret。
const MIRROR_TOKEN_VARIABLE = 'FRESH_CONSUMER_MIRROR_TOKEN'
const MINUTE = 60_000

class InstrumentError extends Error {}
const instrument = (message) => { throw new InstrumentError(message) }
const failures = []
const fail = (message) => { failures.push(message); console.error(`❌ ${message}`) }
const sha512 = (bytes) => `sha512-${createHash('sha512').update(bytes).digest('base64')}`
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')
const tail = (text, lines = 60) => String(text || '').split('\n').slice(-lines).join('\n')

const EXACT_VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/

function parseArgs(argv) {
  const options = { tlsDir: null, keep: false, published: null, latestPublished: false, printLatestPublished: false, propagationMinutes: 20, upgradeDryRun: false }
  for (const arg of argv) {
    if (arg.startsWith('--tls-dir=')) options.tlsDir = resolve(arg.slice('--tls-dir='.length))
    else if (arg === '--keep') options.keep = true
    else if (arg === '--upgrade-dry-run') options.upgradeDryRun = true
    else if (arg.startsWith('--published=')) options.published = arg.slice('--published='.length)
    else if (arg === '--latest-published') options.latestPublished = true
    else if (arg === '--print-latest-published') options.printLatestPublished = true
    else if (arg.startsWith('--propagation-timeout-minutes=')) options.propagationMinutes = Number(arg.slice('--propagation-timeout-minutes='.length))
    else instrument(`不認得的參數:${arg}(用法見檔頭)`)
  }
  if (options.printLatestPublished) return options
  if (options.published !== null || options.latestPublished) {
    if (options.upgradeDryRun) instrument('--upgrade-dry-run 驗的是本 commit 打包的候選,不能與 --published / --latest-published 併用')
    if (options.published !== null && options.latestPublished) instrument('--published 與 --latest-published 只能擇一')
    if (options.published !== null && !EXACT_VERSION.test(options.published)) instrument(`--published 要 exact 版號(例 0.1.0-beta.160),實際:${options.published}`)
    if (!Number.isInteger(options.propagationMinutes) || options.propagationMinutes < 1 || options.propagationMinutes > 60) instrument('--propagation-timeout-minutes 要 1–60 的整數')
    if (options.tlsDir) instrument('--published 不用 --tls-dir(直接從 npm registry 安裝)')
    return options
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

// auditEndpoints:'served' = 公鑰與弱點端點都要由鏡像送出(200);'absent' = 封閉網路那一輪,鏡像不轉送這兩個端點,
// 紀錄必須看得到安裝確實先問過鏡像、拿到 404(量得到「沒有」,才不會把「根本沒問」讀成「問了沒有」)。
function mirrorRouteAssertions(requests, packed, { auditEndpoints = 'served' } = {}) {
  const asked = (status, predicate) => requests.some((record) => record.status === status && predicate(record))
  for (const item of packed.filter((entry) => REQUIRED_CONSUMER_PACKAGES.includes(entry.name))) {
    const file = `/${item.name}/-/${item.name.split('/').at(-1)}-${item.version}.tgz`
    if (!asked(200, (record) => record.method === 'GET' && decodeURIComponent(record.path) === file)) fail(`鏡像沒有送出 ${file}(鎖定安裝沒有經過鏡像拿本 commit 的套件)`)
  }
  const status = auditEndpoints === 'absent' ? 404 : 200
  if (!asked(status, (record) => record.path === '/-/npm/v1/keys')) fail(`鏡像紀錄沒有回 ${status} 的 /-/npm/v1/keys(簽章稽核沒有先問鏡像)`)
  if (!asked(status, (record) => record.method === 'POST' && record.path.startsWith('/-/npm/v1/security/advisories/'))) fail(`鏡像紀錄沒有回 ${status} 的 /-/npm/v1/security/advisories/bulk(弱點稽核沒有先問鏡像)`)
  console.log(`· 鏡像共處理 ${requests.length} 個請求;本 commit 套件下載經過鏡像,公鑰與弱點端點${auditEndpoints === 'absent' ? '先問過鏡像、鏡像沒有(404)' : '都經過鏡像'}`)
}

/** 一個現在沒人聽的本機埠(封閉網路那一輪的「代理」:連過去一律被拒,官方與 Sigstore 都到不了)。 */
function unusedLocalPort() {
  return new Promise((resolvePromise, rejectPromise) => {
    const server = createServer()
    server.once('error', rejectPromise)
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address()
      server.close(() => resolvePromise(port))
    })
  })
}

function withoutControlRows(text) {
  return withoutDispositionRows(text, CONTROL_ROWS, '(a)(更新本檔 CONTROL_ROWS)')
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

async function mainPacked(options) {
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

    // (b) 原本「鏡像改 http:// → GOV-NPM-REGISTRY-001」:0.1.0-beta.163 起 http 照收(BL-511),改由下方 registryModeRound 的
    // http 與封閉網路兩輪從全新專案裝到建置、各自帶對照組。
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

    // ── 要 token 的鏡像(BL-275):另一個全新專案、另一個鏡像、另一份 npm 快取 ──
    await tokenMirrorRound({ scratch, logDir, packed, cliInit, mirrorOptions, mirrorEnv, consumerEnv, caPath, expectRed })
    // ── 明文 http 的鏡像、封閉網路(BL-511):各一個全新專案、各一個鏡像、各一份 npm 快取 ──
    for (const mode of ['http', 'closed']) await registryModeRound({ mode, scratch, logDir, packed, cliInit, mirrorEnv, consumerEnv, expectRed })
  } finally {
    await mirror.stop()
    if (options.keep || failures.length) console.log(`暫存資料夾保留在 ${scratch}(logs/ 有每一步的完整輸出)`)
  }
}

/**
 * 要 token 的鏡像那一輪(BL-275,2026-12-06;Artifactory / Nexus 常見的形狀,user 2026-12-06 問「這個就是用來測試 registry 的部分」)。
 * 前一輪的鏡像不用登入;這一輪另起 requireToken 的鏡像(fake-npm-mirror.mjs:沒帶 `Authorization: Bearer <token>` 一律 401),
 * 另一個全新專案、另一份全新 npm 快取(不吃前一輪快取裡的 tarball —— 每個套件都要經這個鏡像、帶 token 拿),照 cli-init「下一步」走完:
 *   governance/npm-registry.json 寫 auth = { kind: 'environment-variable', name: MIRROR_TOKEN_VARIABLE }(變數名進 repo,值不進);
 *   使用者自己的 npm(建鎖檔)經使用者 npmrc 那一行的 `${變數}` 參照帶 token(npm 讀設定時展開,npmrc 裡不寫值);
 *   setup:all 由設定檔指名的那個變數取值(scripts/lib/npm-registry-mirror.mjs resolveNpmRegistryCredential)→ build。
 * 綠:鎖檔全在這個鏡像底下、本 commit 位元組;setup:all 與 build 通過;鏡像紀錄有公鑰 / 弱點端點 / 本 commit 套件下載,而且沒有任何 401。
 * 對照組(同一個專案,只改環境;鏡像紀錄要看得到對照組造成的結果,量不到 = 儀器失效,不讀成通過):
 *   (h1) 使用者的 npm 沒設那個變數 → 安裝以 401 失敗(npm E401),不寫出鎖檔;鏡像紀錄必須真的有那個 401。
 *   (h2) setup 沒設那個變數 → GOV-NPM-REGISTRY-001 指名變數名;鏡像一個請求都沒收到(連網前就擋,不會先送一個沒帶憑證的請求)。
 *   (h3) setup 給錯的值 → 鏡像回 401,輸出指名 HTTP 401;鏡像紀錄必須真的有那個 401。
 *   綠面與三個對照組的輸出都不得出現 token 值(對的與錯的)。
 * 規格(BL-275)寫「不給變數 → 安裝以 401 失敗且指名」:使用者自己的 npm 就是這樣 (h1);setup:all 更早 —— 設定檔指名的變數沒設,
 * 在連網前就以 GOV-NPM-REGISTRY-001 停下並指名變數 (h2),401 那條路由由給錯值的 (h3) 驗。
 */
async function tokenMirrorRound({ scratch, logDir, packed, cliInit, mirrorOptions, mirrorEnv, consumerEnv, caPath, expectRed }) {
  const token = `fct-${randomBytes(18).toString('hex')}`
  const wrongToken = `fct-${randomBytes(18).toString('hex')}`
  const consumer = join(scratch, 'consumer-token-mirror')
  const env = { ...consumerEnv, npm_config_cache: join(scratch, 'npm-cache-token-mirror') }
  delete env[MIRROR_TOKEN_VARIABLE]
  const withToken = (value) => ({ ...env, [MIRROR_TOKEN_VARIABLE]: value })
  const plainEnv = { ...env, NODE_EXTRA_CA_CERTS: caPath }
  const leaked = (step) => [token, wrongToken].some((value) => step.output.includes(value))
  const mirror = await spawnFakeNpmMirror({ ...mirrorOptions, requireToken: token }, { workDir: scratch, env: mirrorEnv })
  try {
    console.log(`· 要 token 的鏡像:${mirror.registry}(設定檔 auth = 環境變數 ${MIRROR_TOKEN_VARIABLE},值每次隨機)`)
    const init = run('token-mirror qijenchen-ds-init', process.execPath, ['--', cliInit, consumer], { cwd: scratch, env: plainEnv, logDir })
    if (!requireSuccess(init, '(要 token 的鏡像)解出來的 qijenchen-ds-init')) return
    writeFileSync(join(consumer, REGISTRY_CONFIG), `${JSON.stringify({ schemaVersion: 1, registry: mirror.registry, auth: { kind: 'environment-variable', name: MIRROR_TOKEN_VARIABLE } }, null, 2)}\n`)
    if (!requireSuccess(run('token-mirror git init', 'git', ['init', '-q'], { cwd: consumer, env, logDir }), '(要 token 的鏡像)git init')) return
    // 使用者自己的 npm:使用者 npmrc 那一行寫變數參照(`//host/:_authToken=${變數}`),npmrc 裡不寫 token 值
    const userNpmrc = join(scratch, 'token-mirror-user.npmrc')
    writeFileSync(userNpmrc, `${mirror.registry.replace(/^https?:/, '')}:_authToken=\${${MIRROR_TOKEN_VARIABLE}}\n`)
    const lockArgs = ['--', NPM_CLI, 'install', '--package-lock-only', '--no-audit', '--no-fund', `--registry=${mirror.registry}`]
    // 對照組 (h1):忘了設變數 —— 使用者自己的 npm 安裝必須以 401 失敗、指名 401,不寫出鎖檔;鏡像紀錄必須真的有 401
    const beforeUserUnset = mirror.requests().length
    expectRed(run('control-h1-user-npm-token-unset', process.execPath, lockArgs, { cwd: consumer, env: { ...plainEnv, npm_config_userconfig: userNpmrc }, timeoutMs: 5 * MINUTE, logDir }),
      `(h1) 使用者的 npm 沒設 ${MIRROR_TOKEN_VARIABLE}`, ['E401'], [token, wrongToken])
    if (lstatSync(join(consumer, 'package-lock.json'), { throwIfNoEntry: false })) fail('對照組 (h1) 沒帶 token 卻寫出了 package-lock.json')
    if (!mirror.requests().slice(beforeUserUnset).some((record) => record.status === 401)) {
      instrument('對照組 (h1) 的鏡像紀錄沒有 401 —— 量不到鏡像擋下,就不能說擋下的是認證')
    }
    const beforeGreen = mirror.requests().length
    const lockStep = run('token-mirror npm install --package-lock-only', process.execPath, lockArgs, {
      cwd: consumer, env: { ...plainEnv, [MIRROR_TOKEN_VARIABLE]: token, npm_config_userconfig: userNpmrc }, timeoutMs: 15 * MINUTE, logDir,
    })
    if (!requireSuccess(lockStep, '(要 token 的鏡像)npm install --package-lock-only(使用者 npmrc 帶 token)')) return
    lockAssertions(consumer, mirror.registry, packed)
    const gitIdentity = ['-c', 'user.name=fresh-consumer', '-c', 'user.email=fresh-consumer@invalid', '-c', 'commit.gpgsign=false']
    if (!requireSuccess(run('token-mirror git add', 'git', ['add', '-A'], { cwd: consumer, env, logDir }), '(要 token 的鏡像)git add')) return
    if (!requireSuccess(run('token-mirror git commit', 'git', [...gitIdentity, 'commit', '-q', '-m', 'fresh consumer behind a token mirror'], { cwd: consumer, env, logDir }), '(要 token 的鏡像)git commit')) return
    const setup = run('token-mirror npm run setup:all', process.execPath, ['--', NPM_CLI, 'run', 'setup:all'], { cwd: consumer, env: withToken(token), timeoutMs: 20 * MINUTE, logDir })
    if (!requireSuccess(setup, `(要 token 的鏡像)npm run setup:all(憑證來自環境變數 ${MIRROR_TOKEN_VARIABLE})`)) return
    if (!setup.output.includes('scope=local-bootstrap')) fail('(要 token 的鏡像)setup:all 結束碼 0 卻沒有印出 scope=local-bootstrap 的完成行')
    const greenRequests = mirror.requests().slice(beforeGreen)
    mirrorRouteAssertions(greenRequests, packed)
    const rejected = greenRequests.filter((record) => record.status === 401)
    if (rejected.length) fail(`(要 token 的鏡像)綠面鏡像回了 ${rejected.length} 個 401(前 3 個:${rejected.slice(0, 3).map((record) => `${record.method} ${record.path}`).join(' / ')})—— 有請求沒帶對 token`)
    if (leaked(lockStep) || leaked(setup)) fail('(要 token 的鏡像)綠面輸出出現了 token 值')
    const build = run('token-mirror npm run build', process.execPath, ['--', NPM_CLI, 'run', 'build'], { cwd: consumer, env: plainEnv, timeoutMs: 10 * MINUTE, logDir })
    if (!requireSuccess(build, '(要 token 的鏡像)npm run build')) return
    if (!lstatSync(join(consumer, 'apps/template/dist/index.html'), { throwIfNoEntry: false })?.isFile()) fail('(要 token 的鏡像)build 結束碼 0 卻沒有 apps/template/dist/index.html')
    assertCleanWorktree(consumer, '要 token 的鏡像綠面')
    console.log(`✓ 要 token 的鏡像:全新專案帶 token 經鏡像安裝、setup:all、build 都通過(鏡像 ${greenRequests.length} 個請求,0 個 401)`)

    const dependenciesOnly = (label, stepEnv) => run(label, process.execPath, ['--', join(consumer, 'scripts/setup-governance.mjs'), '--dependencies-only', '--root', consumer], { cwd: consumer, env: stepEnv, timeoutMs: 20 * MINUTE, logDir })
    const beforeUnset = mirror.requests().length
    expectRed(dependenciesOnly('control-h2-setup-token-unset', env), `(h2) setup 沒設 ${MIRROR_TOKEN_VARIABLE}`, ['GOV-NPM-REGISTRY-001', MIRROR_TOKEN_VARIABLE], [token, wrongToken])
    const unsetRequests = mirror.requests().slice(beforeUnset)
    if (unsetRequests.length) fail(`對照組 (h2) 沒給 token 卻有 ${unsetRequests.length} 個請求送到鏡像 —— 應該在連網前就停下`)
    const beforeWrong = mirror.requests().length
    expectRed(dependenciesOnly('control-h3-setup-wrong-token', withToken(wrongToken)), '(h3) setup 給錯的 token', ['HTTP 401'], [token, wrongToken])
    if (!mirror.requests().slice(beforeWrong).some((record) => record.status === 401)) {
      instrument('對照組 (h3) 的鏡像紀錄沒有 401 —— 量不到鏡像擋下,就不能說擋下的是認證')
    }
    assertCleanWorktree(consumer, '要 token 的鏡像對照組')
  } finally {
    await mirror.stop()
  }
}

/**
 * 明文 http 的鏡像、封閉網路兩輪(BL-511,0.1.0-beta.163 hotfix)。user 2026-12-14:「但http那個消費者就是在封閉的網路環境啊，
 * 如果不會傷害到我們也不會造成法律問題就不要擋」—— 這兩輪證明 hotfix 本身有效:那樣的消費者從全新專案裝得起來、建得出來,
 * 而該擋的照樣擋。每一輪另起鏡像(http,沒有 TLS)、另一個全新專案、另一份全新 npm 快取,照 cli-init「下一步」走完:
 *   http   — 鏡像轉送公鑰與弱點端點(同 https 那一輪);設定檔只寫 registry。
 *   closed — 鏡像不轉送公鑰 / attestation / 弱點端點;消費端的 HTTPS_PROXY 指向沒人聽的本機埠(另設 NODE_USE_ENV_PROXY=1,讓 Node 內建
 *            fetch 也走它),官方 registry 與 Sigstore TUF 都連不到 —— 鏡像本身照舊經主機網路向上游轉送(= 公司鏡像自己有上游)。
 *            設定檔宣告 closedNetwork: true(scripts/lib/npm-registry-mirror.mjs「封閉網路宣告」)。
 *            模擬的極限:不是網路命名空間隔離,不走代理、直接開 socket 連外的程式擋不到;鎖定安裝鏈的連線一律經這個代理
 *            (verified-exact-npm-runtime.mjs resolveGovernanceProxyRoute)與鎖定 npm 子行程的 https-proxy。
 * 綠:鎖檔全在這個鏡像底下、本 commit 位元組;setup:all 與 build 通過;setup:all 輸出有安裝提醒 GOV-NPM-REGISTRY-NOTICE
 *    (closed 另列出「這次沒有驗簽章」「這次沒有查弱點通報」);鏡像紀錄有本 commit 套件的下載,公鑰與弱點端點 http 是 200、closed 是 404
 *    (安裝確實先問了鏡像)。
 * 對照組(同一個專案,一次只改一處,各自必紅且指名;改完還原,worktree 必須回到乾淨):
 *   (d-http / d-closed) 同網址改送竄改過的 npm tarball → 鎖檔 SHA-512 擋下;鏡像紀錄必須真的送出竄改版。明文連線上「鎖過的套件改不了」的證據。
 *   (i) closed 拿掉 closedNetwork 宣告 → GOV-NPM-REGISTRY-002:沒宣告不會因為連不到就自動降級,照舊 fail closed。
 */
async function registryModeRound({ mode, scratch, logDir, packed, cliInit, mirrorEnv, consumerEnv, expectRed }) {
  const closed = mode === 'closed'
  const label = closed ? '封閉網路' : '明文 http'
  const consumer = join(scratch, `consumer-${mode}`)
  const mirrorOptions = {
    localTarballs: packed.map((item) => item.path),
    ...(closed ? { endpoints: { keys: false, attestations: false, advisories: false } } : {}),
  }
  const deadProxy = closed ? `http://127.0.0.1:${await unusedLocalPort()}` : null
  const env = {
    ...consumerEnv,
    npm_config_cache: join(scratch, `npm-cache-${mode}`),
    ...(closed ? { HTTPS_PROXY: deadProxy, https_proxy: deadProxy, NODE_USE_ENV_PROXY: '1' } : {}),
  }
  let mirror = await spawnFakeNpmMirror(mirrorOptions, { workDir: scratch, env: mirrorEnv })
  const port = Number(new URL(mirror.origin).port)
  if (!mirror.registry.startsWith('http://')) instrument(`${label}那一輪的鏡像不是 http:${mirror.registry}`)
  try {
    console.log(`· ${label}的鏡像:${mirror.registry}${closed ? `(不轉送公鑰 / attestation / 弱點端點;消費端代理指向沒人聽的 ${deadProxy})` : ''}`)
    const init = run(`${mode} qijenchen-ds-init`, process.execPath, ['--', cliInit, consumer], { cwd: scratch, env, logDir })
    if (!requireSuccess(init, `(${label})解出來的 qijenchen-ds-init`)) return
    const configPath = join(consumer, REGISTRY_CONFIG)
    writeFileSync(configPath, `${JSON.stringify({ schemaVersion: 1, registry: mirror.registry, ...(closed ? { closedNetwork: true } : {}) }, null, 2)}\n`)
    if (!requireSuccess(run(`${mode} git init`, 'git', ['init', '-q'], { cwd: consumer, env, logDir }), `(${label})git init`)) return
    const lockStep = run(`${mode} npm install --package-lock-only`, process.execPath, ['--', NPM_CLI, 'install', '--package-lock-only', '--no-audit', '--no-fund', `--registry=${mirror.registry}`], { cwd: consumer, env, timeoutMs: 15 * MINUTE, logDir })
    if (!requireSuccess(lockStep, `(${label})npm install --package-lock-only(經鏡像)`)) return
    lockAssertions(consumer, mirror.registry, packed)
    const gitIdentity = ['-c', 'user.name=fresh-consumer', '-c', 'user.email=fresh-consumer@invalid', '-c', 'commit.gpgsign=false']
    if (!requireSuccess(run(`${mode} git add`, 'git', ['add', '-A'], { cwd: consumer, env, logDir }), `(${label})git add`)) return
    if (!requireSuccess(run(`${mode} git commit`, 'git', [...gitIdentity, 'commit', '-q', '-m', `fresh consumer behind a ${mode} mirror`], { cwd: consumer, env, logDir }), `(${label})git commit`)) return
    const setup = run(`${mode} npm run setup:all`, process.execPath, ['--', NPM_CLI, 'run', 'setup:all'], { cwd: consumer, env, timeoutMs: 20 * MINUTE, logDir })
    if (!requireSuccess(setup, `(${label})npm run setup:all`)) return
    if (!setup.output.includes('scope=local-bootstrap')) fail(`(${label})setup:all 結束碼 0 卻沒有印出 scope=local-bootstrap 的完成行`)
    if (!setup.output.includes('GOV-NPM-REGISTRY-NOTICE')) fail(`(${label})setup:all 輸出沒有安裝提醒 GOV-NPM-REGISTRY-NOTICE`)
    if (!setup.output.includes('明文 http')) fail(`(${label})安裝提醒沒有寫明文 http 的限制`)
    if (closed) {
      for (const needle of ['這次沒有驗簽章', '這次沒有查弱點通報']) {
        if (!setup.output.includes(needle)) fail(`(${label})安裝提醒沒有列出「${needle}」`)
      }
    }
    mirrorRouteAssertions(mirror.requests(), packed, { auditEndpoints: closed ? 'absent' : 'served' })
    const build = run(`${mode} npm run build`, process.execPath, ['--', NPM_CLI, 'run', 'build'], { cwd: consumer, env, timeoutMs: 10 * MINUTE, logDir })
    if (!requireSuccess(build, `(${label})npm run build`)) return
    if (!lstatSync(join(consumer, 'apps/template/dist/index.html'), { throwIfNoEntry: false })?.isFile()) fail(`(${label})build 結束碼 0 卻沒有 apps/template/dist/index.html`)
    assertCleanWorktree(consumer, `${label}綠面`)
    console.log(`✓ ${label}:全新專案經鏡像安裝、setup:all、build 都通過,安裝提醒照實列出`)

    const dependenciesOnly = (stepLabel) => run(stepLabel, process.execPath, ['--', join(consumer, 'scripts/setup-governance.mjs'), '--dependencies-only', '--root', consumer], { cwd: consumer, env, timeoutMs: 20 * MINUTE, logDir })
    if (closed) {
      const declared = readFileSync(configPath)
      writeFileSync(configPath, `${JSON.stringify({ schemaVersion: 1, registry: mirror.registry }, null, 2)}\n`)
      expectRed(dependenciesOnly('control-i-closed-undeclared'), '(i) 封閉網路拿掉 closedNetwork 宣告', ['GOV-NPM-REGISTRY-002'])
      writeFileSync(configPath, declared)
    }
    await mirror.stop()
    mirror = await spawnFakeNpmMirror({ ...mirrorOptions, port, tamper: ['npm'] }, { workDir: scratch, env: mirrorEnv })
    expectRed(dependenciesOnly(`control-d-${mode}-tampered-npm`), `(d-${mode}) ${label}鏡像同網址改送竄改過的 npm tarball`, ['SHA-512 differs from the committed lock'])
    const lockedNpm = JSON.parse(readFileSync(join(consumer, 'package-lock.json'), 'utf8')).packages?.['node_modules/npm']?.version
    if (!mirror.requests().some((record) => record.tampered === true && record.path === `/npm/-/npm-${lockedNpm}.tgz`)) {
      instrument(`對照組 (d-${mode}) 的鏡像紀錄沒有送出竄改過的 npm tarball —— 量不到就不能說擋下了`)
    }
    assertCleanWorktree(consumer, `${label}對照組還原`)
  } finally {
    await mirror.stop()
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 發布後模式:npm registry 上的 exact 版號 → 空資料夾 → 同一段(2026-12-04,BL-220 範圍擴大)
// ─────────────────────────────────────────────────────────────────────────────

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
 *(scripts/tools/release-npm-lib.mjs planReleaseChannelPromotion 只准這兩個通道;預發布版走 beta,所以 latest 可能停在很舊的版號 ——
 * 2026-12-04 實測 latest=0.1.0-beta.96、beta=0.1.0-beta.159)。只接受 exact 版號;兩個都沒有 = null。
 */
export function newestFromDistTags(json) {
  let tags
  try { tags = JSON.parse(json) } catch { return null }
  if (!tags || typeof tags !== 'object') return null
  const candidates = ['latest', 'beta'].map((name) => tags[name]).filter((value) => typeof value === 'string' && EXACT_VERSION.test(value))
  return candidates.sort(compareReleaseVersions).at(-1) ?? null
}

/**
 * 對照組 (f) 要拿掉的列:那一版消費端副本裡**現在放行**的豁免列 = exposure-0,以及有 user 原話、還沒到期的 accepted-risk
 * (判定與 governance-dependency-bootstrap.mjs judgeTarAdvisory 放行的那兩種相同)。拿掉之後依賴檢查必須擋,而且擋下時指名的
 * not-in-allowlist 都在這些列裡(只拿掉、不加:不會擋到別的地方)。一列都沒有 = 對照組做不出來 = 儀器失效,不讀成通過。
 * 2026-12-04(0.1.0-beta.160 規格核對第二輪 N13):以前只拿還沒到期的 accepted-risk。那幾列到期後改判 exposure-0、或修補層升版後
 * 移出,副本就一列 accepted-risk 都沒有 → 對照組做不出來 → readback 永遠 failed、每日排程永遠紅,擋住的是發版本身而不是壞掉的套件
 *(user 2026-12-04:「…且不會壞掉不會被阻擋」)。exposure-0 列也是放行列,拿掉同樣必擋,所以一併算進來。
 * 2026-12-06(BL-194,0.1.0-beta.161 修補層升 tar 7.5.24):「拿掉必擋」的前提是每一列在副本的修補層上仍會被報出。修補層升版後
 * 某列不再被報出(ph3c:範圍 <7.5.24)卻還留在清單,拿掉它不會擋 → 應紅卻綠。兩個做法擇一:(1) 升版時把不再被報出的列移出
 * TAR_ADVISORY_DISPOSITIONS;(2) 對照組另外注入一則不在清單的通報。採 (1):(2) 要改寫副本的稽核輸出或造一則假通報,驗的就不是
 * 真實的判定路徑;(1) 讓清單本身維持「只收真的會被報出的列」,而且由兩處機械守住 —— scripts/tests/test-setup-governance.mjs 以真實稽核
 * 形狀的夾具逐列驗「範圍涵蓋現行修補層」(PR 的 CI 跑),scripts/gates/static/check-tar-upstream.mjs 每週以通報 API 的即時範圍驗同一件事
 *(stale-accepted-row)。還裝著歷史修補層的下游需要的列住在 TAR_HISTORICAL_OVERLAY_ADVISORY_DISPOSITIONS,不在這裡選。
 */
export function selectAdvisoryControlRows(rows, today) {
  return (Array.isArray(rows) ? rows : [])
    .filter((row) => typeof row?.url === 'string' && Number.isInteger(row.source) && (
      row.disposition === 'exposure-0'
      || (
        row.disposition === 'accepted-risk'
        && typeof row.userQuote === 'string' && row.userQuote.trim() !== ''
        && /^\d{4}-\d{2}-\d{2}$/.test(row.expiresOn || '') && row.expiresOn >= today
      )
    ))
}

/** 從消費端 TAR_ADVISORY_DISPOSITIONS 的原始碼拿掉指定的列(只拿掉、不加);找不到那一列的寫法 = 儀器失效。打包模式 (a) 與發布後模式 (f) 共用。 */
export function withoutDispositionRows(text, rows, control = '(f)') {
  let next = text
  for (const row of rows) {
    const pattern = new RegExp(`\\n  Object\\.freeze\\(\\{ source: ${row.source}, url: '${row.url.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}'[\\s\\S]*?\\}\\),(?=\\n)`)
    if (!pattern.test(next)) instrument(`對照組 ${control} 要拿掉的 source ${row.source}(${row.url})在消費端 ${BOOTSTRAP_LIB} 找不到那一列的寫法`)
    next = next.replace(pattern, '')
  }
  return next
}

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

// ─────────────────────────────────────────────────────────────────────────────
// 升級 dry-run 模式(BL-197):npm 上的上一版專案 → 升到本 commit 打包的候選 → 升級交易的弱點差集
// ─────────────────────────────────────────────────────────────────────────────

const UPGRADE_DRY_RUN_MARKER = 'UPGRADE-DRY-RUN-RESULT '
const UPGRADE_TRANSACTION_MODULE = join(REPO_ROOT, 'scripts/verify-upgrade-evidence.mjs')
// 對照組 (g):候選的 design-system package.json(會出貨的檔)多一個已知有弱點的相依 —— registry 上沒有這一份位元組。
// 差集必須擋(GOV-UPGRADE-DEPENDENCY-001)並指名它;dry-run 若裝的不是本 commit 打包的候選,就看不到這個差異。
// minimist 0.0.8:GHSA-xvch-5gv4-984h(critical,<0.2.4)、GHSA-vh95-rmgr-6w4m(<0.2.1);沒有相依、--ignore-scripts 安裝。
export const UPGRADE_CONTROL_DEPENDENCY = Object.freeze({ name: 'minimist', version: '0.0.8' })

/** 純函式:npm 上比候選舊的最新那一版(升級逐版,base 就是它);`versions` 是 `npm view <pkg> versions --json` 的輸出。沒有 = null。 */
export function previousPublishedVersion(versionsJson, candidate) {
  let versions
  try { versions = JSON.parse(versionsJson) } catch { return null }
  if (typeof versions === 'string') versions = [versions]
  if (!Array.isArray(versions) || !EXACT_VERSION.test(candidate)) return null
  return versions
    .filter((value) => typeof value === 'string' && EXACT_VERSION.test(value) && compareReleaseVersions(value, candidate) < 0)
    .sort(compareReleaseVersions)
    .at(-1) ?? null
}

/**
 * 純函式:dry-run 的結論必須是「本 commit 打包的候選」被裝進去、差集跑完沒有新引入。回 [問題字串]。
 * result = reconstructExpectedUpgrade({ stopAfterDependencyAudit: true }) 的回傳;packed = 打包的三個套件。
 */
export function upgradeDryRunProblems(result, { candidate, packed }) {
  if (!result || typeof result !== 'object') return ['升級 dry-run 沒有回傳結論']
  const problems = []
  if (result.dryRun !== 'dependency-audit') problems.push(`升級 dry-run 沒有停在差集那一步(dryRun=${JSON.stringify(result.dryRun)})`)
  if (result.version !== candidate) problems.push(`升級 dry-run 的目標版號 ${result.version} ≠ 候選 ${candidate}`)
  for (const name of REQUIRED_CONSUMER_PACKAGES) {
    const installed = (result.packages || []).find((item) => item?.name === name)
    const expected = packed.find((item) => item.name === name)
    if (!installed) problems.push(`升級 dry-run 的重建鎖檔沒有 ${name}`)
    else if (!expected) problems.push(`打包結果沒有 ${name}`)
    else if (installed.version !== expected.version || installed.integrity !== expected.integrity) {
      problems.push(`升級 dry-run 裝進去的 ${name}@${installed.version}(${installed.integrity})不是本 commit 打包的位元組(${expected.integrity})`)
    }
  }
  return problems
}

function baseLockAssertions(consumer, registry, baseVersion) {
  const lock = JSON.parse(readFileSync(join(consumer, 'package-lock.json'), 'utf8'))
  for (const name of REQUIRED_CONSUMER_PACKAGES) {
    const entry = lock.packages?.[`node_modules/${name}`]
    if (entry?.version !== baseVersion) fail(`base 專案鎖檔 ${name} 版號 ${entry?.version} ≠ npm 上的上一版 ${baseVersion}`)
    else if (!String(entry.resolved || '').startsWith(registry)) fail(`base 專案鎖檔 ${name} resolved ${entry.resolved} 不在 ${registry} 底下`)
  }
  const outside = Object.values(lock.packages || {}).filter((entry) => entry?.link !== true && typeof entry?.resolved === 'string' && !entry.resolved.startsWith(registry))
  if (outside.length) fail(`base 專案鎖檔有 ${outside.length} 筆 resolved 不在 ${registry} 底下`)
}

/**
 * 在子行程跑升級交易本身(scripts/verify-upgrade-evidence.mjs reconstructExpectedUpgrade)。預設到差集為止;
 * full(只連得到 npm 那一輪,BL-516)= 整段跑完,把重建出的 patch 寫到 patchPath、回出處與路徑;npmReleaseKeys 只在這裡傳(候選是本機鏡像簽的)。
 */
function runUpgradeDryRun(label, { consumer, baseSha, candidate, env, logDir, full = null }) {
  const driver = [
    'const [repository, expectedBaseSha, expectedVersion, moduleUrl, patchPath, keysJson] = process.argv.slice(1)',
    'const { writeFileSync } = await import("node:fs")',
    'const { reconstructExpectedUpgrade } = await import(moduleUrl)',
    'const full = Boolean(patchPath)',
    'const result = await reconstructExpectedUpgrade({ repository, expectedBaseSha, expectedVersion, stopAfterDependencyAudit: !full, ...(full ? { npmReleaseKeys: JSON.parse(keysJson) } : {}) })',
    'if (full) writeFileSync(patchPath, result.patchBytes)',
    `console.log(${JSON.stringify(UPGRADE_DRY_RUN_MARKER)} + JSON.stringify(full ? { provenance: result.authority.provenance, paths: result.paths, treeSha256: result.treeSha256 } : result))`,
  ].join('\n')
  const extra = full ? [full.patchPath, JSON.stringify(full.npmReleaseKeys)] : []
  const step = run(label, process.execPath, ['--input-type=module', '-e', driver, '--', consumer, baseSha, candidate, pathToFileURL(UPGRADE_TRANSACTION_MODULE).href, ...extra], { cwd: consumer, env, timeoutMs: 25 * MINUTE, logDir })
  const line = step.stdout.split('\n').find((text) => text.startsWith(UPGRADE_DRY_RUN_MARKER))
  let result = null
  if (line) {
    try { result = JSON.parse(line.slice(UPGRADE_DRY_RUN_MARKER.length)) } catch { result = null }
  }
  return { ...step, result }
}

async function mainUpgradeDryRun(options) {
  if (!lstatSync(NPM_CLI, { throwIfNoEntry: false })?.isFile()) instrument('node_modules/npm 不在:先跑 npm run setup:dependencies')
  const scratch = realpathSync(mkdtempSync(join(realpathSync(tmpdir()), 'upgrade-dry-run-')))
  const packDir = join(scratch, 'pack')
  const basePackDir = join(scratch, 'base-pack')
  const extractDir = join(scratch, 'extract')
  const controlDir = join(scratch, 'control-g')
  const controlPackDir = join(scratch, 'control-g-pack')
  const logDir = join(scratch, 'logs')
  const consumer = join(scratch, 'consumer')
  for (const dir of [packDir, basePackDir, extractDir, controlDir, controlPackDir, logDir]) mkdirSync(dir)
  console.log(`暫存資料夾:${scratch}`)
  const caPath = join(options.tlsDir, 'ca.pem')
  const noProxy = ['127.0.0.1', 'localhost', process.env.NO_PROXY || process.env.no_proxy].filter(Boolean).join(',')
  const consumerEnv = {
    ...Object.fromEntries(Object.entries({ ...process.env, NO_PROXY: noProxy, no_proxy: noProxy }).filter(([key]) => !/^npm_config_/i.test(key))),
    npm_config_cache: join(scratch, 'npm-cache'),
  }
  // 使用者自己跑的 npm(建 base 專案的鎖檔)信任公司 CA 的常見設定;升級交易不給,它只能經主機系統憑證庫信任鏡像(與 setup:all 同一條)。
  const plainNpmEnv = { ...consumerEnv, NODE_EXTRA_CA_CERTS: caPath }

  // 1. 候選 = 本 commit 用 release 同一打包方式打出的三個套件(與綠面同一支 packReleaseTrain)
  const packed = packReleaseTrain(packDir, logDir, consumerEnv)
  const candidate = packed.find((item) => item.name === '@qijenchen/design-system').version
  console.log(`· 候選(本 commit 打包):${packed.map((item) => `${item.name}@${item.version}`).join(' / ')}`)

  // 2. base = npm 上比候選舊的最新那一版(升級逐版;BL-209)
  const versions = npmRead('npm view versions', ['view', '@qijenchen/design-system', 'versions', '--json'], consumerEnv, logDir)
  if (versions.status !== 0) instrument(`讀不到 @qijenchen/design-system 的已發布版本:\n${tail(versions.output, 12)}`)
  const baseVersion = previousPublishedVersion(versions.stdout, candidate)
  if (!baseVersion) instrument(`npm 上沒有比候選 ${candidate} 舊的 @qijenchen/design-system 版本 —— 沒有可以升級的 base`)
  console.log(`· base:npm 上的 @qijenchen/design-system@${baseVersion}(下游現在裝的那一版)`)

  // 3. 本機鏡像:本 commit 的三個套件由鏡像自己供應;同名套件的其他版本(base 那一版)與其餘套件轉送 registry.npmjs.org
  const mirrorOptions = {
    tls: { keyPath: join(options.tlsDir, 'leaf.key'), certPath: join(options.tlsDir, 'leaf.pem') },
    localTarballs: packed.map((item) => item.path),
    upstreamVersions: true,
  }
  const mirrorEnv = { ...process.env, NODE_USE_ENV_PROXY: '1' }
  let mirror = await spawnFakeNpmMirror(mirrorOptions, { workDir: scratch, env: mirrorEnv })
  const port = Number(new URL(mirror.origin).port)
  console.log(`· 本機鏡像:${mirror.registry}`)
  try {
    // 4. base 專案:npm 上那一版附的 qijenchen-ds-init 建出來(= 下游照 README 建的專案),鎖檔經鏡像產生,提交 = protected base
    const basePack = run('npm pack base design-system', process.execPath, ['--', NPM_CLI, 'pack', `@qijenchen/design-system@${baseVersion}`, '--pack-destination', basePackDir, '--json', `--registry=${OFFICIAL_REGISTRY}`], { cwd: scratch, env: consumerEnv, logDir })
    if (!requireSuccess(basePack, `npm pack @qijenchen/design-system@${baseVersion}`)) return
    const baseTarballs = readdirSync(basePackDir).filter((name) => name.endsWith('.tgz'))
    if (baseTarballs.length !== 1) instrument(`npm pack base 應恰好產出一個 tgz,實際 ${baseTarballs.length} 個`)
    try {
      extractNpmTarball(readFileSync(join(basePackDir, baseTarballs[0])), extractDir)
    } catch (error) {
      instrument(`解不開 ${baseTarballs[0]}:${error.message}`)
    }
    const cliInit = join(extractDir, 'package', 'cli-init.mjs')
    if (!lstatSync(cliInit, { throwIfNoEntry: false })?.isFile()) instrument(`npm 上的 ${baseVersion} 沒有 cli-init.mjs(qijenchen-ds-init)`)
    const init = run('base qijenchen-ds-init', process.execPath, ['--', cliInit, consumer], { cwd: scratch, env: plainNpmEnv, logDir })
    if (!requireSuccess(init, `npm 上 ${baseVersion} 的 qijenchen-ds-init`)) return
    writeFileSync(join(consumer, REGISTRY_CONFIG), `${JSON.stringify({ schemaVersion: 1, registry: mirror.registry }, null, 2)}\n`)
    if (!requireSuccess(run('git init', 'git', ['init', '-q'], { cwd: consumer, env: consumerEnv, logDir }), 'git init')) return
    const lockStep = run('base npm install --package-lock-only', process.execPath, ['--', NPM_CLI, 'install', '--package-lock-only', '--no-audit', '--no-fund', `--registry=${mirror.registry}`], { cwd: consumer, env: plainNpmEnv, timeoutMs: 15 * MINUTE, logDir })
    if (!requireSuccess(lockStep, 'base 專案 npm install --package-lock-only(經鏡像)')) return
    baseLockAssertions(consumer, mirror.registry, baseVersion)
    if (failures.length) return
    const gitIdentity = ['-c', 'user.name=upgrade-dry-run', '-c', 'user.email=upgrade-dry-run@invalid', '-c', 'commit.gpgsign=false']
    if (!requireSuccess(run('git add', 'git', ['add', '-A'], { cwd: consumer, env: consumerEnv, logDir }), 'git add')) return
    if (!requireSuccess(run('git commit', 'git', [...gitIdentity, 'commit', '-q', '-m', `protected base: npm ${baseVersion}`], { cwd: consumer, env: consumerEnv, logDir }), 'git commit')) return
    const head = run('git rev-parse HEAD', 'git', ['rev-parse', 'HEAD'], { cwd: consumer, env: consumerEnv, logDir })
    const baseSha = head.stdout.trim()
    if (head.status !== 0 || !/^[0-9a-f]{40}$/.test(baseSha)) instrument(`讀不到 base 專案的 commit:${head.output}`)
    console.log(`· base 專案:${baseVersion},鎖檔經鏡像,protected base ${baseSha.slice(0, 12)}`)

    // 5. 綠面:升級交易本身(sync-all --apply 呼叫的 reconstructExpectedUpgrade)在拋棄式副本裡升到候選,跑到弱點差集為止
    const green = runUpgradeDryRun('upgrade dry-run', { consumer, baseSha, candidate, env: consumerEnv, logDir })
    if (!requireSuccess(green, `升級 dry-run(${baseVersion} → 本 commit 打包的 ${candidate}:鎖定安裝 + 範本釘版遷移 + 修補層 + 簽章 + 弱點差集)`)) return
    const problems = upgradeDryRunProblems(green.result, { candidate, packed })
    for (const problem of problems) fail(problem)
    if (problems.length) return
    const served = (predicate) => mirror.requests().some((record) => record.status === 200 && record.method === 'GET' && predicate(record))
    const candidateFile = `/@qijenchen/design-system/-/design-system-${candidate}.tgz`
    const baseFile = `/@qijenchen/design-system/-/design-system-${baseVersion}.tgz`
    if (!served((record) => decodeURIComponent(record.path) === candidateFile && record.local === true)) fail(`鏡像沒有從本機送出 ${candidateFile}(升級沒有拿到本 commit 打包的候選)`)
    if (!served((record) => decodeURIComponent(record.path) === baseFile && record.local !== true)) fail(`鏡像沒有轉送 ${baseFile}(base 不是 npm 上的那一版)`)
    if (failures.length) return
    const pins = green.result.securityPinChanges || []
    console.log(`✓ 綠面:${baseVersion} → ${candidate}(本 commit 打包,integrity 相符)的升級交易跑完弱點差集沒有新引入(base ${green.result.baseFindings} 筆 / 候選 ${green.result.candidateFindings} 筆;範本釘版遷移 ${pins.length} 項${pins.length ? `:${pins.map((change) => `${change.field}.${change.key}`).join('、')}` : ''})`)

    // 6. 對照組 (g):候選的 design-system package.json 多一個有弱點的相依(只在暫存副本、同一個打包方式重打),同網址換成這一份 →
    //    差集必須擋且指名它。裝的若是 npm 上的舊版或別的近似物,這個差異看不到。
    try {
      extractNpmTarball(readFileSync(packed.find((item) => item.name === '@qijenchen/design-system').path), controlDir)
    } catch (error) {
      instrument(`對照組 (g) 解不開本 commit 打包的 design-system:${error.message}`)
    }
    const controlManifestPath = join(controlDir, 'package', 'package.json')
    const controlManifest = JSON.parse(readFileSync(controlManifestPath, 'utf8'))
    if (controlManifest.dependencies?.[UPGRADE_CONTROL_DEPENDENCY.name] !== undefined) instrument(`對照組 (g) 做不出來:候選已經直接依賴 ${UPGRADE_CONTROL_DEPENDENCY.name}(換一個對照相依)`)
    controlManifest.dependencies = { ...(controlManifest.dependencies || {}), [UPGRADE_CONTROL_DEPENDENCY.name]: UPGRADE_CONTROL_DEPENDENCY.version }
    writeFileSync(controlManifestPath, `${JSON.stringify(controlManifest, null, 2)}\n`)
    const controlPack = run('pack control-g design-system', process.execPath, ['--', NPM_CLI, 'pack', join(controlDir, 'package'), '--pack-destination', controlPackDir, '--json', '--ignore-scripts'], { cwd: scratch, env: consumerEnv, logDir })
    if (controlPack.status !== 0) instrument(`對照組 (g) 重新打包失敗:\n${tail(controlPack.output, 20)}`)
    const controlTarballs = readdirSync(controlPackDir).filter((name) => name.endsWith('.tgz'))
    if (controlTarballs.length !== 1) instrument(`對照組 (g) 重新打包應恰好產出一個 tgz,實際 ${controlTarballs.length} 個`)
    const controlPath = join(controlPackDir, controlTarballs[0])
    const controlIntegrity = sha512(readFileSync(controlPath))
    if (controlIntegrity === packed.find((item) => item.name === '@qijenchen/design-system').integrity) instrument('對照組 (g) 重打的位元組與本 commit 打包的相同 —— 沒有造出差異')
    await mirror.stop()
    mirror = await spawnFakeNpmMirror({
      ...mirrorOptions,
      port,
      localTarballs: [controlPath, ...packed.filter((item) => item.name !== '@qijenchen/design-system').map((item) => item.path)],
    }, { workDir: scratch, env: mirrorEnv })
    const control = runUpgradeDryRun('control-g-vulnerable-dependency', { consumer, baseSha, candidate, env: consumerEnv, logDir })
    if (control.status === 0) fail(`對照組 (g) 候選多一個 ${UPGRADE_CONTROL_DEPENDENCY.name}@${UPGRADE_CONTROL_DEPENDENCY.version} 應該紅卻綠了 —— 升級 dry-run 看不到候選的內容`)
    else if (!control.output.includes('GOV-UPGRADE-DEPENDENCY-001') || !control.output.includes(UPGRADE_CONTROL_DEPENDENCY.name)) {
      fail(`對照組 (g) 紅了,但沒有以 GOV-UPGRADE-DEPENDENCY-001 指名 ${UPGRADE_CONTROL_DEPENDENCY.name}:\n${tail(control.output, 30)}`)
    } else console.log(`✓ 對照組 (g) 候選的 package.json 多一個 ${UPGRADE_CONTROL_DEPENDENCY.name}@${UPGRADE_CONTROL_DEPENDENCY.version}:照預期紅,GOV-UPGRADE-DEPENDENCY-001 指名 ${UPGRADE_CONTROL_DEPENDENCY.name}`)
    const controlFile = `/@qijenchen/design-system/-/design-system-${candidate}.tgz`
    if (!mirror.requests().some((record) => record.status === 200 && record.method === 'GET' && record.local === true && decodeURIComponent(record.path) === controlFile)) {
      instrument('對照組 (g) 的鏡像紀錄沒有送出重打的候選 —— 量不到就不能說擋下了')
    }
    assertCleanWorktree(consumer, '升級 dry-run 與對照組')

    // 7. 只連得到 npm 的升級(BL-516):鏡像換回本 commit 打包的三個套件(同一個 port,鎖檔網址照樣指得到),同一個 base 專案
    await mirror.stop()
    mirror = await spawnFakeNpmMirror({ ...mirrorOptions, port }, { workDir: scratch, env: mirrorEnv })
    await npmOnlyUpgradeRound({ mirror, consumer, baseSha, baseVersion, candidate, packed, scratch, logDir, consumerEnv })
  } finally {
    await mirror.stop()
    if (options.keep || failures.length) console.log(`暫存資料夾保留在 ${scratch}(logs/ 有每一步的完整輸出)`)
  }
}

/** 本回合 npm 官方 -/npm/v1/keys 與內附清單(verify-upgrade-provenance.mjs PINNED_NPM_REGISTRY_KEYS)的差異;讀不到 = 儀器失效。 */
async function assertPinnedNpmRegistryKeysCurrent() {
  let live
  try {
    const response = await fetch(`${OFFICIAL_REGISTRY}-/npm/v1/keys`, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(30_000) })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    live = (await response.json())?.keys
  } catch (error) {
    instrument(`讀不到 ${OFFICIAL_REGISTRY}-/npm/v1/keys(${error.message}):不能說內附的 npm 公鑰清單是最新的`)
  }
  const problems = pinnedNpmRegistryKeysProblems(live)
  for (const problem of problems) fail(`只連得到 npm 的升級車道:${problem} —— 下一版把新金鑰加進 PINNED_NPM_REGISTRY_KEYS(npm 換金鑰後簽的版本,已安裝的舊版在只開 npm 的環境驗不過)`)
  if (!problems.length) console.log(`✓ 內附的 npm 官方公鑰清單與 ${OFFICIAL_REGISTRY}-/npm/v1/keys 一致(${live.map((key) => key.keyid).join('、')})`)
}

/**
 * 只連得到 npm 的升級(BL-516,0.1.0-beta.164 hotfix;user 2026-12-14「有一個真實環境是只能安裝外部的 npm package,其他外網都是無法存取的」)。
 * 規則住處:scripts/lib/npm-registry-mirror.mjs「只連得到 npm 的環境也能升級」。同一個 base 專案(npm 上的上一版建出),消費端的
 * HTTPS_PROXY 指向沒人聽的本機埠(另設 NODE_USE_ENV_PROXY=1)→ github.com / api.github.com、tuf-repo-cdn.sigstore.dev、registry.npmjs.org
 * 都連不到,只有 npm 鏡像(本機,NO_PROXY)連得到 —— 與封閉網路那一輪同一個模擬,極限也相同(見 registryModeRound)。
 * 對照組 (j) 先跑:protected base 沒宣告 closedNetwork → 升級交易必紅,停在簽章檢查 `npm audit signatures`(npm 一律先取 Sigstore
 * 信任根 tuf-repo-cdn.sigstore.dev,只開 npm 就取不到;npm 自己的訊息只說「Failed to download」、不寫 Sigstore —— 2026-12-14 只開 npm
 * 實跑,經鏡像與直連官方兩種都停在這一步)。沒宣告不自動降級。
 * 綠:protected base 多一個 commit 宣告 closedNetwork: true → 升級交易整段跑完(不停在差集),出處 lane = npm-registry-signature、
 *    兩個套件 integrity = 本 commit 打包;輸出 GOV-NPM-REGISTRY-NOTICE 列出沒驗的 GitHub Release BOM / Sigstore;重建的 patch 套上 → 提交 →
 *    setup:all → build 通過。候選還沒發布,是本機鏡像簽的:測試把鏡像公鑰當內附清單傳進去(npmReleaseKeys,只有 dry-run 這樣傳);
 *    真升級用內附的 npm 官方公鑰 —— 清單新鮮度在本回合對官方端點比(assertPinnedNpmRegistryKeysCurrent),真簽章驗得過由
 *    scripts/tests/test-upgrade-provenance-shape.mjs 以 npm 上 0.1.0-beta.162 的真實簽章證明。
 * 為何跑本 commit 的交易而不是 base 那一版的 sync-all:升級只執行 protected main 上既有的程式,0.1.0-beta.163 以前的 sync-all 沒有這條
 * 車道 —— 所以那些 repo 第一次升到 164 要在連得到外網的機器做(範本 README「Company npm registry mirror」、docs/04-ds-upgrade.md);
 * 164 起建的 repo 下一次升級跑的就是這一段。
 */
async function npmOnlyUpgradeRound({ mirror, consumer, baseSha, baseVersion, candidate, packed, scratch, logDir, consumerEnv }) {
  await assertPinnedNpmRegistryKeysCurrent()
  const deadProxy = `http://127.0.0.1:${await unusedLocalPort()}`
  const env = { ...consumerEnv, npm_config_cache: join(scratch, 'npm-cache-npm-only'), HTTPS_PROXY: deadProxy, https_proxy: deadProxy, NODE_USE_ENV_PROXY: '1' }
  const configPath = join(consumer, REGISTRY_CONFIG)
  const gitIdentity = ['-c', 'user.name=upgrade-dry-run', '-c', 'user.email=upgrade-dry-run@invalid', '-c', 'commit.gpgsign=false']
  const patchPath = join(scratch, 'npm-only-upgrade.patch')
  console.log(`· 只連得到 npm:消費端代理指向沒人聽的 ${deadProxy},鏡像 ${mirror.registry}(公鑰、弱點端點照常轉送,= npm 本身連得到)`)

  // 對照組 (j):沒宣告 → 照舊要 Sigstore / GitHub,連不到就紅
  const undeclared = runUpgradeDryRun('control-j-npm-only-undeclared', { consumer, baseSha, candidate, env, logDir, full: { patchPath, npmReleaseKeys: [mirror.signingKey] } })
  if (undeclared.status === 0) fail('對照組 (j) 沒宣告 closedNetwork、只連得到 npm,升級應該紅卻綠了 —— 沒宣告卻自動降級')
  else if (!/npm signature audit failed/.test(undeclared.output)) fail(`對照組 (j) 紅了,但不是停在簽章檢查 npm audit signatures(它要的 Sigstore 信任根只開 npm 取不到):\n${tail(undeclared.output, 30)}`)
  else console.log('✓ 對照組 (j) 沒宣告 closedNetwork、只連得到 npm:升級照預期紅,停在 npm audit signatures(取不到 Sigstore 信任根;沒宣告不自動降級)')
  if (lstatSync(patchPath, { throwIfNoEntry: false })) fail('對照組 (j) 紅了卻寫出了 patch')
  assertCleanWorktree(consumer, '對照組 (j)')

  // 綠:protected base 宣告 closedNetwork
  const base = JSON.parse(readFileSync(configPath, 'utf8'))
  writeFileSync(configPath, `${JSON.stringify({ ...base, closedNetwork: true }, null, 2)}\n`)
  if (!requireSuccess(run('npm-only commit declaration', 'git', [...gitIdentity, 'commit', '-q', '-am', 'declare closedNetwork: only npm is reachable'], { cwd: consumer, env, logDir }), '(只連得到 npm)提交 closedNetwork 宣告')) return
  const declaredSha = run('npm-only rev-parse', 'git', ['rev-parse', 'HEAD'], { cwd: consumer, env, logDir }).stdout.trim()
  if (!/^[0-9a-f]{40}$/.test(declaredSha)) instrument('讀不到宣告 closedNetwork 之後的 protected base commit')
  const green = runUpgradeDryRun('npm-only upgrade', { consumer, baseSha: declaredSha, candidate, env, logDir, full: { patchPath, npmReleaseKeys: [mirror.signingKey] } })
  if (!requireSuccess(green, `(只連得到 npm)升級交易 ${baseVersion} → ${candidate}`)) return
  const provenance = green.result?.provenance
  if (provenance?.lane !== 'npm-registry-signature') fail(`(只連得到 npm)升級出處不是 npm-registry-signature 車道:${JSON.stringify(provenance)}`)
  if (provenance?.registry !== mirror.registry) fail(`(只連得到 npm)出處的 registry ${provenance?.registry} ≠ 鏡像 ${mirror.registry}`)
  if (JSON.stringify(provenance?.keyids) !== JSON.stringify([mirror.signingKey.keyid])) fail(`(只連得到 npm)出處的 keyids ${JSON.stringify(provenance?.keyids)} 不是鏡像替候選簽的那一把`)
  for (const name of REQUIRED_CONSUMER_PACKAGES) {
    const recorded = (provenance?.packages || []).find((item) => item?.name === name)
    const expected = packed.find((item) => item.name === name)
    if (recorded?.version !== candidate || recorded?.integrity !== expected?.integrity) fail(`(只連得到 npm)出處的 ${name} ${recorded?.version}(${recorded?.integrity})不是本 commit 打包的位元組`)
  }
  for (const needle of ['GOV-NPM-REGISTRY-NOTICE', '設計系統的發布來源', 'tuf-repo-cdn.sigstore.dev']) {
    if (!green.output.includes(needle)) fail(`(只連得到 npm)升級輸出沒有「${needle}」(沒驗的 GitHub / Sigstore 要照實列出)`)
  }
  if (!lstatSync(patchPath, { throwIfNoEntry: false })?.isFile()) { fail('(只連得到 npm)升級交易成功卻沒有寫出 patch'); return }
  if (failures.length) return

  // 套上重建的 patch(與 sync-all --apply 套用的是同一份位元組)→ 提交 → setup:all → build,全在同一個只連得到 npm 的網路
  if (!requireSuccess(run('npm-only git apply', 'git', ['apply', '--binary', '--index', patchPath], { cwd: consumer, env, logDir }), '(只連得到 npm)git apply 重建的 patch')) return
  if (!requireSuccess(run('npm-only commit upgrade', 'git', [...gitIdentity, 'commit', '-q', '-m', `upgrade ${baseVersion} → ${candidate} with only npm reachable`], { cwd: consumer, env, logDir }), '(只連得到 npm)提交升級')) return
  const lock = JSON.parse(readFileSync(join(consumer, 'package-lock.json'), 'utf8'))
  for (const item of packed.filter((entry) => REQUIRED_CONSUMER_PACKAGES.includes(entry.name))) {
    const entry = lock.packages?.[`node_modules/${item.name}`]
    if (entry?.version !== candidate || entry?.integrity !== item.integrity) fail(`(只連得到 npm)升級後鎖檔的 ${item.name} ${entry?.version}(${entry?.integrity})不是本 commit 打包的位元組`)
  }
  const setup = run('npm-only npm run setup:all', process.execPath, ['--', NPM_CLI, 'run', 'setup:all'], { cwd: consumer, env, timeoutMs: 20 * MINUTE, logDir })
  if (!requireSuccess(setup, '(只連得到 npm)升級後 npm run setup:all')) return
  if (!setup.output.includes('scope=local-bootstrap')) fail('(只連得到 npm)setup:all 結束碼 0 卻沒有印出 scope=local-bootstrap 的完成行')
  const build = run('npm-only npm run build', process.execPath, ['--', NPM_CLI, 'run', 'build'], { cwd: consumer, env, timeoutMs: 10 * MINUTE, logDir })
  if (!requireSuccess(build, '(只連得到 npm)升級後 npm run build')) return
  if (!lstatSync(join(consumer, 'apps/template/dist/index.html'), { throwIfNoEntry: false })?.isFile()) fail('(只連得到 npm)build 結束碼 0 卻沒有 apps/template/dist/index.html')
  assertCleanWorktree(consumer, '只連得到 npm 的升級')
  if (!failures.length) console.log(`✓ 只連得到 npm:${baseVersion} 建的專案宣告 closedNetwork 後升到 ${candidate}(出處 npm-registry-signature、integrity 相符),setup:all 與 build 通過`)
}

/** GitHub Actions 讀得到的結論(workflow 依它分「還沒傳播到 / 裝了但壞 / 儀器失效」;本機沒有這兩個環境變數就不寫)。 */
function reportOutcome(outcome, message) {
  if (process.env.GITHUB_OUTPUT) writeFileSync(process.env.GITHUB_OUTPUT, `outcome=${outcome}\nversion=${publishedTarget ?? ''}\n`, { flag: 'a' })
  if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, `### 全新專案檢查:${outcome}\n\n${message}\n`, { flag: 'a' })
}

const isMain = isDirectRun(import.meta.url)
if (isMain) {
  let mode = 'packed'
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
    mode = options.published !== null || options.latestPublished ? 'published' : options.upgradeDryRun ? 'upgrade' : 'packed'
    await (mode === 'published' ? mainPublished(options) : mode === 'upgrade' ? mainUpgradeDryRun(options) : mainPacked(options))
    const version = publishedTarget
    if (failures.length) {
      const message = mode === 'published'
        ? `npm 上的 ${version ?? '(版號)'} 讀得到,但全新專案沒過(${failures.length} 項):裝了但壞 / 被擋 —— 下游照 README 建專案會停在同一步`
        : `${failures.length} 項不如預期`
      console.error(`❌ FAIL:${message}`)
      if (mode === 'published') reportOutcome('broken', `${message}\n\n${failures.map((item) => `- ${item.split('\n')[0]}`).join('\n')}`)
      process.exit(1)
    }
    const passMessage = mode === 'published'
      ? `npm 上的 ${version} 在空資料夾建全新專案 —— npm 安裝、setup:all(含簽章與弱點檢查)、build 全通過,兩個對照組都照預期紅`
      : mode === 'upgrade'
        ? 'npm 上的上一版專案升到本 commit 打包的候選 —— 升級交易的鎖定安裝、範本釘版遷移、修補層、簽章與弱點差集全通過,對照組 (g) 照預期紅;只連得到 npm 時宣告 closedNetwork 也升得上去、setup:all 與 build 通過,沒宣告的對照組 (j) 照預期紅'
        : '本 commit 打包的三個套件經本機鏡像建全新專案 —— npm 安裝、setup:all(含簽章與弱點檢查)、build 全通過,四個對照組都照預期紅'
    console.log(`✅ PASS:${passMessage}`)
    if (mode === 'published') reportOutcome('pass', passMessage)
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

export { withoutControlRows, CONTROL_ROWS, EXACT_VERSION }
