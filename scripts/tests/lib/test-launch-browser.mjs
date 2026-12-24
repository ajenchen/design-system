#!/usr/bin/env node
/**
 * @gate-contract
 *   保證: 起不了 Chromium 時只有一條政策(lib/launch-browser.mjs 的 exitOnBrowserLaunchFailure):一般環境印 SKIPPED-ENV、exit 0;
 *         宣告 GOVERNANCE_BROWSER_REQUIRED=1 的 lane(CI 的瀏覽器 job)印 BROWSER-REQUIRED、exit 非 0 —— 必需瀏覽器的 lane 永不略過;
 *         寫錯的旗標值不會被當成「不必需」;全 repo 沒有任何閘繞過這條政策自己印 SKIPPED-ENV(否則旗標到不了它)
 *   紅: 把 exitOnBrowserLaunchFailure 的必需分支拿掉(永遠 SKIPPED-ENV exit 0)→「必需 + 起不來」那格紅;
 *       把旗標改成「任何非空值都算必需 / 都不算」→ 旗標值那兩格紅;任何閘再自己寫一份 `SKIPPED-ENV: 無法啟動 Chromium` → 繞道掃描紅
 *       (2026-09-25 以 `--lib=<弄壞的副本>` 實測四個版本各自指名紅:拿掉必需分支 / 寫錯值當不必需 / 任何非空值都算必需 /
 *       修前的 HEAD 版(必需 + 起不來照樣 SKIPPED-ENV exit 0);掃描的對照組每次都跑:合成一支手寫略過的閘必須被抓到);
 *       任何瀏覽器閘沒量到時只印 StoryRenderInstrumentError 的 `.detail`(不帶 INSTRUMENT-FAIL,CI 不會自動重跑)→ 儀器失效標記掃描紅(BL-473)
 *   綠: 起不來用「指向不存在的執行檔」確定性地造(executablePath),不依賴這台機器有沒有裝瀏覽器、快慢或網路;
 *        子行程環境變數由測試指定(就算這支測試本身跑在宣告了旗標的 job 裡,判定表也不變)
 *   保證(BL-021,0.1.0-beta.164): launchBrowser 用 setup 裝好、與 package-lock 對版的那一份瀏覽器(lib/playwright-runtime.mjs
 *         launchProvisionedChromium):映像的 PLAYWRIGHT_BROWSERS_PATH 只有別版時改用 node_modules/.local-browsers(setup 裝的位置)
 *         或使用者快取裡對版的那一份;兩份都對版時用 setup 裝的那一份;呼叫端自己給 executablePath 的照原樣;一份對版的都沒有時,
 *         錯誤第一行指名要的 revision 與一行安裝法(Playwright 原文接在後面)
 *   紅(BL-021): `--lib=<副本>`,副本把 launchBrowser 換回修前的 `browserType.launch(...)`(照環境變數找、不經 setup 那一份)→ 除了
 *         「呼叫端自己給 executablePath」那格,BL-021 五格全紅,四格指名映像路徑下找不到 1255(2026-12-14 實跑);假的 Playwright 照真的
 *         Playwright 找執行檔的規則(讀子行程自己的 PLAYWRIGHT_BROWSERS_PATH)
 *   綠(BL-021): 假瀏覽器樹(INSTALLATION_COMPLETE + 單一連結的執行檔)與假的 Playwright(只記下啟動參數),不起真的瀏覽器、不連網
 *   保證(BL-499,0.1.0-beta.164): requireFreshStorybookBuild 以「建置寫入的 commit = HEAD」判新舊(commit 相同時只比兩邊有未提交改動的檔),
 *         不再單看 mtime —— CI 瀏覽器 job 改從共用 artifact 取建置,下載後的檔案時間證明不了它是哪個 commit 建的
 *   紅(BL-499): `--lib=<修前副本>`(02ff86cc 的版本,只比 mtime;副本放 $TMPDIR、相對 import 改成指向 repo 的絕對路徑)→ 6 格指名紅,exit 1
 *         (2026-12-14 實跑):「舊 artifact、輸出時間比原始碼新」判成新鮮(假綠)、「對的 artifact、輸出時間比原始碼舊」判成過時(假紅)、
 *         「requireCommit 卻沒有 build-info」放行、判定純函式不存在;另兩格是判定對了但說不出依據(回傳沒有 basis / 訊息沒點名未提交的檔)
 *   綠(BL-499): 暫存 git repo 兩個 commit、夾具建置目錄、檔案時間由 utimes 指定(不依賴機器快慢);原始碼一律給絕對路徑(新舊兩版解析同一個檔)
 *
 *   保證(2026-12-24): 瀏覽器剛開就自己關掉(當掉)時 launchBrowser 再開一次並印 BROWSER-RELAUNCH;第二次又掛照原樣失敗;別種錯不重開
 *   紅(2026-12-24): `--lib=<修前副本>`(不重開)→「第一次掛、第二次開得起來」與「兩次都掛」兩格紅
 *
 * 為什麼(2026-09-25,M37):launchBrowserOrSkip 起不了瀏覽器就印 SKIPPED-ENV、exit 0。在沒有瀏覽器的沙箱那是誠實的
 * 「這次沒驗」;但在 CI 的瀏覽器 job 裡,那等於整批閘靜默通過 —— 而且另有七支閘各自抄了一份同樣的 try/catch,
 * 連「共用函式加一個旗標」都到不了它們。
 *
 *   node scripts/tests/lib/test-launch-browser.mjs               # 驗目前的 lib
 *   node scripts/tests/lib/test-launch-browser.mjs --lib=<path>  # 拿另一份 launch-browser 跑同一張判定表(對照組:弄壞的副本必紅)
 * @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M37 「看不到 → 不得指控被測物,但也**不准默默放行**,可用樣本不足時要以**儀器失效**的名義紅」
 */
import { spawnSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PLAYWRIGHT_BROWSER_INSTALL_COMMAND, playwrightExecutableRelativePaths } from '../../lib/playwright-runtime.mjs'
import { maskComments } from '../../lib/source-comments.mjs'

const REPO = fileURLToPath(new URL('../../..', import.meta.url))
const libArg = process.argv.find((a) => a.startsWith('--lib='))?.slice('--lib='.length)
const LIB = libArg ? resolve(libArg) : join(REPO, 'scripts/lib/launch-browser.mjs')
const work = realpathSync(mkdtempSync(join(tmpdir(), 'launch-browser-meta-')))
const NO_SUCH_BROWSER = join(work, 'no-such-chromium', 'chrome')
let fail = 0
const report = (ok, name, detail) => {
  if (ok) console.log(`✓ ${name}`)
  else { console.log(`✗ ${name}\n${String(detail).split('\n').filter(Boolean).slice(0, 10).map((l) => '   ' + l).join('\n')}`); fail += 1 }
}

/** 在子行程裡呼叫 launchBrowserOrSkip,並指定一個不存在的執行檔 —— 起不來是確定的。 */
function launchUnlaunchable(envOverride) {
  writeFileSync(join(work, 'probe.mjs'), `
import { launchBrowserOrSkip } from ${JSON.stringify(LIB)}
const browser = await launchBrowserOrSkip({ executablePath: ${JSON.stringify(NO_SUCH_BROWSER)} }, { cleanup: () => console.log('CLEANUP-RAN'), hint: '請於可開瀏覽器的環境補驗' })
console.log('LAUNCHED'); await browser.close()
`)
  const env = { ...process.env }
  delete env.GOVERNANCE_BROWSER_REQUIRED
  Object.assign(env, envOverride)
  const r = spawnSync(process.execPath, ['--', 'probe.mjs'], { cwd: work, encoding: 'utf8', env, timeout: 60_000 })
  return { status: r.status, out: `${r.stdout ?? ''}${r.stderr ?? ''}` }
}

// ── 判定表 ──
{
  const r = launchUnlaunchable({})
  report(r.status === 0 && /SKIPPED-ENV/.test(r.out) && !/BROWSER-REQUIRED/.test(r.out) && /CLEANUP-RAN/.test(r.out) && /請於可開瀏覽器的環境補驗/.test(r.out) && !/LAUNCHED/.test(r.out),
    '旗標未設 + 起不了 Chromium → SKIPPED-ENV、exit 0(誠實地說沒驗),且先收尾、印補充說明', `exit=${r.status}\n${r.out}`)
}
{
  const r = launchUnlaunchable({ GOVERNANCE_BROWSER_REQUIRED: '1' })
  report(r.status !== 0 && r.status !== null && /BROWSER-REQUIRED/.test(r.out) && !/SKIPPED-ENV/.test(r.out) && /CLEANUP-RAN/.test(r.out) && !/LAUNCHED/.test(r.out),
    'GOVERNANCE_BROWSER_REQUIRED=1 + 起不了 Chromium → BROWSER-REQUIRED、exit 非 0(必需瀏覽器的 lane 永不略過)', `exit=${r.status}\n${r.out}`)
}
{
  const r = launchUnlaunchable({ GOVERNANCE_BROWSER_REQUIRED: '0' })
  report(r.status === 0 && /SKIPPED-ENV/.test(r.out), "GOVERNANCE_BROWSER_REQUIRED='0' → 等同未設(略過)", `exit=${r.status}\n${r.out}`)
}
{
  const r = launchUnlaunchable({ GOVERNANCE_BROWSER_REQUIRED: 'true' })
  report(r.status !== 0 && r.status !== null && !/SKIPPED-ENV/.test(r.out) && /GOVERNANCE_BROWSER_REQUIRED/.test(r.out),
    "GOVERNANCE_BROWSER_REQUIRED='true'(寫錯的值)→ 紅並點名旗標,不得被當成「不必需」而略過", `exit=${r.status}\n${r.out}`)
}

// ── BL-021:啟動用 setup 裝好、對版的那一份(映像的 PLAYWRIGHT_BROWSERS_PATH 只有別版時不再撞上)──
// 情境照下游 2026-12-13 的雲端實證:Playwright 1.65.1 要 headless shell 1255,映像預設的 PLAYWRIGHT_BROWSERS_PATH 只有 1243。
// 假的 Playwright 照真的那一套找執行檔:沒給 executablePath 時讀**子行程自己的** PLAYWRIGHT_BROWSERS_PATH('0' = node_modules 內)/
// 使用者快取,找不到就丟和 Playwright 同一句「Executable doesn't exist at …」。
const REQUIRED_REVISION = '1255'
const IMAGE_REVISION = '1243'
const FAKE_BROWSER_VERSION = '150.0.7871.0'
const writeJson = (path, value) => { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, `${JSON.stringify(value)}\n`) }
function fakeRepo(name) {
  const root = join(work, name)
  writeJson(join(root, 'package-lock.json'), { lockfileVersion: 3, packages: { 'node_modules/playwright': { version: '1.65.1' }, 'node_modules/playwright-core': { version: '1.65.1' } } })
  writeJson(join(root, 'node_modules/playwright/package.json'), { name: 'playwright', version: '1.65.1' })
  writeJson(join(root, 'node_modules/playwright-core/package.json'), { name: 'playwright-core', version: '1.65.1' })
  writeJson(join(root, 'node_modules/playwright-core/browsers.json'), { browsers: [
    { name: 'chromium', revision: REQUIRED_REVISION, browserVersion: FAKE_BROWSER_VERSION, installByDefault: true },
    { name: 'chromium-headless-shell', revision: REQUIRED_REVISION, browserVersion: FAKE_BROWSER_VERSION, installByDefault: true },
  ] })
  return root
}
/** 在 cacheRoot 裝一份 revision 的假瀏覽器(標記 + 單一連結的可執行檔),回傳 { chromium, headlessShell } 的絕對路徑 */
function provisionFakeBrowsers(cacheRoot, revision) {
  const layout = playwrightExecutableRelativePaths()
  const paths = {}
  for (const [key, directory] of [['chromium', `chromium-${revision}`], ['headlessShell', `chromium_headless_shell-${revision}`]]) {
    mkdirSync(join(cacheRoot, directory), { recursive: true })
    writeFileSync(join(cacheRoot, directory, 'INSTALLATION_COMPLETE'), '')
    const executable = join(cacheRoot, directory, ...layout[key])
    mkdirSync(dirname(executable), { recursive: true })
    writeFileSync(executable, '#!/bin/sh\nexit 0\n')
    chmodSync(executable, 0o755)
    paths[key] = executable
  }
  return paths
}
const userCache = (home) => (process.platform === 'darwin' ? join(home, 'Library', 'Caches', 'ms-playwright') : join(home, '.cache', 'ms-playwright'))
writeFileSync(join(work, 'fake-playwright.mjs'), `
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
const layout = ${JSON.stringify(playwrightExecutableRelativePaths())}
const cache = ${userCache.toString()}
export const calls = []
export const chromium = {
  async launch(options = {}) {
    calls.push(options)
    let executable = options.executablePath
    if (executable !== undefined) {
      if (!existsSync(executable)) throw new Error('browserType.launch: Failed to launch chromium because executable doesn\\'t exist at ' + executable)
    } else {
      const root = process.env.FAKE_PLAYWRIGHT_ROOT
      const registry = JSON.parse(readFileSync(join(root, 'node_modules/playwright-core/browsers.json'), 'utf8')).browsers
      const headless = options.headless !== false
      const entry = registry.find((b) => b.name === (headless ? 'chromium-headless-shell' : 'chromium'))
      const value = process.env.PLAYWRIGHT_BROWSERS_PATH
      const dir = value === '0' ? join(root, 'node_modules/playwright-core/.local-browsers') : value || cache(process.env.HOME)
      executable = join(dir, (headless ? 'chromium_headless_shell-' : 'chromium-') + entry.revision, ...(headless ? layout.headlessShell : layout.chromium))
      if (!existsSync(executable)) throw new Error("browserType.launch: Executable doesn't exist at " + executable + '\\n╔════╗\\n║ Looks like Playwright was just installed or updated. ║\\n╚════╝')
    }
    return { executable, newContext: async () => ({}), newPage: async () => ({ context: () => ({}) }), close: async () => {} }
  },
}
`)
writeFileSync(join(work, 'provisioned-probe.mjs'), `
import { launchBrowser } from ${JSON.stringify(LIB)}
import { chromium, calls } from './fake-playwright.mjs'
const options = JSON.parse(process.env.PROBE_OPTIONS || '{}')
try {
  const browser = await launchBrowser(options, { browserType: chromium, root: process.env.FAKE_PLAYWRIGHT_ROOT })
  console.log('LAUNCHED ' + JSON.stringify({ executable: browser.executable, executablePath: calls.at(-1)?.executablePath ?? null }))
  await browser.close()
} catch (error) {
  console.log('LAUNCH-FAILED ' + String(error?.message ?? error).split('\\n')[0])
  process.exitCode = 1
}
`)
function launchProvisioned({ root, browsersPath, home, options = {} }) {
  const env = { PATH: process.env.PATH, HOME: home, FAKE_PLAYWRIGHT_ROOT: root, PROBE_OPTIONS: JSON.stringify(options) }
  if (browsersPath !== undefined) env.PLAYWRIGHT_BROWSERS_PATH = browsersPath
  const r = spawnSync(process.execPath, ['--', 'provisioned-probe.mjs'], { cwd: work, encoding: 'utf8', env, timeout: 60_000 })
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`
  const launched = /^LAUNCHED (.*)$/m.exec(out)
  return { status: r.status, out, launched: launched ? JSON.parse(launched[1]) : null }
}
{
  // 映像只有別版(1243);setup 裝好的 1255 在 node_modules/playwright-core/.local-browsers
  const root = fakeRepo('repo-setup-installed')
  const local = provisionFakeBrowsers(join(root, 'node_modules/playwright-core/.local-browsers'), REQUIRED_REVISION)
  const image = join(work, 'image-ms-playwright')
  provisionFakeBrowsers(image, IMAGE_REVISION)
  const home = join(work, 'home-empty')
  mkdirSync(home, { recursive: true })
  const headless = launchProvisioned({ root, browsersPath: image, home })
  report(headless.launched?.executable === local.headlessShell && headless.launched?.executablePath === local.headlessShell,
    'BL-021 映像的 PLAYWRIGHT_BROWSERS_PATH 只有別版(1243)、setup 裝好的 1255 在 node_modules → 用 setup 那一份的 headless shell 起得來', `exit=${headless.status}\n${headless.out}`)
  const headed = launchProvisioned({ root, browsersPath: image, home, options: { headless: false } })
  report(headed.launched?.executable === local.chromium,
    'BL-021 同上、headless: false → 用 setup 那一份的完整 chromium', `exit=${headed.status}\n${headed.out}`)
  const explicit = join(work, 'caller-chosen-chrome')
  writeFileSync(explicit, '#!/bin/sh\nexit 0\n'); chmodSync(explicit, 0o755)
  const own = launchProvisioned({ root, browsersPath: image, home, options: { executablePath: explicit } })
  report(own.launched?.executable === explicit && own.launched?.executablePath === explicit,
    'BL-021 呼叫端自己給 executablePath → 照原樣交給 Playwright(不改成 setup 那一份)', `exit=${own.status}\n${own.out}`)
}
{
  // 兩份都對版:環境變數指的 1255 與 setup 裝的 1255 → 用 setup 裝的那一份(安裝與啟動是同一份)
  const root = fakeRepo('repo-both-valid')
  const local = provisionFakeBrowsers(join(root, 'node_modules/playwright-core/.local-browsers'), REQUIRED_REVISION)
  const pinned = join(work, 'pinned-ms-playwright')
  provisionFakeBrowsers(pinned, REQUIRED_REVISION)
  const r = launchProvisioned({ root, browsersPath: pinned, home: join(work, 'home-empty') })
  report(r.launched?.executable === local.headlessShell, 'BL-021 環境變數與 setup 都有對版的 → 用 setup 裝的那一份', `exit=${r.status}\n${r.out}`)
}
{
  // 沒跑 setup,但使用者快取裡有對版的(CI 的 `npx playwright install chromium` 裝在這裡);映像只有別版
  const root = fakeRepo('repo-user-cache')
  const home = join(work, 'home-with-cache')
  const cached = provisionFakeBrowsers(userCache(home), REQUIRED_REVISION)
  const r = launchProvisioned({ root, browsersPath: join(work, 'image-ms-playwright'), home })
  report(r.launched?.executable === cached.headlessShell, 'BL-021 映像只有別版、使用者快取有對版的 → 用使用者快取那一份', `exit=${r.status}\n${r.out}`)
}
{
  // 一份對版的都沒有 → 起不來,錯誤第一行(INSTRUMENT-FAIL 摘要只印第一行)指名要的 revision 與一行安裝法,原文接在後面
  const root = fakeRepo('repo-nothing')
  const r = launchProvisioned({ root, browsersPath: join(work, 'image-ms-playwright'), home: join(work, 'home-empty') })
  const line = /^LAUNCH-FAILED (.*)$/m.exec(r.out)?.[1] ?? ''
  report(r.status === 1 && line.includes(`revision ${REQUIRED_REVISION}`) && line.includes(PLAYWRIGHT_BROWSER_INSTALL_COMMAND) && line.includes("Executable doesn't exist"),
    'BL-021 一份對版的都沒有 → 起不來,錯誤第一行指名 revision 1255 與安裝法(Playwright 原文接在後面)', `exit=${r.status}\n${r.out}`)
}

// ── 剛開就自己關掉(當掉)→ 只再開一次;其他錯不重開 ──
writeFileSync(join(work, 'relaunch-probe.mjs'), `
import { launchBrowser } from ${JSON.stringify(LIB)}
const CLOSED = 'browserType.launch: Target page, context or browser has been closed\\nBrowser logs:\\n[pid=7] <process did exit: exitCode=null, signal=SIGSEGV>'
const plans = { once: [CLOSED], twice: [CLOSED, CLOSED], other: ['browserType.launch: Timeout 180000ms exceeded.'], ok: [] }
const errors = plans[process.env.PROBE_PLAN]
let calls = 0
const browserType = { async launch() { const error = errors[calls]; calls += 1; if (error) throw new Error(error); return { newContext: async () => ({}), newPage: async () => ({ context: () => ({}) }), close: async () => {} } } }
let outcome = 'LAUNCHED'
try { await launchBrowser({ executablePath: process.execPath }, { browserType }) } catch (error) { outcome = 'THREW ' + String(error.message).split('\\n')[0] }
console.log('CALLS ' + calls + ' ' + outcome)
`)
for (const [plan, calls, outcome, notices, name] of [
  ['ok', 1, /LAUNCHED$/m, 0, '一次就開起來 → 不重開、不印記號'],
  ['once', 2, /LAUNCHED$/m, 1, '第一次剛開就關掉、第二次開得起來 → 開起來了,而且印出 BROWSER-RELAUNCH'],
  ['twice', 2, /THREW browserType\.launch: Target page, context or browser has been closed$/m, 1, '兩次都剛開就關掉 → 照原樣失敗,不試第三次'],
  ['other', 1, /THREW browserType\.launch: Timeout 180000ms exceeded\.$/m, 0, '別種錯(等到逾時)→ 不重開、照原樣丟'],
]) {
  const record = join(work, `relaunch-${plan}.log`)
  const r = spawnSync(process.execPath, ['--', 'relaunch-probe.mjs'], { cwd: work, encoding: 'utf8', env: { PATH: process.env.PATH, HOME: work, PROBE_PLAN: plan, GATE_META_BROWSER_RELAUNCH_LOG: record }, timeout: 60_000 })
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`
  report(out.includes(`CALLS ${calls} `) && outcome.test(out) && (out.match(/BROWSER-RELAUNCH/g) ?? []).length === notices, `剛開就關掉:${name}`, `exit=${r.status}\n${out}`)
  // 通過的自測不印輸出:重開幾次、瀏覽器怎麼結束的,要能從執行器給的檔讀到
  const recorded = existsSync(record) ? readFileSync(record, 'utf8').trim().split('\n') : []
  report(recorded.length === notices && recorded.every((line) => /^BROWSER-RELAUNCH: .*signal=SIGSEGV/u.test(line)), `剛開就關掉:另記的檔有 ${notices} 行${notices ? ',帶結束的訊號' : ''}(${plan})`, recorded.join('\n') || '(沒有檔)')
}

// ── 繞道掃描:沒有任何閘自己印「起不了 Chromium → SKIPPED-ENV」(那樣旗標到不了它)──
const HAND_ROLLED = /SKIPPED-ENV[^\n]{0,40}無法啟動 Chromium/u
const SHARED = relative(REPO, join(REPO, 'scripts/lib/launch-browser.mjs'))
function scanHandRolled(root) {
  const hits = []
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      if (name === 'node_modules' || name.startsWith('.')) continue
      const path = join(dir, name)
      if (statSync(path).isDirectory()) { walk(path); continue }
      if (!/\.(mjs|js|cjs)$/.test(name)) continue
      const rel = relative(root, path)
      if (rel === SHARED || rel === relative(REPO, fileURLToPath(import.meta.url))) continue
      readFileSync(path, 'utf8').split('\n').forEach((line, i) => {
        // 註解裡談到這個標記不算;要抓的是真的印出來的那一行
        if (HAND_ROLLED.test(line) && !/^\s*(\/\/|\*)/.test(line)) hits.push(`${rel}:${i + 1}`)
      })
    }
  }
  walk(join(root, 'scripts'))
  return hits
}
{
  // 對照組(每次都跑):合成一支手寫略過的閘,掃描必須抓到它 —— 否則下面那格的「0 支」是零證據
  const fake = join(work, 'repo')
  const fakeScripts = join(fake, 'scripts')
  mkdirSync(fakeScripts, { recursive: true })
  writeFileSync(join(fakeScripts, 'hand-rolled-invariant.mjs'),
    "try { await launchBrowser() } catch (e) { console.error('⚠️  SKIPPED-ENV: 無法啟動 Chromium(' + e.message + ')'); process.exit(0) }\n")
  const caught = scanHandRolled(fake)
  report(caught.length === 1 && caught[0].endsWith('hand-rolled-invariant.mjs:1'), '繞道掃描的對照組:合成的手寫略過閘被抓到', caught.join('\n') || '(沒抓到)')
}
{
  const hits = scanHandRolled(REPO)
  report(hits.length === 0, '全 repo 沒有閘繞過共用政策自己印 SKIPPED-ENV(旗標必須到得了每一個略過點)',
    `改用 lib/launch-browser.mjs 的 launchBrowserOrSkip / exitOnBrowserLaunchFailure:\n${hits.join('\n')}`)
}

// ── BL-499:requireFreshStorybookBuild 以 commit 判新舊(artifact 下載後 mtime 不可信)──
// 夾具:暫存 git repo,commit A → commit B(HEAD);建置目錄寫 build-info.json(commit / builtAt / dirty),輸出檔與原始碼的時間由 utimes 指定。
// 每格在子行程裡呼叫(守衛過時會 process.exit),回結束碼與輸出;原始碼給絕對路徑,修前副本(--lib)解析到同一個檔。
{
  const git = (cwd, ...args) => spawnSync('git', ['-c', 'user.email=t@example.invalid', '-c', 'user.name=t', '-c', 'commit.gpgsign=false', ...args], { cwd, encoding: 'utf8' })
  const repo = join(work, 'fresh-repo')
  const SRC = join(repo, 'src', 'widget.tsx')
  mkdirSync(dirname(SRC), { recursive: true })
  git(work, 'init', '-q', repo)
  writeFileSync(SRC, 'export const v = 1\n')
  git(repo, 'add', '-A'); git(repo, 'commit', '-q', '-m', 'A')
  const A = git(repo, 'rev-parse', 'HEAD').stdout.trim()
  writeFileSync(SRC, 'export const v = 2\n')
  git(repo, 'add', '-A'); git(repo, 'commit', '-q', '-m', 'B')
  const B = git(repo, 'rev-parse', 'HEAD').stdout.trim()
  report(/^[0-9a-f]{40}$/.test(A) && /^[0-9a-f]{40}$/.test(B) && A !== B, 'BL-499 夾具:暫存 repo 有兩個不同的 commit(拿不到就不是在驗 commit)', `A=${A} B=${B}`)
  const T = Math.floor(Date.now() / 1000) - 3600 // 原始碼的時間(秒);輸出 / 建置時間相對它前後 600 秒
  let n = 0
  const build = ({ commit, builtAt, dirty, outputsAt, info = true }) => {
    const dir = join(work, `fresh-build-${n += 1}`)
    mkdirSync(dir, { recursive: true })
    for (const name of ['iframe.html', 'index.html', 'index.json']) { writeFileSync(join(dir, name), name); utimesSync(join(dir, name), outputsAt, outputsAt) }
    if (info) writeFileSync(join(dir, 'build-info.json'), JSON.stringify({ commit, version: '0.0.0', builtAt: new Date(builtAt * 1000).toISOString(), ...(dirty === undefined ? {} : { dirty }) }))
    return dir
  }
  const fresh = (dir, options = {}, sources = [SRC]) => {
    writeFileSync(join(work, 'fresh-probe.mjs'), `
import { requireFreshStorybookBuild } from ${JSON.stringify(LIB)}
const r = requireFreshStorybookBuild(${JSON.stringify(dir)}, ${JSON.stringify(sources)}, ${JSON.stringify({ repoRoot: repo, ...options })})
console.log('FRESH', r.basis ?? '')
`)
    const r = spawnSync(process.execPath, ['--', 'fresh-probe.mjs'], { cwd: work, encoding: 'utf8', timeout: 60_000 })
    return { status: r.status, out: `${r.stdout ?? ''}${r.stderr ?? ''}` }
  }
  const clean = () => { writeFileSync(SRC, 'export const v = 2\n'); utimesSync(SRC, T, T) }
  const isStale = (r) => r.status === 2 && /STALE-BUILD/.test(r.out) && !/FRESH/.test(r.out)
  const isFresh = (r) => r.status === 0 && /FRESH/.test(r.out)
  clean()
  {
    // 下載後輸出檔的時間 = 下載時間(比簽出的原始碼新);artifact 卻是 commit A 建的
    const r = fresh(build({ commit: A, builtAt: T - 600, dirty: [], outputsAt: T + 600 }))
    report(isStale(r) && /不是 HEAD/.test(r.out), 'BL-499 舊 artifact(commit A ≠ HEAD B,輸出時間比原始碼新)→ STALE-BUILD exit 2(只看 mtime 會判成新鮮)', `exit=${r.status}\n${r.out}`)
  }
  {
    // 下載保留了建置時的檔案時間(比這一格簽出的原始碼舊);commit 就是 HEAD、兩邊都沒有未提交改動
    const r = fresh(build({ commit: B, builtAt: T - 600, dirty: [], outputsAt: T - 600 }))
    report(isFresh(r) && /FRESH commit/.test(r.out), 'BL-499 對的 artifact(commit = HEAD,輸出時間比原始碼舊)→ 新鮮、依 commit 判(只看 mtime 會判成過時)', `exit=${r.status}\n${r.out}`)
  }
  {
    const r = fresh(build({ commit: B, builtAt: T - 600, dirty: [], outputsAt: T + 600 }))
    report(isFresh(r), 'BL-499 對的 artifact(commit = HEAD,輸出時間比原始碼新)→ 新鮮', `exit=${r.status}\n${r.out}`)
  }
  {
    // 建完之後改了原始碼(未提交、時間晚於建置)
    writeFileSync(SRC, 'export const v = 3\n'); utimesSync(SRC, T + 1200, T + 1200)
    const r = fresh(build({ commit: B, builtAt: T + 600, dirty: [], outputsAt: T + 600 }))
    clean()
    report(isStale(r) && /未提交/.test(r.out), 'BL-499 commit = HEAD,建置後改了原始碼(未提交、比建置新)→ STALE-BUILD', `exit=${r.status}\n${r.out}`)
  }
  {
    // 建置當時這個檔有未提交改動;現在改回 HEAD 的內容(git 看起來乾淨),時間晚於建置 —— 建置裝的是那份改動,一定過時
    const r = fresh(build({ commit: B, builtAt: T - 600, dirty: ['src/widget.tsx'], outputsAt: T - 600 }))
    report(isStale(r), 'BL-499 commit = HEAD,建置時有未提交改動、之後改回去(現在乾淨、時間比建置新)→ STALE-BUILD', `exit=${r.status}\n${r.out}`)
  }
  {
    // 建置當時與現在都是同一份未提交改動,之後沒再動(時間早於建置)
    writeFileSync(SRC, 'export const v = 4\n'); utimesSync(SRC, T, T)
    const r = fresh(build({ commit: B, builtAt: T + 600, dirty: ['src/widget.tsx'], outputsAt: T + 600 }))
    clean()
    report(isFresh(r), 'BL-499 commit = HEAD,同一份未提交改動在建置前就有、之後沒再動 → 新鮮', `exit=${r.status}\n${r.out}`)
  }
  {
    const stale = fresh(build({ info: false, outputsAt: T - 600 }))
    const ok = fresh(build({ info: false, outputsAt: T + 600 }))
    report(isStale(stale) && isFresh(ok) && /FRESH mtime/.test(ok.out), 'BL-499 沒有 build-info.json(直接 storybook build 的建置)→ 照原判準比 mtime:原始碼比建置新 → STALE、比建置舊 → 新鮮', `exit=${stale.status}/${ok.status}\n${stale.out}${ok.out}`)
  }
  {
    const r = fresh(build({ commit: B, builtAt: T - 600, outputsAt: T - 600 }))
    report(isStale(r), 'BL-499 build-info.json 沒有 dirty 欄(舊版寫的)、commit = HEAD → 退回 mtime(建置比原始碼舊 → STALE)', `exit=${r.status}\n${r.out}`)
  }
  {
    const r = fresh(build({ info: false, outputsAt: T + 600 }), { requireCommit: true })
    report(isStale(r) && /無法核對/.test(r.out), 'BL-499 requireCommit + 沒有 build-info.json → STALE-BUILD(不走 mtime 退路;CI 從 artifact 還原那一步用)', `exit=${r.status}\n${r.out}`)
  }
  {
    const r = fresh(build({ commit: B, builtAt: T - 600, dirty: [], outputsAt: T - 600 }), {}, [join(repo, 'src', 'no-such.tsx')])
    report(r.status === 1 && /原始碼不存在/.test(r.out), 'BL-499 列出的原始碼不存在 → exit 1(守衛設定錯,不是缺前置)', `exit=${r.status}\n${r.out}`)
  }
  {
    const empty = join(work, 'fresh-empty'); mkdirSync(empty, { recursive: true })
    const r = fresh(empty)
    report(r.status === 2 && /MISSING-BUILD/.test(r.out), 'BL-499 沒有任何輸出檔 → MISSING-BUILD exit 2', `exit=${r.status}\n${r.out}`)
  }
  // 判定本身(純函式):每一枝各一格。在子行程裡載入 lib(harness 原始碼不准動態 import;同 fresh-probe 的做法)
  writeFileSync(join(work, 'judge-probe.mjs'), `
import * as lib from ${JSON.stringify(LIB)}
const judge = lib.judgeStorybookBuildFreshness
if (typeof judge !== 'function') { console.log(JSON.stringify({ missing: true })); process.exit(0) }
const H = 'b'.repeat(40)
const none = { path: '', mtimeMs: -Infinity }
const newestSource = () => ({ path: 'src/x.tsx', mtimeMs: 200 })
const rows = [
  ['commit ≠ HEAD → 過時(不呼叫 mtime)', { commit: 'a'.repeat(40), head: H, builtAtMs: 100, newestUncommitted: none, newestSource: () => { throw new Error('不該比 mtime') } }, false, 'commit'],
  ['commit = HEAD、沒有未提交改動 → 新鮮(原始碼時間再新也不看)', { commit: H, head: H, builtAtMs: 100, newestUncommitted: none, newestSource }, true, 'commit'],
  ['commit = HEAD、未提交的檔比建置新 → 過時', { commit: H, head: H, builtAtMs: 100, newestUncommitted: { path: 'src/x.tsx', mtimeMs: 150 }, newestSource }, false, 'commit'],
  ['commit = HEAD、建置後被刪(Infinity)→ 過時', { commit: H, head: H, builtAtMs: 100, newestUncommitted: { path: 'src/x.tsx', mtimeMs: Infinity }, newestSource }, false, 'commit'],
  ['commit = HEAD、未提交清單讀不到 → mtime 退路', { commit: H, head: H, builtAtMs: 100, newestUncommitted: null, newestSource }, false, 'mtime'],
  ['沒有 commit → mtime 退路(原始碼較舊 → 新鮮)', { commit: null, head: H, builtAtMs: 300, newestUncommitted: null, newestSource }, true, 'mtime'],
  ['讀不到 HEAD → mtime 退路', { commit: H, head: null, builtAtMs: 300, newestUncommitted: null, newestSource }, true, 'mtime'],
  ['requireCommit + 沒有 commit → 過時', { commit: null, head: H, builtAtMs: 300, newestUncommitted: null, newestSource, requireCommit: true }, false, 'commit'],
  ['requireCommit + commit = HEAD、未提交清單讀不到 → 過時', { commit: H, head: H, builtAtMs: 300, newestUncommitted: null, newestSource, requireCommit: true }, false, 'commit'],
]
const out = rows.map(([name, facts, wantFresh, wantBasis]) => {
  let got
  try { got = judge(facts) } catch (error) { got = { error: String(error) } }
  return { name, wantFresh, wantBasis, fresh: got.fresh, basis: got.basis, why: got.why ?? got.error ?? null }
})
console.log(JSON.stringify({ rows: out }))
`)
  const jr = spawnSync(process.execPath, ['--', 'judge-probe.mjs'], { cwd: work, encoding: 'utf8', timeout: 60_000 })
  let judged = null
  try { judged = JSON.parse(String(jr.stdout).trim().split('\n').pop()) } catch { judged = null }
  if (jr.status !== 0 || !judged) report(false, 'BL-499 載入判定函式', `exit=${jr.status}\n${jr.stdout}${jr.stderr}`)
  else if (judged.missing) report(false, 'BL-499 判定是純函式 judgeStorybookBuildFreshness(這份 lib 沒有它)', LIB)
  else {
    for (const row of judged.rows) report(row.fresh === row.wantFresh && row.basis === row.wantBasis, `BL-499 判定表:${row.name}`, JSON.stringify(row))
  }
}

// ── 儀器失效標記掃描(BL-473):沒量到時失敗步驟印不出 INSTRUMENT-FAIL,ci-instrument-rerun.yml 就不會自動重跑那一輪 ──
// StoryRenderInstrumentError 的 `.message` 自帶標記、`.detail` 是去掉標記的原因全文:只印 `.detail` 又沒有別處印標記的閘 = 漏。
// 修前四支(avatar-anchor-box / overlay-list-as-region / select-all-footer / field-text-left-edge 的結尾清單只印 detail)。
function silentInstrumentGates(files) {
  return files.filter(({ source }) => {
    const code = maskComments(source, { kind: 'ts' }).split('\n').filter((line) => !/^import /.test(line)).join('\n')
    if (!/StoryRenderInstrumentError/.test(code) || !/\b(error|e|err)\.detail\b(?!\.)/.test(code)) return false
    return !/INSTRUMENT_FAIL_MARKER|INSTRUMENT-FAIL|console\.\w+\([^\n]*\b(error|e|err)\.message/.test(code)
  }).map(({ name }) => name)
}
{
  const dir = join(REPO, 'scripts/gates/browser')
  const files = readdirSync(dir).filter((name) => name.endsWith('.mjs')).map((name) => ({ name, source: readFileSync(join(dir, name), 'utf8') }))
  const using = files.filter(({ source }) => source.includes('StoryRenderInstrumentError')).length
  const caught = silentInstrumentGates([
    { name: 'silent.mjs', source: "catch (error) { if (error instanceof StoryRenderInstrumentError) fails.push({ id, detail: error.detail }) }\nfor (const f of fails) console.error(`  - ${f.detail}`)" },
    { name: 'marked.mjs', source: "catch (error) { if (error instanceof StoryRenderInstrumentError) { console.error(`✗ ${error.message}`); fails.push({ id, detail: error.detail }) } }" },
  ])
  // 註解記號在字串裡、漏標記的那段在後面(BL-817 同族:以前從 'src/*' 一路剝到下一個註解結尾,這種閘掃不到)
  const hidden = silentInstrumentGates([{ name: 'hidden.mjs', source: "const glob = 'src/*'\ncatch (error) { if (error instanceof StoryRenderInstrumentError) fails.push({ id, detail: error.detail }) }\n/* 說明 */" }])
  report(hidden.join() === 'hidden.mjs', '儀器失效標記掃描的對照組:字串裡有註解記號、漏標記在後面也抓得到', hidden.join('、') || '(沒抓到)')
  report(caught.join() === 'silent.mjs', '儀器失效標記掃描的對照組:只印 detail 的閘被抓到、印 message 的不誤抓', caught.join('、') || '(沒抓到)')
  const silent = silentInstrumentGates(files)
  report(using > 50 && silent.length === 0, `沒量到時每支瀏覽器閘都印得出 INSTRUMENT-FAIL(掃了 ${using} 支會開 story 的閘)`, silent.join('、'))
}

// ── 儀器失效清單的欄位對得起來:印的欄位每一筆都要有,否則那一行印成「undefined」,照樣紅但看不出哪一則、為什麼 ──
// 修前四支(avatar-anchor-box / select-all-footer / overlay-list-as-region / field-text-left-edge)印 `f.message`,量測途中丟例外那幾筆只給 `detail`。
function undefinedInstrumentFields(files) {
  return files.flatMap(({ name, source }) => {
    const lines = source.split('\n')
    const printed = new Set()
    lines.forEach((line, i) => {
      const loop = /for \(const (\w+) of ([\w.]+)\) console\.\w+\((.*)\)/.exec(line)
      if (!loop) return
      const scope = lines.slice(Math.max(0, i - 4), i + 1).join('\n')
      if (!/instrument/i.test(loop[2]) && !/(?:function \w*instrument\w*\(|const \w*instrument\w* = \()/i.test(scope)) return
      for (const [, field] of loop[3].matchAll(new RegExp(`\\b${loop[1]}\\.(\\w+)\\b(?!\\s*(?:\\?\\?|\\|\\|))`, 'g'))) printed.add(field)
    })
    return [...source.matchAll(/\b\w*instrument\w*\.push\((\{.*?\})\)(?=\s*(?:;|\}|$))/gim)].flatMap(([, pushed]) => (pushed.includes('...') ? [] : [...printed]
      .filter((field) => !new RegExp(`[{,]\\s*${field}\\s*[:,}]`).test(pushed)).map((field) => `${name} 印 .${field},這一筆沒給:${pushed.slice(0, 60)}`)))
  })
}
{
  const dir = join(REPO, 'scripts/gates/browser')
  const files = readdirSync(dir).filter((name) => name.endsWith('.mjs')).map((name) => ({ name, source: readFileSync(join(dir, name), 'utf8') }))
  const print = 'for (const f of instrumentFailures) console.error(`  - ${f.message}`)'
  const caught = undefinedInstrumentFields([
    { name: 'undefined.mjs', source: `instrumentFailures.push({ story: s.id, detail: 'x' })\n${print}` },
    { name: 'in-function.mjs', source: "result.instrumentFailures.push({ story: s.id, detail: 'x' }); continue\nfunction printInstrumentFailures(failures) {\n  for (const f of failures) console.error(`  - ${f.message}`)" },
    { name: 'ok.mjs', source: `instrumentFailures.push({ story: s.id, message: 'x' })\n${print}` },
    { name: 'fallback.mjs', source: "instrumentFailures.push({ story: s.id, detail: 'x' })\nfor (const f of instrumentFailures) console.error(`  - ${f.message ?? f.detail}`)" },
  ])
  report(caught.length === 2 && caught[0].startsWith('undefined.mjs') && caught[1].startsWith('in-function.mjs'), '儀器失效欄位掃描的對照組:印了沒給的欄位被抓到、有給或有後備的不誤抓', caught.join('、') || '(沒抓到)')
  const bad = undefinedInstrumentFields(files)
  report(bad.length === 0, '每支瀏覽器閘的儀器失效清單,印的欄位每一筆都有給(不會印成 undefined)', bad.join('\n'))
}

rmSync(work, { recursive: true, force: true })
console.log(fail ? `\n✗ launch-browser:${fail} 項不符${libArg ? `(lib = ${LIB})` : ''}` : '\n✅ launch-browser PASS(略過 / 必需瀏覽器 / 旗標值 / 繞道掃描 / 用 setup 裝好的對版瀏覽器 / 建置新鮮度依 commit 全對)')
process.exit(fail ? 1 : 0)
