// scripts/lib/playwright-runtime.mjs — Playwright 瀏覽器的唯一住處:解析(唯讀)、安裝(setup)、啟動(閘與 audit:a11y)
//
// ── 為什麼住這裡(BL-021,0.1.0-beta.164)──
//   下游 2026-12-13 在雲端實證:映像預設的 PLAYWRIGHT_BROWSERS_PATH 只有別版瀏覽器(headless shell 1243,Playwright 1.65.1 要 1255),
//   消費端 audit:a11y 整批 INSTRUMENT-FAIL;DS 這側 setup 其實有裝對版的(PLAYWRIGHT_BROWSERS_PATH=0 → node_modules),
//   但閘啟動時照環境變數找映像那一版。一個根因兩個面:消費端 setup:all 不裝、啟動處不用 setup 裝好的那一份。
//   解析器原本住 infra/governance/lib/playwright-runtime.mjs(DS 專用,消費端拿不到);安裝、啟動、解析要同一份判定(M17),
//   而這一份要出貨給消費端(受管出貨 scripts/lib/playwright-runtime.mjs),所以實作搬來這裡,infra 那個路徑只留轉出本檔的轉接
//  (與 closed-tool-execution 同形狀、方向相反)。
//
// ── 三個面,同一份解析 ──
//   1. resolveProvisionedPlaywrightRuntime:唯讀,只認 package-lock 鎖定的那一版(chromium-<rev> / chromium_headless_shell-<rev>
//      都有 INSTALLATION_COMPLETE、執行檔是單一連結的一般檔)。不下載、不退回系統裝的瀏覽器。
//   2. provisionPlaywrightBrowsers:安裝 + 讀回確切版本。DS 的 setup:all(scripts/gates/static/ensure-playwright-browsers.mjs)
//      與消費端的 setup:all(scripts/setup-governance.mjs)都呼叫這一支;裝在 node_modules/playwright-core/.local-browsers
//     (PLAYWRIGHT_BROWSERS_PATH=0),不碰映像 / 使用者快取,唯讀映像也裝得進去。環境裡改下載來源、跳過下載、假裝別的平台的
//      PLAYWRIGHT_* 與 NODE_OPTIONS 等一律剝掉(BLOCKED_PLAYWRIGHT_ENVIRONMENT)。
//   3. launchProvisionedChromium:launch-browser.mjs 的 launchBrowser 與 audit-consumer-a11y.mjs 都經這裡啟動。依序找
//      setup 裝的那一份(.local-browsers)→ 環境變數 PLAYWRIGHT_BROWSERS_PATH 指的那一份 → 使用者快取,第一個對版的就用它的執行檔
//     (executablePath);映像只有別版時不會再撞上。一份都找不到才交給 Playwright 自己找;它也找不到時,錯誤第一行改寫成
//      要的 revision 與一行安裝法(INSTRUMENT-FAIL 的摘要只印第一行),原文接在後面不丟。呼叫端自己給 executablePath / channel 的照原樣。
//   4. findSystemChromium(2026-12-19,0.1.0-beta.168 系統瀏覽器):setup 裝的那一份(CDN 或 playwrightBrowserMirror 裝進來的都是它)找不到時,
//      audit:a11y 放棄量測之前先找這台電腦已經裝好的 Google Chrome / Microsoft Edge —— 只看 Playwright 的 channel 'chrome' / 'msedge'
//      找的那幾個固定路徑(playwright-core lib/server/registry/index.js _createChromiumChannel)檔案在不在,不下載、不執行;找到就以
//      executablePath 交給 launchProvisionedChromium(上一條「呼叫端給 executablePath 照原樣」)。封閉網路的開發機多半有公司裝的 Chrome / Edge;
//      版本不是鎖定的那一版,所以 audit:a11y 每次印出用的是哪一個瀏覽器與版本。
//
// ── 取捨:宣告封閉網路時,瀏覽器下載不到不讓 setup:all 失敗(BL-021 × BL-516;這段是唯一住處)──
//   瀏覽器從 Playwright 的 CDN 下載,不經 npm registry,也不經 governance/npm-registry.json 設定的鏡像。封閉網路 / 只開 npm 的環境
//  (BL-516:「只能安裝外部的 npm package,其他外網都是無法存取的」)連不到 CDN,若照一般網路的規則把下載失敗當成 setup 失敗,
//   這類消費者連相依套件裝好、治理檢查跑完的 setup:all 都過不了 —— 而瀏覽器只有 audit:a11y 一支在用。所以:
//     · 只有 readNpmRegistryPolicy(root).closedNetwork === true(消費者在 governance/npm-registry.json 明寫 "closedNetwork": true)
//       時,安裝程式失敗(結束碼非 0 / 起不來)→ 不丟錯,回 { status: 'unavailable', notice };呼叫端印那一行提醒
//      (GOV-PLAYWRIGHT-NOTICE):「沒量到」這台機器上 audit:a11y 的瀏覽器量測、要在連得到 CDN 的地方跑哪一行補(不默默當綠,BL-589)。只看 closedNetwork,
//       不另要求 mirror(宣告封閉網路與用不用鏡像是兩件事)。
//     · 沒宣告 → 下載失敗照舊丟錯、setup:all 失敗。不做「連不到就自動降級」:那樣有人只要擋掉 CDN,就能讓所有人的
//       a11y 量具默默不見(與 npm-registry-mirror.mjs「封閉網路宣告」同一條原則)。
//     · 宣告了也只放寬「下載」這一步:安裝程式跑完但讀回對不上版本、找不到 CLI、解析器判定被竄改,照舊丟錯。
//     · 少的是本機的 a11y 量具:有 GitHub 時產品 repo 的 Verify consumer(.github/workflows/audit.yml)照常在 CI 量;
//       沒有 GitHub 的封閉網路(BL-576 第 6 點)沒有別處替它量 —— 宣告 playwrightBrowserMirror(公司內部、照 Playwright CDN 路徑排的鏡像)
//       後,本檔以 PLAYWRIGHT_DOWNLOAD_HOST 交給安裝程式(使用者自己設的同名變數照舊剝掉,來源只認提交的設定檔),裝完照舊讀回確切版本;
//       沒宣告時 governance:check 列 GOV-A11Y-COVERAGE-001「a11y 的瀏覽器量測只能靠每台機器自己裝好的 Chrome / Edge」(npm-registry-mirror.mjs a11yNotMeasuredNotice),
//       audit:a11y 印「沒量到」、只量四條靜態規則(audit-consumer-a11y.mjs browserMeasurementPlan)。
//       本機要量就照提醒補裝(給人看的說明在範本 docs/05-troubleshooting.md「Playwright 瀏覽器」)。
//   Linux 上 setup 另裝 Chromium 要的系統函式庫(要 root / sudo),讓讀回 `--version` 的結果代表「起得來」;
//   封閉網路裡 apt 也連不到時一樣走上面的提醒。
//   系統函式庫的 apt 只讀發行版自己簽章的來源(BL-587 同族,0.1.0-beta.168):Playwright 的 --with-deps / install-deps 自己叫
//   `apt-get update`(playwright-core server/registry/dependencies.js:不是 root 就 `sudo -- sh -c`,收不到 -o,sudo 又清掉 APT_CONFIG),
//   會一併刷新執行機內建、用不到的第三方來源(例 GitHub runner 的 packages.microsoft.com),那個來源回 403 → exit 100 → 產品 setup 整步失敗。
//   做法同 DS 自己 CI 那一步(.github/workflows 的「Install Chromium's system libraries from Ubuntu's signed archive only」,選法逐條對應):
//   /etc/apt/sources.list.d(APT_SOURCE_PARTS_DIR)裡每一段都由發行版套件庫金鑰簽章的 .sources 檔抄進暫存資料夾,寫一份只讀它們的 apt 設定,
//   以 APT_CONFIG 交給 `playwright install-deps chromium`(root 直接帶;不是 root 走 `sudo -- env APT_CONFIG=… node …`,讓 sudo 之後的
//   Playwright 是 root、直接 sh -c 呼叫 apt 並繼承它),再 `install chromium` 下載。和 DS CI 不同處:不寫 /etc/apt(產品 setup 也跑在開發者
//   自己的機器上,不改系統設定;APT::Get::List-Cleanup false = 其他來源已下載的清單不刪);金鑰多認 Debian 的(範本 .gitlab-ci.yml 的 node 映像
//   是 Debian);找不到這種 .sources 檔(舊式一行 sources.list、非 Debian 系)或不是 root 又沒有 sudo → 印一行 ℹ️、照 Playwright 原本的
//   --with-deps(與改前相同,不擋)。closedNetwork 的取捨不變:任一步沒裝成照上面的提醒 / 丟錯。

import { spawnSync } from 'node:child_process'
import { accessSync, constants, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { arch as hostArchitecture, cpus, tmpdir } from 'node:os'
import { delimiter, dirname, isAbsolute, join, parse, relative, resolve, sep, win32 } from 'node:path'

const EXECUTABLE_LAYOUTS = Object.freeze({
  darwin: Object.freeze({
    x64: Object.freeze({
      chromium: Object.freeze(['chrome-mac-x64', 'Google Chrome for Testing.app', 'Contents', 'MacOS', 'Google Chrome for Testing']),
      headlessShell: Object.freeze(['chrome-headless-shell-mac-x64', 'chrome-headless-shell']),
    }),
    arm64: Object.freeze({
      chromium: Object.freeze(['chrome-mac-arm64', 'Google Chrome for Testing.app', 'Contents', 'MacOS', 'Google Chrome for Testing']),
      headlessShell: Object.freeze(['chrome-headless-shell-mac-arm64', 'chrome-headless-shell']),
    }),
  }),
  linux: Object.freeze({
    x64: Object.freeze({
      chromium: Object.freeze(['chrome-linux64', 'chrome']),
      headlessShell: Object.freeze(['chrome-headless-shell-linux64', 'chrome-headless-shell']),
    }),
    arm64: Object.freeze({
      chromium: Object.freeze(['chrome-linux', 'chrome']),
      headlessShell: Object.freeze(['chrome-linux', 'headless_shell']),
    }),
  }),
  win32: Object.freeze({
    x64: Object.freeze({
      chromium: Object.freeze(['chrome-win64', 'chrome.exe']),
      headlessShell: Object.freeze(['chrome-headless-shell-win64', 'chrome-headless-shell.exe']),
    }),
  }),
})

function invariant(condition, message) {
  if (!condition) throw new Error(`Playwright runtime blocked:${message}`)
}

function contained(root, target) {
  const path = relative(root, target)
  return path === '' || (path !== '..' && !path.startsWith(`..${sep}`) && !isAbsolute(path))
}

function effectiveArchitecture(platform, requestedArchitecture) {
  if (requestedArchitecture !== undefined) return requestedArchitecture
  if (platform === 'win32') return 'x64'
  if (platform === 'darwin' && cpus().some(cpu => cpu.model.includes('Apple'))) return 'arm64'
  return hostArchitecture()
}

function executableLayout(platform, architecture) {
  invariant(typeof architecture === 'string' && architecture.length > 0, 'host architecture is required')
  const layout = EXECUTABLE_LAYOUTS[platform]?.[architecture]
  invariant(layout, `unsupported Playwright browser platform:${platform}/${architecture}`)
  return layout
}

/**
 * 這台(或指定)平台上,chromium / headless shell 執行檔在 `chromium-<rev>` / `chromium_headless_shell-<rev>` 目錄裡的相對路徑。
 * 測試造假瀏覽器樹用同一張表(表本身由 resolveProvisionedPlaywrightRuntime 的判定表測試守)。
 */
export function playwrightExecutableRelativePaths({ platform = process.platform, architecture } = {}) {
  const layout = executableLayout(platform, effectiveArchitecture(platform, architecture))
  return { chromium: [...layout.chromium], headlessShell: [...layout.headlessShell] }
}

function readRegularJson(path, label) {
  const info = lstatSync(path)
  invariant(info.isFile() && !info.isSymbolicLink() && info.nlink === 1, `${label} must be one regular no-link file`)
  invariant(realpathSync(path) === path, `${label} must not traverse a symbolic-link alias`)
  try { return JSON.parse(readFileSync(path, 'utf8')) }
  catch (error) { throw new Error(`Playwright runtime blocked:${label} is not valid JSON:${error.message}`, { cause: error }) }
}

function candidatePath({ repoRoot, environment, platform }) {
  const explicit = Object.hasOwn(environment, 'PLAYWRIGHT_BROWSERS_PATH')
    ? environment.PLAYWRIGHT_BROWSERS_PATH
    : undefined
  if (explicit !== undefined) {
    invariant(typeof explicit === 'string' && explicit.length > 0, 'explicit PLAYWRIGHT_BROWSERS_PATH is empty')
    if (explicit === '0') {
      return {
        explicit: true,
        path: join(repoRoot, 'node_modules', 'playwright-core', '.local-browsers'),
        environmentValue: '0',
      }
    }
    const absolute = platform === 'win32' ? win32.isAbsolute(explicit) : isAbsolute(explicit)
    invariant(absolute, 'explicit PLAYWRIGHT_BROWSERS_PATH must be absolute or the literal 0')
    return { explicit: true, path: explicit, environmentValue: explicit }
  }

  const home = environment.HOME || environment.USERPROFILE
  if (typeof home !== 'string' || home.length === 0) return null
  if (platform === 'darwin') {
    return { explicit: false, path: join(home, 'Library', 'Caches', 'ms-playwright'), environmentValue: null }
  }
  if (platform === 'win32') {
    const localAppData = environment.LOCALAPPDATA || win32.join(home, 'AppData', 'Local')
    return { explicit: false, path: win32.join(localAppData, 'ms-playwright'), environmentValue: null }
  }
  const cacheHome = environment.XDG_CACHE_HOME || join(home, '.cache')
  return { explicit: false, path: join(cacheHome, 'ms-playwright'), environmentValue: null }
}

export function playwrightBrowserCacheCandidate({
  repoRoot,
  environment = process.env,
  platform = process.platform,
} = {}) {
  invariant(typeof repoRoot === 'string' && repoRoot.length > 0, 'repository root is required')
  invariant(environment && typeof environment === 'object' && !Array.isArray(environment), 'environment must be an object')
  invariant(['darwin', 'linux', 'win32'].includes(platform), `unsupported platform:${String(platform)}`)
  return candidatePath({ repoRoot: resolve(repoRoot), environment, platform })
}

function validateMarker(root, directoryName) {
  const directory = join(root, directoryName)
  const directoryInfo = lstatSync(directory)
  invariant(directoryInfo.isDirectory() && !directoryInfo.isSymbolicLink(), `browser directory is not a real directory:${directoryName}`)
  invariant(realpathSync(directory) === directory, `browser directory is redirected:${directoryName}`)
  const marker = join(directory, 'INSTALLATION_COMPLETE')
  const markerInfo = lstatSync(marker)
  invariant(markerInfo.isFile() && !markerInfo.isSymbolicLink() && markerInfo.nlink === 1, `browser marker is unsafe:${directoryName}`)
  invariant(realpathSync(marker) === marker, `browser marker is redirected:${directoryName}`)
  return directory
}

function validateExecutable({ cacheRoot, browserDirectory, relativePath, label, platform }) {
  const executable = join(browserDirectory, ...relativePath)
  const info = lstatSync(executable)
  invariant(info.isFile() && !info.isSymbolicLink() && info.nlink === 1, `${label} executable must be one regular no-link file`)
  const canonical = realpathSync(executable)
  invariant(canonical === executable, `${label} executable traverses a symbolic-link alias`)
  invariant(contained(cacheRoot, canonical) && canonical !== cacheRoot, `${label} executable escapes the browser cache`)
  if (platform !== 'win32') {
    invariant((info.mode & 0o111) !== 0, `${label} executable has no execute permission`)
  }
  try { accessSync(canonical, constants.X_OK) }
  catch (error) { throw new Error(`Playwright runtime blocked:${label} executable is not executable:${error.message}`, { cause: error }) }
  return canonical
}

/**
 * Resolve an already-provisioned, lock-matched Playwright browser runtime.
 * This function is read-only: it never downloads a browser or falls back to a system executable.
 */
export function resolveProvisionedPlaywrightRuntime({
  repoRoot,
  environment = process.env,
  platform = process.platform,
  architecture,
} = {}) {
  invariant(typeof repoRoot === 'string' && repoRoot.length > 0, 'repository root is required')
  invariant(environment && typeof environment === 'object' && !Array.isArray(environment), 'environment must be an object')
  invariant(!Object.hasOwn(environment, 'PLAYWRIGHT_HOST_PLATFORM_OVERRIDE'), 'PLAYWRIGHT_HOST_PLATFORM_OVERRIDE is not allowed')
  const runtimeArchitecture = effectiveArchitecture(platform, architecture)
  const layout = executableLayout(platform, runtimeArchitecture)
  const requestedRoot = resolve(repoRoot)
  const root = realpathSync(requestedRoot)
  const rootInfo = lstatSync(root)
  invariant(rootInfo.isDirectory() && !rootInfo.isSymbolicLink(), 'repository root must be a real directory')

  const candidate = playwrightBrowserCacheCandidate({ repoRoot: root, environment, platform })
  if (!candidate) return null
  const candidates = candidate.explicit
    ? [candidate]
    : [
        {
          explicit: false,
          path: join(root, 'node_modules', 'playwright-core', '.local-browsers'),
          environmentValue: '0',
        },
        candidate,
      ]

  let packageLock
  let playwrightPackage
  let playwrightCorePackage
  let browserRegistry
  try {
    packageLock = readRegularJson(join(root, 'package-lock.json'), 'package-lock.json')
    playwrightPackage = readRegularJson(join(root, 'node_modules', 'playwright', 'package.json'), 'installed Playwright package')
    playwrightCorePackage = readRegularJson(join(root, 'node_modules', 'playwright-core', 'package.json'), 'installed Playwright core package')
    browserRegistry = readRegularJson(join(root, 'node_modules', 'playwright-core', 'browsers.json'), 'installed Playwright browser registry')
  } catch (error) {
    if (candidate.explicit) {
      if (String(error?.message).startsWith('Playwright runtime blocked:')) throw error
      throw new Error(`Playwright runtime blocked:explicit browser runtime is invalid:${error.message}`, { cause: error })
    }
    return null
  }
  const lockedPlaywright = packageLock.packages?.['node_modules/playwright']?.version
  const lockedPlaywrightCore = packageLock.packages?.['node_modules/playwright-core']?.version
  invariant(playwrightPackage.version === lockedPlaywright, 'installed Playwright version differs from package-lock.json')
  invariant(playwrightCorePackage.version === lockedPlaywrightCore, 'installed Playwright core version differs from package-lock.json')

  const chromium = browserRegistry.browsers?.find((browser) => browser.name === 'chromium' && browser.installByDefault === true)
  const headlessShell = browserRegistry.browsers?.find((browser) => browser.name === 'chromium-headless-shell' && browser.installByDefault === true)
  invariant(/^\d+$/.test(chromium?.revision ?? ''), 'Chromium revision is missing from the installed browser registry')
  invariant(/^\d+$/.test(headlessShell?.revision ?? ''), 'Chromium headless-shell revision is missing from the installed browser registry')
  invariant(chromium?.revisionOverrides === undefined, 'Chromium per-host revision overrides are not supported')
  invariant(headlessShell?.revisionOverrides === undefined, 'Chromium headless-shell per-host revision overrides are not supported')
  invariant(/^\d+(?:\.\d+){3}$/.test(chromium?.browserVersion ?? ''), 'Chromium browser version is missing from the installed browser registry')
  invariant(headlessShell?.browserVersion === chromium.browserVersion, 'Chromium browser versions differ in the installed browser registry')

  for (const runtimeCandidate of candidates) {
    let canonicalRoot
    try {
      const info = lstatSync(runtimeCandidate.path)
      invariant(info.isDirectory() && !info.isSymbolicLink(), 'browser cache root must be a real directory')
      canonicalRoot = realpathSync(runtimeCandidate.path)
      invariant(canonicalRoot !== parse(canonicalRoot).root, 'browser cache root may not be the filesystem root')
      const lexical = relative(canonicalRoot, resolve(canonicalRoot))
      invariant(lexical === '', 'browser cache root could not be canonicalized')
      const chromiumDirectory = validateMarker(canonicalRoot, `chromium-${chromium.revision}`)
      const headlessShellDirectory = validateMarker(canonicalRoot, `chromium_headless_shell-${headlessShell.revision}`)
      const chromiumExecutablePath = validateExecutable({
        cacheRoot: canonicalRoot,
        browserDirectory: chromiumDirectory,
        relativePath: layout.chromium,
        label: 'Chromium',
        platform,
      })
      const headlessShellExecutablePath = validateExecutable({
        cacheRoot: canonicalRoot,
        browserDirectory: headlessShellDirectory,
        relativePath: layout.headlessShell,
        label: 'Chromium headless-shell',
        platform,
      })

      return Object.freeze({
        environmentValue: runtimeCandidate.environmentValue === '0' ? '0' : canonicalRoot,
        canonicalRoot,
        platform,
        architecture: runtimeArchitecture,
        playwrightVersion: playwrightPackage.version,
        playwrightCoreVersion: playwrightCorePackage.version,
        browserVersion: chromium.browserVersion,
        chromiumRevision: chromium.revision,
        headlessShellRevision: headlessShell.revision,
        chromiumExecutablePath,
        headlessShellExecutablePath,
      })
    } catch (error) {
      if (runtimeCandidate.explicit) {
        if (String(error?.message).startsWith('Playwright runtime blocked:')) throw error
        throw new Error(`Playwright runtime blocked:explicit browser runtime is invalid:${error.message}`, { cause: error })
      }
      continue
    }

  }
  return null
}

// ═══════════════════════════════════════════════════════════════════════════
// 安裝(setup)與啟動(閘 / audit:a11y)—— 取捨見檔頭
// ═══════════════════════════════════════════════════════════════════════════

/** 一行安裝法:裝進 node_modules(PLAYWRIGHT_BROWSERS_PATH=0),映像唯讀、使用者快取不能寫也能跑;與 setup 裝的是同一個位置。 */
export const PLAYWRIGHT_BROWSER_INSTALL_COMMAND = 'PLAYWRIGHT_BROWSERS_PATH=0 npx --no-install playwright install chromium'
/** 封閉網路下載不到瀏覽器時那一行提醒的機讀開頭(CI 與文件以它辨認)。 */
export const PLAYWRIGHT_BROWSER_NOTICE_CODE = 'GOV-PLAYWRIGHT-NOTICE'

const BLOCKED_PLAYWRIGHT_ENVIRONMENT = /^(?:PLAYWRIGHT_BROWSERS_PATH|PLAYWRIGHT_DOWNLOAD_CONNECTION_TIMEOUT|PLAYWRIGHT_DOWNLOAD_HOST|PLAYWRIGHT_CHROMIUM_DOWNLOAD_HOST|PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD|PLAYWRIGHT_HOST_PLATFORM_OVERRIDE|NODE_OPTIONS|NODE_PATH|LD_PRELOAD|DYLD_.*)$/
const SMOKE_ENVIRONMENT = /^(?:HOME|USERPROFILE|LOCALAPPDATA|PATH|SystemRoot|SYSTEMROOT|WINDIR|TMPDIR|TMP|TEMP|LANG|LC_ALL)$/
// 讀回 `--version` 每支最多等幾秒;逾時 = 讀回失敗(丟錯,不讀成「裝好了」)。給人看的那一句(連逾時時怎麼辦)住範本 docs:
// @value-source: template/ds-product-template/docs/05-troubleshooting.md:31 「裝好的瀏覽器跑 `--version` 讀回版本,每支最多等 15 秒,超過就算沒裝成」
const BROWSER_SMOKE_TIMEOUT_SECONDS = 15

const firstLine = (value) => String(value ?? '').split('\n')[0]

/**
 * 讀這個 repo 安裝的 Playwright 要哪一版瀏覽器(訊息用;寬鬆:讀不到回 null,不丟錯 —— 嚴格的判定在 resolveProvisionedPlaywrightRuntime)。
 * @returns {{ playwrightVersion: string|null, chromiumRevision: string|null, headlessShellRevision: string|null, browserVersion: string|null } | null}
 */
export function readRequiredPlaywrightBrowser(root) {
  if (typeof root !== 'string' || root.length === 0) return null
  const read = (path) => {
    try { return JSON.parse(readFileSync(path, 'utf8')) } catch { return null }
  }
  const registry = read(join(root, 'node_modules', 'playwright-core', 'browsers.json'))
  const browsers = Array.isArray(registry?.browsers) ? registry.browsers : []
  const pick = (name) => browsers.find((browser) => browser?.name === name && browser?.installByDefault === true)
  const chromium = pick('chromium')
  const headlessShell = pick('chromium-headless-shell')
  if (!chromium && !headlessShell) return null
  const text = (value) => (typeof value === 'string' && /^[0-9A-Za-z.+-]{1,64}$/.test(value) ? value : null)
  return {
    playwrightVersion: text(read(join(root, 'node_modules', 'playwright', 'package.json'))?.version),
    chromiumRevision: text(chromium?.revision),
    headlessShellRevision: text(headlessShell?.revision),
    browserVersion: text(chromium?.browserVersion ?? headlessShell?.browserVersion),
  }
}

// headless:true = 無頭啟動用的 headless shell;false = 有頭的 chromium;null = 兩個都要(setup)。
function describeRequiredBrowser(required, { headless = null } = {}) {
  if (!required) return 'Playwright 鎖定的 Chromium(revision 讀不到:node_modules/playwright-core/browsers.json)'
  const version = required.browserVersion ? ` ${required.browserVersion}` : ''
  const shell = required.headlessShellRevision
  const full = required.chromiumRevision
  let detail
  if (headless === true) detail = `headless shell revision ${shell ?? full ?? '讀不到'}`
  else if (headless === false) detail = `revision ${full ?? shell ?? '讀不到'}`
  else detail = shell && full && shell !== full ? `revision ${full},headless shell revision ${shell}` : `revision ${full ?? shell ?? '讀不到'}`
  return `Playwright ${required.playwrightVersion ?? '(版本讀不到)'} 鎖定的 Chromium${version}(${detail})`
}

export function verifyPlaywrightBrowserReadback({
  root,
  runtime,
  environment = process.env,
  runner = spawnSync,
} = {}) {
  if (!runtime || typeof runtime !== 'object') throw new Error('Playwright setup blocked:resolved runtime is required for browser readback')
  if (!/^\d+(?:\.\d+){3}$/.test(runtime.browserVersion ?? '')) {
    throw new Error('Playwright setup blocked:resolved Chromium version is invalid')
  }
  const expectedVersion = new RegExp(`(?:^|[^0-9.])${runtime.browserVersion.replaceAll('.', '\\.')}([^0-9.]|$)`)
  const smokeEnvironment = Object.fromEntries(Object.entries(environment).filter(([name]) => SMOKE_ENVIRONMENT.test(name)))
  for (const [label, executablePath] of [
    ['Chromium', runtime.chromiumExecutablePath],
    ['Chromium headless-shell', runtime.headlessShellExecutablePath],
  ]) {
    if (typeof executablePath !== 'string' || executablePath.length === 0) {
      throw new Error(`Playwright setup blocked:${label} executable path is missing`)
    }
    const result = runner(executablePath, ['--version'], {
      cwd: root,
      env: smokeEnvironment,
      shell: false,
      encoding: 'utf8',
      timeout: BROWSER_SMOKE_TIMEOUT_SECONDS * 1_000,
      maxBuffer: 1024 * 1024,
      windowsHide: true,
    })
    if (result.error) {
      throw new Error(`Playwright setup blocked:${label} version readback failed:${result.error.message}`, { cause: result.error })
    }
    if (result.status !== 0) {
      throw new Error(`Playwright setup blocked:${label} version readback exited ${result.signal || result.status || 'without a status'}`)
    }
    const output = `${result.stdout ?? ''}\n${result.stderr ?? ''}`
    if (!expectedVersion.test(output)) {
      throw new Error(`Playwright setup blocked:${label} version readback does not match ${runtime.browserVersion}`)
    }
  }
  return runtime
}

/** 封閉網路下載不到時印的那一行(單行;failure 只取第一行)。 */
export function closedNetworkPlaywrightBrowserNotice({ required = null, configPath = 'governance/npm-registry.json', failure = '' } = {}) {
  return `⚠️  ${PLAYWRIGHT_BROWSER_NOTICE_CODE}:已宣告封閉網路(${configPath} 的 closedNetwork),`
    + `${describeRequiredBrowser(required)}這次沒裝成(${firstLine(failure) || '安裝程式失敗'};瀏覽器從 Playwright 的 CDN 下載,不經 npm 鏡像)`
    + ` —— setup 照常完成;沒量到:這台機器上 npm run audit:a11y 的瀏覽器量測(它只印「沒量到」、量四條不需瀏覽器的規則;有 GitHub 時 CI 的 Verify consumer 照常量;沒有 GitHub 時在 ${configPath} 宣告 playwrightBrowserMirror)。`
    + `要補:在連得到 Playwright CDN 的網路,於 repo 根目錄跑 ${PLAYWRIGHT_BROWSER_INSTALL_COMMAND}(說明見 docs/05-troubleshooting.md「Playwright 瀏覽器」)`
}

/** apt 的 deb822 來源資料夾(系統預設位置;測試注入別的資料夾)。 */
export const APT_SOURCE_PARTS_DIR = '/etc/apt/sources.list.d'
/** 發行版自己的套件庫金鑰:Ubuntu(GitHub runner、Playwright 映像)與 Debian(node 官方映像,範本 .gitlab-ci.yml)。 */
export const DISTRO_ARCHIVE_KEYRINGS = Object.freeze([
  '/usr/share/keyrings/ubuntu-archive-keyring.gpg',
  '/usr/share/keyrings/debian-archive-keyring.gpg',
])

/**
 * 一份 deb822 .sources 檔是否每一段都由發行版套件庫金鑰簽章(同 DS CI 那段 awk:跳過 # 開頭;Types: 數段數;
 * Signed-By: 是發行版金鑰的段數要等於段數,且沒有任何別的 Signed-By)。
 */
export function isDistroSignedAptSource(text) {
  let stanzas = 0
  let distro = 0
  let other = 0
  for (const raw of String(text).split('\n')) {
    if (raw.startsWith('#')) continue
    if (/^types:/i.test(raw)) stanzas += 1
    else if (/^signed-by:/i.test(raw)) {
      const value = raw.replace(/^[^:]*:[ \t]*/, '').replace(/[ \t\r]+$/, '')
      if (DISTRO_ARCHIVE_KEYRINGS.includes(value)) distro += 1
      else other += 1
    }
  }
  return stanzas > 0 && distro === stanzas && other === 0
}

/** 只讀 parts 那個資料夾的 apt 設定(APT_CONFIG 的主設定檔;apt.conf.d 先讀、這份後讀蓋過)。 */
export function distroOnlyAptConfig(parts) {
  return [
    'Dir::Etc::sourcelist "/dev/null";',
    `Dir::Etc::sourceparts "${parts}";`,
    'APT::Get::List-Cleanup "false";',
    'Dir::Cache::pkgcache "";',
    'Dir::Cache::srcpkgcache "";',
    '',
  ].join('\n')
}

/**
 * 把 partsDir 裡發行版簽章的 .sources 檔抄進暫存資料夾、寫好 apt 設定。一個都沒有(或讀不到資料夾)回 null。
 * @returns {{ config: string, kept: string[], cleanup: () => void } | null}
 */
export function prepareDistroOnlyApt({ partsDir = APT_SOURCE_PARTS_DIR, temporaryRoot = tmpdir() } = {}) {
  let names
  try {
    names = readdirSync(partsDir).filter((name) => name.endsWith('.sources')).sort()
  } catch {
    return null
  }
  const kept = names.filter((name) => {
    try {
      const path = join(partsDir, name)
      return statSync(path).isFile() && isDistroSignedAptSource(readFileSync(path, 'utf8'))
    } catch {
      return false
    }
  })
  if (kept.length === 0) return null
  const directory = mkdtempSync(join(temporaryRoot, 'ds-apt-distro-only-'))
  const cleanup = () => rmSync(directory, { recursive: true, force: true })
  const parts = join(directory, 'sources.list.d')
  if (/["\n]/.test(parts)) {
    cleanup()
    return null
  }
  mkdirSync(parts)
  for (const name of kept) writeFileSync(join(parts, name), readFileSync(join(partsDir, name)))
  const config = join(directory, 'apt.conf')
  writeFileSync(config, distroOnlyAptConfig(parts))
  return { config, kept, cleanup }
}

function executableOnPath(name, pathValue) {
  for (const directory of String(pathValue ?? '').split(delimiter)) {
    if (!directory) continue
    try {
      accessSync(join(directory, name), constants.X_OK)
      return true
    } catch {
      // 下一個
    }
  }
  return false
}

/**
 * 裝 package-lock 鎖定的那一版 Chromium 到 node_modules(PLAYWRIGHT_BROWSERS_PATH=0)並讀回確切版本。
 * DS(scripts/gates/static/ensure-playwright-browsers.mjs)與消費端(scripts/setup-governance.mjs)共用。
 * trustArgs(鎖定 npm 同一組 TLS 旗標)與 registryPolicy(readNpmRegistryPolicy 的結果)由呼叫端給:本檔要出貨、也被每支瀏覽器閘載入,
 * 不載入 npm 安裝鏈的模組。
 * @returns {{ status: 'ready', runtime: object } | { status: 'unavailable', runtime: null, notice: string, failure: string }}
 */
export function provisionPlaywrightBrowsers({
  root: requestedRoot,
  withDeps = false,
  environment = process.env,
  runner = spawnSync,
  resolver = resolveProvisionedPlaywrightRuntime,
  trustArgs,
  registryPolicy,
  // withDeps 時系統函式庫的 apt 只讀這個資料夾裡發行版簽章的來源(見檔頭;測試注入)
  aptSourcePartsDir = APT_SOURCE_PARTS_DIR,
  uid = process.getuid?.(),
  report = (line) => console.error(line),
} = {}) {
  if (typeof requestedRoot !== 'string' || requestedRoot.length === 0) throw new Error('Playwright setup blocked:repository root is required')
  if (typeof withDeps !== 'boolean') throw new Error('Playwright setup blocked:withDeps must be a boolean')
  if (!Array.isArray(trustArgs) || !trustArgs.every((value) => typeof value === 'string' && value.length > 0)) {
    throw new Error('Playwright setup blocked:trustArgs must be an array of strings (verifiedNodeTrustArgs())')
  }
  if (!registryPolicy || typeof registryPolicy !== 'object' || Array.isArray(registryPolicy)) {
    throw new Error('Playwright setup blocked:registryPolicy is required (readNpmRegistryPolicy(root))')
  }
  const root = realpathSync(resolve(requestedRoot))
  const setupEnvironment = {
    ...Object.fromEntries(Object.entries(environment).filter(([name, value]) => value !== undefined && !BLOCKED_PLAYWRIGHT_ENVIRONMENT.test(name))),
    PLAYWRIGHT_BROWSERS_PATH: '0',
    // 公司內部的瀏覽器鏡像只認提交的 governance/npm-registry.json(BL-576;上一行已剝掉環境裡的同名變數)
    ...(typeof registryPolicy.playwrightBrowserMirror === 'string' && registryPolicy.playwrightBrowserMirror
      ? { PLAYWRIGHT_DOWNLOAD_HOST: registryPolicy.playwrightBrowserMirror }
      : {}),
  }
  const currentRuntime = () => resolver({ repoRoot: root, environment: setupEnvironment })
  // Provisioner semantics:this script's job is to CREATE the pinned runtime, so a
  // missing .local-browsers before the first install is work-to-do, not tampering.
  // The resolver (correctly) fails closed on the explicit PLAYWRIGHT_BROWSERS_PATH pin,
  // which deadlocked every fresh CI checkout — install could never run. Only this exact
  // "not provisioned yet" shape is tolerated; every other resolver error still throws,
  // and the post-install resolution + version readback below keep full strictness.
  let runtime
  try {
    runtime = currentRuntime()
  } catch (error) {
    if (!String(error?.message).includes('explicit browser runtime is invalid')) throw error
    runtime = null
  }
  if (!runtime || withDeps) {
    const cli = join(root, 'node_modules', 'playwright', 'cli.js')
    let cliInfo
    try { cliInfo = lstatSync(cli) } catch (error) {
      throw new Error(`Playwright setup blocked:installed lock-resolved CLI is missing:${error.message}`, { cause: error })
    }
    if (!cliInfo.isFile() || cliInfo.isSymbolicLink() || cliInfo.nlink !== 1 || realpathSync(cli) !== cli) {
      throw new Error('Playwright setup blocked:installed lock-resolved CLI is not one regular no-link file')
    }
    // 瀏覽器下載與鎖定 npm 用同一個 TLS 旗標(`--use-system-ca`:內建 bundle 之外加上主機系統憑證庫;2026-11-26 P0)。
    // 「信任錨不受 CA 環境變數影響」只在經 setup:governance / setup:all 進來時成立:兩個 setup 都以
    // sanitizeGovernanceBootstrapEnvironment 剝過的環境呼叫這裡(lib/governance-dependency-bootstrap.mjs 的 HOSTILE_NAME
    // 剝掉 SSL_CERT_FILE / SSL_CERT_DIR / NODE_EXTRA_CA_CERTS)。直接跑 `npm run setup:playwright` 時,本檔的
    // BLOCKED_PLAYWRIGHT_ENVIRONMENT 只剝 PLAYWRIGHT_* / NODE_OPTIONS / NODE_PATH / LD_PRELOAD / DYLD_*,這三個變數會照樣
    // 傳進下載子行程(NODE_EXTRA_CA_CERTS 多信任它指的 CA;Linux 上 SSL_CERT_FILE / SSL_CERT_DIR 改由它們指定系統憑證庫的位置)。
    // Playwright CLI 以不帶 options 的 child_process.fork() 開下載子行程,execArgv 預設 = process.execArgv,旗標會傳下去
    //(依據與出處:scripts/lib/verified-exact-npm-runtime.mjs「TLS 信任錨」段;fork 呼叫形狀由 test-verified-exact-npm-runtime.mjs 守)。
    const spawnOptions = (env) => ({
      cwd: root,
      env,
      shell: false,
      // 下載進度是診斷,不是程式輸出:子行程的 stdout 轉到本行程的 stderr,stdout 留給呼叫端(同 runClosedBootstrapStep)。
      stdio: ['inherit', 2, 'inherit'],
      windowsHide: true,
    })
    const failureOf = (result) => result?.error
      ? firstLine(result.error.message)
      : result?.status !== 0
        ? `exit ${result?.signal || result?.status || 'without a status'}`
        : null
    let failure = null
    let failedResult = null
    let installArgs = ['install', ...(withDeps ? ['--with-deps'] : []), 'chromium']
    if (withDeps) {
      const apt = prepareDistroOnlyApt({ partsDir: aptSourcePartsDir })
      const asRoot = uid === 0
      if (apt && (asRoot || executableOnPath('sudo', setupEnvironment.PATH))) {
        try {
          report(`· Chromium 的系統函式庫:apt 只讀發行版套件庫金鑰簽章的來源(${apt.kept.join(', ')}),`
            + '其他來源(例 packages.microsoft.com)這一步不刷新、不讀')
          const deps = asRoot
            ? runner(process.execPath, [...trustArgs, cli, 'install-deps', 'chromium'], spawnOptions({ ...setupEnvironment, APT_CONFIG: apt.config }))
            : runner('sudo', ['--', 'env', `APT_CONFIG=${apt.config}`, process.execPath, ...trustArgs, cli, 'install-deps', 'chromium'], spawnOptions(setupEnvironment))
          const depsFailure = failureOf(deps)
          if (depsFailure) {
            failure = `install-deps(系統函式庫)${depsFailure}`
            failedResult = deps
          }
        } finally {
          apt.cleanup()
        }
        installArgs = ['install', 'chromium']
      } else {
        apt?.cleanup()
        report(`ℹ️  Chromium 的系統函式庫:${apt ? '不是 root、也沒有 sudo' : `${aptSourcePartsDir} 沒有每一段都由發行版套件庫金鑰簽章的 .sources 檔`},`
          + '照 Playwright 原本的 --with-deps 裝(apt 讀全部來源;任一個來源回錯就會失敗)')
      }
    }
    if (!failure) {
      failedResult = runner(process.execPath, [...trustArgs, cli, ...installArgs], spawnOptions(setupEnvironment))
      failure = failureOf(failedResult)
    }
    if (failure) {
      const required = readRequiredPlaywrightBrowser(root)
      if (registryPolicy.closedNetwork === true) {
        return {
          status: 'unavailable',
          runtime: null,
          failure,
          notice: closedNetworkPlaywrightBrowserNotice({ required, configPath: registryPolicy.configPath ?? undefined, failure }),
        }
      }
      throw new Error(`Playwright setup failed:${failure}(${describeRequiredBrowser(required)} 沒裝成;`
        + `連不到 Playwright CDN 的封閉網路請在 governance/npm-registry.json 宣告 "closedNetwork": true,或在連得到的網路跑 ${PLAYWRIGHT_BROWSER_INSTALL_COMMAND})`,
      { cause: failedResult?.error })
    }
    runtime = currentRuntime()
  }

  if (!runtime) throw new Error('Playwright setup completed without an exact-revision browser readback')
  return { status: 'ready', runtime: verifyPlaywrightBrowserReadback({ root, runtime, environment: setupEnvironment, runner }) }
}

/**
 * 系統裝的 Chrome / Edge:Playwright channel 'chrome' / 'msedge' 的穩定版固定路徑(playwright-core 1.59 lib/server/registry/index.js
 * _createChromiumChannel;win32 的前綴照它的順序:LOCALAPPDATA → PROGRAMFILES → PROGRAMFILES(X86) → HOMEDRIVE\Program Files(與 (x86)))。
 * 先 Chrome 後 Edge;每個候選只問檔案在不在(exists 給測試注入)。
 */
export const SYSTEM_CHROMIUM_CHANNELS = Object.freeze([
  Object.freeze({ channel: 'chrome', label: 'Google Chrome', linux: ['/opt/google/chrome/chrome'], darwin: ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'], win32Suffix: '\\Google\\Chrome\\Application\\chrome.exe' }),
  Object.freeze({ channel: 'msedge', label: 'Microsoft Edge', linux: ['/opt/microsoft/msedge/msedge'], darwin: ['/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'], win32Suffix: '\\Microsoft\\Edge\\Application\\msedge.exe' }),
])

/** @returns {null | { channel: 'chrome'|'msedge', label: string, executablePath: string }} */
export function findSystemChromium({ platform = process.platform, environment = process.env, exists = existsSync } = {}) {
  for (const entry of SYSTEM_CHROMIUM_CHANNELS) {
    const candidates = platform === 'win32'
      ? [environment.LOCALAPPDATA, environment.PROGRAMFILES, environment['PROGRAMFILES(X86)'],
          environment.HOMEDRIVE && `${environment.HOMEDRIVE}\\Program Files`, environment.HOMEDRIVE && `${environment.HOMEDRIVE}\\Program Files (x86)`]
          .filter((prefix) => typeof prefix === 'string' && prefix.length > 0).map((prefix) => `${prefix}${entry.win32Suffix}`)
      : (entry[platform] ?? [])
    for (const executablePath of candidates) {
      if (exists(executablePath)) return { channel: entry.channel, label: entry.label, executablePath }
    }
  }
  return null
}

/**
 * 這個模組(與同一個 scripts/ 底下 `import 'playwright'` 的程式)實際載入的 Playwright 所在的 repo 根目錄;找不到回 null。
 * 用「誰會被載入」決定根目錄,不用 process.cwd()(M37:要對版的是會啟動的那一份 Playwright)。
 */
export function playwrightInstallRoot(fromUrl = import.meta.url) {
  try {
    return dirname(dirname(dirname(createRequire(fromUrl).resolve('playwright/package.json'))))
  } catch {
    return null
  }
}

/**
 * 啟動時找 setup 裝好的那一份:依序 node_modules/.local-browsers(setup 裝的位置)→ 環境變數 PLAYWRIGHT_BROWSERS_PATH 指的那一份 →
 * 使用者快取。每個候選都經 resolveProvisionedPlaywrightRuntime 判定(只認鎖定的那一版);全都不成立回 { runtime: null, attempts }。
 */
export function resolveLaunchPlaywrightRuntime({
  root,
  environment = process.env,
  resolver = resolveProvisionedPlaywrightRuntime,
} = {}) {
  const attempts = []
  if (typeof root !== 'string' || root.length === 0) return { runtime: null, attempts: ['repo 根目錄:找不到 Playwright 套件'] }
  const withoutExplicit = Object.fromEntries(Object.entries(environment).filter(([name]) => name !== 'PLAYWRIGHT_BROWSERS_PATH'))
  const explicit = environment.PLAYWRIGHT_BROWSERS_PATH
  const candidates = [
    ['node_modules/playwright-core/.local-browsers(setup 裝的位置)', { ...withoutExplicit, PLAYWRIGHT_BROWSERS_PATH: '0' }],
    ...(typeof explicit === 'string' && explicit.length > 0 && explicit !== '0'
      ? [[`PLAYWRIGHT_BROWSERS_PATH=${explicit}`, { ...withoutExplicit, PLAYWRIGHT_BROWSERS_PATH: explicit }]]
      : []),
    ['使用者快取', withoutExplicit],
  ]
  for (const [label, candidateEnvironment] of candidates) {
    try {
      const runtime = resolver({ repoRoot: root, environment: candidateEnvironment })
      if (runtime) return { runtime, attempts }
      attempts.push(`${label}:沒有`)
    } catch (error) {
      attempts.push(`${label}:${firstLine(error?.message ?? error)}`)
    }
  }
  return { runtime: null, attempts }
}

/** Playwright 找不到執行檔時的錯誤:第一行改成要的 revision 與安裝法,Playwright 原文(第一行起)接在後面。其他錯誤原樣回傳。 */
export function explainMissingPlaywrightBrowser(error, { root, headless = true } = {}) {
  const message = String(error?.message ?? error)
  if (!/Executable doesn't exist/.test(message)) return error
  const required = readRequiredPlaywrightBrowser(root)
  const [head, ...rest] = message.split('\n')
  const explained = new Error([
    `找不到 ${describeRequiredBrowser(required, { headless })} —— 在 repo 根目錄跑 ${PLAYWRIGHT_BROWSER_INSTALL_COMMAND}`
      + `(裝進 node_modules,唯讀映像也能跑;npm run setup:all 也會裝);Playwright 原文:${head}`,
    ...rest,
  ].join('\n'), { cause: error })
  return explained
}

/**
 * 啟動 Chromium,用 setup 裝好的那一份(見 resolveLaunchPlaywrightRuntime);呼叫端給了 executablePath / channel 就照原樣交給 Playwright。
 * @param {{ launch: Function }} browserType playwright 的 chromium
 * @param {object} options 照原樣傳給 browserType.launch(本函式只補 executablePath)
 * @param {{ root?: string|null, environment?: object, resolver?: Function }} [context] 測試注入用;預設 = 載入的 Playwright 所在的 repo 與 process.env
 */
export async function launchProvisionedChromium(browserType, options = {}, {
  root = playwrightInstallRoot(),
  environment = process.env,
  resolver = resolveProvisionedPlaywrightRuntime,
} = {}) {
  if (!browserType || typeof browserType.launch !== 'function') throw new Error('launchProvisionedChromium:browserType.launch is required')
  if (options.executablePath !== undefined || options.channel !== undefined) return browserType.launch(options)
  const headless = options.headless !== false
  const { runtime } = resolveLaunchPlaywrightRuntime({ root, environment, resolver })
  if (runtime) {
    return browserType.launch({
      ...options,
      executablePath: headless ? runtime.headlessShellExecutablePath : runtime.chromiumExecutablePath,
    })
  }
  try {
    return await browserType.launch(options)
  } catch (error) {
    throw explainMissingPlaywrightBrowser(error, { root, headless })
  }
}
