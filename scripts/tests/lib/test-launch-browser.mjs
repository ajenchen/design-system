#!/usr/bin/env node
/**
 * @gate-contract
 *   保證: 起不了 Chromium 時只有一條政策(lib/launch-browser.mjs 的 exitOnBrowserLaunchFailure):一般環境印 SKIPPED-ENV、exit 0;
 *         宣告 GOVERNANCE_BROWSER_REQUIRED=1 的 lane(CI 的瀏覽器 job)印 BROWSER-REQUIRED、exit 非 0 —— 必需瀏覽器的 lane 永不略過;
 *         寫錯的旗標值不會被當成「不必需」;全 repo 沒有任何閘繞過這條政策自己印 SKIPPED-ENV(否則旗標到不了它)
 *   紅: 把 exitOnBrowserLaunchFailure 的必需分支拿掉(永遠 SKIPPED-ENV exit 0)→「必需 + 起不來」那格紅;
 *       把旗標改成「任何非空值都算必需 / 都不算」→ 旗標值那兩格紅;任何閘再自己寫一份 `SKIPPED-ENV: 無法啟動 Chromium` → 繞道掃描紅
 *       (2026-09-25 以 `--lib=<弄壞的副本>` 實測四個版本各自指名紅:拿掉必需分支 / 寫錯值當不必需 / 任何非空值都算必需 /
 *       修前的 HEAD 版(必需 + 起不來照樣 SKIPPED-ENV exit 0);掃描的對照組每次都跑:合成一支手寫略過的閘必須被抓到)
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
 *
 * 為什麼(2026-09-25,M37):launchBrowserOrSkip 起不了瀏覽器就印 SKIPPED-ENV、exit 0。在沒有瀏覽器的沙箱那是誠實的
 * 「這次沒驗」;但在 CI 的瀏覽器 job 裡,那等於整批閘靜默通過 —— 而且另有七支閘各自抄了一份同樣的 try/catch,
 * 連「共用函式加一個旗標」都到不了它們。
 *
 *   node scripts/tests/lib/test-launch-browser.mjs               # 驗目前的 lib
 *   node scripts/tests/lib/test-launch-browser.mjs --lib=<path>  # 拿另一份 launch-browser 跑同一張判定表(對照組:弄壞的副本必紅)
 * @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M37 「看不到 → 不得指控被測物,但也**不准默默放行**,可用樣本不足時要以**儀器失效**的名義紅」 sha:9b2e8a1a6b26
 * @implements-reviewed 2026-12-08: M37 這版加了「第十三種形狀」(結束前檢查拿回覆用字代替交付物;stopChecks 標記與誤擋帳由 BL-330 / BL-338 落地);本檔宣告實作的那一句沒變,判定不用改
 */
import { spawnSync } from 'node:child_process'
import { chmodSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PLAYWRIGHT_BROWSER_INSTALL_COMMAND, playwrightExecutableRelativePaths } from '../../lib/playwright-runtime.mjs'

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

rmSync(work, { recursive: true, force: true })
console.log(fail ? `\n✗ launch-browser:${fail} 項不符${libArg ? `(lib = ${LIB})` : ''}` : '\n✅ launch-browser PASS(略過 / 必需瀏覽器 / 旗標值 / 繞道掃描 / 用 setup 裝好的對版瀏覽器 全對)')
process.exit(fail ? 1 : 0)
