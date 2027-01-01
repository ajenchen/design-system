#!/usr/bin/env node
/**
 * @gate-contract
 *   保證: 範本 Verify consumer 的 a11y 檢查(scripts/audit-consumer-a11y.mjs)照產品的 governance/a11y-debt-baseline.json 判:登記過的違規不擋、沒登記的規則或節點變多必紅、變少綠並提示 --prune、清單沒理由或被手改必紅、有 app 量不到必是 INSTRUMENT-FAIL 而且 --record / --prune 不寫檔;不帶參數時另以真瀏覽器證明真的 axe 違規會紅、空白頁 / bundle 缺檔是儀器失效
 *   紅: 判定表 7 格各自指名(第 7 格 = 量不到的 app 的登記不算變少;拿掉 unmeasured 跳過 → 第 7 格與「登記過的 app 量不到」對照組紅,2026-12-04 實跑)(例:把 evaluateConsumerA11yDebt 的「比登記多」改成「有就算」→「登記過、數量相同 → 綠」那一格紅,2026-11-30 實跑);對照組新增 / 增量 / 手改 / 掃描不完整各自斷言輸出點名哪個 app × 規則
 *   綠: 純函式與假伺服器 / 假 axe,沒有時間或機器速度依賴(固定的 now、固定的量測值),同一輸入每次同一結果;`--decision-table` 在 CI verify-static 跑
 *
 *   DS 開發提醒的認領(2026-12-11 BL-429;認領檔 governance/ds-dev-warning-claims.txt,規則住 DS src/lib/README.md「dev-warnings.ts」):
 *   保證: 沒認領的代價類提醒紅、寫錯類提醒紅(認領了也紅)、認領寫錯類代號紅、認領不存在的代號紅、認領了這次沒觸發只印;
 *         認領檔寫壞紅;讀不到代號登記表 / 頁面沒回報提醒(收集器沒量到)= INSTRUMENT-FAIL 紅,不讀成「沒有提醒」。
 *   紅 / 綠: `--decision-table` 的 runDevWarningDecisionTable —— 解析表 6 格(合法一份 + 寫壞五種)、判定表 10 格、經 runConsumerA11yAudit 的兩面對照
 *         (沒認領紅 → 認領綠且照印 → 拿掉認領紅)、開發模式建置建不出來 = INSTRUMENT-FAIL、登記表讀取三格(合成模組:讀得到 / 類別不對 / 不存在)。
 *         真瀏覽器那一面在完整 meta-test(runMetaTest:開發模式建置的頁面在收集器裡記一則 → 紅 / 認領 → 綠 / 拿掉 → 紅;
 *         同一則只記在正式建置的頁面 → 不算,提醒只從開發模式建置讀),收集器由 auditUrlWithAxe 在開發模式建置的頁面程式跑之前放
 *         (2026-12-11 協調者採乙案:DS 的開發檢查只在非正式建置跑)。這裡的「開發模式建置」是 apps/<app>/dist-dev 的複本(靜態頁,
 *         不跑 vite);真的 `NODE_ENV=development vite build` + 真的 DS 記得進去在 dogfood-prepublish-verify.mjs 的暫存消費端
 *         (裝好的 DS、消費端 Vite 建置、消費端認領檔四面)與 data-table-invariants I52(開發模式 Storybook)。
 *
 *   瀏覽器版本(BL-021,0.1.0-beta.164;下游 2026-12-13 雲端實證:映像的 PLAYWRIGHT_BROWSERS_PATH 只有別版 → 整批 INSTRUMENT-FAIL):
 *   保證: auditUrlWithAxe 經 lib/playwright-runtime.mjs launchProvisionedChromium 啟動 —— 映像只有別版、setup 裝的那份對版時用 setup 那一份;
 *         一份對版的都沒有時仍是 INSTRUMENT-FAIL(沒量到不是 0 個違規),但摘要那一行(只印第一行)指名要的 revision 與一行安裝法。
 *         瀏覽器剛開就自己關掉(當掉)→ 再開一次(launch-browser.mjs launchAgainIfClosedAtStart,跟別的瀏覽器檢查共用);連兩次才是 INSTRUMENT-FAIL;開起來之後才當掉不重開(2026-12-28)。
 *   紅 / 綠: `--decision-table` 的 runBrowserLaunchDecisionTable —— 假的 Playwright(照真的那套讀自己行程的 PLAYWRIGHT_BROWSERS_PATH 找執行檔)
 *         + 假瀏覽器樹,經 runConsumerA11yAudit 兩面:有 setup 那份 → 啟動拿到它的 executablePath;沒有 → INSTRUMENT-FAIL 摘要指名 revision 與安裝法。
 *         真瀏覽器的「改前整批 INSTRUMENT-FAIL、改後照跑」在 BL-021 交付時以假的 PLAYWRIGHT_BROWSERS_PATH 實跑完整 meta-test 兩面(回報附結果)。
 *
 *   宣告受限的環境不硬擋(BL-576,0.1.0-beta.168;user 2026-12-16「應該不會硬擋天生有環境限制的消費者？」):
 *   保證: 找不到瀏覽器 + 提交的 governance/npm-registry.json 宣告 closedNetwork、沒宣告 playwrightBrowserMirror → 不開瀏覽器、印「沒量到:…原因 <宣告>」、
 *         量四條靜態規則(照同一份欠債清單),乾淨就結束碼 0;沒宣告受限(或宣告了內部鏡像)卻找不到瀏覽器 → 照常量、量不到 INSTRUMENT-FAIL 紅。
 *   紅 / 綠: `--decision-table` 的 runDeclaredRestrictedDecisionTable —— 判定表 4 格 + 靜態規則 5 格 + 經 runConsumerA11yAudit 的四面
 *         (宣告 + 沒瀏覽器 → 0 且有「沒量到」、不碰瀏覽器;同上但 index.html 沒 lang → 紅;沒宣告 + 沒瀏覽器 → 去量、量不到紅;宣告了鏡像 → 去量)。
 *         「宣告 closedNetwork + typecheck 錯 → 紅」由 verify:consumer 的 && 串(typecheck 在 audit:a11y 之前)與安裝驗證 http-closed 格的
 *         controlVerifyConsumerViolation(CI)實跑。
 *
 *   UI 幾何(BL-710)+ 系統瀏覽器(0.1.0-beta.168;產品擁有者經產品 session 轉述(BL-710 source[0]):「反正你要確保我們整個產品repo不要再重複造輪寫檢查」):
 *   保證: audit:a11y 在同一頁量 DS 的 UI 幾何對照表(已安裝 DS 的 tools/ui-geometry/),違規以 ui-geometry-<id> 併進同一份欠債清單(沒登記紅、登記綠);
 *         讀不到量具 / 量具沒回 geometry / token 讀不到值 = INSTRUMENT-FAIL;對照表與規格 / componentMeta 重新產生的逐位元組相同(產生器 --check);
 *         鎖定版 Chromium 找不到時用這台裝好的 Chrome / Edge 量、印出用哪一個與版本;兩種都沒有、宣告 closedNetwork 才「沒量到」。
 *   紅 / 綠: `--decision-table` 的 runUiGeometryDecisionTable —— 對照表漂移 + 產生器兩面(改原句 / 拿掉 DOM 記號 → 指名紅、還原綠)、
 *         對照表形狀 5 格、判定表(每種量法紅 / 綠 / 容差邊界、多行列不判、儀器失效 4 格)、併進 axe 形狀、findSystemChromium 5 格、
 *         browserMeasurementPlan 系統瀏覽器 3 格,與經 runConsumerA11yAudit 的六面(違規紅並指名 → --record 後綠;缺 geometry / 讀不到量具 INSTRUMENT-FAIL;
 *         系統瀏覽器的執行檔交到啟動處且印出名稱版本;宣告受限 + 有系統瀏覽器 → 照量;宣告受限 + 都沒有 → 沒量到含 UI 幾何)。
 *         真瀏覽器那一面在完整 meta-test(runUiGeometryBrowserProbe:頁首 48px 綠 / 56px 紅並指名 ui-geometry-chrome-header-height);
 *         DS 自己的範例 0 誤擋與三種真建置破法在 scripts/gates/browser/radius-usage-invariant.mjs(CI test:radius-usage)。
 *
 *   入口頁以外逐頁打開(BL-734,0.1.0-beta.168):
 *   保證: 產品列在 apps/<app>/audit-pages.json 的每一頁都跟入口頁同一套量(含那一頁宣告的互動狀態),違規以 page-<id>-- 的代號逐頁判;
 *         沒列的頁面每次明說沒量到;清單寫壞、有一頁沒量到、網址打錯退回首頁、宣告的元素入口頁上就有 = INSTRUMENT-FAIL,不是綠。
 *   紅 / 綠: `--decision-table` 的 runUiGeometryDecisionTable —— 清單形狀 19 格寫壞必紅、少量一頁或一個狀態 5 格必紅、入口頁登記過的同一條規則蓋不到別頁;
 *         真瀏覽器兩面在 runAuditPagesBrowserProbe(完整 meta-test;只跑這段用 --pages):違規只在別頁的對話框打開後才有 ——
 *         沒列 → 綠但明說沒量到、列了 → 只有那一個狀態紅、修好 → 綠;# 路由、路徑路由、另一份 html 三種網址各一。
 */

import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { launchProvisionedChromium, PLAYWRIGHT_BROWSER_INSTALL_COMMAND, findSystemChromium, playwrightExecutableRelativePaths, playwrightInstallRoot, resolveLaunchPlaywrightRuntime } from '../lib/playwright-runtime.mjs'
import { BROWSER_RELAUNCH_LOG_ENV } from '../lib/browser-gate-markers.mjs'
import { capBrowserClose, launchAgainIfClosedAtStart } from '../lib/launch-browser.mjs'
import { bundleDsHarness, REPO_ROOT } from '../lib/ds-source-harness.mjs'
import { repoScratchDir } from '../lib/repo-scratch.mjs'
import { SOURCES as UI_GEOMETRY_SOURCES, buildUiGeometryContract, contractDrift } from '../tools/ui-geometry-contract.mjs'
import * as uiGeometryTargets from '../../packages/design-system/tools/ui-geometry/targets.mjs'
import { TEXT_FIT_RULES, describeTextFit, measureTextFit, UI_GEOMETRY_PROBE, describeUiGeometryViolation, judgeCompressibleGap, judgeUiGeometry, loadAcceptedContrast, loadUiGeometryContract, validateUiGeometryContract } from '../../packages/design-system/tools/ui-geometry/index.mjs'
import {
  buildNoticesViolations,
  A11Y_DEBT_BASELINE_PATH,
  DS_DEV_WARNING_CLAIMS_PATH,
  DECLARED_UNMEASURED_MARKER,
  amendA11yDebtBaseline,
  auditUrlWithAxe,
  textFitAxeViolations,
  auditBrowserLaunchOptions,
  browserMeasurementPlan,
  checkSystemBrowser,
  ConsumerAppRenderError,
  emptyA11yDebtBaseline,
  evaluateConsumerA11yDebt,
  evaluateDsDevWarnings,
  loadDsDevWarningRegistry,
  loadAuditPages,
  loadAuditStates,
  unmeasuredPages,
  auditTargets,
  parseA11yDebtBaseline,
  parseConsumerA11yArgs,
  parseDsDevWarningClaims,
  proposeA11yDebtBaseline,
  runConsumerA11yAudit as runConsumerA11yAuditWithRegistry,
  startStaticServer,
  staticA11yViolations,
  UI_GEOMETRY_VIEWPORTS,
  loadInstalledUiGeometry,
  uiGeometryAxeViolations,
  validateAxeViolations,
} from '../audit-consumer-a11y.mjs'

// 假的代號登記表(形狀同 DS 出口 dist/lib/dev-warnings.js 匯出的 DS_DEV_WARNINGS / DS_DEV_WARNING_COLLECTOR_KEY):
// 不依賴本機有沒有 build:lib。真的登記表與 DS 真的記得進收集器,由 ds-dev-warning-invariant 與 data-table-invariants I52 證。
const FIXTURE_COLLECTOR = '__FIXTURE_DS_DEV_WARNINGS__'
const FIXTURE_REGISTRY_SOURCE = `export const DS_DEV_WARNING_COLLECTOR_KEY = '${FIXTURE_COLLECTOR}'
export const DS_DEV_WARNINGS = {
  'datatable/middle-row-height-varies': { kind: 'tradeoff', summary: '明寫置中、列高會變' },
  'datatable/max-height-invalid': { kind: 'misuse', summary: 'maxHeight 不是有效長度' },
}
`
const FIXTURE_REGISTRY = new Map([
  ['datatable/middle-row-height-varies', { kind: 'tradeoff', summary: '明寫置中、列高會變' }],
  ['datatable/max-height-invalid', { kind: 'misuse', summary: 'maxHeight 不是有效長度' }],
])
const fixtureRegistry = async () => ({ registry: FIXTURE_REGISTRY, collectorKey: FIXTURE_COLLECTOR })
// 開發模式建置的替身:apps/<app>/dist-dev 有就複製它,沒有就複製 dist(靜態頁在兩種建置裡相同)。真的 vite 建置在 dogfood 那一步。
const copyDevBuild = async ({ appDir, outDir }) => {
  const source = existsSync(join(appDir, 'dist-dev')) ? join(appDir, 'dist-dev') : join(appDir, 'dist')
  cpSync(source, outDir, { recursive: true })
}
// UI 幾何:真的量具 / 判定 / 對照表(DS 這側的出貨檔);假 axe 那幾面回一份「量到了、什麼都沒有」的結果
const UI_GEOMETRY = { probe: UI_GEOMETRY_PROBE, judge: judgeUiGeometry, describe: describeUiGeometryViolation, contract: loadUiGeometryContract(), acceptedContrast: loadAcceptedContrast() }
const fixtureUiGeometry = async () => UI_GEOMETRY
const geometryResult = (measured = {}) => ({
  refs: ['rgba(0, 0, 0, 0.2) 0px 1px 3px 0px'],
  tokens: {},
  radius: [],
  measured: { ...Object.fromEntries(UI_GEOMETRY.contract.rules.filter((rule) => rule.kind !== 'radius').map((rule) => [rule.id, []])), ...measured },
})
const geometryAt = (measured) => UI_GEOMETRY_VIEWPORTS.map((viewport) => ({ viewport: { ...viewport }, axe: [], result: geometryResult(measured) }))
// 系統瀏覽器預設「沒有」:這台 / CI runner 裝的 Chrome 不得改變其他判定表的結果(系統瀏覽器那幾格明寫注入)
const runConsumerA11yAudit = (options) => runConsumerA11yAuditWithRegistry({ loadDevWarningRegistry: fixtureRegistry, buildDevApp: async () => {}, systemBrowser: () => null, loadUiGeometry: fixtureUiGeometry, ...options })
const auditResult = (violations, devWarnings = [], geometry = geometryAt()) => ({ violations, devWarnings, geometry, browserVersion: '150.0.7871.0' })

const SELF = fileURLToPath(import.meta.url)
const CHILD_FLAG = '--fixture-child'
const VALID_PAGE = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <title>Consumer accessibility fixture</title>
  </head>
  <body>
    <main>
      <h1>Workspace settings</h1>
      <button type="button">Save settings</button>
    </main>
  </body>
</html>
`
// 頁面在收集器裡記一則代價類提醒(模擬 DS 在開發模式建置看到收集器時的行為;收集器由 auditUrlWithAxe 在開發模式那一頁的程式跑之前放)
const DEV_WARNING_PAGE = VALID_PAGE.replace('</body>', `<script>
if (Array.isArray(globalThis.${FIXTURE_COLLECTOR})) globalThis.${FIXTURE_COLLECTOR}.push({ code: 'datatable/middle-row-height-varies', kind: 'tradeoff', subject: 'Approvals', message: '[DataTable] fixture taller row' })
</script>
</body>`)
const BUTTON_NAME_VIOLATION = VALID_PAGE.replace('>Save settings</button>', '></button>')

// 真實 consumer app 的形狀(Vite + React build):index.html 只有空的 #root,內容全靠 bundle 掛上。
// 這是「bundle 404 / bundle 載入後什麼都沒掛 → 空白頁 → axe 0 違規 → 舊版印 ✅ All apps pass、exit 0」
// 那個錨例的最小重現(2026-09-25,M37:沒量到被讀成沒發生)。
const SPA_BUNDLE_PATH = '/assets/index-3f9a1c.js'
const SPA_SHELL = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <title>Workspace settings</title>
    <script type="module" src="${SPA_BUNDLE_PATH}"></script>
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>
`
const SPA_BUNDLE = `document.getElementById('root').innerHTML =
  '<main><h1>Workspace settings</h1><button type="button">Save settings</button></main>'
`
// bundle 載得到、也執行了,但什麼都沒掛上(例:路由沒對到、render 被條件擋掉)
const SPA_BUNDLE_MOUNTS_NOTHING = 'export {}\n'
// 網頁 app 的原始碼入口(Vite 的 app 根目錄 index.html);內容不影響判定,有這個檔 = 網頁 app
const SOURCE_ENTRY = '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>source entry</title></head><body><div id="root"></div></body></html>\n'
// 只有程式庫的 app(workspace 的 agent / docs / drive…:build 只有 tsc -b,沒有 index.html、dist 裡只有 .js / .d.ts)
function writeLibraryOnlyApp(appsDir, name) {
  mkdirSync(join(appsDir, name, 'dist'), { recursive: true })
  writeFileSync(join(appsDir, name, 'package.json'), `{"name":"@product/${name}","private":true,"scripts":{"build":"tsc -b"}}\n`)
  writeFileSync(join(appsDir, name, 'dist', 'index.js'), 'export const ready = true\n')
  writeFileSync(join(appsDir, name, 'dist', 'index.d.ts'), 'export declare const ready: boolean\n')
}

function captureLogger() {
  const lines = []
  return {
    lines,
    text: () => lines.join('\n'),
    log: (...parts) => { lines.push(parts.join(' ')) },
    error: (...parts) => { lines.push(parts.join(' ')) },
  }
}

// 不起瀏覽器:伺服器與 axe 換成假的,只看「哪些 app 被量、哪些被略過、結束碼」
async function runDiscoveryProbe(appsDir) {
  const logger = captureLogger()
  const audited = []
  const status = await runConsumerA11yAudit({
    appsDir,
    logger,
    startServer: async () => ({ origin: 'http://127.0.0.1:49153', async stop() {} }),
    auditUrl: async ({ app }) => { audited.push(app); return auditResult([]) },
  })
  return { status, audited, text: logger.text() }
}

// BL-074(2026-11-29 workspace 回報):不是網頁 app 的略過並列名、網頁 app 沒建出照舊紅、混合時只量網頁的、全部略過不得印成通過。
async function runNonWebAppDiscoveryProbe(fixtureRoot) {
  // (1) 混合:網頁 app(根目錄 index.html + dist/index.html)與兩個只有程式庫的 app → 只量網頁的、略過的逐一列名、綠
  const mixedDir = join(fixtureRoot, 'mixed-apps')
  mkdirSync(join(mixedDir, 'tasks', 'dist'), { recursive: true })
  writeFileSync(join(mixedDir, 'tasks', 'index.html'), SOURCE_ENTRY)
  writeFileSync(join(mixedDir, 'tasks', 'dist', 'index.html'), VALID_PAGE)
  writeLibraryOnlyApp(mixedDir, 'agent')
  writeLibraryOnlyApp(mixedDir, 'repo-health')
  // 舊版的錨例(修前):第一個只有程式庫的 app 就 throw,一個都沒量 —— 這裡要綠、而且真的量到網頁 app
  const mixed = await runDiscoveryProbe(mixedDir)
  assert.equal(mixed.status, 0, `library-only apps must be skipped, not stop the whole audit\n${mixed.text}`)
  assert.deepEqual(mixed.audited, ['tasks'], `only the web app may be audited\n${mixed.text}`)
  assert.match(mixed.text, /Skipped \(not web apps[^\n]*: agent, repo-health/, `skipped apps must be listed by name\n${mixed.text}`)
  assert.doesNotMatch(mixed.text, /invalid consumer build/, `a library-only app is not a broken build\n${mixed.text}`)

  // BL-1551:app 的 package.json 壞掉 → 一筆違規寫明讀不到,不當成「不必附聲明」
  {
    const broken = repoScratchDir('a11y-broken-manifest-')
    try {
      writeFileSync(join(broken, 'package.json'), '{壞掉')
      assert.match(buildNoticesViolations(broken)[0]?.nodes[0].failureSummary ?? '', /package\.json 讀不到或不是 JSON/)
    } finally { rmSync(broken, { recursive: true, force: true }) }
  }
  // BL-778:用 vite build 打包 DS 的 app,建出來的 dist 沒有第三方聲明(或外掛寫的那一份對不上已安裝的 DS)→ 一筆 third-party-notices 擋下;
  // 沒有打包 DS 的 app、產品自製的聲明檔不判內容。登記進欠債清單(部署端另附聲明)後不擋。
  assert.doesNotMatch(mixed.text, /THIRD_PARTY_NOTICES/)
  writeFileSync(join(mixedDir, 'tasks', 'package.json'), JSON.stringify({
    dependencies: { '@qijenchen/design-system': 'latest' }, devDependencies: { vite: '6' }, scripts: { build: 'tsc -b && vite build' },
  }))
  const notices = join(mixedDir, 'tasks', 'dist', 'THIRD_PARTY_NOTICES.txt')
  const absent = await runDiscoveryProbe(mixedDir)
  assert.equal(absent.status, 1, absent.text)
  assert.match(absent.text, /third-party-notices[^\n]*not recorded/)
  assert.match(absent.text, /tasks\/dist\/THIRD_PARTY_NOTICES\.txt 不存在或是空的[^\n]*thirdPartyNoticesPlugin/)
  writeFileSync(notices, '  ')
  assert.equal((await runDiscoveryProbe(mixedDir)).status, 1, '空的聲明檔 = 沒有聲明')
  writeFileSync(notices, 'fixture')
  const custom = await runDiscoveryProbe(mixedDir)
  assert.equal(custom.status, 0, custom.text)
  assert.doesNotMatch(custom.text, /third-party-notices/)
  const sourceDir = join(mixedDir, 'tasks', 'node_modules', '@qijenchen', 'design-system')
  mkdirSync(sourceDir, { recursive: true })
  writeFileSync(join(sourceDir, 'package.json'), JSON.stringify({ version: '1.0.0' }))
  writeFileSync(join(sourceDir, 'THIRD_PARTY_NOTICES.md'), 'Copyright owner\nTerms\n')
  const prefix = '@qijenchen/storybook-config (addons/third-party-notices)\n'
  const listed = prefix + '  - @qijenchen/design-system 1.0.0 (MIT)\n'
  const generated = listed + '@qijenchen/design-system 1.0.0\nCopyright owner\nTerms\n'
  for (const text of [prefix, generated]) {
    writeFileSync(notices, text)
    const matched = await runDiscoveryProbe(mixedDir)
    assert.equal(matched.status, 0, matched.text)
    assert.doesNotMatch(matched.text, /third-party-notices/)
  }
  for (const text of [listed, generated.replaceAll('1.0.0', '0.9.0'), generated.slice(0, -4)]) {
    writeFileSync(notices, text)
    const mismatch = await runDiscoveryProbe(mixedDir)
    assert.equal(mismatch.status, 1, mismatch.text)
    assert.match(mismatch.text, /THIRD_PARTY_NOTICES.*DS 1\.0\.0.*全文不符/)
  }
  writeFileSync(notices, generated)

  // (2) 有入口卻沒建出來 = 建置壞了:照舊紅、點名,不得被當成「不是網頁 app」靜默略過(M37)
  const brokenDir = join(fixtureRoot, 'broken-apps')
  mkdirSync(join(brokenDir, 'tasks', 'dist'), { recursive: true })
  writeFileSync(join(brokenDir, 'tasks', 'index.html'), SOURCE_ENTRY)
  writeFileSync(join(brokenDir, 'tasks', 'dist', 'index.html'), VALID_PAGE)
  mkdirSync(join(brokenDir, 'calendar'), { recursive: true })
  writeFileSync(join(brokenDir, 'calendar', 'index.html'), SOURCE_ENTRY)
  writeLibraryOnlyApp(brokenDir, 'agent')
  const broken = await runDiscoveryProbe(brokenDir)
  assert.equal(broken.status, 1, `a web app (root index.html) without dist/index.html must stay red\n${broken.text}`)
  assert.match(broken.text, /invalid consumer build:calendar: dist\/index\.html/, `the unbuilt web app must be named\n${broken.text}`)
  assert.deepEqual(broken.audited, [], `a broken build blocks before anything is audited\n${broken.text}`)
  // 對照組:補上建置輸出 → 綠(證明上面紅的原因就是缺 dist/index.html)
  mkdirSync(join(brokenDir, 'calendar', 'dist'), { recursive: true })
  writeFileSync(join(brokenDir, 'calendar', 'dist', 'index.html'), VALID_PAGE)
  const repaired = await runDiscoveryProbe(brokenDir)
  assert.equal(repaired.status, 0, `once the web app is built the audit must pass\n${repaired.text}`)
  assert.deepEqual(repaired.audited, ['calendar', 'tasks'])

  // (3) 只有建置輸出、根目錄沒有 index.html(非 Vite 的建置)仍是網頁 app:有頁面就量,不得因為缺原始碼入口而略過
  const builtOnlyDir = join(fixtureRoot, 'built-only-apps')
  mkdirSync(join(builtOnlyDir, 'docs-site', 'dist'), { recursive: true })
  writeFileSync(join(builtOnlyDir, 'docs-site', 'dist', 'index.html'), VALID_PAGE)
  const builtOnly = await runDiscoveryProbe(builtOnlyDir)
  assert.equal(builtOnly.status, 0, builtOnly.text)
  assert.deepEqual(builtOnly.audited, ['docs-site'], `a built page must be audited even without a source entry\n${builtOnly.text}`)

  // (4) 全部都不是網頁 app:一個都沒量到 ≠ 0 個違規 —— 紅、明說,不得印「pass」
  const libraryOnlyDir = join(fixtureRoot, 'library-only-apps')
  writeLibraryOnlyApp(libraryOnlyDir, 'agent')
  writeLibraryOnlyApp(libraryOnlyDir, 'docs')
  const libraryOnly = await runDiscoveryProbe(libraryOnlyDir)
  assert.equal(libraryOnly.status, 1, `nothing measured must not pass\n${libraryOnly.text}`)
  assert.match(libraryOnly.text, /No web app to audit[^\n]*agent, docs[^\n]*Nothing was measured/, libraryOnly.text)
  assert.doesNotMatch(libraryOnly.text, /pass WCAG|0 WCAG violations/, `skipped-only must never read as a pass\n${libraryOnly.text}`)
  assert.deepEqual(libraryOnly.audited, [])
}

// ── 既有欠債清單(BL-101,2026-11-30;workspace 升 0.1.0-beta.155 被擋的回報):判定表 + 對照組 ─────────────────
// 不起瀏覽器:伺服器與 axe 換成假的,量到什麼由 measured 決定。單位 = app × axe 規則 → 節點數。
const violation = (id, count) => ({
  id,
  description: `fixture ${id}`,
  nodes: Array.from({ length: count }, (_, index) => ({ html: `<span data-i="${index}">9:25 AM</span>`, target: [`span:nth-child(${index + 1})`] })),
})
async function runDebtProbe(appsDir, measured, debt = { mode: 'gate' }) {
  const logger = captureLogger()
  const status = await runConsumerA11yAudit({
    appsDir,
    logger,
    debt,
    now: () => new Date('2026-11-30T02:00:00.000Z'),
    startServer: async () => ({ origin: 'http://127.0.0.1:49154', async stop() {} }),
    auditUrl: async ({ app }) => {
      const value = measured[app]
      if (value instanceof Error) throw value
      return value?.review || value?.loading ? value : auditResult(value ?? [])
    },
  })
  return { status, text: logger.text() }
}

export async function runDebtDecisionTable() {
  // (1) 純函式判定表
  const baseline = { registrations: [], entries: new Map([['chat|color-contrast', { nodes: 21, registration: 1 }]]) }
  const table = [
    ['登記過、數量相同 → 綠', [['chat|color-contrast', 21]], true, 0, 0],
    ['登記過、數量變少 → 綠 + 提示縮短', [['chat|color-contrast', 18]], true, 0, 1],
    ['登記過、全部修好 → 綠 + 提示縮短', [], true, 0, 1],
    ['登記過、數量變多 → 紅(增量)', [['chat|color-contrast', 24]], false, 1, 0],
    ['沒登記的規則 → 紅(新增)', [['chat|color-contrast', 21], ['mail|scrollable-region-focusable', 1]], false, 1, 0],
    ['同一規則換到沒登記的 app → 紅', [['mail|color-contrast', 1]], false, 1, 1],
  ]
  for (const [label, current, ok, regressions, improved] of table) {
    const verdict = evaluateConsumerA11yDebt({ fingerprints: new Map(current), baseline })
    assert.equal(verdict.ok, ok, label)
    assert.equal(verdict.regressions.length, regressions, `${label}:regressions`)
    assert.equal(verdict.improved.length, improved, `${label}:improved`)
  }
  // 第 7 格(2026-12-04,BL-107 第 1 項):登記過的 app 這次量不到(INSTRUMENT-FAIL)→ 它的登記不算「變少」、不提示 --prune,改列「沒量到」
  // (修前:量不到 = 0 個 → improved 1 格、印「21 recorded → 0 now」;M37 第八種形狀「沒觀察到 ≠ 沒發生」)
  {
    const verdict = evaluateConsumerA11yDebt({ fingerprints: new Map(), baseline, unmeasured: ['chat'] })
    assert.equal(verdict.improved.length, 0, '登記過的 app 量不到 → 不算變少(improved 0)')
    assert.deepEqual(verdict.notMeasured, [{ key: 'chat|color-contrast', recorded: 21 }], '登記過的 app 量不到 → 列在 notMeasured')
    const other = evaluateConsumerA11yDebt({ fingerprints: new Map(), baseline, unmeasured: ['mail'] })
    assert.equal(other.improved.length, 1, '量不到的是別的 app → 這筆照常判「全部修好」')
  }

  // record 只變長、prune 只變短(純函式)
  const empty = parseA11yDebtBaseline(emptyA11yDebtBaseline())
  const recordArgs = { by: 'chat owner', reason: 'color.spec.md --fg-muted 定案值;Chat 凍結中', recordedAt: '2026-11-30T02:00:00.000Z', release: '0.1.0-beta.156' }
  const recorded = proposeA11yDebtBaseline({ mode: 'record', fingerprints: new Map([['chat|color-contrast', 24]]), baseline: empty, ...recordArgs })
  assert.deepEqual(recorded.entries, [{ app: 'chat', ruleId: 'color-contrast', nodes: 24, registration: 1 }])
  assert.equal(recorded.registrations[0].reason, recordArgs.reason)
  const recordedParsed = parseA11yDebtBaseline(recorded)
  assert.equal(proposeA11yDebtBaseline({ mode: 'record', fingerprints: new Map([['chat|color-contrast', 20]]), baseline: recordedParsed, ...recordArgs }), null, 'record never shrinks')
  const pruned = proposeA11yDebtBaseline({ mode: 'prune', fingerprints: new Map([['chat|color-contrast', 20]]), baseline: recordedParsed })
  assert.equal(pruned.entries[0].nodes, 20, 'prune shrinks to the measured count')
  assert.equal(proposeA11yDebtBaseline({ mode: 'prune', fingerprints: new Map([['chat|color-contrast', 30]]), baseline: recordedParsed }), null, 'prune never grows')
  const cleared = proposeA11yDebtBaseline({ mode: 'prune', fingerprints: new Map(), baseline: recordedParsed })
  assert.deepEqual([cleared.entries, cleared.registrations], [[], []], 'everything fixed → empty list, registrations dropped')
  assert.deepEqual(cleared, emptyA11yDebtBaseline(), 'a pruned-to-empty list equals the template list')
  // 範本附的空清單(build-fork-governance.mjs 複製到 template/ds-product-template/governance/)= 寫入端產生的那一份,逐位元組
  const seed = readFileSync(fileURLToPath(new URL('../../packages/design-system/ds-canonical/templates/a11y-debt-baseline.json', import.meta.url)), 'utf8')
  assert.equal(seed, `${JSON.stringify(emptyA11yDebtBaseline(), null, 2)}\n`, 'template seed must equal emptyA11yDebtBaseline()')
  parseA11yDebtBaseline(JSON.parse(seed))

  // 清單形狀:沒理由 / 手改 / 指向不存在的登記 → 丟(閘紅)
  const noReason = structuredClone(recorded)
  noReason.registrations[0].reason = ' '
  assert.throws(() => parseA11yDebtBaseline(noReason), /reason must state why/)
  const handGrown = structuredClone(recorded)
  handGrown.entries[0].nodes = 40
  assert.throws(() => parseA11yDebtBaseline(handGrown), /entriesSha256 does not match/)
  const handAdded = structuredClone(recorded)
  handAdded.entries.push({ app: 'mail', ruleId: 'scrollable-region-focusable', nodes: 1, registration: 2 })
  assert.throws(() => parseA11yDebtBaseline(handAdded), /does not name a registration/)

  // --amend(BL-434):只換那一筆的說明、重算摘要;其餘(登記人 / 時間 / 版本 / 條目)逐欄不動;手改說明仍紅;不存在的登記、空 / 超過上限的說明 → 丟(不寫檔)
  {
    const twoRegistrations = proposeA11yDebtBaseline({
      mode: 'record', fingerprints: new Map([['chat|color-contrast', 24], ['mail|scrollable-region-focusable', 2]]), baseline: parseA11yDebtBaseline(recorded),
      by: 'mail owner', reason: '某產品 表格捲動區既有欠債', recordedAt: '2026-12-01T02:00:00.000Z', release: '0.1.0-beta.157',
    })
    const amended = amendA11yDebtBaseline({ document: twoRegistrations, id: 1, reason: 'Chat 凍結中;--fg-muted 是 color.spec.md 已定案的值' })
    assert.equal(amended.changed, true)
    parseA11yDebtBaseline(amended.document)
    assert.equal(amended.document.registrations[0].reason, 'Chat 凍結中;--fg-muted 是 color.spec.md 已定案的值')
    assert.deepEqual({ ...amended.document.registrations[0], reason: null }, { ...twoRegistrations.registrations[0], reason: null }, 'by / recordedAt / release stay')
    assert.deepEqual(amended.document.registrations[1], twoRegistrations.registrations[1], 'other registrations stay')
    assert.deepEqual(amended.document.entries, twoRegistrations.entries, 'entries stay')
    assert.notEqual(amended.document.entriesSha256, twoRegistrations.entriesSha256, 'the digest is recomputed')
    assert.equal(JSON.stringify(amended.document).includes(recordArgs.reason), false, 'the old reason is not kept anywhere in the file')
    assert.equal(amendA11yDebtBaseline({ document: amended.document, id: 1, reason: amended.document.registrations[0].reason }).changed, false, 'same reason → unchanged')
    // 對照組:沒有 --amend 時唯一的改法是手改 → 摘要對不上 → 紅
    const handAmended = structuredClone(twoRegistrations)
    handAmended.registrations[0].reason = 'Chat 凍結中;--fg-muted 是 color.spec.md 已定案的值'
    assert.throws(() => parseA11yDebtBaseline(handAmended), /entriesSha256 does not match/)
    assert.throws(() => amendA11yDebtBaseline({ document: handAmended, id: 1, reason: 'x' }), /entriesSha256 does not match/, 'a hand-edited list cannot be amended')
    assert.throws(() => amendA11yDebtBaseline({ document: twoRegistrations, id: 3, reason: 'x' }), /registration 3 does not exist\(registrations: #1, #2\)/)
    assert.throws(() => amendA11yDebtBaseline({ document: twoRegistrations, id: 1, reason: '   ' }), /registrations\[0\]\.reason must state why/)
    assert.throws(() => amendA11yDebtBaseline({ document: twoRegistrations, id: 1, reason: 'x'.repeat(2001) }), /registrations\[0\]\.reason must state why[^\n]*1–2000 characters/)
  }

  // CLI 文法
  assert.deepEqual(parseConsumerA11yArgs([]), { repo: null, mode: 'gate', by: null, reason: null, registration: null })
  assert.deepEqual(parseConsumerA11yArgs(['--amend', '2', '--reason', 'new']), { repo: null, mode: 'amend', by: null, reason: 'new', registration: 2 })
  assert.throws(() => parseConsumerA11yArgs(['--amend', '2']), /--amend <id> needs --reason/)
  assert.throws(() => parseConsumerA11yArgs(['--amend', '2', '--reason', 'x', '--by', 'y']), /takes no --by/)
  assert.throws(() => parseConsumerA11yArgs(['--amend', 'two', '--reason', 'x']), /registration id/)
  assert.throws(() => parseConsumerA11yArgs(['--amend', '2', '--reason', '']), /--reason needs a value/)
  assert.throws(() => parseConsumerA11yArgs(['--amend', '2', '--reason', 'x'.repeat(2001)]), /at most 2000 characters/)
  assert.throws(() => parseConsumerA11yArgs(['--prune', '--amend', '2', '--reason', 'x']), /mutually exclusive/)
  assert.equal(parseConsumerA11yArgs(['--prune']).mode, 'prune')
  assert.throws(() => parseConsumerA11yArgs(['--record']), /needs --by <who> and --reason <why>/)
  assert.throws(() => parseConsumerA11yArgs(['--record', '--by', 'x']), /needs --by <who> and --reason <why>/)
  assert.throws(() => parseConsumerA11yArgs(['--prune', '--reason', 'x']), /only go with --record/)
  assert.throws(() => parseConsumerA11yArgs(['--record', '--prune', '--by', 'x', '--reason', 'y']), /mutually exclusive/)

  // (2) 對照組:真的跑 runConsumerA11yAudit(假的伺服器 / axe),清單是磁碟上的檔
  const root = repoScratchDir('consumer-a11y-debt-')
  try {
    const appsDir = join(root, 'apps')
    for (const app of ['chat', 'mail']) {
      mkdirSync(join(appsDir, app, 'dist'), { recursive: true })
      writeFileSync(join(appsDir, app, 'index.html'), SOURCE_ENTRY)
      writeFileSync(join(appsDir, app, 'dist', 'index.html'), VALID_PAGE)
    }
    mkdirSync(join(root, 'governance'))
    const debtFile = join(root, A11Y_DEBT_BASELINE_PATH)
    const chat21 = { chat: [violation('color-contrast', 21)] }

    // 沒有清單 = 空清單:既有違規照舊紅(155 的行為)
    const before = await runDebtProbe(appsDir, chat21)
    assert.equal(before.status, 1, before.text)
    assert.match(before.text, /chat › color-contrast:21 node\(s\), not recorded/)
    assert.match(before.text, /no baseline file/)

    // 範本附的空清單:同樣紅
    writeFileSync(debtFile, `${JSON.stringify(emptyA11yDebtBaseline(), null, 2)}\n`)
    assert.equal((await runDebtProbe(appsDir, chat21)).status, 1, 'an empty list records nothing')

    // 第一次升級的合規登記:--record 寫檔,之後同樣的量測 → 綠(而且不說成「通過 WCAG」)
    const record = await runDebtProbe(appsDir, chat21, { mode: 'record', by: 'workspace session', reason: 'Chat 凍結中;--fg-muted 是 color.spec.md 已定案的值' })
    assert.equal(record.status, 0, record.text)
    const written = JSON.parse(readFileSync(debtFile, 'utf8'))
    assert.deepEqual(written.entries, [{ app: 'chat', ruleId: 'color-contrast', nodes: 21, registration: 1 }])
    assert.equal(written.registrations[0].release, null, 'no installed DS package in the fixture → release null')
    const same = await runDebtProbe(appsDir, chat21)
    assert.equal(same.status, 0, same.text)
    assert.match(same.text, /No WCAG 2 A \+ AA violation beyond governance\/a11y-debt-baseline\.json[^\n]*recordedA11yDebt=21/)
    assert.doesNotMatch(same.text, /All apps pass/, 'recorded debt is not a compliance claim')

    // 新增一筆(另一個 app 的新規則)→ 紅;還原 → 綠
    const added = await runDebtProbe(appsDir, { ...chat21, mail: [violation('scrollable-region-focusable', 1)] })
    assert.equal(added.status, 1, added.text)
    assert.match(added.text, /mail › scrollable-region-focusable:1 node\(s\), not recorded/)
    assert.equal((await runDebtProbe(appsDir, chat21)).status, 0, 'restored → green')

    // 增量(同一規則節點變多)→ 紅
    const grown = await runDebtProbe(appsDir, { chat: [violation('color-contrast', 24)] })
    assert.equal(grown.status, 1, grown.text)
    assert.match(grown.text, /chat › color-contrast:24 node\(s\), 21 recorded/)

    // 減少 → 綠 + 提示更新;--prune 縮短;縮短後回到原量 → 紅(清單只准變短)
    // 已有登記時，未決項目仍需清楚說明。某些文字從違規轉成無法判讀，不能直接建議移除紀錄。
    const original = readFileSync(debtFile, 'utf8')
    const review = new Map([['color-contrast/bgOverlap', ['原視窗', '1024px']]])
    for (const detail of [{ review }, { review: [...review] }, { loading: ['入口頁'] }]) {
      const pending = await runDebtProbe(appsDir, { chat: { ...auditResult([violation('color-contrast', 4)]), ...detail } })
      assert.equal(pending.status, 0, pending.text)
      assert.match(pending.text, /manual review pending.*recordedA11yDebt=4/)
      assert.match(pending.text, /先確認待複核內容.*--prune/)
      assert.doesNotMatch(pending.text, /✅ No WCAG|shrink the list with/)
      const over = await runDebtProbe(appsDir, { chat: { ...auditResult([violation('color-contrast', 22)]), ...detail } })
      assert.equal(over.status, 1, over.text)
      assert.match(over.text, /22 node/)
      assert.equal(readFileSync(debtFile, 'utf8'), original)
    }
    // 舊 JSON 把 Map 變成 {}，不得把遺失的量測當成沒有待確認。
    const pair = [...review][0]
    for (const invalid of [
      {}, [null], [pair.slice(0, 1)], [[...pair, 1]], [pair, pair], [['', pair[1]]],
      [['color-contrast/invalid reason', pair[1]]], [[pair[0], []]], [[pair[0], '1440px']],
      [[pair[0], ['unknown']]], [[pair[0], ['原視窗', '原視窗']]],
    ]) {
      const lost = await runDebtProbe(appsDir, { chat: { ...auditResult([]), review: invalid } })
      assert.equal(lost.status, 1, lost.text)
      assert.match(lost.text, /INSTRUMENT-FAIL[\s\S]*人工確認紀錄無法判讀/)
      assert.doesNotMatch(lost.text, /shrink the list with|All apps pass/)
    }
    const refused = await runDebtProbe(appsDir, { chat: { ...auditResult([]), review: {} } }, { mode: 'prune' })
    assert.equal(refused.status, 1, refused.text)
    assert.match(refused.text, /--prune refused/)
    assert.equal(readFileSync(debtFile, 'utf8'), original)
    const empty = await runDebtProbe(appsDir, { chat: { ...auditResult([]), review: [] } })
    assert.equal(empty.status, 0, empty.text)
    assert.doesNotMatch(empty.text, /manual review pending/)
    const fewer = await runDebtProbe(appsDir, { chat: [violation('color-contrast', 18)] })
    assert.equal(fewer.status, 0, fewer.text)
    assert.match(fewer.text, /npm run audit:a11y -- --prune[^\n]*\n\s+- chat › color-contrast:21 recorded → 18 now/)
    assert.equal((await runDebtProbe(appsDir, { chat: [violation('color-contrast', 18)] }, { mode: 'prune' })).status, 0)
    assert.equal(JSON.parse(readFileSync(debtFile, 'utf8')).entries[0].nodes, 18)
    assert.equal((await runDebtProbe(appsDir, chat21)).status, 1, 'after pruning, the old count is a regression again')

    // 清單變長沒理由(手加一條)→ 紅,而且在量之前就紅;還原 → 綠
    const good = readFileSync(debtFile, 'utf8')
    const tampered = JSON.parse(good)
    tampered.entries.push({ app: 'mail', ruleId: 'scrollable-region-focusable', nodes: 1, registration: 1 })
    writeFileSync(debtFile, `${JSON.stringify(tampered, null, 2)}\n`)
    const handEdited = await runDebtProbe(appsDir, { chat: [violation('color-contrast', 18)], mail: [violation('scrollable-region-focusable', 1)] })
    assert.equal(handEdited.status, 1, handEdited.text)
    assert.match(handEdited.text, /invalid a11y debt baseline:[^\n]*entriesSha256 does not match/)
    writeFileSync(debtFile, good)
    assert.equal((await runDebtProbe(appsDir, { chat: [violation('color-contrast', 18)] })).status, 0, 'restored list → green')

    // --amend 走真的 CLI(不 build、不開瀏覽器):改說明 → 寫檔、同樣的量測照舊綠;登記不存在 → 紅並指名、檔案不動
    {
      const cli = (...args) => spawnSync(process.execPath, ['--', fileURLToPath(new URL('../audit-consumer-a11y.mjs', import.meta.url)), '--repo', root, ...args], { encoding: 'utf8' })
      const amendedCli = cli('--amend', '1', '--reason', 'Chat 凍結中(說明更正)')
      assert.equal(amendedCli.status, 0, `${amendedCli.stdout}${amendedCli.stderr}`)
      assert.match(amendedCli.stdout, /--amend changed the reason of registration #1[^\n]*entriesSha256 recomputed/)
      const afterAmend = JSON.parse(readFileSync(debtFile, 'utf8'))
      assert.equal(afterAmend.registrations[0].reason, 'Chat 凍結中(說明更正)')
      assert.deepEqual(afterAmend.entries, JSON.parse(good).entries)
      assert.equal((await runDebtProbe(appsDir, { chat: [violation('color-contrast', 18)] })).status, 0, 'amended list → the same measurement stays green')
      const amendedBytes = readFileSync(debtFile, 'utf8')
      const unknown = cli('--amend', '7', '--reason', 'x')
      assert.equal(unknown.status, 1, unknown.stderr)
      assert.match(unknown.stderr, /--amend refused, nothing was written:[^\n]*registration 7 does not exist/)
      assert.equal(readFileSync(debtFile, 'utf8'), amendedBytes, 'a refused --amend writes nothing')
      writeFileSync(debtFile, good)
    }

    // 掃描不完整 = 儀器失效:清單蓋不掉、不讀成綠;--record / --prune 拒寫
    const partial = { chat: [violation('color-contrast', 18)], mail: new Error('fixture: page never rendered') }
    const incomplete = await runDebtProbe(appsDir, partial)
    assert.equal(incomplete.status, 1, incomplete.text)
    assert.match(incomplete.text, /INSTRUMENT-FAIL/)
    assert.doesNotMatch(incomplete.text, /No WCAG 2 A \+ AA violation beyond|All apps pass/)
    for (const mode of ['record', 'prune']) {
      const refused = await runDebtProbe(appsDir, partial, mode === 'record' ? { mode, by: 'x', reason: 'y' } : { mode })
      assert.equal(refused.status, 1, refused.text)
      assert.match(refused.text, new RegExp(`--${mode} refused:the scan is incomplete`))
      assert.equal(readFileSync(debtFile, 'utf8'), good, `--${mode} must not write after an incomplete scan`)
    }
    // 登記過的那個 app 自己量不到:不得印成「18 recorded → 0 now」+ 提示 --prune;改印「沒量到」(BL-107 第 1 項)
    const ownFail = await runDebtProbe(appsDir, { chat: new Error('fixture: page never rendered'), mail: [] })
    assert.equal(ownFail.status, 1, ownFail.text)
    assert.match(ownFail.text, /INSTRUMENT-FAIL/)
    assert.doesNotMatch(ownFail.text, /recorded → 0 now|shrink the list/, '量不到的 app 不得被讀成「變少、可以縮短清單」')
    assert.match(ownFail.text, /chat › color-contrast:18 recorded, not measured/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
  console.log('✅ consumer a11y debt list:判定表 7 格(含量不到的 app 不算變少)+ record 只變長 / prune 只變短 + --amend 只換說明並重算摘要(手改說明仍紅、不存在的登記 / 空或超長說明拒寫)+ 沒理由 / 手改 / 指向不存在的登記 → 紅 + 對照組(新增 / 增量 → 紅、減少 → 綠並提示 --prune、掃描不完整 → INSTRUMENT-FAIL 且拒寫、登記過的 app 量不到不提示 --prune)')
}

// ── DS 開發提醒的認領(BL-429)──────────────────────────────────────────────────────────────────────
const VARIES = 'datatable/middle-row-height-varies'
const MISUSE = 'datatable/max-height-invalid'
const record = (code, subject = 'Approvals', message = `[DataTable] ${code}`) => ({ code, subject, message })

export async function runDevWarningDecisionTable() {
  // (1) 認領檔解析
  const parsed = parseDsDevWarningClaims([
    '# 代號 | 哪一個 | 理由',
    '',
    `${VARIES} | Approvals | 擁有者決定置中,較高列往下漂是已知代價`,
    `${VARIES} | - | 沒有名字的那張表`,
  ].join('\n'))
  assert.deepEqual(parsed.errors, [], '合法的認領檔不該有錯')
  assert.deepEqual(parsed.claims.map((c) => [c.code, c.subject, c.line]), [[VARIES, 'Approvals', 3], [VARIES, '-', 4]], '註解與空行略過、行號照原檔')
  for (const [label, text, why] of [
    ['只有兩欄', `${VARIES} | Approvals`, /三欄/],
    ['代號不是 元件/情況', 'MiddleVaries | Approvals | 理由', /不是「元件\/情況」/],
    ['哪一個空白', `${VARIES} |  | 理由`, /哪一個/],
    ['理由空白', `${VARIES} | Approvals | `, /理由是空的/],
    ['重複認領', `${VARIES} | Approvals | 一\n${VARIES} | Approvals | 二`, /重複認領/],
  ]) {
    const { errors } = parseDsDevWarningClaims(text)
    assert.equal(errors.length, 1, `認領檔 ${label} → 一筆錯`)
    assert.match(errors[0].why, why, `認領檔 ${label} 的說明`)
  }

  // (2) 判定表(純函式)
  const claim = (code, subject = 'Approvals') => ({ code, subject, reason: '理由', line: 1 })
  const judge = (records, claims) => evaluateDsDevWarnings({ recordsByApp: { workspace: records }, claims, registry: FIXTURE_REGISTRY })
  const types = (verdict) => verdict.red.map((item) => item.type).sort().join(',')
  const table = [
    ['代價類沒認領 → 紅', [record(VARIES)], [], 'unclaimed', 0, 0],
    ['代價類認領了 → 綠、照印', [record(VARIES)], [claim(VARIES)], '', 1, 0],
    ['認領的是別張表 → 這張紅、那條沒觸發只印', [record(VARIES)], [claim(VARIES, 'Invoices')], 'unclaimed', 0, 1],
    ['寫錯類 → 紅(不能認領)', [record(MISUSE)], [], 'misuse', 0, 0],
    ['寫錯類又認領 → 兩條都紅', [record(MISUSE)], [claim(MISUSE)], 'claimed-misuse,misuse', 0, 0],
    ['認領了寫錯類代號(沒觸發)→ 紅', [], [claim(MISUSE)], 'claimed-misuse', 0, 0],
    ['認領了不存在的代號 → 紅', [], [claim('datatable/no-such-warning')], 'claimed-unknown', 0, 0],
    ['認領了、這次沒觸發 → 綠、只印', [], [claim(VARIES)], '', 0, 1],
    ['頁面記到登記表沒有的代號 → 紅', [record('datatable/no-such-warning')], [], 'unknown-record', 0, 0],
    ['同一張表同一則記兩次 → 算一次', [record(VARIES), record(VARIES)], [], 'unclaimed', 0, 0],
  ]
  for (const [label, records, claims, wantRed, wantClaimed, wantUnused] of table) {
    const verdict = judge(records, claims)
    assert.equal(types(verdict), wantRed, `${label}:紅的種類`)
    assert.equal(verdict.claimed.length, wantClaimed, `${label}:認領照印`)
    assert.equal(verdict.unusedClaims.length, wantUnused, `${label}:沒觸發只印`)
  }

  // (3) 經 runConsumerA11yAudit 的兩面對照:沒認領紅 → 認領綠且照印 → 拿掉認領紅;認領檔寫壞紅;讀不到登記表 = 儀器失效
  const root = repoScratchDir('consumer-dev-warning-')
  try {
    const appsDir = join(root, 'apps')
    mkdirSync(join(appsDir, 'workspace', 'dist'), { recursive: true })
    writeFileSync(join(appsDir, 'workspace', 'index.html'), SOURCE_ENTRY)
    writeFileSync(join(appsDir, 'workspace', 'dist', 'index.html'), VALID_PAGE)
    const claimsPath = join(root, DS_DEV_WARNING_CLAIMS_PATH)
    mkdirSync(join(root, 'governance'), { recursive: true })
    const run = async (records, options = {}) => {
      const logger = captureLogger()
      const seen = []
      const status = await runConsumerA11yAudit({
        appsDir,
        logger,
        startServer: async () => ({ origin: 'http://127.0.0.1:49155', async stop() {} }),
        auditUrl: async ({ devWarningCollectorKey }) => { seen.push(devWarningCollectorKey); return auditResult([], records) },
        ...options,
      })
      return { status, text: logger.text(), seen }
    }

    const unclaimed = await run([record(VARIES)])
    assert.equal(unclaimed.status, 1, '沒認領的代價類提醒 → 紅')
    assert.deepEqual(unclaimed.seen, [FIXTURE_COLLECTOR], '收集器名照登記表傳給量測')
    assert.match(unclaimed.text, new RegExp(`workspace › ${VARIES} \\| Approvals:選擇的代價,沒有認領`), '指名 app、代號、哪張表')
    assert.match(unclaimed.text, new RegExp(`加一行:${VARIES} \\| Approvals \\| <理由>`), '告訴產品怎麼認領')

    writeFileSync(claimsPath, `# 代號 | 哪一個 | 理由\n${VARIES} | Approvals | 擁有者決定置中\n`)
    const claimed = await run([record(VARIES)])
    assert.equal(claimed.status, 0, `認領了 → 綠\n${claimed.text}`)
    assert.match(claimed.text, new RegExp(`DS dev warning claimed — workspace › ${VARIES} \\| Approvals`), '認領的照印')

    const notFired = await run([])
    assert.equal(notFired.status, 0, '認領了、這次沒觸發 → 綠')
    assert.match(notFired.text, /這次沒有觸發\(只印、不紅/, '沒觸發只印')

    writeFileSync(claimsPath, '# 拿掉認領\n')
    const removed = await run([record(VARIES)])
    assert.equal(removed.status, 1, '拿掉認領 → 紅(兩面對照)')

    writeFileSync(claimsPath, `${MISUSE} | Approvals | 想認領寫錯\n`)
    const claimedMisuse = await run([])
    assert.equal(claimedMisuse.status, 1, '認領寫錯類代號 → 紅')
    assert.match(claimedMisuse.text, /認領了寫錯類的代號/)

    writeFileSync(claimsPath, 'datatable/no-such-warning | Approvals | 拼錯\n')
    const claimedUnknown = await run([])
    assert.equal(claimedUnknown.status, 1, '認領不存在的代號 → 紅')
    assert.match(claimedUnknown.text, /認領了不存在的代號/)

    writeFileSync(claimsPath, `${VARIES} | Approvals\n`)
    const malformed = await run([record(VARIES)])
    assert.equal(malformed.status, 1, '認領檔寫壞 → 紅')
    assert.match(malformed.text, /ds-dev-warning-claims\.txt:1 要寫成「代號 \| 哪一個 \| 理由」三欄/)

    writeFileSync(claimsPath, '')
    const misuse = await run([record(MISUSE)])
    assert.equal(misuse.status, 1, '寫錯類提醒 → 紅')
    assert.match(misuse.text, /寫錯類,不能認領/)

    const clean = await run([])
    assert.equal(clean.status, 0, '沒有提醒 → 綠')
    assert.match(clean.text, /0 DS dev warnings/)

    const noRegistry = await run([], { loadDevWarningRegistry: async () => { throw new Error('fixture: registry missing') } })
    assert.equal(noRegistry.status, 1, '讀不到登記表 → 紅')
    assert.match(noRegistry.text, /INSTRUMENT-FAIL DS dev-warning registry unreadable/, '讀不到登記表 = 儀器失效,不是「沒有提醒」')
    assert.deepEqual(noRegistry.seen, [], '讀不到登記表就不量(不讀成 0 則)')

    const noDevBuild = await run([], { buildDevApp: async () => { throw new Error('fixture: vite build failed') } })
    assert.equal(noDevBuild.status, 1, '開發模式建置建不出來 → 紅')
    assert.match(noDevBuild.text, /INSTRUMENT-FAIL[^\n]*fixture: vite build failed/, '建不出來 = 儀器失效(看不到提醒),不是「沒有提醒」')
    assert.deepEqual(noDevBuild.seen, [], '建不出開發模式建置就不量')

    // (4) 登記表讀取(合成模組檔,同 DS dist/lib/dev-warnings.js 的形狀)
    const modulePath = join(root, 'dev-warnings.js')
    writeFileSync(modulePath, FIXTURE_REGISTRY_SOURCE)
    const loaded = await loadDsDevWarningRegistry({ modulePath })
    assert.equal(loaded.collectorKey, FIXTURE_COLLECTOR)
    assert.deepEqual([...loaded.registry.keys()], [VARIES, MISUSE])
    const badKind = join(root, 'dev-warnings-bad.js')
    writeFileSync(badKind, FIXTURE_REGISTRY_SOURCE.replace("kind: 'misuse'", "kind: 'maybe'"))
    await assert.rejects(loadDsDevWarningRegistry({ modulePath: badKind }), /形狀不對/, '類別不是 misuse / tradeoff → 丟錯')
    await assert.rejects(loadDsDevWarningRegistry({ modulePath: join(root, 'missing.js') }), /讀不到 DS 開發提醒的代號登記表/, '模組不存在 → 丟錯')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
  console.log('✅ DS dev-warning claims:解析表 6 格 + 判定表 10 格 + 經 audit 的兩面對照(沒認領紅 → 認領綠且照印 → 拿掉紅)+ 認領寫錯類 / 不存在 / 寫壞紅 + 讀不到登記表 / 建不出開發模式建置 = INSTRUMENT-FAIL + 登記表讀取 3 格')
}

// ── 瀏覽器版本(BL-021):假的 Playwright + 假瀏覽器樹,不起真的瀏覽器 ─────────────────────────────────────────────
// 假的 Playwright 照真的那一套找執行檔:沒給 executablePath → 讀 environment 的 PLAYWRIGHT_BROWSERS_PATH('0' = node_modules 內;
// 雲端映像那種別版的路徑),找不到丟和 Playwright 同一句。給了 executablePath → 記下來,newContext 丟一個帶路徑的哨兵(證明啟動拿到哪一份,
// 之後的 openStory / axe 不在這張表的範圍)。
export async function runBrowserLaunchDecisionTable() {
  const work = realpathSync(repoScratchDir('consumer-a11y-browser-'))
  const layout = playwrightExecutableRelativePaths()
  const writeJson = (path, value) => { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, `${JSON.stringify(value)}\n`) }
  const fakeRepo = (name) => {
    const root = join(work, name)
    writeJson(join(root, 'package-lock.json'), { lockfileVersion: 3, packages: { 'node_modules/playwright': { version: '1.65.1' }, 'node_modules/playwright-core': { version: '1.65.1' } } })
    writeJson(join(root, 'node_modules/playwright/package.json'), { version: '1.65.1' })
    writeJson(join(root, 'node_modules/playwright-core/package.json'), { version: '1.65.1' })
    writeJson(join(root, 'node_modules/playwright-core/browsers.json'), { browsers: [
      { name: 'chromium', revision: '1255', browserVersion: '150.0.7871.0', installByDefault: true },
      { name: 'chromium-headless-shell', revision: '1255', browserVersion: '150.0.7871.0', installByDefault: true },
    ] })
    return root
  }
  const provision = (cacheRoot, revision) => {
    const paths = {}
    for (const [key, directory] of [['chromium', `chromium-${revision}`], ['headlessShell', `chromium_headless_shell-${revision}`]]) {
      mkdirSync(join(cacheRoot, directory), { recursive: true })
      writeFileSync(join(cacheRoot, directory, 'INSTALLATION_COMPLETE'), '')
      const executable = join(cacheRoot, directory, ...layout[key])
      mkdirSync(dirname(executable), { recursive: true })
      writeFileSync(executable, '#!/bin/sh\nexit 0\n', { mode: 0o755 })
      paths[key] = executable
    }
    return paths
  }
  const fakePlaywright = ({ root, environment }) => ({
    async launch(options = {}) {
      if (options.executablePath !== undefined) {
        return { newContext: async () => { throw new Error(`FAKE-LAUNCHED ${options.executablePath}`) }, close: async () => {} }
      }
      const value = environment.PLAYWRIGHT_BROWSERS_PATH
      const dir = value === '0' ? join(root, 'node_modules/playwright-core/.local-browsers') : value
      const executable = join(dir, 'chromium_headless_shell-1255', ...layout.headlessShell)
      if (!existsSync(executable)) throw new Error(`browserType.launch: Executable doesn't exist at ${executable}\n╔═╗\n║ Looks like Playwright was just installed or updated. ║\n╚═╝`)
      return { newContext: async () => { throw new Error(`FAKE-LAUNCHED ${executable}`) }, close: async () => {} }
    },
  })
  const audit = async ({ root, environment }) => {
    const appsDir = join(root, 'apps')
    mkdirSync(join(appsDir, 'workspace', 'dist'), { recursive: true })
    writeFileSync(join(appsDir, 'workspace', 'index.html'), SOURCE_ENTRY)
    writeFileSync(join(appsDir, 'workspace', 'dist', 'index.html'), VALID_PAGE)
    const logger = captureLogger()
    const status = await runConsumerA11yAudit({
      appsDir,
      logger,
      startServer: async () => ({ origin: 'http://127.0.0.1:49155', async stop() {} }),
      auditOptions: { browserType: fakePlaywright({ root, environment }), launchContext: { root, environment } },
    })
    return { status, text: logger.text() }
  }
  try {
    const image = join(work, 'image-ms-playwright')
    provision(image, '1243')
    const home = join(work, 'home')
    mkdirSync(home, { recursive: true })
    const environment = { HOME: home, PLAYWRIGHT_BROWSERS_PATH: image }

    // 映像只有別版、setup 裝的 1255 在 node_modules → 啟動拿到 setup 那一份
    const installed = fakeRepo('repo-setup-installed')
    const local = provision(join(installed, 'node_modules/playwright-core/.local-browsers'), '1255')
    const withSetup = await audit({ root: installed, environment })
    assert.ok(withSetup.text.includes(`FAKE-LAUNCHED ${local.headlessShell}`), `映像只有別版時,啟動要拿到 setup 裝的那一份:\n${withSetup.text}`)

    // 一份對版的都沒有 → INSTRUMENT-FAIL(不是 0 個違規),摘要那一行指名 revision 1255 與安裝法
    const nothing = fakeRepo('repo-nothing')
    const missing = await audit({ root: nothing, environment })
    assert.equal(missing.status, 1, '找不到對版瀏覽器 = 量不到 = 紅')
    const summary = missing.text.split('\n').find((line) => /^\s+- workspace:/.test(line)) ?? ''
    for (const needle of ['revision 1255', PLAYWRIGHT_BROWSER_INSTALL_COMMAND, "Executable doesn't exist"]) {
      assert.ok(summary.includes(needle), `INSTRUMENT-FAIL 摘要那一行要有「${needle}」:\n${missing.text}`)
    }
    assert.match(missing.text, /INSTRUMENT-FAIL/)

    // auditUrlWithAxe 本身(不經 runConsumerA11yAudit):錯誤第一行就是指名的那一行
    await assert.rejects(
      auditUrlWithAxe({ url: 'http://127.0.0.1:49155', app: 'workspace', browserType: fakePlaywright({ root: nothing, environment }), launchContext: { root: nothing, environment } }),
      (error) => String(error.message).split('\n')[0].includes('revision 1255') && String(error.message).split('\n')[0].includes(PLAYWRIGHT_BROWSER_INSTALL_COMMAND),
    )

    // 瀏覽器剛開就自己關掉(當掉):再開一次就照常量;連兩次才算量不到。別種錯不重開(上面找不到執行檔那一題:錯誤原樣出來)
    const closing = (times, afterOpen = 'FAKE-LAUNCHED') => {
      const type = { calls: 0, async launch() {
        if ((type.calls += 1) <= times) throw new Error(CLOSED_AT_START)
        return { newContext: async () => { throw new Error(afterOpen) }, close: async () => {} }
      } }
      return type
    }
    const record = process.env[BROWSER_RELAUNCH_LOG_ENV]
    process.env[BROWSER_RELAUNCH_LOG_ENV] = join(work, 'relaunch.log') // 假的瀏覽器不記進夜間那一支的「重開瀏覽器 N 次」
    try {
      const systemBrowser = { executablePath: '/fake/chrome' }
      const reasonOf = {
        量頁面: async (browserType) => auditUrlWithAxe({ url: 'http://127.0.0.1:49155', app: 'workspace', browserType, executablePath: systemBrowser.executablePath }).then(() => '', (error) => error.message),
        對照頁: async (browserType) => (await checkSystemBrowser({ systemBrowser, browserType, startServer: async () => ({ origin: 'http://127.0.0.1:49155', async stop() {} }) })).detail,
      }
      for (const [where, reason] of Object.entries(reasonOf)) {
        for (const [times, expected] of [[1, /FAKE-LAUNCHED/], [2, /Target page, context or browser has been closed/]]) {
          const type = closing(times)
          assert.match(await reason(type), expected, `${where}:剛開就關掉 ${times} 次`)
          assert.equal(type.calls, 2, `${where}:剛開就關掉 ${times} 次,一共只開兩次`)
        }
        // 開起來之後才當掉(錯誤的字一模一樣):不重開,照樣量不到
        const late = closing(0, CLOSED_AT_START)
        assert.match(await reason(late), /Target page, context or browser has been closed/, `${where}:開起來之後才當掉`)
        assert.equal(late.calls, 1, `${where}:開起來之後才當掉,不再開一次`)
      }
    } finally {
      if (record === undefined) delete process.env[BROWSER_RELAUNCH_LOG_ENV]
      else process.env[BROWSER_RELAUNCH_LOG_ENV] = record
    }
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
  console.log('✅ consumer a11y browser launch:映像只有別版 → 用 setup 裝好的對版那一份;一份都沒有 → INSTRUMENT-FAIL 摘要指名 revision 與安裝法(BL-021);剛開就自己關掉 → 再開一次,連兩次才算量不到')
}

const CLOSED_AT_START = 'browserType.launch: Target page, context or browser has been closed\nBrowser logs:\n[pid=7] <process did exit: exitCode=null, signal=SIGSEGV>'
const CLOSED_LAUNCHES_ENV = 'A11Y_FIXTURE_CLOSED_LAUNCHES'
/** 真的瀏覽器,前 n 次假裝剛開就自己關掉 */
const closedAtFirst = (n) => ({
  executablePath: () => chromium.executablePath(),
  launch: async (options) => { if (n-- > 0) throw new Error(CLOSED_AT_START); return chromium.launch(options) },
})

// 子行程用真的登記表讀取(loadDsDevWarningRegistry 讀合成模組檔,同 DS dist 的形狀)
async function runFixtureChild(appsDir, registryModulePath) {
  const closed = Number(process.env[CLOSED_LAUNCHES_ENV] ?? 0)
  return runConsumerA11yAuditWithRegistry({
    appsDir, loadDevWarningRegistry: () => loadDsDevWarningRegistry({ modulePath: registryModulePath }), buildDevApp: copyDevBuild,
    auditUrl: async (options) => {
      const result = await auditUrlWithAxe(closed ? { ...options, browserType: closedAtFirst(closed) } : options)
      for (const sample of [result, ...result.pages].flatMap((view) => [view, ...view.states])) {
        assert.ok(sample.review instanceof Map)
        assert.deepEqual(JSON.parse(JSON.stringify(sample.review)), [...sample.review])
      }
      return result
    },
  })
}

function runFixture(appsDir, env = {}) {
  const registryModulePath = join(appsDir, '..', 'fixture-dev-warnings.js')
  writeFileSync(registryModulePath, FIXTURE_REGISTRY_SOURCE)
  return spawnSync(process.execPath, ['--', SELF, CHILD_FLAG, appsDir, registryModulePath], {
    encoding: 'utf8',
    env: { ...process.env, ...env },
    // 上限,不是判據:儀器失效的案例要等滿「根節點出現內容」的上限(15s)才判,慢的 runner 上一次約 25–40s;
    // 被這個上限砍掉會變成 status=null 的誤紅(M32 第四問:機器慢的時候還會綠嗎)。
    timeout: 120_000,
    maxBuffer: 4 * 1024 * 1024,
  })
}

// 已接受對比的清單只能照規格原話:標題、原話、那顆 token 與對比值都要還在 color.spec 那一節裡。
function runAcceptedContrastCitation() {
  const root = new URL('../../packages/design-system/', import.meta.url)
  const list = JSON.parse(readFileSync(new URL('tools/ui-geometry/accepted-contrast.json', root), 'utf8'))
  const spec = readFileSync(new URL(list.basis.spec, root), 'utf8')
  const start = spec.indexOf(list.basis.heading)
  assert.ok(start > 0, 'accepted-contrast.json 引的標題不在規格裡')
  const section = spec.slice(start, spec.indexOf('\n#', start))
  for (const words of [list.basis.quote, list.token, `${list.minContrast}:1`]) assert.ok(section.includes(words), `規格那一節沒有「${words}」`)
}

// 清單上每一種都用 DS 原始碼畫出來:字所在的那一層要對得到選擇器(axe 報的就是那一層)。元件把字多包一層、名單沒跟上時,產品會無故變紅。
// 依據 packages/design-system/src/tokens/color/color.spec.md「已定案(禁再問):`--fg-muted` 在淺色主題未達 WCAG AA —— 維持現狀」。
const ACCEPTED_HARNESS = `
import { renderToStaticMarkup } from 'react-dom/server'
import { Combobox } from '@/design-system/components/Combobox/combobox'
import { Empty } from '@/design-system/components/Empty/empty'
import { MenuItem } from '@/design-system/components/Menu/menu-item'
import { SidebarGroup, SidebarGroupLabel, SidebarProvider } from '@/design-system/components/Sidebar/sidebar'
const option = [{ value: 'finance', label: 'Finance' }]
globalThis.__acceptedMarkup = Object.fromEntries(Object.entries({
  'empty-description': <Empty description="Accepted text" />,
  'sidebar-group-label': <SidebarProvider><SidebarGroup><SidebarGroupLabel>Accepted text</SidebarGroupLabel></SidebarGroup></SidebarProvider>,
  'menu-line-end-text': <MenuItem tag="Accepted text">Open order</MenuItem>,
  'combobox-placeholder': <Combobox aria-label="Space" options={option} value={[]} onChange={() => {}} placeholder="Accepted text" />,
}).map(([id, node]) => [id, renderToStaticMarkup(node)]))`

/** 靜態 HTML 裡直接包住那段字的元素,由裡到外 */
function chainAround(html, text) {
  const stack = []
  for (const [, close, tag, attrs, words] of html.matchAll(/<(\/)?([a-z][\w-]*)((?:\s+[\w:-]+(?:="[^"]*")?)*)\s*\/?>|([^<]+)/gi)) {
    if (words !== undefined) { if (words === text) return stack.reverse() } else if (close) stack.pop()
    else if (!/^(area|br|col|hr|img|input|link|meta|path|circle|line|rect|polyline|polygon|source|wbr)$/.test(tag) || html.includes(`</${tag}>`)) stack.push({ tag, attrs: Object.fromEntries([...attrs.matchAll(/([\w:-]+)(?:="([^"]*)")?/g)].map(([, name, value]) => [name, value ?? ''])) })
  }
  return null
}

/** 清單只用得到的選擇器寫法:標籤、.class、[屬性]、[屬性="值"]、父 > 子;別種寫法丟錯,不當成對不到 */
function chainMatches(chain, selector) {
  return selector.split(',').some((one) => one.trim().split(/\s*>\s*/).reverse().every((part, depth) => {
    const rest = part.replace(/^[a-z][\w-]*|\.[\w-]+|\[[\w-]+(?:="[^"]*")?\]/g, '')
    if (rest) throw new Error(`accepted-contrast.json 的選擇器有這支測試看不懂的寫法:「${part}」`)
    const node = chain[depth]
    return Boolean(node) && [...part.matchAll(/^[a-z][\w-]*|\.[\w-]+|\[([\w-]+)(?:="([^"]*)")?\]/g)].every(([whole, name, value]) =>
      name ? name in node.attrs && (value === undefined || node.attrs[name] === value) : whole[0] === '.' ? node.attrs.class?.split(/\s+/).includes(whole.slice(1)) : node.tag === whole)
  }))
}

async function runAcceptedContrastMarkup() {
  const { elements } = JSON.parse(readFileSync(new URL('../../packages/design-system/tools/ui-geometry/accepted-contrast.json', import.meta.url), 'utf8'))
  const code = await bundleDsHarness({ root: REPO_ROOT, harness: ACCEPTED_HARNESS, harnessName: 'accepted-contrast.harness.tsx' })
  // 打包好的寫成固定檔名再載入,import() 只准字面字串(scripts/.gate-bundles/README.md)
  mkdirSync(join(REPO_ROOT, 'scripts/.gate-bundles'), { recursive: true })
  writeFileSync(join(REPO_ROOT, 'scripts/.gate-bundles/accepted-contrast.mjs'), code)
  await import('../.gate-bundles/accepted-contrast.mjs')
  const markup = globalThis.__acceptedMarkup
  assert.deepEqual(Object.keys(markup).sort(), elements.map(({ id }) => id).sort(), 'accepted-contrast.json 加了一種,這裡也要畫一個出來')
  for (const { id, selector } of elements) {
    const chain = chainAround(markup[id], 'Accepted text')
    assert.ok(chain, `${id}:畫不出那段字(儀器失效):${markup[id].slice(0, 300)}`)
    assert.ok(chainMatches(chain, selector), `${id}:字在 <${chain[0].tag} class="${chain[0].attrs.class ?? ''}"> 裡,名單的「${selector}」對不到這一層`)
  }
  // 對照組:字多包一層就要對不到;同色的產品文字也不可以對到
  const label = elements.find(({ id }) => id === 'sidebar-group-label').selector
  assert.equal(chainMatches(chainAround('<div data-sidebar="group-label" class="text-fg-muted"><span><b>x</b></span></div>', 'x'), label), false)
  for (const { selector } of elements) assert.equal(chainMatches(chainAround('<div role="dialog"><span class="text-fg-muted">x</span></div>', 'x'), selector), false)
}

// 截字與撐破:每條規則引的句子在規格裡找得到;併進欠債清單的代號與計數;少量一種寬度、不認得的規則都是沒量到
const TEXT_FIT = { measure: measureTextFit, describe: describeTextFit, rules: TEXT_FIT_RULES }
async function runTextFitDecisionTable() {
  for (const { text, spec } of Object.values(TEXT_FIT_RULES)) {
    assert.ok(readFileSync(new URL(`../../${spec}`, import.meta.url), 'utf8').includes(text), `${spec} 沒有「${text}」`)
  }
  const place = (cell, id = 'text-cut') => ({ id, cell })
  const row = (cell, more) => ({ ...place(cell), tag: 'p', cls: 'truncate', text: 'Quarterly rebate settlement', shown: 80, full: 200, ownerTag: 'p', ownerCls: 'truncate', ...more })
  const at = (width, { rows = [], readable = [], clips = rows.map(({ id, cell }) => place(cell, id)) } = {}) => ({ viewport: { width, height: 800 }, rows, readable, clips })
  const judge = (wide, narrow = wide) => textFitAxeViolations({ textFit: TEXT_FIT, measurements: [at(1440, wide), at(1024, narrow)] })
  const ids = (...args) => judge(...args).violations.map(({ id }) => id)
  const [title] = ids({ rows: [row('title')] })
  assert.match(title, /^ui-geometry-text-cut--[0-9a-f]{8}$/)
  assert.deepEqual(ids({ rows: [row('title'), row('title', { cls: 'truncate font-bold' })] }, { rows: [row('title')] }), [title], '同一格:兩種寬度、好幾列、已讀未讀都是同一個代號')
  assert.equal(new Set(ids({ rows: [row('title'), row('note'), row('title', { id: 'text-spill' })] })).size, 3, '別的格子、別條規則各有各的代號')
  const { nodes } = judge({ rows: Array.from({ length: 40 }, (_, i) => row('title', { text: `Settlement ${i}` })) }, { rows: [row('title')] }).violations[0]
  assert.equal(nodes.length, 1)
  assert.match(nodes[0].failureSummary, /寬 1440px 40 處、寬 1024px 1 處.*「Settlement 0」/)
  // 沒切、換寬一點的字型仍會切 = fits;在任一寬度切過、或滑過看得到全文 = 不算
  assert.deepEqual(judge({ clips: [place('title')] }).fits, [title])
  assert.deepEqual(judge({ clips: [place('title')] }, { rows: [row('title')] }).fits, [])
  assert.deepEqual(judge({ clips: [place('title')] }, { readable: [place('title')], clips: [place('title')] }).fits, [])
  assert.throws(() => judge({ rows: [row(undefined)] }), /哪一格/)
  assert.throws(() => judge({ rows: [row('title', { id: 'text-other' })] }), /不認得的規則/)
  for (const measurements of [undefined, [], [at(1440)], [at(1440), at(1440)], [at(1440), at(1024, { rows: null, clips: [] })], [at(1440), { ...at(1024), readable: undefined }], [at(1440), { ...at(1024), clips: undefined }]]) {
    assert.throws(() => textFitAxeViolations({ textFit: TEXT_FIT, measurements }), /沒有量到完整寬度/)
  }

  // 經 runConsumerA11yAudit:登記的是一格一條,不是總數
  const root = realpathSync(repoScratchDir('consumer-a11y-text-'))
  try {
    const appsDir = join(root, 'apps')
    mkdirSync(join(appsDir, 'web', 'dist'), { recursive: true })
    mkdirSync(join(root, 'governance'))
    writeFileSync(join(appsDir, 'web', 'index.html'), SOURCE_ENTRY)
    writeFileSync(join(appsDir, 'web', 'dist', 'index.html'), VALID_PAGE)
    const list = () => JSON.parse(readFileSync(join(root, 'governance', 'a11y-debt-baseline.json'), 'utf8')).entries.map(({ ruleId, nodes }) => [ruleId, nodes])
    const audit = async (view, debt = { mode: 'gate' }) => {
      const logger = captureLogger()
      const status = await runConsumerA11yAudit({
        appsDir, logger, debt, browserFound: () => true, startServer: async () => ({ origin: 'http://127.0.0.1:9', stop: async () => {} }),
        loadUiGeometry: async () => ({ ...UI_GEOMETRY, textFit: TEXT_FIT }),
        auditUrl: async () => ({ ...auditResult([]), textFit: UI_GEOMETRY_VIEWPORTS.map(({ width }) => at(width, view)) }),
      })
      return { status, text: logger.text() }
    }
    const [, note, badge] = ids({ rows: [row('title'), row('note'), row('badge')] })
    const both = { rows: [row('title'), row('note')] }
    assert.equal((await audit(both)).status, 1, '沒登記 → 紅')
    assert.equal((await audit(both, { mode: 'record', by: 'fixture', reason: '訊息清單的標題與內文,負責人決定先不動' })).status, 0)
    assert.deepEqual(list(), [[title, 1], [note, 1]].sort(), '一格一條')
    // 同一格多切幾列(資料變多、字型變寬)→ 仍綠
    assert.equal((await audit({ rows: Array(40).fill([row('title'), row('note')]).flat() })).status, 0)
    // 字型變窄,內文那一格放得下 → 綠、印出來、--prune 也不刪
    const narrow = await audit({ rows: [row('title')], clips: [place('title'), place('note')] })
    assert.equal(narrow.status, 0, narrow.text)
    assert.match(narrow.text, new RegExp(`fit with this machine's fonts[^]*web › ${note}`))
    assert.equal((await audit({ rows: [row('title')], clips: [place('title'), place('note')] }, { mode: 'prune' })).status, 0)
    assert.equal(list().length, 2)
    // 別處新冒出一格 → 紅;就算同時少了一格、總數沒變,也紅
    for (const rows of [[row('title'), row('note'), row('badge')], [row('title'), row('badge')]]) {
      const fresh = await audit({ rows })
      assert.equal(fresh.status, 1, fresh.text)
      assert.match(fresh.text, new RegExp(`web › ${badge}:1 node\\(s\\), not recorded`))
    }
    // 內文修好了(改成換行 = 不再是會切的格子;或滑過看得到全文)→ 舊登記要刪才會綠
    for (const fixed of [{ rows: [row('title')] }, { rows: [row('title')], readable: [place('note')], clips: [place('title'), place('note')] }]) {
      const stale = await audit(fixed)
      assert.equal(stale.status, 1, stale.text)
      assert.match(stale.text, new RegExp(`no longer cut text[^]*web › ${note}`))
    }
    assert.equal((await audit({ rows: [row('title')] }, { mode: 'prune' })).status, 0)
    assert.deepEqual(list(), [[title, 1]])
    assert.equal((await audit({ rows: [row('title')] })).status, 0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
  console.log('✅ consumer text debt list:one entry per place — more rows / wider font green, narrower font kept, a new place red, a fixed place red until --prune')
}

/** 每個樣本一頁;expected = 應該抓到的規則,空 = 不出聲。截字的正反兩面都要真的移滑鼠,所以一定要瀏覽器。 */
async function runTextFitBrowserProbe() {
  const LONG = '2026 Q4 northern region dealer rebate settlement detail.xlsx'
  const URL_TEXT = 'https://track.example.com/shipments/2026/12/22/SO-20261222-0412-a8f0c1d2e3f4a5b6c7d8e9f0'
  const CUT = 'width:160px;overflow:hidden;white-space:nowrap'
  // 停 500ms 才開的提示(DS 提示的時序);say = 提示寫的字
  const hinted = (say, inside, style = CUT) => `<p style="${style}" onpointerenter="this.t=setTimeout(()=>{const d=document.createElement('div');d.setAttribute('role','tooltip');d.textContent=this.dataset.say;document.body.append(d)},500)"
    onpointerleave="clearTimeout(this.t);document.querySelector('[role=tooltip]')?.remove()" data-state="closed" data-say="${say}">${inside}</p>`
  const BACKDROP = '<div style="position:fixed;inset:0;background:rgba(0,0,0,.4)"></div>'
  const ORDER_NO = 'INV2026Q3REBATE000184729183TW'
  const WIDE_TIME = '09:00 to 11:00, Room 301'
  // 行事曆的事件:一行高,時間放不下就換到看不見的下一行
  const timeOf = (time) => `<div style="width:120px;height:20px;overflow:hidden;display:flex;flex-wrap:wrap"><span class="title" style="white-space:nowrap">Sync</span><span class="time" style="white-space:nowrap">${time}</span></div>`
  // 行事曆 1 小時以上的事件(calendar-event-piece.tsx):時間自己一列,前面那個零寬的 ::before 佔住第一行,放不下才換得到看不見的第二行
  const timeRow = ({ title = 'Sync', before = 'height:100%', inside = '', row = 'height:20px;overflow:hidden', card = '' } = {}) => `<style>.row::before{content:'';${before}}</style>
    <div style="width:120px;overflow:hidden;${card}"><p style="margin:0">${title}</p><div class="row" style="display:flex;flex-wrap:wrap;${row}">${inside}<div style="height:20px;white-space:nowrap">${WIDE_TIME}</div></div></div>`
  // 一行高的卡片:第二行不是換行換下去的,整行被固定高度裁光
  const shortCard = `<div style="width:160px;height:20px;overflow:hidden"><p style="margin:0">Order</p><p style="margin:0;white-space:nowrap">${LONG}</p></div>`
  const samples = [
    ['硬切、沒有省略號', `<p style="${CUT}">${LONG}</p>`, 'text-cut'],
    ['有省略號、滑過沒有全文', `<p style="${CUT};text-overflow:ellipsis">${LONG}</p>`, 'text-cut'],
    ['一行的 line-clamp', `<p style="width:160px;overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:1">${LONG}</p>`, 'text-cut'],
    ['外層切掉不換行的子層', `<div style="width:160px;overflow:hidden"><p style="white-space:nowrap">${LONG}</p></div>`, 'text-cut'],
    ['掛了提示卻打不開(只有 data-state)', `<p data-state="closed" style="${CUT}">${LONG}</p>`, 'text-cut'],
    ['提示寫的不是被切掉的字', hinted('Open file', LONG), 'text-cut'],
    ['提示寫了全文', hinted(LONG, LONG), null],
    ['提示只寫被切掉的那一段', hinted('Quarterly rebate settlement', '<span>10:00 </span><span>Quarterly rebate settlement</span>'), null],
    ['原生 title 帶全文', `<p title="${LONG}" style="${CUT}">${LONG}</p>`, null],
    ['放得下', `<p style="width:600px;overflow:hidden;white-space:nowrap">${LONG}</p>`, null],
    ['兩行的 line-clamp', `<p style="width:160px;overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2">${LONG}</p>`, null],
    ['捲得到', `<div style="width:160px;overflow:auto"><p style="white-space:nowrap">${LONG}</p></div>`, null],
    ['讀屏專用', `<p style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap">${LONG}</p>`, null],
    ['aria-hidden 裡', `<div aria-hidden="true"><p style="${CUT}">${LONG}</p></div>`, null],
    ['inert 裡', `<div inert><p style="${CUT}">${LONG}</p></div>`, null],
    ['收起來的標籤(透明)', `<div style="opacity:0"><p style="${CUT}">${LONG}</p></div>`, null],
    ['輪播露出一半的下一張', `<div style="width:200px;overflow:hidden"><div style="display:flex;transform:translateX(0)"><p style="flex:0 0 150px">First slide</p><p style="flex:0 0 150px">Second slide caption</p></div></div>`, null],
    ['可編輯的內容', `<div contenteditable="true" style="${CUT}">${LONG}</div>`, null],
    ['長網址畫出卡片', `<div style="width:240px;border:1px solid #999;padding:8px"><p>${URL_TEXT}</p></div>`, 'text-spill'],
    ['長網址把 flex 子項撐得比卡片寬', `<div style="width:240px;border:1px solid #999;display:flex"><span>Link</span><p>${URL_TEXT}</p></div>`, 'text-spill'],
    ['按鈕底色比字窄', '<div style="background:#06c;color:#fff;width:60px;white-space:nowrap">Export settlement</div>', 'text-spill'],
    ['畫出頁面右緣', `<p style="width:200px;margin-left:calc(100vw - 260px)">${URL_TEXT}</p>`, 'text-spill'],
    ['長網址會斷行', `<div style="width:240px;border:1px solid #999;padding:8px"><p style="word-break:break-all">${URL_TEXT}</p></div>`, null],
    ['跨出格子的長條,字在長條裡', '<div style="width:80px;border:1px solid #999"><div style="width:240px;background:#fc9;white-space:nowrap">New hire training week</div></div>', null],
    ['絕對定位的角標', '<div style="position:relative;width:40px;border:1px solid #999">A<span style="position:absolute;left:30px;white-space:nowrap">99 unread</span></div>', null],
    ['被對話框的整片遮罩蓋住(背景沒標 aria-hidden)', `<p style="${CUT}">${LONG}</p><p style="${CUT}">${LONG}</p>${BACKDROP}`, null],
    ['遮罩底下、要捲才看得到的那一列', `<div style="height:3000px"></div><p style="${CUT}">${LONG}</p>${BACKDROP}`, null],
    ['一捲就換掉列的長清單,每列都有提示', `<div style="height:60px;overflow:auto" onscroll="this.replaceChildren(...[...this.children].map((row) => row.cloneNode(true)))">${hinted(LONG, LONG).repeat(12)}</div>`, null],
    ['遮罩底下撐破卡片的長網址', `<div style="width:240px;border:1px solid #999;padding:8px"><p>${URL_TEXT}</p></div>${BACKDROP}`, null],
    ['遮罩上面的對話框裡(長相跟背景那段相同)', `<p style="${CUT}">${LONG}</p>${BACKDROP}<div style="position:fixed;left:200px;top:200px;background:#fff"><p style="${CUT}">${LONG}</p></div>`, 'text-cut'],
    ['卡片上鋪了透明連結,提示被擋住', `<div style="position:relative;width:200px">${hinted(LONG, LONG)}<a href="#order" style="position:absolute;inset:0" aria-label="Open"></a></div>`, 'text-cut'],
    ['固定定位但只蓋住一小塊,提示被擋住', `${hinted(LONG, LONG)}<div style="position:fixed;left:0;top:0;width:300px;height:80px"></div>`, 'text-cut'],
    ['滿版的固定層不攔滑鼠', `<p style="${CUT}">${LONG}</p><div style="position:fixed;inset:0;pointer-events:none"></div>`, 'text-cut'],
    ['畫面外的抽屜', `<div style="position:fixed;left:100vw;width:240px;border:1px solid #999">${LONG}</div>`, null],
    ['放不下就換到看不見的下一行、整個沒畫出來的時間', timeOf(WIDE_TIME), null],
    ['同上,時間是行內的一塊', `<div style="width:120px;height:20px;overflow:hidden">Sync <span style="display:inline-block;white-space:nowrap">${WIDE_TIME}</span></div>`, null],
    ['同上,時間跟標題是同一段字', `<div style="width:120px;height:20px;overflow:hidden">Sync <span style="white-space:nowrap">${WIDE_TIME}</span></div>`, null],
    ['換到下一行,還露出上半截', timeOf(WIDE_TIME).replace('height:20px', 'height:30px'), 'text-cut'],
    ['換到下一行,往下捲就看得到', `<div style="height:20px;overflow:hidden"><div style="height:20px;overflow-y:auto"><div style="width:160px;display:flex;flex-wrap:wrap"><span>Order</span><p style="margin:0;${CUT}">${LONG}</p></div></div></div>`, 'text-cut'],
    ['換到看不見的下一行,同一列一個字都看不到', timeOf(WIDE_TIME).replace('Sync</span>', '</span>').replace('class="title" style="', 'class="title" style="width:120px;height:20px;'), 'text-cut'],
    ['時間自己一列,零寬的 ::before 佔住第一行,放不下就換到看不見的第二行', timeRow(), null],
    ['同上,露出上半截', timeRow({ before: 'height:20px', row: 'height:30px;overflow:hidden' }), 'text-cut'],
    ['時間自己一列,前面沒有 ::before:再寬也留在第一行', timeRow({ before: 'content:none' }), 'text-cut'],
    ['時間自己一列,佔住第一行的 ::before 是看得到的圓點', timeRow({ before: 'height:100%;width:8px;background:#06c' }), 'text-cut'],
    ['時間自己一列,佔住第一行的是圖示', timeRow({ inside: '<svg width="16" height="16"><rect width="16" height="16"/></svg>' }), 'text-cut'],
    ['時間自己一列,整列是被外面的固定高度裁光的', timeRow({ before: 'height:20px', row: '', card: 'height:20px' }), 'text-cut'],
    ['時間自己一列,換到看不見的第二行,整張卡片一個字都看不到', timeRow({ title: '', card: 'height:90px' }), 'text-cut'],
    ['固定高度把整行裁光,不是換行', shortCard, 'text-cut'],
    ['同上,卡片是 flex 直排', shortCard.replace('height:20px', 'height:20px;display:flex;flex-direction:column'), 'text-cut'],
    ['同上,外面還有一排會換行、看得到字的', `<div style="display:flex;flex-wrap:wrap"><p>Filters</p>${shortCard}</div>`, 'text-cut'],
    ['多行的程式碼只留一行高', `<pre style="margin:0;width:160px;height:20px;overflow:hidden">order\n${LONG}</pre>`, 'text-cut'],
  ]
  const browser = capBrowserClose(await launchAgainIfClosedAtStart(() => launchProvisionedChromium(chromium, auditBrowserLaunchOptions(null))))
  try {
    const page = await browser.newPage({ viewport: { width: 1024, height: 768 } })
    for (const [name, body, expected] of samples) {
      await page.setContent(`<!doctype html><html lang="en"><body style="margin:16px;font:14px/20px sans-serif">${body}</body></html>`)
      const { rows, clips } = await measureTextFit(page)
      assert.deepEqual(rows.map((row) => row.id), expected ? [expected] : [], `${name}:${rows.map(describeTextFit).join(' / ')}`)
      if (expected) assert.match(describeTextFit(rows[0]), /[0-9]+px/)
      if (expected) assert.ok(clips.some(({ id, cell }) => id === expected && cell === rows[0].cell), `${name}:會切的格子要列在 clips,否則換窄一點的字型會被當成修好了`)
    }
    await page.setContent(`<!doctype html><html lang="en"><body style="margin:16px;font:14px/20px sans-serif">${shortCard}</body></html>`)
    assert.match(describeTextFit((await measureTextFit(page)).rows[0]), /只看得到 0px/, '整行裁光的,不能說還看得到幾 px')
    // 長相相同的只滑一個當代表,數量照算;長相不同的各滑各的
    await page.setContent(`<!doctype html><html lang="en"><body>${`<p class="row" style="${CUT}">${LONG}</p>`.repeat(12)}${hinted(LONG, LONG)}</body></html>`)
    const started = Date.now()
    assert.equal((await measureTextFit(page)).rows.length, 12)
    assert.ok(Date.now() - started < 6_000, '12 列長相相同,只該滑一次')
    // 哪一格。spacing = 字距,代替換一套較寬的字型
    const measured = async (body, spacing = 0) => {
      await page.setContent(`<!doctype html><html lang="en"><body style="margin:16px;font:14px/20px sans-serif;letter-spacing:${spacing}px">${body}</body></html>`)
      const { rows, readable, clips } = await measureTextFit(page)
      const cells = (list) => [...new Set(list.filter(({ id }) => id === 'text-cut').map(({ cell }) => cell))]
      return { count: rows.length, cut: cells(rows), readable: cells(readable), clips: cells(clips) }
    }
    const SHORT = 'Rebate settlement'
    const list = (texts, tag = 'ul') => `<${tag}>${texts.map((text, i) => `<li class="row"><p class="${i % 2 ? 'unread' : 'read'}" style="${CUT}">${text}</p></li>`).join('')}</${tag}>`
    // 字變寬多切兩列、已讀未讀兩種粗細:同一格。放得下時那一格仍在 clips,代號相同
    const [none, some, all] = [await measured(list([SHORT, SHORT, SHORT])), await measured(list([LONG, SHORT, SHORT])), await measured(list([LONG, SHORT, SHORT]), 12)]
    assert.deepEqual([none.count, some.count, all.count], [0, 1, 3])
    assert.equal(all.cut.length, 1)
    assert.deepEqual([none.clips, some.cut], [all.cut, all.cut])
    // 時間寫得下、寫不下(整個沒畫)看到的是同一組格子:換字型不會變成「修好了」
    assert.deepEqual((await measured(timeOf('09:00'))).clips, (await measured(timeOf(WIDE_TIME))).clips)
    // 直接並排的一列列也是同一格;同一列的標題與說明(長相不同)是兩格
    const links = (texts) => `<nav>${texts.map((text) => `<p class="link" style="${CUT}">${text}</p>`).join('')}</nav>`
    assert.deepEqual((await measured(links([SHORT, LONG, SHORT]))).cut, (await measured(links([LONG, SHORT, LONG]))).cut)
    assert.equal((await measured(`<div><p class="title" style="${CUT}">${LONG}</p><p class="note" style="${CUT}">${LONG}</p></div>`)).cut.length, 2)
    // 一張卡片三行「標題、期限、期限」:兩行期限是同一格,標題不跟它們混在一起 —— 登記了期限,標題新冒出的切字仍要紅
    const card = (...texts) => `<div>${texts.map((text, i) => `<p class="${i ? 'due' : 'title'}" style="${CUT}">${text}</p>`).join('')}</div>`
    const [titleCut, dueCut] = [(await measured(card(LONG, SHORT, SHORT))).cut, (await measured(card(SHORT, LONG, LONG))).cut]
    assert.deepEqual([titleCut.length, dueCut.length, titleCut[0] === dueCut[0]], [1, 1, false])
    // 同一頁兩份寫法相同的清單是同一格(同一個修法)
    assert.deepEqual((await measured(list([LONG]) + list([SHORT, LONG]))).cut, all.cut)
    // 別的區塊:外層的標籤或 role 不同就是另一格;外層的 class 不同也是
    assert.equal((await measured(list([LONG]) + list([LONG], 'ol'))).cut.length, 2)
    assert.equal((await measured(`<div role="tree">${list([LONG])}</div><div role="menu">${list([LONG])}</div>`)).cut.length, 2)
    assert.equal((await measured(['a', 'b'].map((name) => `<div class="${name}"><p style="${CUT}">${LONG}</p></div>`).join(''))).cut.length, 2)
    // 表格一欄一格:認欄的代號,換欄序、前面加欄都不變;沒有代號的原生表格認第幾欄
    const table = (columns) => `<div role="row">${columns.map((column) => `<div role="cell" data-column-id="${column}"><p style="${CUT}">${LONG}</p></div>`).join('')}</div>`.repeat(3)
    const twoColumns = (await measured(table(['title', 'note']))).cut
    assert.equal(twoColumns.length, 2)
    assert.deepEqual((await measured(table(['owner', 'note', 'title']))).cut.filter((cell) => twoColumns.includes(cell)).length, 2)
    assert.equal((await measured(`<table><tr>${`<td><p style="${CUT}">${LONG}</p></td>`.repeat(2)}</tr></table>`)).cut.length, 2)
    // 修好:改成換行,或拿掉切字的框(外面還有一個大框)→ 不再是會切的那一格;加了提示 → 算看得到全文
    assert.deepEqual((await measured(`<ul><li class="row"><p style="width:160px;overflow:hidden">${LONG}</p></li></ul>`)).clips, [])
    const unclipped = await measured(`<ul style="overflow:hidden"><li class="row"><p style="white-space:nowrap">${LONG}</p></li></ul>`)
    assert.deepEqual([unclipped.cut, unclipped.clips.length, unclipped.clips.includes(all.cut[0])], [[], 1, false])
    const fixed = await measured(`<ul><li class="row">${hinted(LONG, LONG)}</li></ul>`)
    assert.deepEqual([fixed.cut, fixed.readable], [[], all.cut])
    // 會換行、但斷不開的長編號:寬字型放不下、窄字型放得下,是同一格。樣式斷得開了、編號拿掉了、格子加寬到換字型也放得下 → 不再是會切的那一格
    const orderNo = (text, style = '') => `<div style="width:280px;overflow:hidden"><p style="${style}">${text}</p></div>`
    const [narrow, wide] = [await measured(orderNo(ORDER_NO)), await measured(orderNo(ORDER_NO), 3)]
    assert.deepEqual([narrow.cut, wide.cut.length, narrow.clips], [[], 1, wide.cut])
    for (const mended of [orderNo(ORDER_NO, 'overflow-wrap:anywhere'), orderNo('Settled in March'), orderNo(ORDER_NO).replace('280px', '600px')]) assert.deepEqual((await measured(mended)).clips, [])
    assert.notDeepEqual((await measured(orderNo(ORDER_NO, 'white-space:nowrap'))).clips, wide.cut, '改成會換行 = 換了一種寫法,原本那一格要刪')
    assert.equal((await measured(`<div style="width:160px;overflow:hidden"><p style="width:240px">Rebate</p></div>`)).clips.length, 1, '那一塊自己比框寬,字一長就會被切')
  } finally {
    await browser.close()
  }
  console.log(`✅ consumer text fit:${samples.length} samples both ways (cut / spill / readable on hover) + one hover per look + one cell per place whatever the text width, row state or column order`)
}

async function runMetaTest() {
  runAcceptedContrastCitation()
  await runTextFitDecisionTable()
  const fixtureRoot = repoScratchDir('consumer-a11y-meta-')
  const appsDir = join(fixtureRoot, 'apps')
  const pagePath = join(appsDir, 'workspace', 'dist', 'index.html')

  try {
    mkdirSync(join(appsDir, 'workspace', 'dist'), { recursive: true })
    writeFileSync(join(appsDir, 'workspace', 'index.html'), SOURCE_ENTRY)
    writeFileSync(pagePath, VALID_PAGE)
    // 真實 consumer 的形狀:旁邊有一個只有程式庫的 app —— 下面真起瀏覽器的基準 / 突變 / 還原三趟都帶著它跑
    writeLibraryOnlyApp(appsDir, 'agent')

    await runNonWebAppDiscoveryProbe(fixtureRoot)

    const quietLogger = { log() {}, error() {} }
    const startupFailure = await runConsumerA11yAudit({
      appsDir,
      logger: quietLogger,
      startServer: async () => { throw new Error('fixture startup failure') },
      auditUrl: async () => auditResult([]),
    })
    assert.equal(startupFailure, 1, 'server startup failure must block instead of auditing another process')

    let stopped = false
    const auditFailure = await runConsumerA11yAudit({
      appsDir,
      logger: quietLogger,
      startServer: async () => ({
        origin: 'http://127.0.0.1:49151',
        async stop() {
          await new Promise(resolve => setTimeout(resolve, 10))
          stopped = true
        },
      }),
      auditUrl: async () => { throw new Error('fixture transport failure') },
    })
    assert.equal(auditFailure, 1, 'audit transport failure must block')
    assert.equal(stopped, true, 'owned server shutdown must be awaited after audit failure')

    for (const [label, malformedAxeResult] of [
      ['missing violations array', { devWarnings: [] }],
      ['malformed violation nodes', auditResult([{ id: 'color-contrast', description: 'fixture violation', nodes: 'not-an-array' }])],
      ['malformed node shape', auditResult([{ id: 'color-contrast', description: 'fixture violation', nodes: [{}] }])],
      ['bare violations array (no dev-warning report)', []],
      ['dev warnings not measured (collector missing)', auditResult([], null)],
      ['malformed dev-warning record', auditResult([], [{ code: 'datatable/middle-row-height-varies' }])],
      ['UI geometry not measured (geometry missing)', { violations: [], devWarnings: [], browserVersion: '150.0.7871.0' }],
      ['entry widths repeated', auditResult([], [], [geometryAt()[0], geometryAt()[0]])],
      ['entry width missing axe', auditResult([], [], geometryAt().map((m) => ({ ...m, axe: undefined })))],
      ['UI geometry instrument blind (rounded elements, no elevation reference)', auditResult([], [], UI_GEOMETRY_VIEWPORTS.map((viewport) => ({ viewport, axe: [], result: { ...geometryResult(), refs: [], radius: [{ tag: 'div', role: null, cls: 'rounded-md', corners: ['4px', '4px', '4px', '4px'], w: 120, h: 32, surface: false, tooltip: false, clip: false, inherit: false }] } })))],
    ]) {
      let malformedStopped = false
      const malformedStatus = await runConsumerA11yAudit({
        appsDir,
        logger: quietLogger,
        startServer: async () => ({
          origin: 'http://127.0.0.1:49152',
          async stop() {
            await new Promise(resolve => setTimeout(resolve, 5))
            malformedStopped = true
          },
        }),
        auditUrl: async () => malformedAxeResult,
      })
      assert.equal(malformedStatus, 1, `${label} must fail closed instead of being interpreted as zero violations`)
      assert.equal(malformedStopped, true, `${label} path must await owned server shutdown`)
    }

    const firstDist = join(fixtureRoot, 'first-dist')
    const secondDist = join(fixtureRoot, 'second-dist')
    mkdirSync(firstDist)
    mkdirSync(secondDist)
    writeFileSync(join(firstDist, 'index.html'), '<!doctype html><title>first-owned-server</title>')
    writeFileSync(join(secondDist, 'index.html'), '<!doctype html><title>second-owned-server</title>')
    const [firstServer, secondServer] = await Promise.all([
      startStaticServer({ distPath: firstDist }),
      startStaticServer({ distPath: secondDist }),
    ])
    try {
      assert.match(firstServer.origin, /^http:\/\/127\.0\.0\.1:\d+$/)
      assert.match(secondServer.origin, /^http:\/\/127\.0\.0\.1:\d+$/)
      assert.notEqual(firstServer.origin, secondServer.origin, 'concurrent audits must own distinct ephemeral ports')
      assert.match(await (await fetch(firstServer.origin)).text(), /first-owned-server/)
      assert.match(await (await fetch(secondServer.origin)).text(), /second-owned-server/)
    } finally {
      await Promise.all([firstServer.stop(), secondServer.stop()])
    }

    const original = readFileSync(pagePath)
    rmSync(pagePath)
    try {
      assert.equal(
        await runConsumerA11yAudit({ appsDir, logger: quietLogger, auditUrl: async () => auditResult([]) }),
        1,
        'an empty/missing dist index must block before a directory listing can be audited',
      )
    } finally {
      writeFileSync(pagePath, original)
    }

    const baseline = runFixture(appsDir)
    assert.ifError(baseline.error)
    assert.equal(
      baseline.status,
      0,
      `valid closed fixture must pass\nstdout:\n${baseline.stdout}\nstderr:\n${baseline.stderr}`,
    )
    assert.match(baseline.stdout, /Apps to audit: workspace\n/, `only the web app is audited\n${baseline.stdout}`)
    assert.match(baseline.stdout, /Skipped \(not web apps[^\n]*: agent/, `the library-only app is listed as skipped\n${baseline.stdout}`)

    const originalPage = readFileSync(pagePath)
    try {
      writeFileSync(pagePath, BUTTON_NAME_VIOLATION)
      const mutated = runFixture(appsDir)
      assert.ifError(mutated.error)
      assert.equal(mutated.status, 1, 'a real unnamed-button WCAG violation must exit nonzero')
      assert.match(
        `${mutated.stdout}\n${mutated.stderr}`,
        /button-name/,
        'the failure must come from the real axe button-name rule',
      )
      assert.doesNotMatch(
        `${mutated.stdout}\n${mutated.stderr}`,
        /INSTRUMENT-FAIL/,
        'a measured WCAG violation is a product verdict, not an instrument failure',
      )
    } finally {
      writeFileSync(pagePath, originalPage)
    }

    assert.deepEqual(readFileSync(pagePath), originalPage, 'fixture bytes must be restored before the final probe')
    const restored = runFixture(appsDir)
    assert.ifError(restored.error)
    assert.equal(
      restored.status,
      0,
      `restored fixture must pass\nstdout:\n${restored.stdout}\nstderr:\n${restored.stderr}`,
    )

    // ── DS 開發提醒(BL-429)真瀏覽器兩面:開發模式建置的頁面記一則代價類提醒 → 沒認領紅 → 認領綠且照印 → 拿掉認領紅 ──
    // 正式建置(dist)放乾淨的頁、開發模式建置(dist-dev)放會記提醒的頁:讀到提醒 = 讀的是開發模式建置
    const devRoot = join(fixtureRoot, 'dev-warning')
    const devAppsDir = join(devRoot, 'apps')
    mkdirSync(join(devAppsDir, 'approvals', 'dist'), { recursive: true })
    mkdirSync(join(devAppsDir, 'approvals', 'dist-dev'), { recursive: true })
    writeFileSync(join(devAppsDir, 'approvals', 'index.html'), SOURCE_ENTRY)
    writeFileSync(join(devAppsDir, 'approvals', 'dist', 'index.html'), VALID_PAGE)
    writeFileSync(join(devAppsDir, 'approvals', 'dist-dev', 'index.html'), DEV_WARNING_PAGE)
    const devClaims = join(devRoot, DS_DEV_WARNING_CLAIMS_PATH)
    mkdirSync(join(devRoot, 'governance'), { recursive: true })
    const devUnclaimed = runFixture(devAppsDir)
    assert.ifError(devUnclaimed.error)
    assert.equal(devUnclaimed.status, 1, `a collected, unclaimed tradeoff warning must block\n${devUnclaimed.stdout}\n${devUnclaimed.stderr}`)
    assert.match(`${devUnclaimed.stdout}\n${devUnclaimed.stderr}`, /approvals › datatable\/middle-row-height-varies \| Approvals:選擇的代價,沒有認領/)
    writeFileSync(devClaims, 'datatable/middle-row-height-varies | Approvals | 擁有者決定置中\n')
    const devClaimed = runFixture(devAppsDir)
    assert.equal(devClaimed.status, 0, `a claimed tradeoff warning must pass\n${devClaimed.stdout}\n${devClaimed.stderr}`)
    assert.match(devClaimed.stdout, /DS dev warning claimed — approvals › datatable\/middle-row-height-varies \| Approvals/)
    writeFileSync(devClaims, '')
    const devRemoved = runFixture(devAppsDir)
    assert.equal(devRemoved.status, 1, 'removing the claim must block again')
    // 反過來:只有正式建置的頁面記提醒、開發模式建置乾淨 → 0 則、綠(提醒只從開發模式建置讀,正式建置的頁面不算)
    writeFileSync(join(devAppsDir, 'approvals', 'dist', 'index.html'), DEV_WARNING_PAGE)
    writeFileSync(join(devAppsDir, 'approvals', 'dist-dev', 'index.html'), VALID_PAGE)
    const devOnlyInProduction = runFixture(devAppsDir)
    assert.equal(devOnlyInProduction.status, 0, `a warning recorded only by the production page must not count\n${devOnlyInProduction.stdout}\n${devOnlyInProduction.stderr}`)
    assert.match(devOnlyInProduction.stdout, /0 DS dev warnings/)

    // ── 空白 app / bundle 缺檔:必須是「儀器失效」的紅,絕不是「0 個違規 → 通過」(兩面對照)──
    const spaAppsDir = join(fixtureRoot, 'spa-apps')
    const spaDist = join(spaAppsDir, 'billing', 'dist')
    const spaBundle = join(spaDist, ...SPA_BUNDLE_PATH.split('/').filter(Boolean))
    mkdirSync(join(spaDist, 'assets'), { recursive: true })
    writeFileSync(join(spaAppsDir, 'billing', 'index.html'), SOURCE_ENTRY)
    writeFileSync(join(spaDist, 'index.html'), SPA_SHELL)
    writeFileSync(spaBundle, SPA_BUNDLE)

    const spaIntact = runFixture(spaAppsDir)
    assert.ifError(spaIntact.error)
    assert.equal(
      spaIntact.status,
      0,
      `a bundle-rendered app must pass once its root has content\nstdout:\n${spaIntact.stdout}\nstderr:\n${spaIntact.stderr}`,
    )
    assert.match(spaIntact.stdout, /All apps pass WCAG 2 A \+ AA/)

    const assertInstrumentFailure = (run, label, reason) => {
      const text = `${run.stdout}\n${run.stderr}`
      assert.ifError(run.error)
      assert.equal(run.status, 1, `${label} must exit nonzero\n${text}`)
      assert.match(text, /\bINSTRUMENT-FAIL\b/, `${label} must be reported as an instrument failure (not measured), not as a product verdict\n${text}`)
      assert.match(text, /billing/, `${label} must name the app that was not measured\n${text}`)
      assert.match(text, reason, `${label} must say why the page was not measured\n${text}`)
      assert.doesNotMatch(text, /All apps pass|0 WCAG violations/, `${label} must never be read as zero violations\n${text}`)
      assert.doesNotMatch(text, /have a11y issues/, `${label} must not accuse the product of a11y issues it was never measured for\n${text}`)
    }

    rmSync(spaBundle)
    try {
      assertInstrumentFailure(
        runFixture(spaAppsDir),
        'a missing bundle (dist/assets 404, empty #root)',
        new RegExp(`404 ${SPA_BUNDLE_PATH.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`),
      )
    } finally {
      writeFileSync(spaBundle, SPA_BUNDLE)
    }

    writeFileSync(spaBundle, SPA_BUNDLE_MOUNTS_NOTHING)
    try {
      assertInstrumentFailure(runFixture(spaAppsDir), 'a bundle that mounts nothing (blank app)', /empty document root/)
    } finally {
      writeFileSync(spaBundle, SPA_BUNDLE)
    }

    const spaRestored = runFixture(spaAppsDir)
    assert.ifError(spaRestored.error)
    assert.equal(
      spaRestored.status,
      0,
      `restored bundle-rendered app must pass\nstdout:\n${spaRestored.stdout}\nstderr:\n${spaRestored.stderr}`,
    )
  } finally {
    rmSync(fixtureRoot, { recursive: true, force: true })
  }

  console.log('✅ consumer a11y paired mutation: owned loopback server + build integrity + real axe violation fail closed + DS dev warning collected before page scripts (unclaimed red / claimed green / claim removed red) + blank app / missing bundle = INSTRUMENT-FAIL + non-web apps skipped by name / unbuilt web app stays red / skipped-only never passes')
}

// 真瀏覽器兩面:真的 auditUrlWithAxe + 已安裝 DS 的真量具 / 對照表(子行程,同 runMetaTest)。頁面帶 DS 同名 token(值與 DS md 相同),
// 頁首用 DS 的記號 data-slot="chrome-header";48px 綠 → 改 56px(h-14)紅並指名 → 還原綠
const GEOMETRY_PAGE = (headerHeight) => `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Roadmap — UI geometry fixture</title>
  <style>
    :root { --spacing: 4px; --chrome-header-height: 48px; --field-height-sm: 28px; --field-height-md: 32px; --field-height-lg: 36px; --layout-space-loose: 16px;
      --elevation-200: 0 1px 3px rgb(0 0 0 / 0.2); --elevation-200-hover: 0 2px 6px rgb(0 0 0 / 0.2); }
    body { margin: 0; font: 14px/20px sans-serif; color: #1f2328; background: #fff; }
    header { display: flex; align-items: center; padding: 0 16px; height: ${headerHeight}; border-bottom: 1px solid #d0d7de; box-sizing: border-box; }
    h1 { margin: 0; font-size: 16px; }
  </style>
</head>
<body><header data-slot="chrome-header"><h1>Q3 roadmap</h1></header><main><p>Billing migration ships in August.</p></main></body>
</html>
`

const SEARCH_STATE = { id: 'search', trigger: 'Search', role: 'dialog', name: 'Search' }
const MENU_DIALOG_STATE = {
  id: 'inspect', menuDialog: true, via: [{ trigger: 'More', role: 'menu', name: 'More' }],
  trigger: 'Inspect', role: 'dialog', name: 'Inspect', returnFocus: true,
}
const FORMAT_STATE = {
  id: 'format', role: 'toolbar', name: 'Format', trigger: 'Bold', next: 'Italic',
  via: [{ trigger: 'Tools', role: 'dialog', name: 'Tools' }, { trigger: 'Advanced', role: 'tabpanel', name: 'Advanced' }],
}

// 核對出貨入口。隔離測試的 node_modules 可能指向另一個工作樹，所以用相對路徑引入，再驗 package.json 的匯出就是同一個檔。
function geometryTargetsEntry() {
  const pkg = new URL('../../packages/design-system/package.json', import.meta.url)
  const path = JSON.parse(readFileSync(pkg, 'utf8')).exports['./tools/ui-geometry']
  assert.equal(path, './tools/ui-geometry/targets.mjs')
  assert.deepEqual(Object.keys(uiGeometryTargets), ['measureUiGeometryTargets'])
  assert.equal(typeof uiGeometryTargets.measureUiGeometryTargets, 'function')
  return uiGeometryTargets.measureUiGeometryTargets
}

// 只有完整自測才開瀏覽器。四個目標在同一個頁面量測，異常亦須移除量具。
async function checkGeometryTargets() {
  const measure = geometryTargetsEntry()
  const browser = capBrowserClose(await launchAgainIfClosedAtStart(() => launchProvisionedChromium(chromium, auditBrowserLaunchOptions())))
  try {
    const page = await browser.newPage({ offline: true })
    const fixture = GEOMETRY_PAGE('48px')
      .replace('</style>', 'button {height:28px} #row {height:32px} #bar {display:flex;gap:16px}</style>')
      .replace('</header>', '<button id="btn">Edit</button></header>')
      .replace('</main>', `<button data-sidebar="menu-button" data-sidebar-size="md" class="h-[var(--field-height-md)]" id="row">Inbox</button>
        <div id="bar"><div id="field">Search</div><button id="filter">Filter</button><button id="action">Add</button></div></main>`)
    const run = async (name) => {
      await page.setContent(fixture)
      const targets = await page.evaluateHandle((op) => {
        const q = s => document.querySelector(s)
        const scope = q('header'), btn = q('#btn'), row = q('#row'), bar = q('#bar')
        const after = [q('#filter'), q('#action')]
        const batch = {
          headers: [{ node: scope, scope }], controls: [{ node: btn, scope }],
          rows: [{ node: row, scope: row }], toolbars: [{ node: q('#field'), scope: bar, after }],
        }
        if (op === 'values') batch.controls[0].expected = 28
        if (op === 'missing') delete batch.rows
        if (op === 'missingScope') delete batch.controls[0].scope
        if (op === 'duplicate') batch.controls.push(batch.controls[0])
        if (op === 'scope') batch.headers[0].scope = document.body
        if (op === 'unrelated') batch.controls[0].scope = bar
        if (op === 'hidden') row.hidden = true
        if (op === 'detached') row.remove()
        if (op === 'omit') after.shift()
        if (op === 'repeat') after[1] = after[0]
        if (op === 'order') after.reverse()
        if (op === 'badToken') row.style.setProperty('--field-height-md', 'oops')
        if (op === 'ambiguous') row.classList.add('h-[var(--field-height-sm)]')
        if (op === 'host') scope.style.setProperty('--field-height-sm', '30px')
        if (op === 'local') btn.style.setProperty('--field-height-sm', '30px')
        if (op === 'wrong') {
          scope.style.height = '52px'
          btn.style.height = '32px'
          row.style.height = '36px'
          bar.style.gap = '8px'
        }
        return batch
      }, name)
      const before = await page.content()
      try { return await measure(page, targets) } finally {
        await targets.dispose()
        assert.equal(await page.content(), before, name)
      }
    }
    const bits = result => ['headers', 'controls', 'rows', 'toolbars'].map(k => result[k][0].ok)
    for (const mode of ['clean', 'local']) assert.deepEqual(bits(await run(mode)), [true, true, true, true])
    assert.deepEqual(bits(await run('wrong')), [false, false, false, false])
    assert.deepEqual(bits(await run('host')), [true, false, true, true])
    for (const mode of ['badToken', 'ambiguous']) {
      const r = await run(mode)
      assert.deepEqual(bits(r), [true, true, false, true])
      assert.ok(r.rows[0].invalid)
    }
    for (const mode of ['values', 'missing', 'missingScope', 'duplicate', 'scope', 'unrelated', 'hidden', 'detached', 'omit', 'repeat', 'order']) {
      await assert.rejects(run(mode), /DOM 對象|DOM 參照|重複|不可見|範圍錯誤|後續同層/, mode)
    }
    console.log('✅ consumer UI geometry targets: 17 DOM controls')
  } finally { await browser.close() }
}

async function runUiGeometryBrowserProbe() {
  await checkGeometryTargets()
  const fixtureRoot = repoScratchDir('consumer-geometry-browser-')
  const appsDir = join(fixtureRoot, 'apps')
  try {
    mkdirSync(join(appsDir, 'roadmap', 'dist'), { recursive: true })
    writeFileSync(join(appsDir, 'roadmap', 'index.html'), SOURCE_ENTRY)
    const write = (height) => writeFileSync(join(appsDir, 'roadmap', 'dist', 'index.html'), GEOMETRY_PAGE(height))
    write('var(--chrome-header-height)')
    const clean = runFixture(appsDir)
    assert.equal(clean.status, 0, `頁首 = token → 綠\nstdout:\n${clean.stdout}\nstderr:\n${clean.stderr}`)
    assert.match(clean.stdout, /chrome-header-height 1440px 1 \/ 1024px 1/, '量到頁首(不是 0 個 = 沒量到)')
    write('56px')
    const red = runFixture(appsDir)
    assert.equal(red.status, 1, `頁首 56px → 紅\nstdout:\n${red.stdout}\nstderr:\n${red.stderr}`)
    assert.match(`${red.stdout}${red.stderr}`, /roadmap › ui-geometry-chrome-header-height:2 node\(s\), not recorded/)
    assert.match(red.stdout, /量到 56px,應為 48px\(--chrome-header-height\)/)
    // 瀏覽器剛開就自己關掉:一次 → 再開一次,綠的照樣綠、違規照樣紅;兩次 → 紅,指名是量不到,不是這個 app 的錯
    for (const [height, times, status, said] of [
      ['56px', 1, 1, /量到 56px,應為 48px\(--chrome-header-height\)/],
      ['var(--chrome-header-height)', 1, 0, /再開一次/],
      ['var(--chrome-header-height)', 2, 1, /INSTRUMENT-FAIL:1 app\(s\) 量不到\(儀器失效,不是產品有問題/],
    ]) {
      write(height)
      const again = runFixture(appsDir, { [CLOSED_LAUNCHES_ENV]: `${times}`, [BROWSER_RELAUNCH_LOG_ENV]: join(fixtureRoot, 'relaunch.log') })
      const text = `${again.stdout}${again.stderr}`
      assert.equal(again.status, status, `剛開就關掉 ${times} 次,頁首 ${height}:\n${text}`)
      assert.match(text, said)
      assert.equal(text.split('再開一次(還沒開任何頁面').length - 1, 1, `只再開一次:\n${text}`)
    }
    write('var(--chrome-header-height)')
    const restored = runFixture(appsDir)
    assert.equal(restored.status, 0, `還原 → 綠\nstdout:\n${restored.stdout}\nstderr:\n${restored.stderr}`)
    // BL-740:主內容區最上面用 <div> 手刻的頁首(沒有任何 DS 記號)也量 —— 48 綠 / 56 紅並指名;包一層頁面外框也認得;
    // 對照組:主內容區第一列是列表的一列(橫排帶底線、56px、沒有標題)→ 不量(0 個),不誤擋
    const writeDiv = (body) => writeFileSync(join(appsDir, 'roadmap', 'dist', 'index.html'), GEOMETRY_PAGE_MAIN(body))
    writeDiv(DIV_HEADER('var(--chrome-header-height)'))
    const divClean = runFixture(appsDir)
    assert.equal(divClean.status, 0, `<div> 頁首 = token → 綠\nstdout:\n${divClean.stdout}\nstderr:\n${divClean.stderr}`)
    assert.match(divClean.stdout, /chrome-header-height 1440px 1 \/ 1024px 1/, '量到 <div> 頁首(不是 0 個 = 沒量到)')
    assert.match(divClean.stdout, /chrome-header-control-height 1440px 1 \/ 1024px 1/)
    writeDiv(DIV_HEADER('56px', '32px'))
    const divRed = runFixture(appsDir)
    assert.equal(divRed.status, 1, `<div> 頁首 56px → 紅\nstdout:\n${divRed.stdout}\nstderr:\n${divRed.stderr}`)
    assert.match(`${divRed.stdout}${divRed.stderr}`, /roadmap › ui-geometry-chrome-header-height:2 node\(s\), not recorded/)
    assert.match(`${divRed.stdout}${divRed.stderr}`, /roadmap › ui-geometry-chrome-header-control-height:2 node\(s\), not recorded/)
    assert.match(divRed.stdout, /量到 32px,應為 28px\(--field-height-sm\)/)
    assert.match(divRed.stdout, /量到 56px,應為 48px\(--chrome-header-height\)/)
    writeDiv(`<div class="page">${DIV_HEADER('56px')}</div>`)
    const wrappedRed = runFixture(appsDir)
    assert.equal(wrappedRed.status, 1, `頁面外框裡的 <div> 頁首 56px → 紅\nstdout:\n${wrappedRed.stdout}\nstderr:\n${wrappedRed.stderr}`)
    assert.match(wrappedRed.stdout, /量到 56px,應為 48px\(--chrome-header-height\)/)
    writeDiv('<div class="bar"><span>Billing migration</span><span>August</span></div><div class="bar"><span>SSO rollout</span><span>September</span></div>')
    const listRow = runFixture(appsDir)
    assert.equal(listRow.status, 0, `列表第一列(沒有標題)→ 不量、綠\nstdout:\n${listRow.stdout}\nstderr:\n${listRow.stderr}`)
    assert.match(listRow.stdout, /chrome-header-height 1440px 0 \/ 1024px 0/, '列表的一列不算頁首(0 個)')
    // 開關、勾選框、單選圓點也是 <button role="…">,尺寸走自己的刻度:頁首裡、側欄列裡都不量,同一條頁首的按鈕與分段控制的每一項(role="radio",data-state=on/off)照量
    const marks = [['switch', 20], ['checkbox', 16], ['radio', 16]]
      .map(([role, px]) => `<button type="button" role="${role}" aria-checked="true" data-state="checked" aria-label="${role}" style="height:${px}px;width:${px}px;padding:0;background:#0969da"></button>`).join('')
    const marked = (share, segment) => `<div class="bar" style="height:var(--chrome-header-height)"><h1>Q3 roadmap</h1><div role="radiogroup" aria-label="View"><button type="button" role="radio" aria-checked="true" data-state="on" style="height:${segment}">List</button></div>${marks}<button type="button" style="height:${share}">Share</button></div>
      <div data-sidebar="menu-item"><button type="button" data-sidebar="menu-button" data-sidebar-size="md" style="height:32px">Alerts</button>${marks}</div>`
    const sm = 'var(--field-height-sm)'
    writeDiv(marked(sm, sm))
    const markedClean = runFixture(appsDir)
    assert.equal(markedClean.status, 0, `頁首與側欄列裡有 20px 開關、16px 勾選與單選 → 綠\n${markedClean.stdout}${markedClean.stderr}`)
    assert.match(markedClean.stdout, /chrome-header-control-height 1440px 2 \/ 1024px 2/, '只量按鈕與分段控制那一項')
    assert.match(markedClean.stdout, /sidebar-row-height 1440px 1 \/ 1024px 1/, '只量列鈕')
    writeDiv(marked('32px', '32px'))
    const markedRed = runFixture(appsDir)
    assert.equal(markedRed.status, 1, `按鈕與分段控制撐成 32 → 紅\n${markedRed.stdout}${markedRed.stderr}`)
    assert.match(`${markedRed.stdout}${markedRed.stderr}`, /roadmap › ui-geometry-chrome-header-control-height:4 node\(s\), not recorded/, '兩顆 × 兩個寬度,開關那三顆不算')
    // BL-734 / BL-739：入口看不見的對話框裡才有無名按鈕與套錯高度的 md 列。
    // 同一個對話框，A 家族原生關閉鈕與巢狀工具列適用不同間距。分頁版標頭一樣量。
    const gaps = (native, nested) => {
      const controls = '<div data-field-mode><input aria-label="Type here"></div><button type="button" data-dismiss>Close</button>'
      return `<div>
        <div data-slot="surface-header" style="display:flex; gap:${native}px">${controls}</div>
        <div data-slot="surface-header" style="display:flex; flex-direction:column">
          <div style="display:flex; gap:${native}px">${controls}</div><div>Tabs</div>
        </div>
        <div data-slot="surface-header" style="display:flex"><div style="display:flex; gap:${nested}px">${controls}</div></div>
      </div>`
    }
    const dialog = (height, label, headers = '', trigger = 'type="button"') => `
      <button ${trigger} aria-haspopup="dialog" onclick="document.getElementById('panel').hidden=false">Search</button>
      <div id="panel" hidden role="dialog" aria-label="Search">
        <button type="button" data-sidebar="menu-button" data-sidebar-size="md" style="height:${height}px">Tasks</button>
        <div data-sidebar="menu-item"><a href="#panel" data-sidebar-size="md" style="display:block;height:${height}px">Inbox</a></div>
        <div data-sidebar="menu-item"><button type="button" data-sidebar-size="md" style="height:${height}px">People</button></div>
        <div data-sidebar="menu-item"><a href="#panel" data-sidebar-size="lg" style="display:block;height:36px">Accounts</a></div>
        <button type="button">${label}</button>
        ${headers}
      </div>`
    // BL-739 / BL-740：同頁、同兩寬。未宣告維持舊列三檔與無語意頁首不猜，明列後用所在密度的 token。
    const layout = [{ id: 'legacy-title', layout: 'header' }, { id: 'legacy-row', layout: 'sidebar-row', size: 'md' }]
    const legacy = (title, row) => `
      <div class="bar" id="legacy-title" style="height:${title}">Inbox</div>
      <div data-density="custom" style="--field-height-md:34px">
        <button type="button" id="legacy-row" data-sidebar="menu-button" style="height:${row}">Tasks</button>
      </div>`
    writeDiv(dialog(36, '', gaps(4, 8)) + legacy('56px', '36px'))
    const entry = runFixture(appsDir)
    assert.equal(entry.status, 0, entry.stdout + entry.stderr)
    assert.match(entry.stdout, /只量入口頁/)
    assert.match(entry.stdout, /1 個浮層觸發器未列為第一步/)
    assert.match(entry.stdout, /chrome-header-height 1440px 0 \/ 1024px 0/)
    assert.match(entry.stdout, /sidebar-row-height-unmarked 1440px 1 \/ 1024px 1/)
    // 同一次兩寬量測。只有自己的、唯一的 DS 列內距可補未標尺寸。不能用高度 class 或相鄰元素猜。
    const tier = size => UI_GEOMETRY.contract.rules.find(r => r.id === 'sidebar-row-height').tiers.find(t => t.size === size).paddingClass
    const button = (id, cls, px) => `<button data-sidebar="menu-button" id="${id}" class="${cls}" style="height:${px}px" aria-label="#${id}">Projects</button>`
    // BL-710：同一個只有圖示的列尾按鈕，表格的篩選鈕須留 loose，逐筆移除仍可貼近欄位。
    const searchRow = `<div style="display:flex;gap:8px"><input aria-label="Find" type="search"><button type="button" aria-label="Filter"><svg width="16" height="16" aria-hidden="true"></svg></button></div>`
    const searchToolbar = `<section>${searchRow}<div style="border:1px solid"><div role="table" aria-label="Results"><div role="row"><div role="cell">Results</div></div></div></div></section>`
    // 只開搜尋對話框的搜尋框(data-opens-dialog、aria-haspopup=dialog、值空)是按鈕 → 8 放行、不到 8 照紅;沒有標記的(還沒打字、唯讀、產品自己寫的日期欄)與有標記但裝了字的照欄位量
    const opener = (label, attrs, gap = 8) => `<div style="display:flex;gap:${gap}px"><input aria-label="${label}" aria-haspopup="dialog" ${attrs}><button type="button">${label} AI</button></div>`
    const entries = `${opener('Opener', 'type="search" data-opens-dialog=""')}${opener('Tight', 'type="search" data-opens-dialog=""', 2)}${opener('Typed', 'type="search" data-opens-dialog="" value="abc"')}${opener('Typeable', 'type="search"')}${opener('ReadOnly', 'type="search" readonly')}${opener('Date', 'type="text"')}<section><div style="display:flex;gap:8px"><input aria-label="Name" type="text"><button type="button" aria-label="Remove"><svg width="16" height="16" aria-hidden="true"></svg></button></div><button type="button">Add</button></section>`
    writeDiv(legacy('56px', '36px') + button('wrong-tier', tier('md'), 36) + button('right-tier', tier('md'), 32)
      + searchToolbar + entries
      + button('conflicting', tier('md') + ' ' + tier('sm'), 36) + button('unrelated', 'h-[var(--field-height-md)]', 36)
      + `<div data-sidebar="menu-item"><button id="custom" aria-label="#custom" class="${tier('md')}" style="height:36px">Archive</button></div>`)
    const checked = runFixture(appsDir)
    const log = checked.stdout + checked.stderr
    assert.equal(checked.status, 1, log)
    assert.match(log, /ui-geometry-sidebar-row-height:2 node/)
    assert.match(log, /量到 36px,應為 md 32px.*#wrong-tier/)
    assert.match(log, /ui-geometry-compressible-action-gap:12 node/)
    assert.match(log, /量到 8px,應為 ≥ 16px.*「Filter」/)
    for (const label of ['Typed', 'Typeable', 'ReadOnly', 'Date']) assert.match(log, new RegExp(`量到 8px,應為 ≥ 16px.*「${label} AI」`))
    assert.match(log, /量到 2px,應為 ≥ 8px.*「Tight AI」/)
    assert.doesNotMatch(log, /「Opener AI」/)
    assert.doesNotMatch(log, /量到 8px,應為 ≥ 16px.*「Remove」/)
    assert.doesNotMatch(log, /#(?:right-tier|conflicting|unrelated|custom)\b/)
    writeDiv(dialog(36, '', gaps(4, 8)) + legacy('56px', '36px'))
    const stateFile = join(appsDir, 'roadmap', 'audit-states.json')
    writeFileSync(stateFile, JSON.stringify([...layout, { ...SEARCH_STATE, returnFocus: true }]))
    const state = runFixture(appsDir)
    assert.equal(state.status, 1, state.stdout + state.stderr)
    assert.doesNotMatch(state.stdout, /浮層觸發器未列為第一步/)
    assert.match(state.stdout, /量到 56px,應為 48px.*#legacy-title/)
    assert.match(state.stdout, /量到 36px,應為 md 34px.*#legacy-row/)
    assert.match(state.stdout, /sidebar-row-height 1440px 1 \/ 1024px 1/)
    assert.match(state.stdout + state.stderr, /roadmap › state-search--button-name:1 node/)
    assert.match(state.stdout + state.stderr, /roadmap › state-search--dialog-focus-entry:1 node/)
    assert.match(state.stdout + state.stderr, /roadmap › state-search--ui-geometry-sidebar-row-height:6 node/, '兩個寬度各攔下標準按鈕與兩種手寫 md 列，保留 36px 的 lg 連結')
    assert.match(state.stdout + state.stderr, /roadmap › state-search--ui-geometry-compressible-action-gap:6 node/)
    assert.match(state.stdout, /量到 4px,應為 ≥ 8px\(gap-2\)/)
    assert.match(state.stdout, /量到 8px,應為 ≥ 16px\(--layout-space-loose\)/)
    writeFileSync(stateFile, JSON.stringify([...layout, SEARCH_STATE])) // 沒有承諾回焦時，維持舊版行為
    writeDiv(dialog(32, 'Close', gaps(8, 16)) + legacy('var(--chrome-header-height)', 'var(--field-height-md)'))
    const fixed = runFixture(appsDir)
    assert.equal(fixed.status, 0, fixed.stdout + fixed.stderr)
    assert.match(fixed.stdout, /狀態 search .*0 條違規/)
    assert.match(fixed.stdout, /chrome-header-height 1440px 1 \/ 1024px 1/)
    writeFileSync(stateFile, JSON.stringify([SEARCH_STATE]))
    writeDiv(dialog(32, 'Close', '', 'type="submit"'))
    const unsafe = runFixture(appsDir)
    assert.equal(unsafe.status, 1, unsafe.stdout + unsafe.stderr)
    assert.match(unsafe.stdout + unsafe.stderr, /INSTRUMENT-FAIL.*狀態 search .*可安全開啟/s)
    // 點擊時才建立的 WebSocket 也要攔住。即使回歸，夾具也只會連到這次擁有的 loopback 伺服器。
    writeDiv(dialog(32, 'Close').replace('hidden=false', "hidden=false;new WebSocket('ws://' + location.host)"))
    const socket = runFixture(appsDir)
    assert.equal(socket.status, 1, socket.stdout + socket.stderr)
    assert.match(socket.stdout + socket.stderr, /INSTRUMENT-FAIL.*狀態 search .*WebSocket/s)

    // ESC 沒關窗、關窗但掉焦都屬產品違規。正常情況允許動畫結束後才歸還焦點。
    const focusDialog = (id, close) => `
      <input id="${id}-trigger" aria-label="${id}" aria-haspopup="dialog"
        onclick="const d=document.getElementById('${id}'); d.hidden=false; d.firstElementChild.focus()">
      <div hidden role="dialog" id="${id}" aria-label="${id}"
        onkeydown="if(event.key==='Escape'){${close}}"><button type="button">Item</button></div>`
    const replay = (ids, body) => {
      writeFileSync(stateFile, JSON.stringify(ids.map((id) => ({ id, name: id, trigger: id, role: 'dialog', returnFocus: true }))))
      writeDiv(body)
      return runFixture(appsDir)
    }
    // 同一次開窗：只有 1024px 文字太淡，只有 1440px 按鈕少名字；三個寬度都有的錯仍只記一次。
    const responsive = replay(['search'], focusDialog('search', "this.hidden=true;document.getElementById('search-trigger').focus()")
      .replace('</div>', '<button id="wide"></button><button id="original" data-test></button><p id="hint">Details</p></div>')
      + '<button type="button" aria-haspopup="menu" onclick="throw new Error()">Options</button>'
      + '<button type="button" aria-haspopup="menu" disabled>Disabled</button>'
      + '<script>window.onresize=()=>{ document.querySelector("[data-test]").id="same-"+innerWidth }</script>'
      + '<style>#wide{display:none}@media(min-width:1400px){#wide{display:block}}@media(max-width:1100px){#hint{color:#888}}</style>')
    assert.equal(responsive.status, 1, responsive.stdout + responsive.stderr)
    assert.match(responsive.stdout, /1 個浮層觸發器未列為第一步/)
    assert.match(responsive.stdout, /寬 1024px › #hint/)
    assert.match(responsive.stdout, /寬 1440px › #wide/)
    assert.match(responsive.stdout + responsive.stderr, /roadmap › state-search--responsive--color-contrast:1 node/)
    assert.match(responsive.stdout + responsive.stderr, /roadmap › state-search--responsive--button-name:1 node/)
    assert.match(responsive.stdout + responsive.stderr, /roadmap › state-search--button-name:1 node/)
    // 資料列延遲才到，背景輪詢不該擋住量測。一直忙碌則仍量載入畫面、明示範圍。
    writeFileSync(stateFile, JSON.stringify([SEARCH_STATE]))
    writeDiv(dialog(32, 'Close') + `<div id="rows" aria-busy="true">Loading</div>
      <script>
        function poll(){ setTimeout(poll, 100) }
        poll()
        setTimeout(() => {
          const rows = document.getElementById('rows')
          rows.innerHTML = '<button type="button" aria-haspopup="menu">Actions</button><button type="button"></button>'
          rows.removeAttribute('aria-busy')
        }, 700)
      </script>`)
    const loaded = runFixture(appsDir)
    assert.equal(loaded.status, 1, loaded.stdout + loaded.stderr)
    assert.match(loaded.stdout, /1 個浮層觸發器未列為第一步/)
    assert.match(loaded.stdout + loaded.stderr, /roadmap › button-name:1 node/)
    assert.doesNotMatch(loaded.stdout + loaded.stderr, /INSTRUMENT-FAIL|仍有 aria-busy|responsive--button-name/)
    writeDiv(dialog(32, 'Close') + '<div aria-busy="true">Loading</div>')
    const loading = runFixture(appsDir)
    assert.equal(loading.status, 0, loading.stdout + loading.stderr)
    assert.match(loading.stdout, /入口頁、search 等候後仍有 aria-busy/)
    assert.match(loading.stdout, /manual review pending/)
    assert.doesNotMatch(loading.stdout, /All apps pass/)
    const broken = replay(['stuck', 'lost'], focusDialog('stuck', '') + focusDialog('lost', 'this.hidden=true'))
    assert.equal(broken.status, 1, broken.stdout + broken.stderr)
    assert.doesNotMatch(broken.stdout + broken.stderr, /INSTRUMENT-FAIL/)
    assert.match(broken.stdout + broken.stderr, /roadmap › state-stuck--dialog-focus-escape:1 node/)
    assert.match(broken.stdout + broken.stderr, /roadmap › state-lost--dialog-focus-return:1 node/)
    const restoredFocus = replay(['search'], focusDialog('search',
      "this.animate([{opacity:1},{opacity:0}], 120).finished.then(() => { this.hidden=true; requestAnimationFrame(() => document.getElementById('search-trigger').focus()) })"))
    assert.equal(restoredFocus.status, 0, restoredFocus.stdout + restoredFocus.stderr)
    assert.match(restoredFocus.stdout, /狀態 search .*焦點與 Escape.*0 條違規/)

    // BL-732：焦點回到同一顆按鈕，透明層仍可能吃掉指標。只提示，不重按、不增加違規。
    const pointerDialog = (id, mask) => `
      <button type="button" id="${id}-opener" aria-label="${id}" aria-haspopup="dialog"
        onclick="if (this.dataset.opened) throw Error('repeated click'); this.dataset.opened='1'; const d=document.getElementById('${id}'); d.hidden=false; d.firstElementChild.focus()"><span>${id}</span></button>
      <div hidden role="dialog" id="${id}" aria-label="${id}"
        onkeydown="if(event.key==='Escape'){this.hidden=true;document.getElementById('${id}-opener').focus();this.nextElementSibling.hidden=false}"><button type="button">Item</button></div>
      ${mask}`
    const pointer = replay(['stale', 'through', 'forwarded'],
      pointerDialog('stale', '<div hidden style="position:fixed;inset:0;opacity:0"></div>')
      + pointerDialog('through', '<div hidden style="position:fixed;inset:0;opacity:0;pointer-events:none"></div>')
      + pointerDialog('forwarded', '<label hidden for="forwarded-opener" style="position:fixed;inset:0;opacity:0"></label>'))
    assert.equal(pointer.status, 0, pointer.stdout + pointer.stderr)
    assert.match(pointer.stdout, /提示 stale（.*9 個樣點/)
    assert.doesNotMatch(pointer.stdout, /提示 (through|forwarded)(?:（| )/)

    // BL-722 / 734：對話框內切分頁才看得到的工具列。點工具列的產品按鈕會丟錯，僅能移動焦點。
    const reveal = (fixed, { tab = 'type="button"', back = true } = {}) => `
      <button type="button" aria-haspopup="dialog" onclick="document.getElementById('tools').hidden=false">Tools</button>
      <div id="tools" role="dialog" aria-label="Tools" hidden>
        <div role="tablist"><button ${tab} role="tab" aria-controls="advanced" aria-selected="false"
          onclick="document.getElementById('advanced').hidden=false;this.setAttribute('aria-selected','true')">Advanced</button></div>
        <div role="tabpanel" aria-label="Advanced" id="advanced" hidden>
          <div role="toolbar" aria-label="Format" onclick="throw new Error('toolbar was clicked')">
            <div role="region" aria-label="Text styles">
            <button type="button" ${fixed ? `onkeydown="if(event.key==='ArrowRight')this.nextElementSibling.focus()"` : ''}>Bold</button>
            <button type="button" ${fixed ? 'tabindex="-1"' : ''} ${fixed && back ? `onkeydown="if(event.key==='ArrowLeft')this.previousElementSibling.focus()"` : ''}>Italic</button>
            <button type="button" tabindex="-1">${fixed ? 'Undo' : ''}</button>
            </div>
          </div>
          <button type="button" id="details-opener" aria-haspopup="dialog" onclick="const d=document.getElementById('details');d.hidden=false;d.focus()">Details</button>
        </div>
      </div>
      <div id="details" tabindex="-1" role="dialog" aria-label="Details" hidden
        onkeydown="if(event.key==='Escape'){this.hidden=true;document.getElementById('details-opener').focus()}">Current document</div>`
    writeFileSync(stateFile, JSON.stringify([FORMAT_STATE]))
    writeDiv(reveal(false))
    const toolbar = runFixture(appsDir)
    assert.equal(toolbar.status, 1, toolbar.stdout + toolbar.stderr)
    assert.doesNotMatch(toolbar.stdout + toolbar.stderr, /INSTRUMENT-FAIL/)
    for (const id of ['button-name', 'toolbar-tab', 'toolbar-arrow']) {
      assert.ok((toolbar.stdout + toolbar.stderr).includes(`roadmap › state-format--${id}:1 node`), toolbar.stdout + toolbar.stderr)
    }
    // 中間包了 region 仍由工具列接鍵，只能往右也要抓到。
    writeDiv(reveal(true, { back: false }))
    const oneWay = runFixture(appsDir)
    assert.equal(oneWay.status, 1, oneWay.stdout + oneWay.stderr)
    assert.match(oneWay.stdout + oneWay.stderr, /roadmap › state-format--toolbar-arrow:1 node/)
    assert.match(oneWay.stdout, /從「Italic」按 ← 後焦點應回到「Bold」/)
    // 最後一步也能開到外層的 portal，關窗後焦點回到分頁內的觸發器。
    const details = { ...SEARCH_STATE, id: 'details', name: 'Details', trigger: 'Details', via: FORMAT_STATE.via, returnFocus: true }
    // 同名按鈕只點明列的那一顆。選單項目卸載後，Escape 要還焦給原按鈕。
    const menuDialog = `
      <button type="button" aria-haspopup="menu" onclick="throw new Error('wrong button')">More</button>
      <button type="button" aria-haspopup="menu" data-audit-opens="inspect" id="more"
        onclick="document.getElementById('actions').hidden=false">More</button>
      <div role="menu" aria-label="More" id="actions" hidden>
        <div role="menuitem" tabindex="-1" onclick="throw new Error('wrong action')">Mark as read</div>
        <div role="menuitem" tabindex="-1" data-audit-opens="inspect"
          onclick="const d=document.getElementById('inspect');this.parentElement.remove();d.hidden=false;d.focus()">Inspect</div>
      </div>
      <div role="dialog" aria-label="Inspect" tabindex="-1" hidden id="inspect"
        onkeydown="if(event.key==='Escape'){this.hidden=true;document.getElementById('more').focus()}">Document</div>`
    // 欄頭內的選單按鈕只在滑入時可按。測到內容才算通過。
    const column = `
      <div role="table" aria-label="Orders"><div role="row"><div role="columnheader" style="width:180px"
        onmouseenter="this.querySelector('button').style.pointerEvents='auto'">
        Amount <button type="button" aria-haspopup="menu" style="pointer-events:none"
          onclick="document.getElementById('sort').hidden=false">Column options</button>
      </div></div></div>
      <div role="menu" aria-label="Sort" id="sort" hidden><div role="menuitem" tabindex="-1">Ascending</div></div>`
    const columnMenu = { id: 'column', role: 'menu', trigger: 'Column options', name: 'Sort' }
    writeFileSync(stateFile, JSON.stringify([FORMAT_STATE, details, MENU_DIALOG_STATE, columnMenu]))
    writeDiv(reveal(true) + menuDialog + column)
    const working = runFixture(appsDir)
    assert.equal(working.status, 0, working.stdout + working.stderr)
    assert.match(working.stdout, /狀態 format .*前置 2 步.*Tab、Shift\+Tab、ArrowRight、ArrowLeft.*0 條違規/)
    assert.match(working.stdout, /狀態 details .*前置 2 步.*焦點與 Escape.*0 條違規/)
    assert.match(working.stdout, /狀態 inspect .*前置 1 步.*焦點與 Escape.*0 條違規/)
    assert.match(working.stdout, /狀態 menu--inspect .*0 條違規/)
    assert.match(working.stdout, /狀態 column .*0 條違規/)
    writeFileSync(stateFile, JSON.stringify([FORMAT_STATE, details, MENU_DIALOG_STATE]))
    // 反例只出現在開窗前。項目卸載後，dialog 本身仍須合格。
    writeFileSync(stateFile, JSON.stringify([MENU_DIALOG_STATE]))
    writeDiv(menuDialog.replace('id="actions" hidden>', 'id="actions" hidden><button type="button"></button>'))
    const menuOnly = runFixture(appsDir)
    assert.equal(menuOnly.status, 1, menuOnly.stdout + menuOnly.stderr)
    assert.match(menuOnly.stdout + menuOnly.stderr, /state-menu--inspect--button-name/)
    assert.match(menuOnly.stdout, /狀態 inspect .*0 條違規/)
    // 對話框打開時,背後 aria-hidden 或 inert 的字色不判;對話框裡的、背後兩者都沒標的照判。
    const contrastDialog = (inside) => `
      <div id="behind"><p style="color:#777;background:#eee" id="dim" hidden>Behind</p></div>
      <button type="button" aria-haspopup="dialog" id="archive"
        onclick="document.getElementById('behind').setAttribute('aria-hidden','true');document.getElementById('dim').hidden=false;const d=document.getElementById('confirm');d.hidden=false;d.focus()">Archive</button>
      <div role="dialog" aria-label="Confirm" tabindex="-1" hidden id="confirm"
        onkeydown="if(event.key==='Escape'){this.hidden=true;document.getElementById('archive').focus()}">${inside}</div>`
    writeFileSync(stateFile, JSON.stringify([{ id: 'confirm', role: 'dialog', trigger: 'Archive', name: 'Confirm' }]))
    writeDiv(contrastDialog('<p>Archive this order?</p>'))
    const dimmed = runFixture(appsDir)
    assert.equal(dimmed.status, 0, dimmed.stdout + dimmed.stderr)
    writeDiv(contrastDialog('<p>Archive this order?</p>').replace("setAttribute('aria-hidden','true')", "setAttribute('inert','')"))
    const inertBehind = runFixture(appsDir)
    assert.equal(inertBehind.status, 0, inertBehind.stdout + inertBehind.stderr)
    for (const inside of ['<p style="color:#777;background:#eee">Archive</p>', '<p aria-hidden="true" style="color:#777;background:#eee">Archive</p>']) {
      writeDiv(contrastDialog(inside))
      const low = runFixture(appsDir)
      assert.equal(low.status, 1, low.stdout + low.stderr)
      assert.match(low.stdout + low.stderr, /state-confirm--color-contrast/)
    }
    writeDiv(contrastDialog('<p>Archive this order?</p>').replace("document.getElementById('behind').setAttribute('aria-hidden','true');", ''))
    const notHidden = runFixture(appsDir)
    assert.equal(notHidden.status, 1, notHidden.stdout + notHidden.stderr)
    assert.match(notHidden.stdout + notHidden.stderr, /state-confirm--color-contrast/)

    // 規格已接受對比的 DS 元素不判;同色的產品文字、改了顏色的同一個元素照判。
    rmSync(stateFile)
    const muted = '<style>:root{--fg-muted:rgb(140,140,140)}.text-fg-muted{color:var(--fg-muted)}</style>'
    writeDiv(`${muted}<div data-empty=""><span class="text-fg-muted">No orders</span></div>
      <div data-sidebar="group-label" class="text-fg-muted">Orders</div><span data-line-end-text="" class="text-fg-muted">Ctrl K</span>
      <div data-sidebar="group-label" class="text-fg-muted"><span>Sections</span></div>
      <div role="combobox" aria-label="Space" aria-controls="spaces" aria-expanded="false" data-field-mode="edit" tabindex="0"><div><span class="text-fg-muted">All spaces</span></div></div><div id="spaces" role="listbox" aria-label="Spaces" hidden></div>`)
    const accepted = runFixture(appsDir)
    assert.equal(accepted.status, 0, accepted.stdout + accepted.stderr)
    for (const own of [
      '<p class="text-fg-muted">Own caption</p>',
      '<div data-empty=""><span class="text-fg-muted" style="color:rgb(141,141,141)">No orders</span></div>',
      '<div data-empty="" style="background:#ddd"><span class="text-fg-muted">No orders</span></div>',
    ]) {
      writeDiv(muted + own)
      const denied = runFixture(appsDir)
      assert.equal(denied.status, 1, denied.stdout + denied.stderr)
      assert.match(denied.stdout + denied.stderr, /roadmap › color-contrast:1 node/)
    }
    // 最後一項是另一條工具列，方向鍵歸它。第一條可以進去，不能要求從裡面按 ← 回到外層。
    writeFileSync(stateFile, JSON.stringify([{ ...FORMAT_STATE, via: undefined }]))
    writeDiv(`<button type="button">Back</button>
      <div role="toolbar" aria-label="Format">
        <button type="button" tabindex="-1">Undo</button>
        <button type="button" onkeydown="if(event.key==='ArrowRight')this.nextElementSibling.firstElementChild.focus()">Bold</button>
        <div role="toolbar" aria-label="Style" onkeydown="throw new Error('inner controls own these keys')">
          <button type="button" tabindex="-1">Italic</button><button type="button" tabindex="-1">Underline</button>
          <button type="button" tabindex="-1">Strikethrough</button>
        </div>
      </div><button type="button">Done</button>`)
    const nested = runFixture(appsDir)
    assert.equal(nested.status, 0, nested.stdout + nested.stderr)
    assert.match(nested.stdout, /狀態 format .*ArrowRight.*0 條違規/)
    assert.doesNotMatch(nested.stdout, /ArrowLeft/)
    writeFileSync(stateFile, JSON.stringify([FORMAT_STATE, details]))
    // 背景另有同名的可用控制項也不能改點它；作用範圍必須是前一步打開的對話框。
    writeDiv(reveal(true, { tab: 'type="submit"' }) + '<button type="button" role="tab">Advanced</button>')
    const wrongScope = runFixture(appsDir)
    assert.equal(wrongScope.status, 1, wrongScope.stdout + wrongScope.stderr)
    assert.match(wrongScope.stdout + wrongScope.stderr, /INSTRUMENT-FAIL.*前置第 2 步.*可安全開啟/s)
  } finally {
    rmSync(fixtureRoot, { recursive: true, force: true })
  }
  console.log('✅ consumer UI geometry in a real browser:header = token green / 56px red naming ui-geometry-chrome-header-height / restored green;<div> page header at the top of #app-shell-main 48 green / 56 red (also inside a page wrapper) / list row without a heading not measured;switch / checkbox / radio marks in a header or a sidebar row not measured, the button and segment beside them stretched to 32px red')
}

/**
 * 逐頁打開的真瀏覽器兩面(BL-734):違規只在別頁的對話框打開後才出現。沒列清單 → 綠但明說沒量到；列了 → 紅並指名那一頁的狀態；修好 → 綠。
 * 三種網址各一：# 路由、路徑路由(主機導回 index.html)、建出來的另一份 html。網址打錯退回首頁 → 儀器失效,不是綠。
 */
async function runAuditPagesBrowserProbe() {
  const fixtureRoot = repoScratchDir('consumer-pages-browser-')
  const appsDir = join(fixtureRoot, 'apps')
  const appDir = join(appsDir, 'roadmap')
  try {
    mkdirSync(join(appDir, 'dist', 'assets'), { recursive: true })
    writeFileSync(join(appDir, 'index.html'), SOURCE_ENTRY)
    const shell = (body) => GEOMETRY_PAGE('var(--chrome-header-height)').replace('<main><p>Billing migration ships in August.</p></main>', () => body)
    const router = (label) => `
      const page = location.hash.slice(1) || location.pathname
      const views = {
        '/projects': '<h2>Projects</h2><button type="button" aria-haspopup="dialog" id="open">New project</button><div role="dialog" aria-label="New project" id="panel" hidden><button type="button">${label}</button></div>',
        '/teams/7': '<h2>Platform team</h2><p>Six people.</p>',
      }
      const view = document.getElementById('view')
      setTimeout(() => {
        view.innerHTML = views[page] ?? '<h2>Overview</h2><p>Billing migration ships in August.</p><a href="#/projects">Projects</a> <a href="/teams/7">Platform team</a> <a href="#view">Skip</a>'
        document.getElementById('open')?.addEventListener('click', () => { document.getElementById('panel').hidden = false })
      }, 150)`
    const write = (label) => {
      writeFileSync(join(appDir, 'dist', 'index.html'), shell('<main id="view">Loading</main><script src="/assets/app.js"></script>'))
      writeFileSync(join(appDir, 'dist', 'assets', 'app.js'), router(label))
      writeFileSync(join(appDir, 'dist', 'help.html'), shell('<main><h2>Help</h2><p>Ask the platform team.</p></main>'))
    }
    const list = join(appDir, 'audit-pages.json')
    const PROJECTS = { id: 'projects', path: '#/projects', role: 'heading', name: 'Projects', states: [{ id: 'new', trigger: 'New project', role: 'dialog', name: 'New project' }] }
    const all = [PROJECTS, { id: 'team', path: '/teams/7', role: 'heading', name: 'Platform team' }, { id: 'help', path: 'help.html', role: 'heading', name: 'Help' }]
    write('')
    const before = runFixture(appsDir)
    assert.equal(before.status, 0, `沒列清單:別頁的違規量不到 → 綠,但要明說\n${before.stdout}\n${before.stderr}`)
    assert.match(before.stdout, /本次只量入口頁.*未列其他頁面 \(audit-pages\.json\)。沒量到：這個 app 的其他頁面與網址，含建出來的 help\.html/)
    assert.match(before.stdout, /有 2 個站內連結沒列進 audit-pages\.json：\/#\/projects、\/teams\/7\n/)
    writeFileSync(list, JSON.stringify(all))
    const red = runFixture(appsDir)
    assert.equal(red.status, 1, `列了 → 紅\n${red.stdout}\n${red.stderr}`)
    assert.doesNotMatch(red.stdout + red.stderr, /INSTRUMENT-FAIL/)
    assert.match(red.stdout + red.stderr, /roadmap › page-projects--state-new--button-name:1 node\(s\), not recorded/)
    assert.doesNotMatch(red.stdout + red.stderr, /page-projects--button-name|page-team|page-help--/, '只有那一個狀態紅')
    write('Create')
    const fixed = runFixture(appsDir)
    assert.equal(fixed.status, 0, `修好 → 綠\n${fixed.stdout}\n${fixed.stderr}`)
    assert.match(fixed.stdout, /本次量入口頁、3 個宣告頁面與這些頁面打得開的 1 個宣告狀態。沒量到：audit-pages\.json 沒列的頁面與網址\n/)
    assert.match(fixed.stdout, /頁面 projects \(#\/projects\)：axe 與 UI 幾何已量測，0 條違規\n/)
    assert.match(fixed.stdout, /頁面 team \(\/teams\/7\)：axe 與 UI 幾何已量測，0 條違規。建置裡沒有這個檔，照主機導回 index\.html 的方式開\n/)
    assert.match(fixed.stdout, /頁面 help \(help\.html\)：axe 與 UI 幾何已量測，0 條違規\n/)
    assert.doesNotMatch(fixed.stdout, /沒列進 audit-pages\.json/)
    // 對照組:網址打錯,app 畫回首頁;宣告的元素本來就在首頁 → 兩種都是沒量到
    for (const [page, why] of [
      [{ ...PROJECTS, path: '#/project' }, /INSTRUMENT-FAIL.*頁面 projects \(#\/project\) 未量到：.*沒有出現 heading Projects（看得到的 heading：.*heading "Overview"/],
      [{ id: 'home', path: '#/project', role: 'heading', name: 'Overview' }, /INSTRUMENT-FAIL.*home 的 heading Overview 在入口頁就看得到/],
    ]) {
      writeFileSync(list, JSON.stringify([page]))
      const wrong = runFixture(appsDir)
      assert.equal(wrong.status, 1, wrong.stdout + wrong.stderr)
      assert.match(wrong.stdout + wrong.stderr, why)
    }
  } finally {
    rmSync(fixtureRoot, { recursive: true, force: true })
  }
  console.log('✅ consumer pages in a real browser:unlisted → green naming what was not measured / listed → red naming page-<id>--state-<id>-- / fixed → green (hash route, path route, second html); wrong address or an element the entry page already shows → INSTRUMENT-FAIL (BL-734)')
}

// BL-740 用:AppShell 主內容區(#app-shell-main)裡放產品自己的內容;頁首是 <div>、沒有任何 DS 記號
const GEOMETRY_PAGE_MAIN = (body) => {
  const page = GEOMETRY_PAGE('var(--chrome-header-height)')
    .replace('<body><header data-slot="chrome-header"><h1>Q3 roadmap</h1></header><main><p>Billing migration ships in August.</p></main></body>',
    `<body><div data-app-shell-main-column=""><main id="app-shell-main">${body}<p>Billing migration ships in August.</p></main></div></body>`)
    .replace('</style>', '  .bar { display: flex; align-items: center; justify-content: space-between; padding: 0 16px; border-bottom: 1px solid #d0d7de; box-sizing: border-box; height: 56px; }\n  </style>')
  assert.ok(page.includes('id="app-shell-main"') && page.includes('.bar {'), '夾具頁的替換沒成功(GEOMETRY_PAGE 改了,這裡要跟著改)')
  return page
}
const DIV_HEADER = (height, control = 'var(--field-height-sm)') => `<div class="bar" style="height: ${height}"><h1>Q3 roadmap</h1><button type="button" style="height: ${control}">Share</button></div>`

/**
 * 對照頁的真瀏覽器兩面(BL-738;只在完整 meta-test 跑,不在 --decision-table):拿 setup 裝的 chromium-headless-shell 當「這台的瀏覽器」,
 * 照 checkSystemBrowser 真的起瀏覽器、真的開對照頁 ——
 *   綠:開得出來、讀回那句字;
 *   紅:同一台加 `--blink-settings=scriptEnabled=false`(起得來、跑不動 script;症狀與 794ff5b10 CI 封閉格那種空白頁相同,重現的是症狀,不是原因)→ ok:false、指名「empty document root」。
 * 兩面都帶 `--single-process`:DS repo 本機沙箱(macOS)不帶就起不來 headless shell(2026-12-19 實測「Target page, context or browser has been closed」);
 * 完整版 Chrome 的那一面(不帶 --single-process)只在 GitHub ubuntu runner 量得到,由共用安裝驗證 http-closed 格(registry-install-runner.mjs)斷言。
 */
async function runSystemBrowserControlProbe() {
  const { runtime } = resolveLaunchPlaywrightRuntime({ root: playwrightInstallRoot() })
  assert.ok(runtime, '量具失效:這台找不到 setup 裝的鎖定版(完整 meta-test 需要它)')
  const executablePath = runtime.headlessShellExecutablePath
  assert.ok(existsSync(executablePath), `量具失效:headless shell 不在 ${executablePath}`)
  const stand = { channel: 'chrome', label: '對照用 headless shell', executablePath }
  const green = await checkSystemBrowser({ systemBrowser: stand, extraArgs: ['--single-process'], healthTimeoutMs: 5_000 })
  assert.equal(green.ok, true, `對照頁該開得出來:${green.detail}`)
  const red = await checkSystemBrowser({ systemBrowser: stand, extraArgs: ['--single-process', '--blink-settings=scriptEnabled=false'], healthTimeoutMs: 5_000 })
  assert.equal(red.ok, false, '跑不動 script 的瀏覽器開對照頁該判 ok:false')
  assert.match(red.detail, /頁面沒渲染:empty document root/)
  console.log(`✅ system-browser control page in a real browser:opens (${green.version}) / script disabled → ok:false「${red.detail}」`)
}

async function runDeclaredRestrictedDecisionTable() {
  const declared = { closedNetwork: true, playwrightBrowserMirror: null, configPath: 'governance/npm-registry.json' }
  // 判定表:只有「找不到瀏覽器 + 宣告 closedNetwork + 沒宣告內部鏡像」才不量
  assert.equal(browserMeasurementPlan({ policy: declared, browserFound: false }).mode, 'declared-unmeasured')
  assert.match(browserMeasurementPlan({ policy: declared, browserFound: false }).reason, /governance\/npm-registry\.json 宣告 closedNetwork/)
  assert.equal(browserMeasurementPlan({ policy: declared, browserFound: true }).mode, 'measure', '有瀏覽器就量')
  assert.equal(browserMeasurementPlan({ policy: { ...declared, playwrightBrowserMirror: 'http://artifacts.corp.example/playwright' }, browserFound: false }).mode, 'measure', '宣告了內部鏡像 = 該裝得到:照量、量不到紅')
  assert.equal(browserMeasurementPlan({ policy: { closedNetwork: false, playwrightBrowserMirror: null }, browserFound: false }).mode, 'measure', '沒宣告受限:不靠裝不起來推斷受限(M37)')
  // 靜態規則(axe 同名)
  const ids = (html) => staticA11yViolations(html).map((violation) => violation.id)
  assert.deepEqual(ids(VALID_PAGE), [])
  assert.deepEqual(ids(VALID_PAGE.replace('<html lang="en">', '<html>')), ['html-has-lang'])
  assert.deepEqual(ids(VALID_PAGE.replace('<html lang="en">', '<html lang="en_US!">')), ['html-lang-valid'])
  assert.deepEqual(ids(VALID_PAGE.replace('<title>Consumer accessibility fixture</title>', '<title> </title>')), ['document-title'])
  assert.deepEqual(ids(VALID_PAGE.replace('<meta charset="utf-8">', '<meta charset="utf-8"><meta name="viewport" content="width=device-width, maximum-scale=1, user-scalable=no">')), ['meta-viewport'])

  const root = realpathSync(repoScratchDir('consumer-a11y-declared-'))
  try {
    const appsDir = join(root, 'apps')
    mkdirSync(join(appsDir, 'web', 'dist'), { recursive: true })
    writeFileSync(join(appsDir, 'web', 'index.html'), SOURCE_ENTRY)
    writeFileSync(join(appsDir, 'web', 'dist', 'index.html'), VALID_PAGE)
    mkdirSync(join(root, 'governance'), { recursive: true })
    const configPath = join(root, 'governance', 'npm-registry.json')
    const run = async (extra) => {
      const logger = captureLogger()
      let measured = 0
      const status = await runConsumerA11yAudit({
        appsDir,
        logger,
        browserFound: () => false,
        startServer: async () => ({ origin: 'http://127.0.0.1:9', stop: async () => {} }),
        auditUrl: async () => { measured += 1; throw new Error("browserType.launch: Executable doesn't exist") },
        ...extra,
      })
      return { status, measured, text: logger.text() }
    }
    // ① 宣告 closedNetwork(真的設定檔,經 readNpmRegistryPolicy)+ 沒瀏覽器 → 0、印沒量到、不碰瀏覽器
    writeFileSync(configPath, JSON.stringify({ schemaVersion: 1, registry: 'http://10.0.0.5:8081/repository/npm/', closedNetwork: true }))
    const strict = await run({ requireBrowser: true })
    assert.equal(strict.status, 1, strict.text)
    assert.equal(strict.measured, 0)
    assert.match(strict.text, /DS_REQUIRE_BROWSER=1/)
    const declaredRun = await run({})
    assert.equal(declaredRun.status, 0, declaredRun.text)
    assert.equal(declaredRun.measured, 0, '宣告受限時不開瀏覽器')
    assert.match(declaredRun.text, new RegExp(`${DECLARED_UNMEASURED_MARKER}audit:a11y 的瀏覽器量測.*原因 governance/npm-registry\\.json 宣告 closedNetwork`))
    assert.match(declaredRun.text, /not a WCAG pass/)
    // ② 同上,但建出來的頁沒有 lang → 靜態規則紅(量得到的照擋)
    writeFileSync(join(appsDir, 'web', 'dist', 'index.html'), VALID_PAGE.replace('<html lang="en">', '<html>'))
    const staticRed = await run({})
    assert.equal(staticRed.status, 1, staticRed.text)
    assert.match(staticRed.text, /web › html-has-lang/)
    writeFileSync(join(appsDir, 'web', 'dist', 'index.html'), VALID_PAGE)
    // ③ 宣告了內部瀏覽器鏡像 → 照常去量,量不到 = INSTRUMENT-FAIL 紅
    writeFileSync(configPath, JSON.stringify({ schemaVersion: 1, registry: 'http://10.0.0.5:8081/repository/npm/', closedNetwork: true, playwrightBrowserMirror: 'http://10.0.0.5:8081/playwright/' }))
    const mirrorRun = await run({})
    assert.equal(mirrorRun.status, 1, mirrorRun.text)
    assert.equal(mirrorRun.measured, 1)
    assert.match(mirrorRun.text, /INSTRUMENT-FAIL/)
    // ④ 沒宣告受限(沒有設定檔 = 官方 registry)+ 沒瀏覽器 → 去量、紅,沒有「沒量到」警示代替
    rmSync(configPath)
    const undeclared = await run({})
    assert.equal(undeclared.status, 1, undeclared.text)
    assert.equal(undeclared.measured, 1)
    assert.doesNotMatch(undeclared.text, new RegExp(DECLARED_UNMEASURED_MARKER))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
  console.log('✅ declared restricted environment: closedNetwork without browser mirror → 沒量到 line + static rules, exit 0 / static violation red / mirror declared or undeclared → measure and fail closed')
}

async function runUiGeometryDecisionTable() {
  const measureTargets = geometryTargetsEntry()
  await assert.rejects(measureTargets(null, {}, { expected: 0 }), /只接受頁面與 DOM 參照/)
  // ── 對照表:與規格 / componentMeta 重新產生的逐位元組相同(產生器 --check 同一支)+ 產生器兩面 ──
  assert.equal(contractDrift(), null, 'packages/design-system/tools/ui-geometry/contract.json 跟規格重新產生的不一樣 —— 跑 node scripts/tools/ui-geometry-contract.mjs')
  for (const id of ['chrome-header-control-height', 'sidebar-row-height']) {
    const { select } = UI_GEOMETRY.contract.rules.find((rule) => rule.id === id)
    for (const role of ['switch', 'checkbox', 'radio']) assert.match(select, new RegExp(`button\\)?(?::not\\([^)]*\\))?:not\\(.*\\[role="${role}"\\]`), `${id} 不選 role=${role} 的小控件(不是欄位高)`)
  }
  const header = UI_GEOMETRY_SOURCES.find((source) => source.id === 'chrome-header-height')
  const originalQuote = header.quote
  header.quote = `${originalQuote}(規格沒有這句)`
  assert.throws(() => buildUiGeometryContract(), /header-canonical\.spec\.md「3\. Vertical rhythm」裡找不到原句/, '規格改了句子 → 產生器指名紅')
  header.quote = originalQuote
  const originalMarker = header.targets[0].marker.text
  header.targets[0].marker.text = 'data-slot="chrome-header-renamed"'
  assert.throws(() => buildUiGeometryContract(), /選擇器靠的記號 data-slot="chrome-header-renamed" 不在 .*chrome-header\.tsx/, '元件拿掉 DOM 記號 → 產生器指名紅')
  header.targets[0].marker.text = originalMarker
  // BL-740 那一個選擇器靠 AppShell 主內容區的 id(跳到主要內容的目標):AppShell 改名或拿掉 → 產生器指名紅
  const mainTarget = header.targets.find((target) => target.select.includes('#app-shell-main'))
  assert.ok(mainTarget?.bar === true, '主內容區 <div> 頁首那一個選擇器在、而且只收橫排帶底線的(bar)')
  const originalMainMarker = mainTarget.marker.text
  mainTarget.marker.text = 'id="app-shell-main-renamed"'
  assert.throws(() => buildUiGeometryContract(), /選擇器靠的記號 id="app-shell-main-renamed" 不在 .*app-shell\.tsx/, 'AppShell 拿掉主內容區 id → 產生器指名紅')
  mainTarget.marker.text = originalMainMarker
  assert.equal(contractDrift(), null, '還原後綠')
  const sidebar = buildUiGeometryContract().rules.find((rule) => rule.id === 'sidebar-row-height')
  assert.deepEqual(sidebar.tiers.map((tier) => tier.size), ['sm', 'md', 'lg'], '側欄列的尺寸檔來自 sidebarMeta.sizes')

  // ── 對照表形狀 ──
  const contract = UI_GEOMETRY.contract
  const broken = (mutate) => { const copy = structuredClone(contract); mutate(copy); return () => validateUiGeometryContract(copy) }
  assert.throws(broken((c) => { c.version = 99 }), /version/)
  assert.throws(broken((c) => { c.rules.find(r => r.controlsOf).controlsOf = 'missing' }), /controlsOf/)
  assert.throws(broken((c) => {
    const [a, b] = c.rules.find(r => r.kind === 'row-height-tier').tiers
    const first = a.paddingClass
    a.paddingClass = b.paddingClass
    b.paddingClass = first
  }), /paddingClass/)
  assert.throws(broken((c) => { delete c.rules.find(r => r.kind === 'row-height-tier').tiers[0].paddingClass }), /paddingClass/)
  assert.throws(broken((c) => { c.rules.push({ ...c.rules[1] }) }), /id 重複/)
  assert.throws(broken((c) => { c.rules[1].kind = 'pixel-diff' }), /kind 不認得/)
  assert.throws(broken((c) => { c.rules.push({ ...c.rules[0], id: 'radius-two' }) }), /radius 那一列必須正好一列/)
  assert.throws(broken((c) => { delete c.rules.find((rule) => rule.kind === 'compressible-action-gap').token }), /token 不對/)
  assert.throws(broken((c) => { delete c.rules.find((rule) => rule.kind === 'compressible-action-gap').surface }), /surface 不對/)
  assert.throws(broken((c) => { c.rules.find((rule) => rule.kind === 'compressible-action-gap').titleSelect = ' ' }), /titleSelect 是空的/)

  // ── 判定表 ──
  const ids = (measured, extra = {}) => judgeUiGeometry({ ...geometryResult(measured), ...extra }, contract).violations.map((violation) => violation.id)
  const el = (over = {}) => ({ tag: 'header', role: null, cls: 'flex', label: '專案', w: 1024, h: 48, ...over })
  const header48 = (height, expectedPx = 48) => ({ 'chrome-header-height': [{ ...el({ h: height }), height, expectedPx, target: '[data-slot="chrome-header"]' }] })
  assert.deepEqual(ids(header48(48)), [], '頁首 48 = token 48 → 綠')
  assert.deepEqual(ids(header48(48.4)), [], '容差 0.5 內 → 綠')
  assert.deepEqual(ids(header48(56)), ['chrome-header-height'], '頁首 56(h-14)≠ 48 → 紅')
  assert.deepEqual(ids(header48(56, 56)), [], 'lg 密度 token 56 → 56 綠(token 在元素脈絡裡讀)')
  const control = (height, expectedPx) => ({ 'chrome-header-control-height': [{ ...el({ tag: 'button', h: height }), height, expectedPx }] })
  assert.deepEqual(ids(control(32, 28)), ['chrome-header-control-height'], '標頭內的 sm 按鈕被另外的樣式撐高')
  assert.deepEqual(ids(control(32, 32)), [], '寬鬆密度同樣 32px 合法')
  const tiers = [{ size: 'sm', px: 28 }, { size: 'md', px: 32 }, { size: 'lg', px: 36 }]
  const row = (height, over = {}) => ({ 'sidebar-row-height': [{ ...el({ tag: 'button', h: height }), height, multiLine: false, size: 'md', allowedPx: tiers, ...over }] })
  assert.deepEqual(ids(row(32)), [], '側欄列 32 = md 欄位高 → 綠')
  assert.deepEqual(ids(row(28, { size: 'sm' })), [], 'sm 列 28 → 綠')
  assert.deepEqual(ids(row(36)), ['sidebar-row-height'], 'md 列誤用 lg 高 36 → 紅')
  assert.deepEqual(ids(row(36, { size: 'lg' })), [], 'lg 列 36 → 綠')
  assert.deepEqual(ids(row(36, { size: null })), [], '手刻列沒有指定尺寸,保留原有三檔判準')
  assert.equal(judgeUiGeometry(geometryResult(row(36, { size: null })), contract).counts['sidebar-row-height-unmarked'], 1)
  assert.deepEqual(ids(row(36, { size: null, paddingSize: 'md' })), ['sidebar-row-height'], '未標記的 md 列不能使用 lg 列高')
  assert.deepEqual(ids(row(32, { size: null, paddingSize: 'md' })), [])
  assert.deepEqual(ids(row(36, { size: 'lg', paddingSize: 'md' })), [], '明列的尺寸優先')
  assert.deepEqual(ids(row(40, { size: null })), ['sidebar-row-height'], '無尺寸記號的舊版列仍然會檢查高度')
  for (const size of ['', 'invalid']) {
    assert.match(judgeUiGeometry(geometryResult(row(36, { size })), contract).instrument.join(), /data-sidebar-size/)
  }
  assert.deepEqual(ids(row(40)), ['sidebar-row-height'], '側欄列 40(h-10)不是任何一檔 → 紅')
  assert.deepEqual(ids(row(52, { multiLine: true })), [], '有說明 / 折行的列不在這一條')
  assert.deepEqual(ids(row(40, { allowedPx: tiers.map((tier) => ({ ...tier, px: Math.max(tier.px, 40) })) })), [], '大頭像把列撐到 40(--item-row-min-h)→ 綠')
  // 可壓縮的項目 ↔ 後面第一個操作(量具量的是「項目行尾 → 第一顆看得見的按鈕 / 連結行首」;按鈕有沒有包一層由真瀏覽器那一份判定表驗,
  // scripts/gates/browser/radius-usage-invariant.mjs --selftest ④)
  const gap = (px, over = {}) => ({ 'compressible-action-gap': [{ kind: 'field', field: el({ tag: 'div', w: 320, h: 32 }), group: el({ tag: 'button', w: 96, h: 32, label: '新增任務' }), gap: px, minPx: 16, surface: false, opener: false, framed: false, attached: false, submits: false, series: false, inActionGroup: false, ...over }] })
  assert.deepEqual(ids(gap(16)), [], '搜尋框到「新增任務」16 = loose → 綠')
  assert.deepEqual(ids(gap(15.6)), [], '容差 0.5 內 → 綠')
  assert.deepEqual(ids(gap(4)), ['compressible-action-gap'], '搜尋框到單一顆「新增任務」gap-1(4px)< loose → 紅(user 2026-09-16 原話那一型)')
  assert.deepEqual(ids(gap(0)), ['compressible-action-gap'], '緊貼(0)但不是拼成一條的相連組 → 紅')
  assert.deepEqual(ids(gap(4, { framed: true })), [], '共用一個畫出來的外框(對話輸入列:框在外層、欄位無框)→ 那顆是欄位自己的動作,不判')
  assert.deepEqual(ids(gap(0, { attached: true })), [], '拼成一條的相連組(相接、兩邊有框、相接側方角)→ 不判')
  assert.deepEqual(ids(gap(8, { submits: true })), [], '送出鈕送出的就是這個欄位的表單(對話輸入列 / 邀請列)→ 不判')
  assert.deepEqual(ids(gap(12)), ['compressible-action-gap'], '消費端單欄位 + 送出它的鈕沒包表單(性質都不成立)、tight 12 → 紅(寫法照 form-validation.spec.md「需要填的欄位只有一個」= 表單 + type=submit)')
  assert.deepEqual(ids(gap(8, { series: true })), [], '一串裡的一筆(每筆以只有圖示的移除鈕結尾;layoutSpace.spec.md ③ 第 3 條)→ 刪的是這一筆,不判')
  assert.deepEqual(ids(gap(8, { series: false })), ['compressible-action-gap'], '同樣 8,不成一串 → 紅')
  assert.deepEqual(ids(gap(8, { inActionGroup: true })), [], '整對在不縮、寬度由內容決定的操作群裡(FileViewer 縮放組)→ 項目不會被擠窄,不判')
  assert.deepEqual(ids(gap(8, { inActionGroup: false })), ['compressible-action-gap'], '同樣 8,外層會被擠(有指定寬)→ 紅')
  assert.deepEqual(ids(gap(8, { opener: true, minPx: 8 })), [], '唯讀、只開對話框的搜尋框:跟旁邊按鈕 8(gap-2)→ 綠')
  assert.deepEqual(ids(gap(2, { opener: true, minPx: 8 })), ['compressible-action-gap'], '同一種搜尋框貼到 2 → 紅(放寬的是門檻,不是不量)')
  assert.deepEqual(ids(gap(8, { kind: 'title', framed: true, attached: true, submits: true, series: true })), ['compressible-action-gap'], '標題沒有外框、不是表單欄位、不成一串:四種性質都不適用,只看距離 → 8 < 16 紅')
  assert.deepEqual(ids(gap(8, { kind: 'title', inActionGroup: true })), [], '標題整對在不縮、照內容寬的那一組裡 → 標題不會被擠窄,不判')
  assert.deepEqual(ids(gap(16, { kind: 'title' })), [], '頁首標題補了行尾外距(gap-2 + 8)= 16 → 綠')
  assert.equal(judgeCompressibleGap({ kind: 'field', gap: 4, minPx: 16 }), true, '純函式直接呼叫也一樣')
  const rounded = (over) => ({ tag: 'section', role: null, cls: 'rounded-lg', corners: ['8px', '8px', '8px', '8px'], w: 600, h: 200, surface: false, tooltip: false, clip: false, inherit: false, ...over })
  assert.deepEqual(judgeUiGeometry({ ...geometryResult(), radius: [rounded()] }, contract).violations.map((v) => v.id), ['radius-r3'], '一般區塊 rounded-lg → radius-r3')
  assert.deepEqual(judgeUiGeometry({ ...geometryResult(), radius: [rounded({ surface: true })] }, contract).violations, [], '浮層外殼 8px → 綠')
  // 小色塊(短邊 ≤ 10px)用 4px → radius-r4;改 2px、或元素大過門檻 → 綠
  const swatch = (px, side) => judgeUiGeometry({ ...geometryResult(), radius: [rounded({ tag: 'span', cls: '', corners: Array(4).fill(px), w: side, h: side })] }, contract).violations
  assert.deepEqual(swatch('4px', 8).map((v) => v.id), ['radius-r4'], '8×8 圖例色塊 rounded-md → radius-r4')
  assert.match(describeUiGeometryViolation(swatch('4px', 8)[0]), /短邊 ≤ 10px 用 rounded-sm\(2px\).*短邊 8px/, '訊息要講得出該改成哪一個 class')
  assert.deepEqual(swatch('2px', 8), [], '8×8 圖例色塊 rounded-sm → 綠')
  assert.deepEqual(swatch('4px', 12), [], '12×12 的 rounded-md → 綠')
  assert.deepEqual(swatch('4px', 1), [], '只給讀屏的隱藏元素(1×1)→ 不判')
  assert.deepEqual(judgeUiGeometry({ ...geometryResult(), radius: [rounded({ tag: 'button', corners: Array(4).fill('4px'), w: 10, h: 28 })] }, contract).violations, [], '10px 寬的按鈕是控件,不是小色塊 → 不判')
  // 儀器失效
  const instrument = (result) => judgeUiGeometry(result, contract).instrument
  assert.equal(instrument({ ...geometryResult(), refs: [], radius: [rounded()] }).length, 1, '有圓角卻讀不到參考陰影 = 儀器失效')
  assert.deepEqual(instrument({ ...geometryResult(), refs: [] }), [], '一個有圓角的元素都沒有:沒有東西要分,不是儀器失效')
  assert.match(instrument({ ...geometryResult(), tokens: { '--chrome-header-height': 0 } }).join(), /--chrome-header-height 讀不到值/, 'token 讀到 0 = 儀器失效')
  // 真量具每次都回傳這些布林值。漏欄不可把操作群組誤判為產品間距違規，也不可讓寬間距遮住量測故障。
  for (const flag of ['inActionGroup', 'framed', 'attached', 'submits', 'series', 'surface']) {
    const result = geometryResult(gap(flag === 'inActionGroup' ? 8 : 16, { inActionGroup: true }))
    assert.deepEqual(instrument(result), [])
    delete result.measured['compressible-action-gap'][0][flag]
    const judged = judgeUiGeometry(result, contract)
    assert.ok(judged.instrument.some(message => message.includes(flag)), flag + ' 缺測必須指名欄位')
    assert.deepEqual(judged.violations, [])
  }
  // 整列存在也可能缺資料。不能讓 NaN 比較、錯型的「排除」或缺檔位變成通過或產品欠債。
  for (const [id, result] of [
    ['tokens', { ...geometryResult(), tokens: undefined }],
    ['radius-usage', { ...geometryResult(), radius: undefined }],
    ['radius-usage', { ...geometryResult(), radius: [rounded({ corners: [] })] }],
    ['radius-usage', { ...geometryResult(), radius: [rounded({ inherit: 'false' })] }],
    ['chrome-header-height', geometryResult(header48(56, NaN))],
    ['chrome-header-height', geometryResult(header48(null))],
    ['chrome-header-height', geometryResult({ 'chrome-header-height': [null] })],
    ['sidebar-row-height', geometryResult(row(36, { multiLine: 'false' }))],
    ['sidebar-row-height', geometryResult(row(36, { size: undefined }))],
    ['sidebar-row-height', geometryResult(row(32, { allowedPx: [tiers[0], tiers[1], tiers[1]] }))],
    ['sidebar-row-height', geometryResult(row(32, { allowedPx: tiers.map(t => ({ ...t, px: String(t.px) })) }))],
    ['compressible-action-gap', geometryResult(gap(8, { minPx: undefined }))],
    ['compressible-action-gap', geometryResult(gap(Infinity))],
    ['compressible-action-gap', geometryResult(gap(8, { inActionGroup: 'false' }))],
    ['compressible-action-gap', geometryResult(gap(8, { kind: 'unknown', attached: true }))],
  ]) {
    const judged = judgeUiGeometry(result, contract)
    assert.ok(judged.instrument.some(message => message.includes(id)), id + ' 缺測必須指名量具')
    assert.deepEqual(judged.violations, [], id + ' 不能記作產品違規')
  }
  assert.equal(instrument(geometryResult({ 'chrome-header-height': [null, null] })).length, 1, '同欄缺測只報第一筆')
  assert.deepEqual(ids(gap(-2)), ['compressible-action-gap'], '重疊的負間距是有效量測，照樣報違規')
  assert.deepEqual(instrument(geometryResult()), [], '沒有符合條件的元素時可回空陣列')
  assert.throws(() => uiGeometryAxeViolations({ measurements: geometryAt(gap(8, { minPx: null })), geometry: UI_GEOMETRY }), /量不到.*compressible-action-gap/)
  const missingRow = geometryResult(); delete missingRow.measured['sidebar-row-height']
  assert.match(instrument(missingRow).join(), /沒有回傳「sidebar-row-height」/, '量具少一列 = 儀器失效')

  // ── 併進 axe 的形狀(欠債清單照舊算)──
  const merged = uiGeometryAxeViolations({ measurements: geometryAt(header48(56)), geometry: UI_GEOMETRY })
  validateAxeViolations(merged.violations)
  assert.deepEqual(merged.violations.map((v) => [v.id, v.nodes.length]), [['ui-geometry-chrome-header-height', 2]], '兩種寬度各算一個節點')
  assert.match(merged.violations[0].nodes[0].failureSummary, /寬 1440px:chrome-header-height:.*量到 56px,應為 48px\(--chrome-header-height\)/)
  assert.throws(() => uiGeometryAxeViolations({ measurements: [], geometry: UI_GEOMETRY }), /沒有回傳任何寬度/)
  assert.throws(() => uiGeometryAxeViolations({ measurements: geometryAt().map((m) => ({ ...m, result: { ...m.result, tokens: { '--field-height-md': 0 } } })), geometry: UI_GEOMETRY }), /UI 幾何量不到\(寬 1440px\)/)

  // ── 系統瀏覽器 ──
  const has = (...paths) => (path) => paths.includes(path)
  assert.equal(findSystemChromium({ platform: 'darwin', environment: {}, exists: has('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome') })?.channel, 'chrome')
  assert.equal(findSystemChromium({ platform: 'darwin', environment: {}, exists: has('/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge') })?.channel, 'msedge', '只有 Edge → Edge')
  assert.equal(findSystemChromium({ platform: 'linux', environment: {}, exists: () => false }), null, '都沒有 → null')
  assert.equal(findSystemChromium({ platform: 'win32', environment: { LOCALAPPDATA: 'C:\\Users\\dev\\AppData\\Local' }, exists: has('C:\\Users\\dev\\AppData\\Local\\Google\\Chrome\\Application\\chrome.exe') })?.label, 'Google Chrome')
  assert.equal(findSystemChromium({ platform: 'win32', environment: { 'PROGRAMFILES(X86)': 'C:\\Program Files (x86)' }, exists: has('C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe') })?.channel, 'msedge')
  const declared = { closedNetwork: true, playwrightBrowserMirror: null, configPath: 'governance/npm-registry.json' }
  const chrome = { channel: 'chrome', label: 'Google Chrome', executablePath: '/opt/google/chrome/chrome' }
  const opened = { ok: true, version: '150.0.7871.0' }
  const blank = { ok: false, detail: '頁面沒渲染:empty document root' }
  assert.deepEqual(browserMeasurementPlan({ policy: declared, browserFound: true, systemBrowser: chrome }), { mode: 'measure', browser: 'provisioned' }, '鎖定版優先')
  assert.deepEqual(browserMeasurementPlan({ policy: declared, browserFound: false, systemBrowser: chrome, systemBrowserCheck: opened }), { mode: 'measure', browser: 'system', systemBrowser: chrome }, '宣告受限 + 有系統瀏覽器、開得出對照頁 → 用它量')
  assert.match(browserMeasurementPlan({ policy: declared, browserFound: false, systemBrowser: null }).reason, /這台也沒有裝好的 Google Chrome \/ Microsoft Edge/)
  // BL-738:系統瀏覽器開不出對照頁 —— 宣告受限 → 沒量到(原因指名是哪一台、哪一步);沒宣告 → INSTRUMENT-FAIL;沒給對照頁結果 → 丟(不得只憑檔案在就量,M37)
  const unusable = browserMeasurementPlan({ policy: declared, browserFound: false, systemBrowser: chrome, systemBrowserCheck: blank })
  assert.equal(unusable.mode, 'declared-unmeasured', '宣告受限 + 系統瀏覽器開不出對照頁 → 沒量到、不擋(BL-576)')
  assert.match(unusable.reason, /這台裝好的 Google Chrome 在這裡開不出對照頁\(頁面沒渲染:empty document root\)/)
  assert.match(unusable.hint, /讓這台的 Google Chrome 開得起來/)
  const loud = browserMeasurementPlan({ policy: { closedNetwork: false, playwrightBrowserMirror: null }, browserFound: false, systemBrowser: chrome, systemBrowserCheck: blank })
  assert.equal(loud.mode, 'instrument-fail', '沒宣告受限 + 系統瀏覽器開不出對照頁 → 儀器失效紅,不讀成通過')
  assert.match(loud.reason, /開不出對照頁.*npm run setup:all/)
  assert.equal(browserMeasurementPlan({ policy: { ...declared, playwrightBrowserMirror: 'http://artifacts.corp.example/playwright' }, browserFound: false, systemBrowser: chrome, systemBrowserCheck: blank }).mode, 'instrument-fail', '宣告了內部鏡像 = 該裝得到:不算天生受限')
  assert.throws(() => browserMeasurementPlan({ policy: declared, browserFound: false, systemBrowser: chrome }), /要給對照頁的結果/)
  // 啟動參數(BL-738):系統瀏覽器(完整版 Chrome / Edge)不帶 --single-process;鎖定版照 SANDBOX_ARGS
  assert.deepEqual(auditBrowserLaunchOptions('/opt/google/chrome/chrome'), { headless: true, args: ['--no-sandbox'], executablePath: '/opt/google/chrome/chrome' }, '系統瀏覽器不帶 --single-process')
  assert.deepEqual(auditBrowserLaunchOptions(null), { headless: true, args: ['--single-process', '--no-sandbox'] }, '鎖定版(chromium-headless-shell)照 SANDBOX_ARGS')

  // ── 經 runConsumerA11yAudit ──
  const root = realpathSync(repoScratchDir('consumer-a11y-geometry-'))
  try {
    const appsDir = join(root, 'apps')
    mkdirSync(join(appsDir, 'web', 'dist'), { recursive: true })
    writeFileSync(join(appsDir, 'web', 'index.html'), SOURCE_ENTRY)
    writeFileSync(join(appsDir, 'web', 'dist', 'index.html'), VALID_PAGE)
    mkdirSync(join(root, 'governance'), { recursive: true })
    const server = async () => ({ origin: 'http://127.0.0.1:9', stop: async () => {} })
    const run = async (extra) => {
      const logger = captureLogger()
      const seen = []
      const status = await runConsumerA11yAudit({ appsDir, logger, browserFound: () => true, startServer: server, ...extra, auditUrl: async (options) => { seen.push(options); return extra.auditUrl ? extra.auditUrl(options) : auditResult([]) } })
      return { status, text: logger.text(), seen }
    }
    // ① 違規 → 紅並指名代號、量到的數字與規格;--record 登記後 → 綠
    const red = await run({ auditUrl: async () => auditResult([], [], geometryAt(header48(56))) })
    assert.equal(red.status, 1, red.text)
    assert.match(red.text, /web › ui-geometry-chrome-header-height:2 node\(s\), not recorded/)
    assert.match(red.text, /量到 56px,應為 48px\(--chrome-header-height\)/)
    assert.ok(red.seen[0].uiGeometry === UI_GEOMETRY, '量具交到量測那一步')
    const recorded = await run({ auditUrl: async () => auditResult([], [], geometryAt(header48(56))), debt: { mode: 'record', by: 'fixture', reason: '升級前就有的頁首高度,另開項修' } })
    assert.equal(recorded.status, 0, recorded.text)
    const covered = await run({ auditUrl: async () => auditResult([], [], geometryAt(header48(56))) })
    assert.equal(covered.status, 0, covered.text)
    // BL-734:綠燈也要說清楚沒量到哪裡。有沒有宣告狀態都印;建出來的其他頁點名
    assert.match(covered.text, /本次只量入口頁，未宣告互動情境[^\n]*沒量到：這個 app 的其他頁面與網址\n/)
    const pages = join(root, 'pages')
    mkdirSync(join(pages, 'help'), { recursive: true })
    for (const page of ['index.html', 'help/index.html', 'delivery.html', 'app.js']) writeFileSync(join(pages, page), '')
    assert.match(unmeasuredPages(pages, 2), /本次只量入口頁與它打得開的 2 個宣告狀態，未列其他頁面 \(audit-pages\.json\)。沒量到：這個 app 的其他頁面與網址，含建出來的 delivery\.html、help\/index\.html$/)
    assert.match(unmeasuredPages(pages, 3, [{ address: '/#/projects' }, { address: '/help/index.html?tab=faq' }]),
      /^本次量入口頁、2 個宣告頁面與這些頁面打得開的 3 個宣告狀態。沒量到：audit-pages\.json 沒列的頁面與網址，含建出來的 delivery\.html$/, '列進清單的 html 不再點名')
    for (const page of ['a', 'b', 'c', 'd', 'e']) writeFileSync(join(pages, `${page}.html`), '')
    assert.match(unmeasuredPages(pages, 0), /未宣告互動情境 \(audit-states\.json\)，未列其他頁面 \(audit-pages\.json\)。.*、delivery\.html 等 7 個$/)
    const issue = (target) => ({ id: 'button-name', description: 'button name', nodes: [{ html: '<button>', target: [target] }] })
    const normal = [issue('#original')]
    const debt = await run({ auditUrl: async () => auditResult(normal), debt: { mode: 'record', by: 'fixture', reason: 'existing' } })
    assert.equal(debt.status, 0, debt.text)
    const changed = await run({ auditUrl: async () => auditResult([], [], geometryAt().map((m) => ({ ...m, axe: [issue('#new')] }))) })
    assert.equal(changed.status, 1, changed.text)
    assert.match(changed.text, /web › responsive--button-name:1 node.*not recorded/)
    const pending = await run({ auditUrl: async () => ({
      ...auditResult([]), review: new Map([['color-contrast/bgOverlap', ['原視窗', '1024px']]]),
    }) })
    assert.equal(pending.status, 0, pending.text)
    assert.match(pending.text, /待人工確認 入口頁.*color-contrast\/bgOverlap.*原視窗.*1024px/)
    assert.match(pending.text, /Browser checks complete, manual review pending/)
    assert.doesNotMatch(pending.text, /All apps pass/)
    // 欠債按狀態分開；無宣告不操作，宣告後量不到不得當作通過。
    const appDir = join(appsDir, 'web')
    const path = join(appDir, 'audit-states.json')
    assert.deepEqual(loadAuditStates(appDir), [])
    for (const invalid of [[], [SEARCH_STATE, SEARCH_STATE], [{ ...SEARCH_STATE, role: 'link' }], [{ ...SEARCH_STATE, trigger: '' }], [{ ...SEARCH_STATE, selector: '*' }], [{ ...SEARCH_STATE, id: 'a--b' }]]) {
      writeFileSync(path, JSON.stringify(invalid))
      assert.throws(() => loadAuditStates(appDir), /audit-states.json/)
    }
    for (const invalid of [{ id: '#x', layout: 'header' }, { id: 'x', layout: 'sidebar-row' }, { id: 'x', layout: 'header', size: 48 }, { ...SEARCH_STATE, layout: 'header' }]) {
      writeFileSync(path, JSON.stringify([invalid]))
      assert.throws(() => loadAuditStates(appDir), /audit-states.json/)
    }
    writeFileSync(path, JSON.stringify([{ id: 'row', layout: 'sidebar-row', size: '32px' }]))
    assert.match((await run({})).text, /INSTRUMENT-FAIL.*size 不在 DS 側欄尺寸中/s)
    writeFileSync(path, JSON.stringify([{ id: 'title', layout: 'header' }, SEARCH_STATE]))
    const absent = await run({})
    assert.deepEqual(absent.seen[0].auditStates, [SEARCH_STATE])
    assert.match(absent.text, /INSTRUMENT-FAIL.*#title.*唯一可見/s)
    writeFileSync(path, JSON.stringify([{ id: 'legacy-row', layout: 'sidebar-row', size: 'md' }]))
    for (const rows of [[{}, {}], [{ multiLine: true }], [{ size: 'lg' }]]) {
      const conflict = await run({ auditUrl: async () => auditResult([], [], geometryAt({ 'entry-legacy-row': rows })) })
      assert.match(conflict.text, /INSTRUMENT-FAIL.*#legacy-row.*(唯一可見|data-sidebar-size)/s)
    }
    for (const extra of [{ role: 'menu', returnFocus: true }, { returnFocus: 'true' }, { returnFocus: false }]) {
      writeFileSync(path, JSON.stringify([{ ...SEARCH_STATE, ...extra }]))
      assert.throws(() => loadAuditStates(appDir), /returnFocus/)
    }
    for (const extra of [
      { via: [] }, { via: [null] }, { via: [{ ...FORMAT_STATE.via[0], selector: '*' }] }, { via: [FORMAT_STATE] },
      { next: 'Bold' }, { next: ' Bold ' }, { next: null }, { returnFocus: true }, { key: 'Enter' },
    ]) {
      writeFileSync(path, JSON.stringify([{ ...FORMAT_STATE, ...extra }]))
      assert.throws(() => loadAuditStates(appDir), /audit-states.json/)
    }
    const [menu] = MENU_DIALOG_STATE.via
    for (const extra of [
      { menuDialog: false }, { menuDialog: 'true' }, { via: undefined }, { via: [menu, menu] },
      { via: [{ ...menu, role: 'dialog' }] }, { via: [{ ...menu, menuFor: 'other' }] },
      { role: 'alertdialog' }, { id: 'x"]' }, { selector: 'div' },
    ]) {
      writeFileSync(path, JSON.stringify([{ ...MENU_DIALOG_STATE, ...extra }]))
      assert.throws(() => loadAuditStates(appDir), /audit-states.json/)
    }
    writeFileSync(path, JSON.stringify([MENU_DIALOG_STATE]))
    assert.deepEqual(loadAuditStates(appDir), [MENU_DIALOG_STATE])
    const derived = { id: 'menu--inspect', ...menu, menuFor: 'inspect' }
    const explicit = { id: 'more', ...menu }
    assert.deepEqual(auditTargets(loadAuditStates(appDir)), [derived, MENU_DIALOG_STATE])
    assert.deepEqual(auditTargets([MENU_DIALOG_STATE, explicit]), [MENU_DIALOG_STATE, explicit])
    const different = { ...explicit, name: 'Archive' }
    assert.deepEqual(auditTargets([different, MENU_DIALOG_STATE]), [different, derived, MENU_DIALOG_STATE])
    assert.deepEqual(auditTargets([FORMAT_STATE, { id: 'title', layout: 'header' }]), [FORMAT_STATE])
    const states = Array.from({ length: 9 }, (_, index) => ({ ...SEARCH_STATE, id: 'search-' + index }))
    writeFileSync(path, JSON.stringify(states))
    assert.deepEqual(loadAuditStates(appDir), states)
    writeFileSync(path, JSON.stringify([SEARCH_STATE]))
    const missing = await run({})
    assert.deepEqual(missing.seen[0].auditStates, [SEARCH_STATE])
    assert.equal(missing.status, 1, missing.text)
    assert.match(missing.text, /INSTRUMENT-FAIL.*狀態 search/s)
    const replay = (geometry) => run({ auditUrl: async () => ({ ...auditResult([]), states: [{ id: 'search', violations: [], geometry }] }) })
    const duplicate = await replay([geometryAt()[0], geometryAt()[0]])
    assert.equal(duplicate.status, 1, duplicate.text)
    assert.match(duplicate.text, /INSTRUMENT-FAIL.*狀態 search/s)
    const hidden = await replay(geometryAt(header48(56)))
    assert.equal(hidden.status, 1, hidden.text)
    assert.match(hidden.text, /web › state-search--ui-geometry-chrome-header-height:2 node\(s\), not recorded/)
    // 同一組明細只列一次，入口有登記也不能抵銷狀態的違規。
    const repeated = (geometry) => run({ auditUrl: async () => ({
      ...auditResult([], [], geometryAt(header48(56))),
      states: [{ id: 'search', violations: [], geometry }],
    }) })
    const same = await repeated(geometryAt(header48(56)))
    assert.equal(same.status, 1, same.text)
    assert.match(same.text, /state-search--ui-geometry-chrome-header-height:2 node\(s\), not recorded/)
    assert.match(same.text, /明細同入口 ui-geometry-chrome-header-height，仍獨立判定/)
    assert.equal(same.text.match(/量到 56px,應為 48px/g)?.length, 2, same.text)
    for (const change of [
      row => { row.height = 57 },
      row => { row.label = '其他頁首' },
      row => { row.cls = 'flex h-14' },
      (row, rows) => { rows.push({ ...row }) },
      (_, rows) => { rows.length = 0 },
    ]) {
      const sample = geometryAt(header48(56))
      sample[1].result = geometryResult(header48(56))
      const rows = sample[1].result.measured['chrome-header-height']
      change(rows[0], rows)
      const different = await repeated(sample)
      assert.equal(different.status, 1, different.text)
      assert.doesNotMatch(different.text, /明細同入口/)
      assert.match(different.text, /state-search--ui-geometry-chrome-header-height:.*\n +· 寬 1440px:/)
    }
    writeFileSync(path, JSON.stringify([{ ...SEARCH_STATE, role: 'alertdialog', returnFocus: true }]))
    const focusMissing = await replay(geometryAt())
    assert.equal(focusMissing.status, 1, focusMissing.text)
    assert.match(focusMissing.text, /INSTRUMENT-FAIL.*沒有量到狀態 search 的焦點/s)
    writeFileSync(path, JSON.stringify([FORMAT_STATE]))
    const keyboard = (more) => run({ auditUrl: async () => ({
      ...auditResult([]), states: [{ id: FORMAT_STATE.id, violations: [], geometry: geometryAt(), ...more }],
    }) })
    assert.match((await keyboard({ focus: [] })).text, /INSTRUMENT-FAIL.*完整前置步驟/s)
    assert.match((await keyboard({ via: 2 })).text, /INSTRUMENT-FAIL.*沒有量到狀態 format 的焦點/s)
    assert.equal((await keyboard({ via: 2, focus: [] })).status, 0)
    rmSync(path)
    // BL-734：入口頁以外逐頁量。清單寫壞、有一頁沒量到 = 儀器失效；每一頁、頁上每個狀態各有自己的欠債鍵。
    const pagesPath = join(appDir, 'audit-pages.json')
    const PROJECTS = { id: 'projects', path: '#/projects', role: 'heading', name: 'Projects' }
    assert.deepEqual(loadAuditPages(appDir), [])
    for (const invalid of [[], {}, [{ ...PROJECTS, id: 'a--b' }], [PROJECTS, { ...PROJECTS, path: '#/teams' }], [PROJECTS, { ...PROJECTS, id: 'again' }],
      [{ ...PROJECTS, path: undefined }], [{ ...PROJECTS, path: ' ' }], [{ ...PROJECTS, path: '/' }], [{ ...PROJECTS, path: 'index.html' }], [{ ...PROJECTS, path: '#' }],
      [{ ...PROJECTS, path: 'https://example.com/' }], [{ ...PROJECTS, path: '//example.com/' }], [{ ...PROJECTS, path: 'javascript:alert(1)' }], [{ ...PROJECTS, path: '/%zz' }],
      [{ ...PROJECTS, role: 'button' }], [{ ...PROJECTS, name: '' }], [{ ...PROJECTS, selector: '#x' }], [{ ...PROJECTS, states: [] }], [{ ...PROJECTS, states: [{ ...SEARCH_STATE, role: 'link' }] }]]) {
      writeFileSync(pagesPath, JSON.stringify(invalid))
      assert.throws(() => loadAuditPages(appDir), /audit-pages\.json/, JSON.stringify(invalid))
    }
    writeFileSync(pagesPath, JSON.stringify([PROJECTS, { ...PROJECTS, id: 'team', path: '/teams/7?tab=people', states: [SEARCH_STATE, { id: 'title', layout: 'header' }] }]))
    assert.deepEqual(loadAuditPages(appDir).map(({ id, address, states }) => [id, address, states.length]), [['projects', '/#/projects', 0], ['team', '/teams/7?tab=people', 2]])
    writeFileSync(pagesPath, JSON.stringify([{ ...PROJECTS, path: 'help.html' }]))
    assert.match((await run({})).text, /INSTRUMENT-FAIL.*projects 的 \/help\.html 不在建置結果裡/)
    writeFileSync(pagesPath, JSON.stringify([{ ...PROJECTS, states: [SEARCH_STATE] }]))
    const pageView = (extra = {}) => ({ id: 'projects', violations: [], geometry: geometryAt(), states: [{ id: 'search', violations: [], geometry: geometryAt() }], ...extra })
    const viaPages = (pages, more = {}) => run({ ...more, auditUrl: async () => ({ ...auditResult(normal), pages }) })
    for (const [missing, why] of [
      [undefined, /沒有量到頁面 projects/], [[], /沒有量到頁面 projects/], [[pageView({ id: 'other' })], /沒有量到頁面 projects/],
      [[pageView({ geometry: null })], /頁面 projects 缺 geometry/], [[pageView({ states: [] })], /沒有量到頁面 projects 狀態 search/],
    ]) {
      const blindPage = await viaPages(missing)
      assert.equal(blindPage.status, 1, blindPage.text)
      assert.match(blindPage.text, /INSTRUMENT-FAIL/)
      assert.match(blindPage.text, why)
    }
    const measuredPage = await viaPages([pageView({ links: ['/', '/index.html#/projects', '/#/teams', '/reports'] })])
    assert.equal(measuredPage.status, 0, measuredPage.text)
    assert.deepEqual(measuredPage.seen[0].auditPages.map(({ id, html, auditStates }) => ({ id, html, auditStates })), [{ id: 'projects', html: null, auditStates: [SEARCH_STATE] }])
    assert.match(measuredPage.text, /本次量入口頁、1 個宣告頁面與這些頁面打得開的 1 個宣告狀態/)
    assert.match(measuredPage.text, /頁面 projects \(#\/projects\)：axe 與 UI 幾何已量測，0 條違規/)
    assert.match(measuredPage.text, /頁面 projects 狀態 search \(dialog Search\)：axe 與 UI 幾何已量測，0 條違規/)
    assert.match(measuredPage.text, /有 2 個站內連結沒列進 audit-pages\.json：\/#\/teams、\/reports\n/)
    assert.equal(measuredPage.text.match(/^  UI 幾何量到:/gm).length, 1, '每個 app 只印一次入口頁的量測數(安裝驗收照這個數)')
    // 入口頁登記過的同一條規則蓋不到別頁，也蓋不到別頁的狀態
    const onPage = await viaPages([pageView({ violations: normal, states: [{ id: 'search', violations: normal, geometry: geometryAt() }] })])
    assert.equal(onPage.status, 1, onPage.text)
    assert.match(onPage.text, /web › page-projects--button-name:1 node\(s\), not recorded/)
    assert.match(onPage.text, /web › page-projects--state-search--button-name:1 node\(s\), not recorded/)
    assert.doesNotMatch(onPage.text, /web › button-name/)
    rmSync(pagesPath)
    rmSync(join(root, A11Y_DEBT_BASELINE_PATH))
    // ② 缺 geometry / 讀不到量具 = INSTRUMENT-FAIL
    const blind = await run({ auditUrl: async () => ({ violations: [], devWarnings: [], browserVersion: 'x' }) })
    assert.equal(blind.status, 1, blind.text)
    assert.match(blind.text, /INSTRUMENT-FAIL.*UI 幾何沒有量/s)
    const noModule = await run({ loadUiGeometry: async () => { throw new Error('fixture: tools/ui-geometry missing') } })
    assert.equal(noModule.status, 1, noModule.text)
    assert.match(noModule.text, /INSTRUMENT-FAIL DS UI 幾何量具讀不到/)
    assert.equal(noModule.seen.length, 0, '讀不到量具不開瀏覽器')
    // ③ 沒有鎖定版、有系統瀏覽器、開得出對照頁 → 執行檔交到啟動處,印出名稱與版本
    const checked = []
    const system = await run({ browserFound: () => false, systemBrowser: () => chrome, systemBrowserCheck: async (options) => { checked.push(options.systemBrowser); return opened } })
    assert.deepEqual(checked, [chrome], '對照頁用的就是要量的那一台')
    assert.match(system.text, /對照頁:這台裝好的 Google Chrome 開得出來\(150\.0\.7871\.0\)/)
    assert.equal(system.status, 0, system.text)
    assert.equal(system.seen[0].executablePath, '/opt/google/chrome/chrome')
    assert.match(system.text, /瀏覽器:這台裝好的 Google Chrome\(Playwright channel 'chrome';不是鎖定版\) 150\.0\.7871\.0/)
    const provisioned = await run({ systemBrowserCheck: async () => { throw new Error('有鎖定版不開對照頁') } })
    assert.equal(provisioned.seen[0].executablePath, null, '鎖定版:不帶 executablePath')
    assert.match(provisioned.text, /瀏覽器:setup 裝的鎖定版 Playwright Chromium 150\.0\.7871\.0/)
    // ④ 宣告受限 + 有系統瀏覽器 → 照量;⑤ 宣告受限 + 都沒有 → 沒量到(含 UI 幾何),不開瀏覽器
    writeFileSync(join(root, 'governance', 'npm-registry.json'), JSON.stringify({ schemaVersion: 1, registry: 'http://10.0.0.5:8081/repository/npm/', closedNetwork: true }))
    const closedWithChrome = await run({ browserFound: () => false, systemBrowser: () => chrome, systemBrowserCheck: async () => opened })
    assert.equal(closedWithChrome.seen.length, 1, closedWithChrome.text)
    assert.doesNotMatch(closedWithChrome.text, new RegExp(DECLARED_UNMEASURED_MARKER))
    const closedNothing = await run({ browserFound: () => false, systemBrowser: () => null })
    assert.equal(closedNothing.status, 0, closedNothing.text)
    assert.equal(closedNothing.seen.length, 0)
    assert.match(closedNothing.text, new RegExp(`${DECLARED_UNMEASURED_MARKER}audit:a11y 的瀏覽器量測.*DS UI 幾何`))
    // ⑥ BL-738:宣告受限 + 有系統瀏覽器但開不出對照頁(794ff5b10 CI 封閉格那種空白頁)→ 沒量到、結束碼 0、不開 app 的頁面;原因指名那一台
    const closedBlank = await run({ browserFound: () => false, systemBrowser: () => chrome, systemBrowserCheck: async () => blank })
    assert.equal(closedBlank.status, 0, closedBlank.text)
    assert.equal(closedBlank.seen.length, 0, '對照頁開不出來就不去量 app(不把儀器失效算到 app 頭上)')
    assert.match(closedBlank.text, new RegExp(`${DECLARED_UNMEASURED_MARKER}audit:a11y 的瀏覽器量測.*這台裝好的 Google Chrome 在這裡開不出對照頁`))
    assert.match(closedBlank.text, /not a WCAG pass/, '沒量到不冒充通過')
    // ⑦ 同上但沒宣告受限 → INSTRUMENT-FAIL 紅(對照組:拿掉宣告就紅)
    writeFileSync(join(root, 'governance', 'npm-registry.json'), JSON.stringify({ schemaVersion: 1, registry: 'http://10.0.0.5:8081/repository/npm/' }))
    const openBlank = await run({ browserFound: () => false, systemBrowser: () => chrome, systemBrowserCheck: async () => blank })
    assert.equal(openBlank.status, 1, openBlank.text)
    assert.equal(openBlank.seen.length, 0)
    assert.match(openBlank.text, /INSTRUMENT-FAIL audit:a11y 的瀏覽器量測沒有可用的瀏覽器:.*開不出對照頁/)
    // ⑧ BL-738 對照組:宣告受限 + 對照頁開得出來、app 的頁面卻沒渲染 → 不是環境限制,宣告受限也照樣 INSTRUMENT-FAIL 紅
    //(突變「宣告 closedNetwork 時 ConsumerAppRenderError 不記錯」→ 這一格紅)
    writeFileSync(join(root, 'governance', 'npm-registry.json'), JSON.stringify({ schemaVersion: 1, registry: 'http://10.0.0.5:8081/repository/npm/', closedNetwork: true }))
    const appBlank = await run({ browserFound: () => false, systemBrowser: () => chrome, systemBrowserCheck: async () => opened, auditUrl: async () => { throw new ConsumerAppRenderError({ app: 'web', cause: new Error('empty document root') }) } })
    assert.equal(appBlank.status, 1, appBlank.text)
    assert.equal(appBlank.seen.length, 1, '對照頁開得出來 → 照量 app')
    assert.match(appBlank.text, /INSTRUMENT-FAIL app「web」的頁面沒有渲染出來 —— empty document root/)
    assert.doesNotMatch(appBlank.text, new RegExp(DECLARED_UNMEASURED_MARKER), 'app 空白不得被讀成環境限制的沒量到')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
  console.log('✅ consumer UI geometry:contract == regenerated (quote / marker mutation named red) + judge table per kind + instrument blind = red + ui-geometry-* in the debt list (red → --record → green) + system Chrome/Edge before 沒量到')
}

// --decision-table:只跑欠債清單的判定表與對照組(不起瀏覽器,約 1 秒;CI verify-static 跑這一段)
if (process.argv[2] === CHILD_FLAG) {
  process.exitCode = await runFixtureChild(process.argv[3], process.argv[4])
} else if (process.argv[2] === '--decision-table') {
  runAcceptedContrastCitation()
  await runAcceptedContrastMarkup()
  await runTextFitDecisionTable()
  await runDebtDecisionTable()
  await runDevWarningDecisionTable()
  await runBrowserLaunchDecisionTable()
  await runDeclaredRestrictedDecisionTable()
  await runUiGeometryDecisionTable()
  // 明寫結束碼:判定表在本程序裡跑 react-dom/server,React 19 的那一份留著事件迴圈裡的東西,印完不結束(同 field-label-binding-invariant.mjs)。任一格錯是丟例外,走不到這裡
  process.exit(0)
} else if (process.argv[2] === '--pages') {
  // 只跑逐頁打開那一段(BL-734;約半分鐘)
  await runAuditPagesBrowserProbe()
} else if (process.argv[2] === '--text-fit') {
  // 只跑截字與撐破那一段(起一次瀏覽器,約 20 秒)
  await runTextFitDecisionTable()
  await runTextFitBrowserProbe()
} else {
  await runDebtDecisionTable()
  await runDevWarningDecisionTable()
  await runBrowserLaunchDecisionTable()
  await runDeclaredRestrictedDecisionTable()
  await runUiGeometryDecisionTable()
  await runMetaTest()
  await runTextFitBrowserProbe()
  await runUiGeometryBrowserProbe()
  await runAuditPagesBrowserProbe()
  await runSystemBrowserControlProbe()
  process.exit(process.exitCode ?? 0) // 理由同 --decision-table 那一支
}
