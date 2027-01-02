// ═══════════════════════════════════════════════════════════════════════════
// Playwright 啟動參數的單一來源
// ═══════════════════════════════════════════════════════════════════════════
//
// @implements packages/design-system/ds-canonical/rules/story-rules.md#Storybook 版本與匯入路徑 「`throwPlayFunctionExceptions` 預設為 `false`，須由 `openStory` 檢查渲染錯誤，畫面出現不能證明互動測試通過。」
//
// **為什麼有這個檔**(2026-09-07):
// 全 repo 有 20 支以上的腳本各自寫 `chromium.launch({ headless: true })`,
// 而本 repo 的沙箱**少了 `--single-process --no-sandbox` 就起不了 Chromium**。
// 結果是:有 SKIPPED-ENV 守衛的腳本一路回 exit 0(看起來綠的,其實一條都沒驗);
// 沒有守衛的直接爆掉。實測 `data-table-invariants.mjs` 的 322 條不變條件
// **在本機從來沒有真的執行過** —— 補上參數後才第一次跑起來(而且全過)。
//
// 這是「同一個值散在 20 幾處」的典型(M17):任何一支忘了寫,它就靜靜地不驗任何東西。
//
// `--single-process`:沙箱不給開 zygote / 多程序。
// `--no-sandbox`:外層已經有沙箱,Chromium 自己的那層起不來。
// 實測(2026-09-07)三種組合:只給 `--no-sandbox` 起不來、什麼都不給也起不來,**兩個都要**。
//
// ⚠️ **`--single-process` 的代價:開不了第二個 browser context。**
// 需要多個 context(不同 deviceScaleFactor / 不同權限)的腳本,要**每種情境重開一次瀏覽器**,
// 不能在同一個 browser 上 `newContext()` —— 那會「第一個過、第二個當場崩」,
// 症狀是跑到一半才爆,很容易被誤讀成別的問題(`test-devmode-geometry-invariant.mjs` 踩過)。
// 同一個 context 內開多個 page 也不穩,長流程建議一個 page 走完。
//
// 用法:
//   用法:從 scripts 底下的閘 import 本檔的 launchBrowser(相對路徑 lib/launch-browser.mjs)。
//   (這行刻意不寫成 import 語句:相依閉包掃描器連註解裡的 import 也會算,寫成語句會讓本檔看起來 import 自己。)
//   const browser = await launchBrowser()                       // 起不來會丟例外
//   const browser = await launchBrowser({ headless: false })     // 覆寫任何選項
//   const browser = await launchBrowserOrSkip()                  // 起不來 → SKIPPED-ENV exit 0;必需瀏覽器的 lane → BROWSER-REQUIRED exit 1
//   const browser = await launchBrowserOrSkip({}, { cleanup: () => server.stop(), hint: '…' })   // 退出前先收尾
//   requireStorybookBuild(join(STATIC, 'index.json'))            // 沒有建置 → 印 MISSING-BUILD 並 exit 2(缺前置)
//   requireFreshStorybookBuild(STATIC, ['packages/design-system/src/components/X/x.tsx'])   // 沒有建置 → MISSING-BUILD;建置不是從 HEAD(+ 現在的未提交改動)建的 → STALE-BUILD exit 2(唯一實作,見該函式)
//   await openStory(page, url, { … })                            // 開 story 並證明真的渲染完成(見下方 openStory 區塊;含圖片就緒)
//   await openStory(page, url, { demoImages: 'network' })        // 要跟已提交基準圖比 / 寫基準 / 給人看的截圖:示範圖照常向遠端要真圖
//   const ledger = trackImageRequests(page)                      // 互動之後要截圖:互動前開帳本 ……
//   await waitForImages(page, { ledger }); ledger.dispose()       // …… 互動後等每張圖載完,再等版面靜止(與 openStory 同一份判定)
//   await openStory(page, url, { code: false })                  // 只給對照組:不等延遲載入的程式片段(預設會等,互動後的等待也會;見「程式片段就緒」區塊)
//   describeDeterministicImageFailures(r.images.deterministicFailures, { label })   // 拍照 / 寫基準的程式:確定性破圖照拍,但一定印出來
//   await waitForStoryRender(frame, { storyId })                 // 不是導覽觸發的切換(管理介面點側欄)也用同一份判定
//   await settleAfterInteraction(page, { frames: 10 })           // 點開浮層 / 按鍵之後等版面真的停了(取代固定睡眠;ok:false = 儀器失效)
//   await openStory(page, url, { pendingTimers: true })           // 另等「排隊中的短計時器」(Tooltip 500ms 延遲開啟等);之後的 waitForImages /
//   await waitForImages(page, { ledger, pendingTimers: true })    //   settleAfterInteraction 也帶 pendingTimers: true(見「計時器帳本」區塊)
//   await prepareStableScreenshot(page, { label }); await page.screenshot(…)   // 要逐位元組可重現的截圖:無限動畫停在第 0 毫秒、清圖片快取重新光柵(「截圖前的確定性」)
//   await waitForDocsRender(frame, { docsId, timeoutMs })        // docs 頁真的渲染出來(docs 沒有 story 的 render phase,判定見該函式)
//   const at = await ownSurfacePosition(handle)                  // 觸發欄位自己的表面(不在 Tag / 頭像 / 按鈕上);交給 handle.click({ position: at.position })
//   await parkPointer(page)                                      // 開關浮層之後把指標停到中性位置(不留在會滑過開卡片的東西上)

import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { appendFileSync, existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deflateSync } from 'node:zlib'
import { chromium } from 'playwright'
import { launchProvisionedChromium } from './playwright-runtime.mjs'
import { createRenderHealthMonitor } from './storybook-render-health.mjs'
import { attachStaticRoutes } from './static-route-registry.mjs'
import { uncommittedPaths } from './storybook-static-snapshot.mjs'

// 標準輸出與標準錯誤接到管線時(CI 每一步都是)Node 只先送一部分、其餘排隊:丟錯或 process.exit 結束,排隊的就不見,日誌最後幾行變成別的地方的。
// 改成寫完才往下(2026-12-29 實測:900 行接管線後丟錯,原本只到 336 行)。每支瀏覽器閘都 import 本檔,放這裡就都有。
for (const out of [process.stdout, process.stderr]) out._handle?.setBlocking?.(true)

/** 本 repo 沙箱起得了 Chromium 的必要參數。 */
export const SANDBOX_ARGS = ['--single-process', '--no-sandbox']

/**
 * 這台裝好的完整版 Google Chrome / Microsoft Edge(audit-consumer-a11y 找不到鎖定版時用的;playwright-runtime.mjs findSystemChromium)的啟動參數:
 * SANDBOX_ARGS 拿掉 `--single-process`(BL-738,2026-12-19)。`--single-process` 是給 setup 裝的 chromium-headless-shell(舊 headless)在受限沙箱起得來用的;
 * 完整版 Chrome 的 headless 是新 headless(舊 headless 自 Chrome 132 起只剩獨立的 chrome-headless-shell:https://developer.chrome.com/docs/chromium/headless)。
 * 有回報新 headless 帶 `--single-process` 會崩(https://github.com/hardkoded/puppeteer-sharp/issues/2512,回報者跑的是 chrome.exe、啟動就崩;維護者說「I think」它比較是
 * chromium 的旗標、不是 chrome 的,也說「not 100% sure」)—— 這撐得住「完整版 Chrome 不要帶它」,撐不住「帶它會空白頁」。
 * 錨例:0.1.0-beta.168 整合分支 794ff5b10 的 CI,封閉格(GitHub ubuntu runner 內建 Chrome)帶 SANDBOX_ARGS 開 Chrome,頁面 15 秒內根節點一直是空的、
 * 沒有任何資源失敗 → INSTRUMENT-FAIL。**空白是否由 `--single-process` 造成是推論、沒有實測**;驗收靠共用安裝驗證 http-closed 格在 GitHub runner 讀回
 *(registry-install-verification.mjs judgeClosedCellA11y:要印「瀏覽器:這台裝好的 …」與「UI 幾何量到」)。推論錯了也不會靜默:對照頁開不出來 → 那一格紅並指名。
 * DS repo 本機沙箱(macOS)2026-12-19 實測:Google Chrome 159 與 Chrome for Testing 147 帶不帶 `--single-process` 都起不來(ProcessSingleton),
 * 拿掉它沒有讓這裡原本起得來的變成起不來;起不來時怎麼判見 audit-consumer-a11y.mjs browserMeasurementPlan(對照頁)。
 */
export const SYSTEM_BROWSER_ARGS = Object.freeze(SANDBOX_ARGS.filter((arg) => arg !== '--single-process'))

/**
 * launchBrowser 帶哪一組參數:開這台自己裝好的完整版 Chrome / Edge(GOVERNANCE_BROWSER_CHANNEL,playwright-runtime.mjs)時不帶 `--single-process`,
 * 理由同 SYSTEM_BROWSER_ARGS;GitHub 的 Windows / macOS runner 是完整機器、沒有外層沙箱,也不帶。其餘 Linux 與本機照舊。
 */
export const launchArgsFor = (platform = process.platform, env = process.env) => (env.GOVERNANCE_BROWSER_CHANNEL || (env.GITHUB_ACTIONS === 'true' && platform !== 'linux') ? SYSTEM_BROWSER_ARGS : SANDBOX_ARGS)

/**
 * 「剛開就自己關掉」:Playwright 等瀏覽器連上時,瀏覽器自己結束了(當掉)。只對這一種再開一次:還沒有頁面、還沒有任何判定,
 * 重開不會把紅變成綠;第二次又掛就照原樣丟出去。找不到執行檔、參數錯、等到逾時都不是這一種,不重開。
 * 錨(2026-12-24):夜間整套最近五輪有三輪各紅在這裡(run 51237944262 browser-4、51338803769 browser-3、51499207979 browser-5 與 browser-6),
 * 夜間沒有自動重跑,一格要重跑約一小時。每次重開都印 BROWSER-RELAUNCH 與瀏覽器結束的原因;執行器給了檔名就另記一份(browser-gate-markers.mjs)。
 */
const CLOSED_WHILE_LAUNCHING = /Target page, context or browser has been closed/
/** 訊號與結束碼只在 Playwright 錯誤訊息後段的 Browser logs 裡;失敗時只印第一行,所以在這裡挑出來 */
const browserEndReason = (message) => [...message.matchAll(/<process did exit: ([^>]+)>|(Received signal [\w ]+)/gu)].map(([, exit, signal]) => exit ?? signal).join(';') || '沒有留下訊號或結束碼'
/**
 * 跑一次 launch(回瀏覽器的函式);剛開就自己關掉 → 再跑一次。launchBrowser 與不經它、自己選瀏覽器的 audit-consumer-a11y.mjs 共用
 *(2026-12-28 夜間 run 52260407432 core-3:後者先前沒有這一步,瀏覽器當掉一次就整支 INSTRUMENT-FAIL)。
 */
export async function launchAgainIfClosedAtStart(launch) {
  try {
    return await launch()
  } catch (error) {
    const message = String(error?.message ?? error)
    if (!CLOSED_WHILE_LAUNCHING.test(message)) throw error
    const note = `${BROWSER_RELAUNCH_MARKER}: 瀏覽器剛開就自己關掉(${browserEndReason(message)}),再開一次(還沒開任何頁面,什麼都還沒量;再掛一次就照原樣失敗)`
    console.error(`⚠️  ${note}`)
    if (process.env[BROWSER_RELAUNCH_LOG_ENV]) appendFileSync(process.env[BROWSER_RELAUNCH_LOG_ENV], `${note}\n`)
    return launch()
  }
}

/**
 * 每個瀏覽器自己的行程編號(還沒回、問不到 = 沒有),關不掉時用來強制結束它(closeBrowserBetweenRounds)。從它自己那條連線問來,不會是別人開的瀏覽器。
 * 一開好就問、不等:關的時候才問的話,那時已經不回應的瀏覽器永遠不會回,連關閉都送不出去。
 * @type {WeakMap<object, Promise<number | null>>}
 */
const browserPids = new WeakMap()
async function askBrowserPid(browser) {
  try {
    const { processInfo } = await (await browser.newBrowserCDPSession()).send('SystemInfo.getProcessInfo')
    return processInfo.find(({ type, id }) => type === 'browser' && id > 1)?.id ?? null
  } catch { return null }
}

/**
 * 讓這個瀏覽器的 close() 最多等 capMs:還沒關掉就強制結束它,close() 等它真的結束才回來(下一輪開始時它已經不在,不會搶處理器)。
 * 為什麼在這裡做:Playwright 自己的上限是 30 秒(原因見 closeBrowsersAtExit),逐支改用 closeBrowserBetweenRounds 會漏 ——
 * GitHub 上捲軸跟隨那支每一輪空等 30 秒,一步 11 分多半在等。close() 丟的錯照原樣往外丟;問不到行程編號的照舊由 Playwright 在 30 秒後強制關。
 */
function capClose(browser, capMs) {
  const close = browser.close.bind(browser)
  browser.close = async (...closeArgs) => {
    const timer = setTimeout(async () => {
      const pid = await Promise.race([browserPids.get(browser), null]) // 還沒回就當沒有,不等
      if (pid) try { process.kill(pid, 'SIGKILL') } catch { /* 剛好自己結束了 */ }
    }, capMs)
    try { return await close(...closeArgs) } finally { clearTimeout(timer) }
  }
}

/**
 * 給不經 launchBrowser、自己選瀏覽器的程式用(audit-consumer-a11y.mjs、dogfood-prepublish-verify.mjs):開好就接上同一個關閉上限,回同一個瀏覽器。
 * 它們帶 SANDBOX_ARGS 的 --single-process,一樣會收到關閉卻不結束、每次空等 30 秒。
 */
export function capBrowserClose(browser, capMs = BROWSER_CLOSE_CAP_MS) {
  browserPids.set(browser, askBrowserPid(browser))
  capClose(browser, capMs)
  return browser
}

/**
 * 起 Chromium。開出來的每個 context(newContext / newPage)都接上 static-route-registry.mjs 登記的請求攔截供檔
 *(2026-12-13:本機不准開連接埠時,a11y-static-server.mjs 改登記攔截;沒有任何登記時什麼都不裝,行為不變)。
 * 用 setup 裝好、與 package-lock 對版的那一份瀏覽器(playwright-runtime.mjs launchProvisionedChromium,BL-021:映像的
 * PLAYWRIGHT_BROWSERS_PATH 只有別版時不再撞上;找不到時錯誤第一行指名要的 revision 與安裝法)。
 * browser.close() 有上限(capClose):直接 `await browser.close()` 的檢查也不會每次空等 30 秒。
 * 第二個參數只給測試注入(browserType / root / environment / closeCapMs);一般呼叫不用給。
 */
export async function launchBrowser(options = {}, { browserType = chromium, closeCapMs = BROWSER_CLOSE_CAP_MS, ...launchContext } = {}) {
  const { args = [], ...rest } = options
  const browser = await launchAgainIfClosedAtStart(() => launchProvisionedChromium(browserType, { headless: true, ...rest, args: [...launchArgsFor(), ...args] }, launchContext))
  capBrowserClose(browser, closeCapMs)
  const newContext = browser.newContext.bind(browser)
  browser.newContext = async (...contextArgs) => attachStaticRoutes(await newContext(...contextArgs))
  const newPage = browser.newPage.bind(browser)
  browser.newPage = async (...pageArgs) => {
    const page = await newPage(...pageArgs)
    await attachStaticRoutes(page.context())
    return page
  }
  return browser
}

// ═══════════════════════════════════════════════════════════════════════════
// 「這次沒跑 / 沒量到」的機讀標記 —— 閘印、lib/gate-selftest-meta.mjs 認,兩邊都從這裡取(M17)
// ═══════════════════════════════════════════════════════════════════════════
//
// **為什麼要有明確標記**(2026-09-25):gate-selftest-meta 原本把「退出碼 2」一律讀成「起不了環境 → 略過」,
// 而 openStory 上線後十支瀏覽器閘在 story 開不起來時(儀器失效)也是 exit 2 —— 於是真正的儀器失效
// 在 meta-test 裡被印成「略過」、exit 0(M37:沒量到被讀成沒發生)。退出碼在各閘之間本來就不一致,
// 能當判據的只有閘**主動、明確**印出的標記:
//   SKIPPED-ENV      起不了 Chromium,而且這個 lane 沒宣告必需瀏覽器 → 略過(誠實地說「沒驗」)
//   BROWSER-REQUIRED 起不了 Chromium,但這個 lane 宣告 GOVERNANCE_BROWSER_REQUIRED=1 → 紅(不准略過)
//   MISSING-BUILD    沒有 storybook 建置(gate-meta lane 的拋棄式快照裡本來就沒有)→ 缺前置,略過
//   STALE-BUILD      建置比原始碼舊 → 缺前置,略過
//   INSTRUMENT-FAIL  儀器失效:開了卻沒量到(StoryRenderInstrumentError / 建置快照不完整)→ 紅,**絕不略過**
// 五個標記的值住在 browser-gate-markers.mjs(不載入任何套件;0.1.0-beta.162:direct-run.mjs 從這裡 import 標記,
// 連帶把 playwright 拉進沒裝套件的排程 job,packaging-canary「Rule-provenance debt due dates」run 47904799887 因此紅)。
import {
  BROWSER_RELAUNCH_LOG_ENV, BROWSER_RELAUNCH_MARKER,
  BROWSER_REQUIRED_MARKER, INSTRUMENT_FAIL_MARKER, MISSING_BUILD_MARKER, SKIPPED_ENV_MARKER, STALE_BUILD_MARKER,
} from './browser-gate-markers.mjs'
export { BROWSER_REQUIRED_MARKER, INSTRUMENT_FAIL_MARKER, MISSING_BUILD_MARKER, SKIPPED_ENV_MARKER, STALE_BUILD_MARKER }

/**
 * 等 story 各段訊號(渲染完成 / waitFor / 請求結束)的預設天花板。成功一律由訊號本身決定,天花板只在訊號永遠不來時才用到
 * (放寬不會造成假綠,只讓慢的機器多等一會兒;M32 第四題)。要跟 openStory 同一個上限的閘 import 這一份,不另寫 30 秒
 * (0.1.0-beta.161 trig2c,BL-279:同值只留一份)。
 */
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「Playwright 自己的預設等待上限是 30 秒(30000 毫秒)」
export const STORY_WAIT_CAP_MS = 30_000

// **必需瀏覽器的 lane**(2026-09-25):CI 的瀏覽器 job 裝好 Chromium 就是為了跑這些閘,在那裡起不了瀏覽器
// 不是「環境沒有瀏覽器」而是「這個 job 壞了」—— 印 SKIPPED-ENV、exit 0 等於整批閘靜默通過(M37)。
// 這些 job 在 job 層宣告 `GOVERNANCE_BROWSER_REQUIRED: '1'`(.github/workflows/ci.yml;
// infra/governance/test/ci-workflow-scope.test.mjs 斷言「裝 Chromium 的 job 必須宣告、沒瀏覽器的 job 不得宣告」)。
export const BROWSER_REQUIRED_ENV = 'GOVERNANCE_BROWSER_REQUIRED'
/**
 * 目前這個 lane 是否宣告「必需瀏覽器」:'1' = 是;未設 / 空字串 / '0' = 否。
 * **其他值一律丟例外**(例:'true'、'yes')—— 寫錯值卻被當成「否」,等於 CI 以為自己有把關、實際照舊靜默略過(M37)。
 */
export function isBrowserRequired(env = process.env) {
  const value = env[BROWSER_REQUIRED_ENV]
  if (value === '1') return true
  if (value === undefined || value === '' || value === '0') return false
  throw new Error(`${BROWSER_REQUIRED_ENV} 只接受 '1'(必需瀏覽器)或 '0' / 未設,實得 ${JSON.stringify(value)} —— 寫錯的值不得被當成「不必需」`)
}

/**
 * 起不了 Chromium 之後的**唯一**政策(launchBrowserOrSkip 與各閘自己 try/catch 的地方都走這裡):
 *   一般環境 → 印 SKIPPED-ENV、exit 0(誠實地說「這次沒驗」);
 *   GOVERNANCE_BROWSER_REQUIRED=1 → 印 BROWSER-REQUIRED、exit 1(必需瀏覽器的 lane 不准略過)。
 * 兩條路都先跑 cleanup(例:停掉靜態伺服器)。**不回傳。**
 * @param {unknown} error launch 丟出的例外
 * @param {{ cleanup?: () => unknown, hint?: string }} [options]
 */
export async function exitOnBrowserLaunchFailure(error, { cleanup = null, hint = '' } = {}) {
  const reason = String(error?.message || error).split('\n')[0]
  try { await cleanup?.() } catch { /* 收尾失敗不改變判定 */ }
  if (isBrowserRequired()) {
    console.error(`✗ ${BROWSER_REQUIRED_MARKER}:無法啟動 Chromium(${reason})`)
    console.error(`  這個 lane 宣告 ${BROWSER_REQUIRED_ENV}=1(CI 的瀏覽器 job):起不了瀏覽器 = 這次什麼都沒驗 = 紅,不得當成略過。`)
    process.exit(1)
  }
  console.error(`⚠️  ${SKIPPED_ENV_MARKER}: 無法啟動 Chromium(${reason})`)
  if (hint) console.error(`   ${hint}`)
  process.exit(0)
}

/**
 * 起不了瀏覽器時交給 exitOnBrowserLaunchFailure:一般環境 SKIPPED-ENV exit 0,必需瀏覽器的 lane exit 1。
 *
 * **只給真的可能在無瀏覽器環境跑的腳本用。** 在一般環境用它就要接受「這次什麼都沒驗」也是 exit 0 ——
 * 所以 CI 裡跑它的 job 必須宣告 GOVERNANCE_BROWSER_REQUIRED=1(不然就會重演上面那個 322 條的狀況)。
 * @param {object} [options] 傳給 launchBrowser(chromium.launch)的選項
 * @param {{ cleanup?: () => unknown, hint?: string }} [onFailure] 起不來時先收尾、再印的補充說明
 */
export async function launchBrowserOrSkip(options = {}, onFailure = {}) {
  try {
    return await launchBrowser(options)
  } catch (error) {
    return exitOnBrowserLaunchFailure(error, onFailure)
  }
}

/** closeBrowsersAtExit / closeBrowserBetweenRounds 等瀏覽器自己關掉的上限(毫秒)。正常關閉不到 1 秒;這只是收尾上限,不是判定條件。 */
// @value-role: output-cap — 收尾時等瀏覽器自己關掉的上限,等不到就照原 exitCode 結束行程,或接著跑下一輪;不是通過與否的判準(判定的 exitCode 在閘的 try 裡設)
export const BROWSER_CLOSE_CAP_MS = 5_000

/**
 * 閘的最後一步:同時關掉這幾個瀏覽器,最多等 capMs;等不到就結束行程(0.1.0-beta.167)。
 *
 * 為什麼:Playwright 的 browser.close() = 送 Browser.close、跟 30 秒(DEFAULT_PLAYWRIGHT_TIMEOUT)賽跑,逾時才 SIGKILL
 *(playwright-core lib/server/browserType.js closeOrKill)。SANDBOX_ARGS 的 --single-process Chromium 收到 Browser.close 不一定結束,
 * 每個關不掉的瀏覽器就讓行程多等 30 秒;那個計時器沒有 unref,不 await 它行程也照樣撐著。一個閘依序關 N 個瀏覽器,印完最後一行後
 * 最多多等 N × 30 秒(DS repo 專用的實測:escape-and-focus 閘每格三條 lane 加主瀏覽器,固定多等 60 / 90 秒 = 2 / 3 個 × 30 秒)。
 * Playwright 在行程 exit 時對它起的每個瀏覽器 SIGKILL 整個行程群組並清暫存資料夾(lib/server/utils/processLauncher.js 的 exitHandler),
 * 所以判定印完後直接結束是安全的。
 *
 * 規矩:只在判定與輸出都完成後呼叫(放在最外層 finally);呼叫端的 catch 要把非預期例外印出來並設 exitCode = 1,
 * 不能往外丟 —— 這裡的 process.exit 會吞掉 finally 正在傳遞的例外(exit 0 = 假綠)。
 * 全部在時限內關掉 → 回傳 'closed'、不呼叫 exit(行程照以前自然結束)。
 * 兩面(DS repo 專用):scripts/tests/test-close-browsers-at-exit.mjs。使用端沒有這支測試:自己的閘同時開多個瀏覽器時同樣放在最外層 finally 呼叫,
 * 關不掉時會印「· 收尾:N 個瀏覽器 … 秒內沒有全部關掉」,行程以原 exitCode 結束。
 * @param {Array<{ close: () => Promise<unknown> } | null | undefined>} browsers
 * @param {{ capMs?: number, exit?: (code: number | undefined) => void, log?: (line: string) => void }} [options]
 * @returns {Promise<'closed' | 'exited'>}
 */
export async function closeBrowsersAtExit(browsers, { capMs = BROWSER_CLOSE_CAP_MS, exit = (code) => process.exit(code), log = (line) => console.log(line) } = {}) {
  const list = browsers.filter(Boolean)
  let timer
  const outcome = await Promise.race([
    Promise.allSettled(list.map((browser) => browser.close())).then(() => 'closed'),
    new Promise((resolveCap) => { timer = setTimeout(() => resolveCap('cap'), capMs) }),
  ])
  clearTimeout(timer)
  if (outcome === 'closed') return 'closed'
  log(`· 收尾:${list.length} 個瀏覽器 ${capMs / 1000} 秒內沒有全部關掉 —— 判定已印完,直接結束行程(Playwright 結束時強制關掉並清暫存,不再等每個 30 秒的關閉上限)`)
  // 管線輸出在部分平台是非同步寫:先等 stdout / stderr 寫完再結束,免得截掉判定行
  await Promise.all([process.stdout, process.stderr].map((stream) => new Promise((flushed) => stream.write('', () => flushed()))))
  exit(process.exitCode)
  return 'exited'
}

/**
 * 一支檢查依序開很多次瀏覽器時,**每一輪**的收尾:等它自己關掉,最多等 capMs 就往下走,不結束行程(0.1.0-beta.168)。
 *
 * 為什麼:原因同 closeBrowsersAtExit —— 關不掉的瀏覽器每個要等 30 秒,一輪開一個就多等「輪數 × 30 秒」,撞到夜間的單支上限。
 * 時限到了還沒關掉 → 直接強制結束那個瀏覽器,Playwright 的 30 秒計時器跟著收掉:不然最後一輪沒關掉時,自然結束的行程會被它撐住
 *(2026-12-28,GitHub 上每支約多等 30 秒,夜間現況與 `--selftest` 兩個行程各一次,`picker-open` 本機 61 秒、GitHub 127 秒)。
 * 判定與輸出在這之前都做完了,強制結束不影響結果。沒有行程編號的(不是 launchBrowser 開的、問不到)照舊由 Playwright 在 30 秒後強制關。
 * 同時開好幾個的一起關,一個一個等會把時限乘上個數。
 * close() 丟的錯照原樣往外丟(過了時限才丟的不處理)。
 * 兩面(DS repo 專用):scripts/tests/test-close-browsers-at-exit.mjs。
 * @param {{ close: () => Promise<unknown> } | null | undefined} browser
 * @param {{ capMs?: number, log?: (line: string) => void }} [options]
 * @returns {Promise<'closed' | 'cap'>}
 */
export async function closeBrowserBetweenRounds(browser, { capMs = BROWSER_CLOSE_CAP_MS, log = (line) => console.log(line) } = {}) {
  if (!browser) return 'closed'
  let timer
  try {
    const outcome = await Promise.race([
      browser.close().then(() => 'closed'),
      new Promise((resolveCap) => { timer = setTimeout(() => resolveCap('cap'), capMs) }),
    ])
    if (outcome === 'cap') {
      const pid = await Promise.race([browserPids.get(browser), null]) // 還沒回就當沒有,不等
      log(`· 收尾:這一輪的瀏覽器 ${capMs / 1000} 秒內沒有關掉 —— 不再等,${pid ? '強制結束它' : 'Playwright 會強制關掉它'},接著往下跑`)
      if (pid) try { process.kill(pid, 'SIGKILL') } catch { /* 剛好自己結束了 */ }
    }
    return outcome
  } finally {
    clearTimeout(timer)
  }
}

/**
 * 沒有 storybook 建置 → 印 MISSING-BUILD、exit 2(缺前置,不是產品裁決)。有的話什麼都不做。
 * gate-meta lane 在拋棄式快照裡跑,那裡本來就沒有 storybook-static;meta-test 只在看到這個標記時才准略過
 *(不再認「退出碼 2」—— 那也是儀器失效的退出碼)。CI 的瀏覽器 job 一定先 build,這條在那裡照樣是紅。
 * @param {string} path 建置裡必須存在的檔(通常是 index.json / index.html / iframe.html)
 * @param {string} [hint] 怎麼補(預設:先跑 npm run build-storybook)
 */
export function requireStorybookBuild(path, hint = '先跑 `npm run build-storybook`') {
  if (existsSync(path)) return
  console.error(`✗ ${MISSING_BUILD_MARKER}:找不到 ${path} —— ${hint}(缺前置,不是產品裁決)`)
  process.exit(2)
}

// ═══════════════════════════════════════════════════════════════════════════
// requireFreshStorybookBuild —— 「建置存在、而且就是從被驗的原始碼現在的內容建的」的**唯一**實作(2026-09-27,待辦總帳 C5;2026-12-14 BL-499 改以 commit 判)
// ═══════════════════════════════════════════════════════════════════════════
//
// **為什麼收成一支**:此前 16 支瀏覽器閘各自寫一份 stale-build 守衛,寫法五花八門 ——
//   · 拿來比的建置檔不同(index.html / index.json / iframe.html 三種);
//   · 有的印 STALE-BUILD exit 2(gate-selftest-meta 認得 → 略過),有的印自己的句子 exit 1(header-tabs-slot、
//     storybook-smoke-test:meta-test 把「建置過時」讀成**閘紅**);
//   · 兩支用 `existsSync(f) && …` 包住 —— 原始碼一改名,守衛就**靜靜關掉**(M37:「守衛存在」被當成「守衛在跑」);
//   · 有的遞迴掃整棵 src、有的只列幾個檔、有的只掃一層目錄。
// 修一份其他十五份不會跟著好,正是 M17 禁止的平行實作。
//
// 判準(要保證的性質逐字):**這份建置的輸入 = 被列出的原始碼現在的內容。**(2026-12-14 BL-499 改寫;原判準見下方「mtime 退路」)
//   身分 = 建置時寫進 build-info.json 的 commit(scripts/gates/static/gen-build-info.mjs)+ 建置當時的未提交改動(同檔 dirty):
//   · commit ≠ HEAD → STALE-BUILD exit 2(不看任何時間:CI 的瀏覽器 job 改從共用 artifact 取建置,下載後的 mtime 是「下載的時間」,
//     證明不了它是哪個 commit 建的 —— 舊判準在這裡會把別的 commit 的 artifact 判成新鮮,M37);
//   · commit = HEAD → 被列的原始碼裡,只有「現在有未提交改動」或「建置當時有未提交改動」的檔可能跟建置不同(其餘的內容由 commit 決定),
//     只比這幾個檔:任一個比建置新(或建置後被刪)→ STALE-BUILD exit 2;建置當時改過、之後改回去的檔也在內;
//   · mtime 退路:build-info.json 沒有 commit(`--dev-build` 那種直接 storybook build 的、消費端沒寫 build-info 的建置)、讀不到 HEAD、
//     或讀不到兩邊的未提交清單 → 用原判準「最早寫出的輸出檔不早於任何被列原始碼的最後修改時間」。
//     要求「一定要能核對 commit」的呼叫端(CI 從 artifact 還原那一步,scripts/lib/browser-build-artifact.mjs)傳 requireCommit: true,
//     這時沒有 commit / 讀不到 HEAD 一律 STALE-BUILD,不走退路。
//   · 建置時間取 iframe.html / index.html / index.json 三者中**最早**的 mtime 與 build-info.json builtAt 的較早者(最保守);
//   · 三者都不存在 → MISSING-BUILD exit 2(缺前置);
//   · 列出的原始碼**不存在 → exit 1、印明確訊息**(這是閘自己設定錯,不是缺前置也不是產品;不准用 existsSync 靜默放行)。
// 目錄底下只算 .ts/.tsx/.css(遞迴時跳過 node_modules / dist);直接列出的檔不論副檔名都算。判定是純函式 judgeStorybookBuildFreshness
//(判定表與「舊 artifact 必紅、對的 artifact 必綠」兩面對照在 scripts/tests/lib/test-launch-browser.mjs)。
//
// 用法:
//   requireFreshStorybookBuild(STATIC, ['packages/design-system/src/components/DataTable/data-table.tsx'])
//   requireFreshStorybookBuild(STATIC, ['packages/design-system/src', 'src'], { hint: '先跑 npm run build-storybook' })
//   const { builtAtMs, newest, basis } = requireFreshStorybookBuild(…)   // 過了才回來;newest = { path, mtimeMs }(比過的檔裡最新的)
// 原始碼路徑相對於 repo 根(本檔的上上層;repoRoot 只給測試注入),或絕對路徑。
const BUILD_OUTPUT_MARKERS = ['iframe.html', 'index.html', 'index.json']
const SOURCE_FILE_RE = /\.(tsx?|css)$/u
const SOURCE_SKIP_DIRS = new Set(['node_modules', 'dist'])
const REPO_ROOT_FOR_BUILD_CHECK = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')

function newestSourceUnder(path, acc) {
  const info = statSync(path)
  if (info.isDirectory()) {
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      if (entry.isDirectory()) { if (!SOURCE_SKIP_DIRS.has(entry.name)) newestSourceUnder(join(path, entry.name), acc) }
      else if (SOURCE_FILE_RE.test(entry.name)) { const m = statSync(join(path, entry.name)).mtimeMs; if (m > acc.mtimeMs) { acc.mtimeMs = m; acc.path = join(path, entry.name) } }
    }
  } else if (info.mtimeMs > acc.mtimeMs) { acc.mtimeMs = info.mtimeMs; acc.path = path }
}

/** 絕對路徑 file 是不是「被列出的原始碼」之一:就是列出的檔,或在列出的目錄底下、是 .ts/.tsx/.css、不經過 node_modules / dist */
function isListedSource(file, listed) {
  return listed.some(({ path, isDir }) => {
    if (!isDir) return file === path
    if (!file.startsWith(path + sep)) return false
    const rest = file.slice(path.length + 1).split(sep)
    return SOURCE_FILE_RE.test(rest.at(-1)) && !rest.slice(0, -1).some((part) => SOURCE_SKIP_DIRS.has(part))
  })
}

/**
 * 新鮮度判定(純函式;requireFreshStorybookBuild 收集事實後呼叫)。
 * @param {object} facts
 * @param {string|null} facts.commit   建置寫入的 commit(build-info.json;沒有檔 / 沒寫 = null)
 * @param {string|null} facts.head     現在的 git HEAD(讀不到 = null)
 * @param {number} facts.builtAtMs
 * @param {{ path: string, mtimeMs: number } | null} facts.newestUncommitted 被列原始碼裡「現在或建置當時有未提交改動」的檔中最新的
 *   (建置後被刪的檔 mtimeMs = Infinity;一個都沒有 = { path: '', mtimeMs: -Infinity });null = 讀不到兩邊的未提交清單
 * @param {() => { path: string, mtimeMs: number }} facts.newestSource 被列原始碼全部裡最新的(只在 mtime 退路才呼叫)
 * @param {boolean} [facts.requireCommit] true = 不准走 mtime 退路
 * @returns {{ fresh: boolean, basis: 'commit' | 'mtime', newest: { path: string, mtimeMs: number }, why: string }}
 */
export function judgeStorybookBuildFreshness({ commit, head, builtAtMs, newestUncommitted, newestSource, requireCommit = false }) {
  const none = { path: '', mtimeMs: -Infinity }
  if (commit && head) {
    if (commit !== head) return { fresh: false, basis: 'commit', newest: none, why: `建置寫入的 commit ${commit.slice(0, 12)} 不是 HEAD ${head.slice(0, 12)}` }
    if (newestUncommitted) {
      if (newestUncommitted.mtimeMs > builtAtMs) {
        const when = Number.isFinite(newestUncommitted.mtimeMs) ? `${new Date(newestUncommitted.mtimeMs).toISOString()} > 建置 ${new Date(builtAtMs).toISOString()}` : '建置之後被刪了'
        return { fresh: false, basis: 'commit', newest: newestUncommitted, why: `commit = HEAD,但 ${newestUncommitted.path} 有未提交的改動、比建置新(${when})` }
      }
      return { fresh: true, basis: 'commit', newest: newestUncommitted, why: `commit ${commit.slice(0, 12)} = HEAD,被列原始碼的未提交改動都早於建置` }
    }
  }
  if (requireCommit) {
    const missing = !commit ? '建置沒有寫入 commit(build-info.json)' : !head ? '讀不到 HEAD' : '讀不到建置當時或現在的未提交清單'
    return { fresh: false, basis: 'commit', newest: none, why: `${missing} —— 無法核對這份建置是不是從 HEAD 建的` }
  }
  const newest = newestSource()
  if (newest.mtimeMs > builtAtMs) return { fresh: false, basis: 'mtime', newest, why: `${newest.path} 比建置新(原始碼 ${new Date(newest.mtimeMs).toISOString()} > 建置 ${new Date(builtAtMs).toISOString()})` }
  return { fresh: true, basis: 'mtime', newest, why: '沒有比建置新的原始碼(mtime 退路)' }
}

/**
 * @param {string} staticDir 建置目錄
 * @param {string[]} sources 被驗的原始碼(檔或目錄;相對 repo 根或絕對路徑)—— 空陣列是 TypeError:沒列原始碼的「新鮮度」守衛守不了任何東西
 * @param {{ hint?: string, requireCommit?: boolean, repoRoot?: string }} [options]
 * @returns {{ builtAtMs: number, newest: { path: string, mtimeMs: number }, basis: 'commit' | 'mtime' }}
 */
export function requireFreshStorybookBuild(staticDir, sources, { hint = '先跑 `npm run build-storybook`', requireCommit = false, repoRoot = REPO_ROOT_FOR_BUILD_CHECK } = {}) {
  if (!Array.isArray(sources) || sources.length === 0) throw new TypeError('requireFreshStorybookBuild:sources 必須是非空陣列(要守哪些原始碼)')
  const outputs = BUILD_OUTPUT_MARKERS.map((name) => join(staticDir, name)).filter((path) => existsSync(path))
  if (outputs.length === 0) requireStorybookBuild(join(staticDir, 'index.json'), hint) // 不會回來(exit 2)
  const listed = sources.map((source) => {
    const path = resolve(isAbsolute(source) ? source : join(repoRoot, source))
    if (!existsSync(path)) {
      console.error(`✗ stale-build 守衛設定錯:列出的原始碼不存在 ${source} —— 原始碼改名 / 搬家後守衛等於關掉,這是閘自己的錯(不是缺前置、不是產品裁決)`)
      process.exit(1)
    }
    return { path, isDir: statSync(path).isDirectory() }
  })
  let info = null
  try { info = JSON.parse(readFileSync(join(staticDir, 'build-info.json'), 'utf8')) } catch { info = null }
  const commit = typeof info?.commit === 'string' && /^[0-9a-f]{40}$/u.test(info.commit) ? info.commit : null
  const builtAtFromInfo = typeof info?.builtAt === 'string' ? Date.parse(info.builtAt) : Number.NaN
  const builtAtMs = Math.min(...outputs.map((path) => statSync(path).mtimeMs), ...(Number.isFinite(builtAtFromInfo) ? [builtAtFromInfo] : []))
  let head = null
  if (commit) { try { head = execFileSync('git', ['-C', repoRoot, 'rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() } catch { head = null } }
  let newestUncommitted = null
  if (commit && head === commit && Array.isArray(info?.dirty)) {
    const now = uncommittedPaths(repoRoot, listed.map(({ path }) => relative(repoRoot, path) || '.'))
    if (now) {
      const atBuild = info.dirty.filter((p) => typeof p === 'string')
      const nowSet = new Set(now)
      const atBuildSet = new Set(atBuild)
      newestUncommitted = { path: '', mtimeMs: -Infinity }
      for (const rel of new Set([...now, ...atBuild])) {
        const abs = resolve(repoRoot, rel)
        if (!isListedSource(abs, listed)) continue
        let mtimeMs
        if (existsSync(abs)) mtimeMs = statSync(abs).mtimeMs
        // 兩邊都不在(建置前就刪了、現在也還是刪的)= 內容相同;只有一邊不在 = 建置之後被刪 / 建置時的檔不見了 → 一定不同
        else if (nowSet.has(rel) && atBuildSet.has(rel)) continue
        else mtimeMs = Infinity
        if (mtimeMs > newestUncommitted.mtimeMs) newestUncommitted = { path: rel, mtimeMs }
      }
    }
  }
  const newestSource = () => {
    const acc = { path: '', mtimeMs: -Infinity }
    for (const { path } of listed) newestSourceUnder(path, acc)
    return { ...acc, path: acc.path.startsWith(repoRoot + sep) ? acc.path.slice(repoRoot.length + 1) : acc.path }
  }
  const verdict = judgeStorybookBuildFreshness({ commit, head, builtAtMs, newestUncommitted, newestSource, requireCommit })
  if (!verdict.fresh) {
    console.error(`✗ ${STALE_BUILD_MARKER}:${staticDir}:${verdict.why} —— ${hint}(缺前置,不是產品裁決)`)
    process.exit(2)
  }
  return { builtAtMs, newest: verdict.newest, basis: verdict.basis }
}

// ═══════════════════════════════════════════════════════════════════════════
// 圖片就緒 —— 「量到 / 拍到的畫面裡每張圖都載完」的**唯一**實作(2026-10-14,待辦總帳 R1e / R3;同日拿掉 decode(),見 awaitFrameImages)
// ═══════════════════════════════════════════════════════════════════════════
//
// **為什麼有這段**:openStory 原本的「渲染完成」只證明 Storybook 回報 finished、DOM 連續 N 影格沒變 —— 而圖片下載完成
// **不改 DOM**,影格靜止判定看不到它。遠端示範圖(picsum.photos / i.pravatar.cc)一慢,兩種症狀其實是同一個病根(M37):
//   · visual-audit 只靠「DOM 不動」:PR 分支重拍 run 38502930713 的穩定性複拍,fileviewer-open-snapshot.png 差 68.7% ——
//     第二張拍到 FileViewer 的灰底舞台(picsum 的圖還沒到、fit-to-page 還沒算,縮放停在 100%;基準圖是 94% 的小狗);
//   · 效能閘改用 requestsSettled(「渲染期間的請求全部結束」= 網路層的代理)等頭像:roadmap story 唯一的外部請求就是
//     6 張 i.pravatar.cc 頭像,每趟量測跟著那台第三方主機的快慢走(R1e:CI 431 趟裡 229 趟多等約 30 秒)。
// 「圖已經畫在畫面上」從沒被直接量過:一個用「DOM 不動」代理、一個用「請求結束」代理。
//
// 要保證的性質(逐字):**量測 / 截圖當下,畫面範圍內每一張 <img> 與 CSS 背景圖(含 ::before / ::after)都
// complete、naturalWidth > 0;本文件發出的每一個圖片請求都已有結果。** 等不到 → 儀器失效(image-timeout),
// 載入失敗 → 儀器失效(image-failed),兩者都點名網址 —— 絕不靜默拍成灰底,也絕不變成假差異。
// 「畫面範圍」= 與視窗相交、checkVisibility() 為真;載入中的 <img> 還沒有尺寸(0×0),只要左上角落在視窗內就算。
// 帳本(trackImageRequests)補 DOM 看不到的兩種:載入失敗後元件自己把 <img> 拆掉(Avatar onError 退回縮寫)、
// 以及不掛進 DOM 的 new Image() 預載。帳本只記「本文件發出的 image 類請求」,不是「網路閒置」。
//
// 失敗分兩類(判準:**換一個環境,結果會不會變**):
//   · 環境性 → 儀器失效:遠端主機連不到 / DNS 失敗 / 逾時 / 回 4xx、5xx、同源請求連線層失敗 ——
//     拍下來的是這台機器這一刻的網路,不是 story 的樣子;
//   · 確定性 → 照拍,列在回傳的 deterministicFailures:RFC 2606 / 6761 / 6762 保留名稱(.invalid / .test / .example /
//     .local、example.com/.net/.org —— 任何環境都解析不到,Avatar「圖片失敗退回縮寫」的示範刻意用它)、同源 HTTP 錯誤
//    (靜態建置本身沒有那個檔,每個環境都一樣 —— avatar.stories.tsx 的 __avatar-fallback-missing__.jpg)、data: / blob:、
//     示範圖主機上**真站沒有這種網址**的圖(demoImageRoute 回 missing,見下)。確定性失敗不擋,但拍照 / 寫基準的程式
//     必須把它印出來(describeDeterministicImageFailures)—— 照拍不等於靜默拍下。
//
// **示範圖主機**(DEMO_IMAGE_HOSTS)有兩種取法(openStory 的 demoImages):
//   · 'local'(預設):在瀏覽器裡把這些主機的 Image 請求就地換成**同尺寸**的本機合成圖(尺寸照網址:picsum 的 /W/H、
//     pravatar 的 /S)。用 CDP Fetch、**只攔這幾個主機的 Image 請求**:不關 HTTP 快取、不攔其他請求 —— Playwright 的
//     page.route 兩件都會做(實測:有 route 時 roadmap 捲動期間每一列新頭像都重新請求一次,361 次;沒有 route 時 0 次)。
//     自然尺寸與 CI 載到真圖時相同、與任何網路無關 —— 給一切**不跟已提交基準圖比**的閘(幾何、行為、效能、同一跑之內的前後比對);
//   · 'network':照常向遠端要真圖 —— 給**跟已提交基準圖比、寫基準、或給人看**的截圖(visual-audit、story-screenshots):
//     基準圖裡是真圖,換成合成圖等於改基準(R3:要 user 逐張核准)。連不到就是儀器失效,點名網址。
// 本機代換只模仿**真站本來就會給的圖**(網址 → 真站行為的模型 demoImageRoute,2026-10-14 逐一以 curl 實測):
//   · image  → 真站回這個尺寸的圖 → 'local' 回同尺寸合成圖;
//   · missing → 真站對這種網址回不出圖(404 / 400 / 不是圖)→ 'local' 就地回 404(不放行到網路),兩種取法都判確定性 ——
//     每個環境都一樣破,不能替它捏造一張圖(否則同一則 story 兩種取法判定相反:本機「載到了」、遠端「破圖」);
//   · null   → 真站行為不在模型裡(例:/id/<n> 要看站上圖庫有沒有那張、尺寸 0 = 原圖尺寸)→ 照常走網路、照上面的規則判。
// 不在表裡的遠端主機一律照常走網路(新增示範圖主機 → 加進表,並附實測過的網址 → 真站行為模型)。

/** RFC 2606 §2 / RFC 6761 §6.2、§6.4 / RFC 6762:任何環境都解析不到的頂層名稱(.local 是鏈路本地 mDNS,不是可路由的公開主機)。 */
export const UNREACHABLE_IMAGE_TLDS = Object.freeze(['invalid', 'test', 'example', 'local'])
/** RFC 2606 §3:保留給文件範例的網域(含子網域)。 */
export const RESERVED_EXAMPLE_DOMAINS = Object.freeze(['example.com', 'example.net', 'example.org'])

/** 主機名是否在任何環境都不會有真的圖(RFC 保留名稱)。 */
export function isReservedImageHost(hostname) {
  const host = String(hostname || '').toLowerCase().replace(/\.$/, '')
  if (!host) return false
  const tld = host.slice(host.lastIndexOf('.') + 1)
  return UNREACHABLE_IMAGE_TLDS.includes(tld) || RESERVED_EXAMPLE_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`))
}

/**
 * 一筆圖片失敗是「確定性」(每個環境都一樣 → 照拍)還是「環境性」(取決於這台機器的網路 → 儀器失效),附理由。純函式。
 * @param {string} url
 * @param {{ origin?: string|null, how?: 'http'|'network'|'broken' }} context  how:http = 有 HTTP 回應(≥ 400);network = 連線層失敗;broken = 頁面端看到壞圖
 * @returns {{ verdict: 'deterministic'|'environmental', because: string }}
 */
export function explainImageFailure(url, { origin = null, how = 'broken' } = {}) {
  let parsed
  try { parsed = new URL(url) } catch { return { verdict: 'environmental', because: '網址解析不了' } }
  if (parsed.protocol === 'data:' || parsed.protocol === 'blob:') return { verdict: 'deterministic', because: `${parsed.protocol} 內嵌圖本身壞了` }
  if (isReservedImageHost(parsed.hostname)) return { verdict: 'deterministic', because: 'RFC 保留名稱,任何環境都解析不到' }
  // 示範圖主機上真站沒有這種網址:每個環境都破(連線層失敗也一樣 —— 連得上也只會拿到 404 / 400)
  const route = demoImageRoute(url)
  if (route?.kind === 'missing') return { verdict: 'deterministic', because: `示範圖主機沒有這種網址的圖 —— ${route.why}` }
  // 同源:HTTP 錯誤 / 壞圖 = 建置本身就是這樣;連線層失敗 = 伺服器這一刻出事(環境)
  if (origin && parsed.origin === origin) {
    return how === 'network' ? { verdict: 'environmental', because: '同源請求連線層失敗' } : { verdict: 'deterministic', because: '同源:建置裡沒有這個檔' }
  }
  return { verdict: 'environmental', because: '遠端圖載不到(取決於這台機器這一刻的網路)' }
}
/** explainImageFailure 的裁決部分。純函式。 @returns {'deterministic'|'environmental'} */
export function classifyImageFailure(url, context = {}) {
  return explainImageFailure(url, context).verdict
}

// ── 示範圖主機的真站行為模型(2026-10-14 以 curl 逐一實測;改模型前先實測,不准推定)──────────────────────────────
// 本機合成圖的尺寸上限(記憶體):picsum 真站接受到 5000(5000 → 200、5001 → 400),4001–5000 真站有圖但本機不合成 → 照常走網路
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「本機最多合成 4000,超過就走真站,不影響判定(位置是 AI 推導)」
const DEMO_IMAGE_MAX_EDGE = 4000
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md:46 「**picsum 最大邊長 = 5000**:`/5000` 轉址一次後回 5000 × 5000 的圖;`/5001` 直接回 400。」
const PICSUM_MAX_EDGE = 5000
const routeMissing = (why) => Object.freeze({ kind: 'missing', why })
const routeImage = (width, height) => Object.freeze({ kind: 'image', width, height })
// picsum.photos(實測):有圖的只有 /<w>[/<h>]、/seed/<一段>/<w>[/<h>]、/id/<n>/<w>[/<h>]、/g/<w>[/<h>],最後一段可帶
// .jpg / .webp(大小寫皆可),可有結尾斜線、尺寸可有前導零;其餘一律回不出圖 ——
//   /seed/inspector-16/9/800/600(seed 帶「/」多一段)404、/seed/<s>(沒尺寸)404、/seed/a/b/200 404、/id/abc/200 404、
//   /SEED/…、/G/… 404、.png / .jpeg 400、任一邊 > 5000 400、/v2/list 與 /id/<n>/info 是 JSON(不是圖)。
// 真站有圖但本機不模仿(→ null,照常走網路):/id/<n>(實測 /id/99999 404 —— 有沒有那張要看站上圖庫)、
// 尺寸 0(實測 /seed/x/0/100 → 5000×100,0 = 原圖尺寸)、4001–5000(超過本機合成上限)。
// fastly.picsum.photos 不在表裡:它只接受 picsum 轉址時簽的網址(實測不帶有效 hmac → 400、其他形狀 → 404),
// 頁面只會經 picsum.photos 的轉址到它,而 'local' 取法直接回圖、不轉址。
function picsumRoute(url) {
  const parts = url.pathname.split('/').filter(Boolean)
  let dims
  let catalogue = false
  if (parts[0] === 'seed') dims = parts.slice(2)
  else if (parts[0] === 'id') {
    if (!/^\d+$/.test(parts[1] ?? '')) return routeMissing('/id/ 後面不是數字')
    dims = parts.slice(2)
    catalogue = true
  } else if (parts[0] === 'g') dims = parts.slice(1)
  else dims = parts
  if (dims.length < 1 || dims.length > 2) return routeMissing(dims.length < 1 ? '沒有尺寸段' : `路徑多了 ${dims.length - 2} 段`)
  const last = dims.length - 1
  const extension = /\.([^./]+)$/.exec(dims[last])
  if (extension && !/^(jpg|webp)$/i.test(extension[1])) return routeMissing(`副檔名 .${extension[1]} 不支援`)
  const edges = dims.map((part, i) => (i === last && extension ? part.slice(0, -extension[0].length) : part))
  if (!edges.every((part) => /^\d+$/.test(part))) return routeMissing('尺寸段不是數字')
  const [width, height = width] = edges.map(Number)
  if (width > PICSUM_MAX_EDGE || height > PICSUM_MAX_EDGE) return routeMissing(`尺寸超過 ${PICSUM_MAX_EDGE}`)
  if (catalogue || width === 0 || height === 0 || width > DEMO_IMAGE_MAX_EDGE || height > DEMO_IMAGE_MAX_EDGE) return null
  return routeImage(width, height)
}
// i.pravatar.cc(實測):/<S> → S×S 正方形,S > 1000 或 S = 0 一律 1000×1000(/1001、/2000、/0 皆 1000×1000);
// 它對任何路徑都回圖(/、/abc、/128/128 皆 200),所以沒有 missing;不是單一數字段的形狀不在模型裡 → 照常走網路
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md:47 「**pravatar 尺寸上限 = 1000**:要 1001 回的是 1000 × 1000」
const PRAVATAR_MAX_EDGE = 1000
function pravatarRoute(url) {
  const parts = url.pathname.split('/').filter(Boolean)
  if (parts.length !== 1 || !/^\d+$/.test(parts[0])) return null
  const requested = Number(parts[0])
  const edge = requested === 0 || requested > PRAVATAR_MAX_EDGE ? PRAVATAR_MAX_EDGE : requested
  return routeImage(edge, edge)
}
/** stories 用來當真實感示範圖的遠端主機 → 「網址 → 真站行為」模型(見上方區塊註解)。 */
export const DEMO_IMAGE_HOSTS = Object.freeze({ 'picsum.photos': picsumRoute, 'i.pravatar.cc': pravatarRoute })

/**
 * 示範圖網址在真站上會得到什麼。純函式。
 * @returns {{ kind: 'image', width: number, height: number } | { kind: 'missing', why: string } | null}
 *   image = 真站回這個尺寸的圖(本機可代換);missing = 真站回不出圖(每個環境都一樣);null = 不是示範圖主機或不在模型裡
 */
export function demoImageRoute(url) {
  let parsed
  try { parsed = new URL(url) } catch { return null }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null
  const route = DEMO_IMAGE_HOSTS[parsed.hostname]
  return route ? route(parsed) : null
}
/** 示範圖網址的自然尺寸;不是示範圖主機、真站沒有這種網址、或不在模型裡 → null。純函式。 */
export function demoImageSize(url) {
  const route = demoImageRoute(url)
  return route?.kind === 'image' ? { width: route.width, height: route.height } : null
}

// 最小 PNG 編碼(RGB、無交錯):只用 node 內建 —— launch-browser 會被鏡像到 consumer repo(build-published-template-mirror),不新增套件依賴
const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; table[n] = c >>> 0 }
  return table
})()
function crc32(buffer) {
  let c = 0xffffffff
  for (const byte of buffer) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function pngChunk(type, data) {
  const head = Buffer.alloc(4); head.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data])
  const tail = Buffer.alloc(4); tail.writeUInt32BE(crc32(body))
  return Buffer.concat([head, body, tail])
}
/**
 * 示範圖網址的本機合成圖:自然尺寸 = 網址指定的尺寸,內容 = 由網址雜湊決定的兩色 16px 棋盤格(同一網址每次位元組相同;
 * 有墨跡,不會被「空白偵測」當成白底)。純函式。
 * @returns {Buffer} PNG
 */
export function demoImagePng(url, { width, height }) {
  const digest = createHash('sha256').update(String(url)).digest()
  const a = [digest[0], digest[1], digest[2]]
  const b = a.map((v) => (v + 112) % 256)
  const stride = 1 + width * 3
  const raw = Buffer.alloc(stride * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const color = ((x >> 4) + (y >> 4)) & 1 ? b : a
      const at = y * stride + 1 + x * 3
      raw[at] = color[0]; raw[at + 1] = color[1]; raw[at + 2] = color[2]
    }
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 2
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), pngChunk('IHDR', header), pngChunk('IDAT', deflateSync(raw, { level: 1 })), pngChunk('IEND', Buffer.alloc(0))])
}
const demoImageBodies = new Map()
function demoImageBody(url, size) {
  let body = demoImageBodies.get(url)
  if (!body) {
    body = demoImagePng(url, size).toString('base64')
    if (demoImageBodies.size > 512) demoImageBodies.clear()
    demoImageBodies.set(url, body)
  }
  return body
}
const DEMO_IMAGE_HEADERS = Object.freeze([
  { name: 'Content-Type', value: 'image/png' },
  { name: 'Cache-Control', value: 'public, max-age=86400' },
  { name: 'Access-Control-Allow-Origin', value: '*' },
])
const DEMO_IMAGE_MISSING_HEADERS = Object.freeze([
  { name: 'Content-Type', value: 'text/plain; charset=utf-8' },
  { name: 'Access-Control-Allow-Origin', value: '*' },
])
const demoImageServers = new WeakMap()
// 每個分頁只能有一種取法:本機代換裝上之後整個分頁生命期都有效,同一頁再要 'network' 會拿到合成圖(或 HTTP 快取裡的),
// 反過來先 'network' 再 'local' 也會讓快取裡的真圖混進來 —— 兩種都是「以為量了 A、其實量了 B」,所以同一頁換取法 = 程式錯誤
const demoImageModes = new WeakMap()

/**
 * 在這個分頁上把示範圖主機的 Image 請求就地換成同尺寸的本機合成圖(語意見區塊註解)。每個分頁只裝一次(重複呼叫回同一份),
 * 之後整個分頁的生命期都有效(互動後才出現的頭像也一樣)。只攔 DEMO_IMAGE_HOSTS 的 Image 請求:真站有圖 → 合成圖;
 * 真站沒有這種網址 → 就地回 404(與真站同樣破,不放行到網路);不在模型裡 → 照常放行。
 * 只支援 Chromium(全部閘都是);裝不起來會丟例外(openStory 把它當儀器失效)。
 * @param {import('playwright').Page} page
 * @returns {Promise<{ served: () => string[], missing: () => string[] }>} served = 已代換的網址;missing = 就地回 404 的網址(皆依序,含重複)
 */
export function serveDemoImagesLocally(page) {
  if (!page || typeof page.context !== 'function') throw new TypeError('serveDemoImagesLocally:page 必須是 Playwright 的 Page')
  const existing = demoImageServers.get(page)
  if (existing) return existing
  if (demoImageModes.get(page) === 'network') throw new TypeError("serveDemoImagesLocally:這個分頁已用 demoImages='network' 開過(HTTP 快取裡有真圖),不能再改成本機代換 —— 換一個瀏覽器 / 分頁")
  demoImageModes.set(page, 'local')
  const installing = (async () => {
    const session = await page.context().newCDPSession(page)
    const served = []
    const missed = []
    session.on('Fetch.requestPaused', async ({ requestId, request }) => {
      try {
        const route = demoImageRoute(request.url)
        if (route?.kind === 'image') {
          served.push(request.url)
          await session.send('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: DEMO_IMAGE_HEADERS, body: demoImageBody(request.url, route) })
        } else if (route?.kind === 'missing') {
          // 真站對這種網址回不出圖:回 404,不替它捏造一張圖,也不放行到網路(結果與真站相同、與網路無關)
          missed.push(request.url)
          await session.send('Fetch.fulfillRequest', { requestId, responseCode: 404, responseHeaders: DEMO_IMAGE_MISSING_HEADERS, body: '' })
        } else {
          await session.send('Fetch.continueRequest', { requestId })
        }
      } catch { /* 分頁已關或請求已取消:沒有可回應的對象 */ }
    })
    await session.send('Fetch.enable', {
      patterns: Object.keys(DEMO_IMAGE_HOSTS).map((host) => ({ urlPattern: `*://${host}/*`, resourceType: 'Image', requestStage: 'Request' })),
    })
    return Object.freeze({ served: () => [...served], missing: () => [...missed] })
  })()
  demoImageServers.set(page, installing)
  installing.catch(() => demoImageServers.delete(page))
  return installing
}

/**
 * 圖片請求帳本:記下 page 上**之後**發出的 image 類請求(data: / blob: 不算)各自的結果。openStory 內建一份(只算新文件發出的);
 * 互動之後要截圖的呼叫端在互動前開一份,交給 waitForImages。用完一定要 dispose()。
 * @param {import('playwright').Page} page
 * @param {{ accept?: (request: import('playwright').Request) => boolean }} [options]  只記 accept 回真的請求(預設全記)
 */
export function trackImageRequests(page, { accept = () => true } = {}) {
  if (!page || typeof page.on !== 'function') throw new TypeError('trackImageRequests:page 必須是 Playwright 的 Page')
  const inflight = inflightRequests()
  const failures = []
  const onRequest = (request) => { if (request.resourceType() === 'image' && accept(request)) inflight.add(request) }
  const onResponse = (response) => {
    const request = response.request()
    if (inflight.has(request) && response.status() >= 400) failures.push({ url: request.url(), how: 'http', why: `HTTP ${response.status()}` })
  }
  const onFinished = (request) => inflight.settle(request)
  const onFailed = (request) => {
    if (!inflight.has(request)) return
    const errorText = request.failure()?.errorText ?? ''
    // 被中斷 = 頁面不要這張圖了(換 src、元素被拆、換頁),不是載入失敗;還要它的話,畫面上那張 <img> 會由頁面端那半等
    if (!/ERR_ABORTED/.test(errorText)) failures.push({ url: request.url(), how: 'network', why: errorText || '載入失敗' })
    inflight.settle(request)
  }
  page.on('request', onRequest)
  page.on('response', onResponse)
  page.on('requestfinished', onFinished)
  page.on('requestfailed', onFailed)
  return Object.freeze({
    pending: inflight.pending,
    failures: () => failures.slice(),
    whenSettled: inflight.whenSettled,
    dispose() {
      page.off('request', onRequest)
      page.off('response', onResponse)
      page.off('requestfinished', onFinished)
      page.off('requestfailed', onFailed)
      inflight.wake()
    },
  })
}

// ═══════════════════════════════════════════════════════════════════════════
// 程式片段就緒(BL-1283)
// ═══════════════════════════════════════════════════════════════════════════
//
// **為什麼有這個**:React.lazy / 動態 import 的內容要先下載程式片段,下載中畫面一動也不動、也還沒有 <img> 可以等,
// 「渲染完成 + 圖片就緒 + 連續靜止」全部成立,量到的卻是空的。2026-12-26 實測:檔案檢視器的片段晚 1.5 秒,openStory 20 次有 20 次早回傳;
// React 19 不用任何延遲就會發生(40 次有 40 次)—— 片段到了之後,React 會把那一次更新壓住,到載入畫面出現滿 300 毫秒才放上去。
//
// 要保證的性質(逐字):**回傳的那一刻,沒有還在下載的程式片段(script / stylesheet / font),React 也沒有畫到一半或壓著還沒放上畫面的更新;
// 靜止的那一段從頭到尾都沒有片段開始或結束下載。** 兩件都直接看事情本身,不多等固定時間:
//   - 下載:每個分頁一份請求帳本,openStory 開頁時裝上,整個分頁生命期有效 —— 之後的 settleAfterInteraction / untilSettled / waitForImages /
//     prepareStableScreenshot 都看同一份,呼叫端不用改(點開才下載的片段一樣等得到);
//   - 還沒放上畫面的更新:React 的根(createRoot 的容器上 `__reactContainer$…` → stateNode)記著正在分段畫的那一份(callbackNode)
//     與畫好但壓著的那一份(timeoutHandle)。只等「現在看得到的這兩份」做完,之後新排的不追。讀不到欄位 = 不等(同原本)。
// 兩種照常寫法不受影響:一直停在載入畫面的示範(永遠不會好的 Suspense)沒有片段在下載、React 也沒有東西要畫;一直在更新的畫面不會因此等不完。
// opts.code = false 才不等(對照組用)。上限只是「等不到」的天花板 → kind 'code-timeout',點名網址。
const CODE_RESOURCE_TYPES = new Set(['script', 'stylesheet', 'font'])
const codeLedgers = new WeakMap()

/** 進行中的請求 + 「全部有結果了」的等待(圖片帳本與程式片段帳本共用)。data: / blob: 不算請求。 */
function inflightRequests() {
  const items = new Map()
  const waiters = new Set()
  const wake = () => { for (const one of [...waiters]) one() }
  return {
    add(request) {
      const url = request.url()
      if (url.startsWith('data:') || url.startsWith('blob:')) return false
      items.set(request, url)
      return true
    },
    has: (request) => items.has(request),
    settle(request) {
      if (!items.delete(request)) return false
      if (items.size === 0) wake()
      return true
    },
    wake,
    pending: () => [...items.values()],
    /** 等到沒有進行中的請求,最多 ms 毫秒;回 true = 都有結果了 */
    whenSettled(ms) {
      if (items.size === 0) return Promise.resolve(true)
      return new Promise((resolve) => {
        const done = () => { clearTimeout(timer); waiters.delete(done); resolve(true) }
        const timer = setTimeout(() => { waiters.delete(done); resolve(items.size === 0) }, Math.max(0, ms))
        waiters.add(done)
      })
    },
  }
}

/** 這個分頁的程式片段帳本;同一分頁只裝一次。 */
function trackCodeRequests(page) {
  const known = codeLedgers.get(page)
  if (known) return known
  const inflight = inflightRequests()
  let moves = 0
  page.on('request', (request) => { if (CODE_RESOURCE_TYPES.has(request.resourceType()) && inflight.add(request)) moves++ })
  for (const done of ['requestfinished', 'requestfailed']) page.on(done, (request) => { if (inflight.settle(request)) moves++ })
  const ledger = Object.freeze({
    pending: inflight.pending,
    whenSettled: inflight.whenSettled,
    /** 開始或結束下載的次數:片段在靜止的途中才開始、又在結束前就到,只看頭尾兩個時間點看不出來 */
    moves: () => moves,
  })
  codeLedgers.set(page, ledger)
  return ledger
}
const codeLedgerOf = (target) => codeLedgers.get(typeof target.page === 'function' ? target.page() : target)
const describeCode = (urls) => [...new Set(urls)].slice(0, 3).map((url) => String(url).slice(0, 160)).join('、')

/**
 * 靜止判定的節點端(**全部入口共用**):片段都到 → 頁面端 waitForQuietFrames → 靜止的那一段有片段開始或結束下載就重來。
 * tail:接在靜止那一格同一個 task 裡執行的原始碼(s = 靜止判定的結果)。等不到片段 → { ok: false, pendingCode: 網址 }。
 */
async function quietFrames(target, args, { code = true, codeMs = args.capMs, tail = 'return s' } = {}) {
  const ledger = code ? codeLedgerOf(target) : null
  const deadline = Date.now() + codeMs
  const timedOut = (urls) => ({ ok: false, framesWaited: 0, lateChanges: 0, longestBrokenQuiet: 0, pendingCode: urls })
  for (;;) {
    if (ledger && !(await ledger.whenSettled(deadline - Date.now()))) return timedOut(ledger.pending())
    const before = ledger?.moves()
    const result = await target.evaluate(`(${waitForQuietFrames.toString()})(${JSON.stringify({ ...args, react: code })}).then(async (s) => { if (!s.ok) return s; ${tail} })`)
    if (!result.ok || !ledger || ledger.moves() === before) return result
    if (Date.now() > deadline) return timedOut(ledger.pending())
  }
}

// 頁面端:畫面範圍內的每張 <img> 與 CSS 背景圖都載完(或確定失敗)。**以 evaluate 序列化傳入,不得引用外部變數。**
// 回 { checked, loaded, items: [{ url, state: 'loaded'|'broken'|'pending', why? }] };不丟例外(判定在節點端)。
function awaitFrameImages({ capMs }) {
  const t0 = performance.now()
  const remaining = () => Math.max(0, capMs - (performance.now() - t0))
  const later = (ms, value) => new Promise((resolve) => setTimeout(() => resolve(value), ms))
  const inFrame = (el) => {
    if (!el.isConnected) return false
    if (typeof el.checkVisibility === 'function' && !el.checkVisibility({ visibilityProperty: true })) return false
    const r = el.getBoundingClientRect()
    return r.right >= 0 && r.bottom >= 0 && r.left <= innerWidth && r.top <= innerHeight
  }
  const isSvg = (url) => /^data:image\/svg\+xml|\.svg(?:[?#]|$)/i.test(url)
  const settleImg = async (img) => {
    const url = img.currentSrc || img.src
    if (!img.complete) {
      const outcome = await Promise.race([
        new Promise((resolve) => {
          img.addEventListener('load', () => resolve('load'), { once: true })
          img.addEventListener('error', () => resolve('error'), { once: true })
        }),
        later(remaining(), 'timeout'),
      ])
      if (outcome === 'timeout' && !img.complete) return { url, state: 'pending', why: `${capMs / 1000} 秒內沒載完` }
    }
    if (img.naturalWidth === 0 && !isSvg(url)) return { url, state: 'broken', why: '載入結束但沒有像素(naturalWidth 0)' }
    // 不呼叫 img.decode()(2026-10-14):它把原尺寸的解碼結果放進合成器的圖片快取並鎖一小段時間,之後的光柵拿到哪一份解碼
    // (原尺寸再縮 / 直接縮尺解碼)取決於時序 —— 同一份位元組、同一個最終畫面,每次載入光柵出的像素不同(最大通道差 ≤ 11,
    // 「截圖前的確定性」區塊)。載完 + naturalWidth > 0 已證明位元組到了、尺寸已知;解碼在光柵時發生,截圖那一格一定畫得出來。
    return { url, state: 'loaded' }
  }
  const settleBackground = async (url) => {
    const probe = new Image()
    // 只等載入結果、不 decode()(理由同上)
    const loaded = new Promise((resolve) => { probe.onload = () => resolve('load'); probe.onerror = () => resolve('error') })
    probe.src = url
    const outcome = await Promise.race([loaded, later(remaining(), 'timeout')])
    if (outcome === 'timeout') return { url, state: 'pending', why: `背景圖 ${capMs / 1000} 秒內沒載完` }
    if (outcome === 'error' || (probe.naturalWidth === 0 && !isSvg(url))) return { url, state: 'broken', why: '背景圖載入失敗(或沒有像素)' }
    return { url, state: 'loaded' }
  }
  return (async () => {
    const imgs = [...document.images].filter((img) => (img.currentSrc || img.getAttribute('src')) && inFrame(img))
    const backgrounds = new Set()
    for (const el of document.querySelectorAll('*')) {
      if (!inFrame(el)) continue
      for (const pseudo of [null, '::before', '::after']) {
        const value = getComputedStyle(el, pseudo).backgroundImage
        if (!value || !value.includes('url(')) continue
        for (const match of value.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*?))\s*\)/g)) {
          const raw = match[1] ?? match[2] ?? match[3]
          if (raw) backgrounds.add(new URL(raw, document.baseURI).href)
        }
      }
    }
    const items = await Promise.all([...imgs.map(settleImg), ...[...backgrounds].map(settleBackground)])
    return { checked: items.length, loaded: items.filter((item) => item.state === 'loaded').length, items }
  })()
}

// 頁面端(同步):畫面範圍內還沒載完的 <img>(靜止判定最後一格用:這時候還有圖在路上 = 還沒到可以量的時候)
function framePendingImages() {
  const inFrame = (el) => {
    if (!el.isConnected) return false
    if (typeof el.checkVisibility === 'function' && !el.checkVisibility({ visibilityProperty: true })) return false
    const r = el.getBoundingClientRect()
    return r.right >= 0 && r.bottom >= 0 && r.left <= innerWidth && r.top <= innerHeight
  }
  return [...document.images].filter((img) => (img.currentSrc || img.getAttribute('src')) && !img.complete && inFrame(img)).map((img) => img.currentSrc || img.src)
}

/**
 * 頁面端 + 帳本的合併判定(openStory 第 8b 步與 waitForImages 共用,**唯一實作**)。不丟例外,回裁決讓呼叫端用自己的 instrument() 丟。
 * @returns {Promise<{ checked: number, loaded: number, failed: {url:string,why:string}[], pending: {url:string,why:string}[], deterministicFailures: {url:string,why:string}[] }>}
 */
async function judgeImages(target, { ledger, timeoutMs, origin }) {
  const deadline = Date.now() + timeoutMs
  const frame = await target.evaluate(awaitFrameImages, { capMs: timeoutMs })
  const ledgerSettled = ledger ? await ledger.whenSettled(deadline - Date.now()) : true
  const failed = []
  const deterministicFailures = []
  const sort = (url, how, why) => {
    const { verdict, because } = explainImageFailure(url, { origin, how })
    if (verdict === 'deterministic') deterministicFailures.push({ url, why: `${why};${because}` })
    else failed.push({ url, why })
  }
  for (const item of frame.items) if (item.state === 'broken') sort(item.url, 'broken', item.why)
  for (const failure of ledger ? ledger.failures() : []) sort(failure.url, failure.how, failure.why)
  const pending = frame.items.filter((item) => item.state === 'pending').map(({ url, why }) => ({ url, why }))
  if (!ledgerSettled) for (const url of ledger.pending()) pending.push({ url, why: `請求 ${timeoutMs / 1000} 秒內沒有結果` })
  const unique = (list) => [...new Map(list.map((item) => [item.url, item])).values()]
  return { checked: frame.checked, loaded: frame.loaded, failed: unique(failed), pending: unique(pending), deterministicFailures: unique(deterministicFailures) }
}
const describeImages = (list) => list.slice(0, 5).map(({ url, why }) => `${String(url).slice(0, 160)}(${why})`).join('、') + (list.length > 5 ? ` 等 ${list.length} 張` : '')

/**
 * 確定性破圖(照拍、不擋)的一行提示;沒有 → null。拍照 / 寫基準的程式一律印出來(照拍 ≠ 靜默拍下)。純函式。
 * @param {{url:string,why:string}[]|null|undefined} failures  openStory 回傳的 images.deterministicFailures,或 waitForImages 回傳的同名欄位
 * @param {{ label?: string }} [options]
 * @returns {string|null}
 */
export function describeDeterministicImageFailures(failures, { label = '' } = {}) {
  if (!Array.isArray(failures) || failures.length === 0) return null
  return `⚠ ${label ? `${label}:` : ''}畫面裡有 ${failures.length} 張圖在任何環境都載不到(確定性,照拍、不算儀器失效):${describeImages(failures)}`
}

/**
 * 圖片就緒 → 版面靜止 → (可選)同一個 task 裡的量測 —— openStory 第 8b + 9 步與 waitForImages 共用的**唯一實作**。
 * 圖片在前:圖到了才會觸發的版面變動(FileViewer onLoad → fit-to-page → 縮放比例與 transform)要落在靜止判定的觀測窗裡。
 * 靜止的最後一格若還有畫面內的 <img> 沒載完、或帳本又有新的圖片請求在路上(靜止期間才掛上的圖、「先 new Image() 預載、
 * 載完才掛上」的圖)→ 回頭再等、再靜止一次,共用同一個圖片上限;probe 只在「靜止 + 沒有圖在路上」的那一格執行。
 * 不認識呼叫端:失敗一律以 fail(kind, reason) 造出的例外丟出(openStory 附 story / 404 / phase,waitForImages 附 label)。
 * @returns {Promise<{ verdict: object|null, settle: object|null, probe: unknown }>}
 */
async function settleImagesAndFrames(target, { images, ledger, origin, imagesTimeoutMs, code = true, codeTimeoutMs = imagesTimeoutMs, settleFrames, settleTimeoutMs, includeParent = false, pendingTimers = false, probe = null, probeArg = null, stage, fail }) {
  const deadline = Date.now() + imagesTimeoutMs
  const codeDeadline = Date.now() + codeTimeoutMs
  const chunks = code ? codeLedgerOf(target) : null
  const lateCode = (urls) => fail('code-timeout', `${codeTimeoutMs / 1000} 秒內程式片段沒下載完(這時候量到的會少一塊內容):${describeCode(urls) || '一直有新的片段'}`)
  let verdict = null
  for (;;) {
    // 片段先到、放上畫面:之後才看得到它自己的圖
    if (chunks) {
      const arrived = await quietFrames(target, { frames: 0, capMs: settleTimeoutMs }, { codeMs: Math.max(1, codeDeadline - Date.now()) })
      if (arrived.pendingCode) throw lateCode(arrived.pendingCode)
      if (!arrived.ok) throw fail('dom-not-settled', `程式片段到了之後 ${settleTimeoutMs / 1000} 秒內 React 還沒把畫面換好`)
    }
    const before = chunks?.moves()
    // 判完圖之後片段又有動靜:它帶來的圖還沒判過 → 從頭再來
    const again = () => {
      if (!chunks || chunks.moves() === before) return false
      if (Date.now() >= codeDeadline) throw lateCode(chunks.pending())
      return true
    }
    if (images) {
      verdict = await judgeImages(target, { ledger, timeoutMs: Math.max(1, deadline - Date.now()), origin })
      if (verdict.failed.length) {
        throw fail('image-failed', `圖片載入失敗(環境性 —— 拍下來的會是這台機器這一刻的網路,不是 story 的樣子):${describeImages(verdict.failed)}`)
      }
      if (verdict.pending.length) throw fail('image-timeout', `${imagesTimeoutMs / 1000} 秒內圖片等不到:${describeImages(verdict.pending)}`)
    }
    if (!(settleFrames > 0 || probe)) {
      if (again()) continue
      return { verdict, settle: null, probe: undefined }
    }
    const args = { frames: settleFrames, capMs: settleTimeoutMs, includeParent, timers: pendingTimers ? PENDING_TIMER_LEDGER_KEY : null, ledgerKey: PENDING_TIMER_LEDGER_KEY }
    // 把頁面函式接成同一個運算式,probe 才會在最後一個靜止影格的同一個 task 裡執行(Playwright 本身也是以原始碼序列化頁面函式)
    const pendingCheck = images ? `const pendingImages = (${framePendingImages.toString()})(); if (pendingImages.length) return { ...s, pendingImages };` : ''
    const finish = probe ? `{ ...s, probe: await (${probe.toString()})(${JSON.stringify(probeArg ?? null)}) }` : 's'
    const result = await quietFrames(target, args, { code, codeMs: Math.max(1, codeDeadline - Date.now()), tail: `${pendingCheck} return ${finish}` })
    if (result.pendingCode) throw lateCode(result.pendingCode)
    if (result.parentUnreadable) {
      throw fail('dom-not-settled', `讀不到 preview iframe 外層的管理介面文件(跨來源?)—— 證明不了管理介面已靜止,不能當成「它沒動」`)
    }
    if (result.timerLedgerMissing) throw fail('timer-ledger', TIMER_LEDGER_MISSING_REASON)
    if (!result.ok) {
      throw fail('dom-not-settled', `${stage} ${settleTimeoutMs / 1000} 秒內版面沒有連續靜止 ${settleFrames} 個影格(${describeUnsettled(result)})`)
    }
    if (again()) continue
    const stillLoading = images ? [...new Set([...(result.pendingImages ?? []), ...(ledger ? ledger.pending() : [])])] : []
    if (stillLoading.length) {
      if (Date.now() >= deadline) {
        throw fail('image-timeout', `${imagesTimeoutMs / 1000} 秒內圖片等不到(版面靜止了,圖還在路上):${describeImages(stillLoading.map((u) => ({ url: u, why: '還沒載完' })))}`)
      }
      continue
    }
    const settle = settleFrames > 0
      ? { framesWaited: result.framesWaited, lateChanges: result.lateChanges, longestBrokenQuiet: result.longestBrokenQuiet, ...(pendingTimers ? { timerFrames: result.timerFrames } : {}) }
      : null
    return { verdict, settle, probe: result.probe }
  }
}

/**
 * 互動之後(開浮層、滑過)要截圖 / 量測時用:與 openStory 第 8b + 9 步**同一份**判定(settleImagesAndFrames)——
 * 畫面範圍內每張圖載完 → 連續 settleFrames 個影格靜止(圖到了才觸發的版面變化落在觀測窗裡)→
 * 最後一格還有圖在路上(先預載再掛上、靜止期間才掛上)就回頭再等,共用同一個 timeoutMs 上限(語意見「圖片就緒」區塊)。
 * 失敗 / 逾時 → 丟 StoryRenderInstrumentError(kind image-failed / image-timeout / dom-not-settled),訊息點名網址。
 * 限制同 settleAfterInteraction:靠計時器延後超過 settleFrames 個影格才掛上的圖不在保證裡,那種要等元素本身 ——
 * 或帶 pendingTimers: true(「計時器帳本」區塊:排隊中的短計時器也算「還沒停」;帳本要在互動之前就裝上,openStory 帶 pendingTimers 開即是)。
 * @param {object} target  Playwright 的 Page 或 Frame
 * @param {{ ledger?: ReturnType<typeof trackImageRequests>, timeoutMs?: number, settleFrames?: number, settleTimeoutMs?: number, pendingTimers?: boolean, label?: string, url?: string }} [options]
 *   ledger:互動前開的帳本(沒給就只看畫面上的元素 —— 看不到「失敗後被拆掉的 <img>」與不掛進 DOM 的預載);
 *   settleFrames:預設 10(同 openStory);0 = 只判圖、不等版面靜止(呼叫端自己證明版面已停時才用)
 *   pendingTimers:預設 false;true = 靜止判定另要求「沒有排隊中的短計時器」(文件裡沒有帳本 → 丟 kind 'timer-ledger',不當成沒有計時器)
 * @returns {Promise<{ checked: number, loaded: number, deterministicFailures: {url:string,why:string}[], settle: object|null }>}
 */
export async function waitForImages(target, options = {}) {
  const { ledger = null, timeoutMs = STORY_WAIT_CAP_MS, settleFrames = 10, settleTimeoutMs = 10_000, pendingTimers = false, code = true, url = '' } = options
  if (!target || typeof target.evaluate !== 'function') throw new TypeError('waitForImages:target 必須是 Playwright 的 Page 或 Frame')
  if (!Number.isInteger(timeoutMs) || timeoutMs <= 0) throw new TypeError(`waitForImages:timeoutMs 必須是正整數,實得 ${JSON.stringify(timeoutMs)}`)
  if (!Number.isInteger(settleFrames) || settleFrames < 0) throw new TypeError(`waitForImages:settleFrames 必須是 ≥ 0 的整數,實得 ${JSON.stringify(settleFrames)}`)
  if (!Number.isInteger(settleTimeoutMs) || settleTimeoutMs <= 0) throw new TypeError(`waitForImages:settleTimeoutMs 必須是正整數,實得 ${JSON.stringify(settleTimeoutMs)}`)
  if (typeof pendingTimers !== 'boolean') throw new TypeError(`waitForImages:pendingTimers 必須是 true / false,實得 ${JSON.stringify(pendingTimers)}`)
  if (pendingTimers && settleFrames === 0) throw new TypeError('waitForImages:pendingTimers 要搭配 settleFrames > 0(計時器是在靜止判定的每一格裡看的)')
  const pageUrl = typeof target.url === 'function' ? target.url() : url
  const origin = (() => { try { return new URL(pageUrl).origin } catch { return null } })()
  const label = options.label ?? (pageUrl || '(畫面)')
  const { verdict, settle } = await settleImagesAndFrames(target, {
    images: true, ledger, origin, imagesTimeoutMs: timeoutMs, code, settleFrames, settleTimeoutMs, pendingTimers, stage: '圖片就緒後',
    fail: (kind, reason) => new StoryRenderInstrumentError({ storyId: label, url: pageUrl, kind, reason }),
  })
  return { checked: verdict.checked, loaded: verdict.loaded, deterministicFailures: verdict.deterministicFailures, settle }
}

// ═══════════════════════════════════════════════════════════════════════════
// gotoStory —— 2026-09-25 退役(待辦總帳 C5)
// ═══════════════════════════════════════════════════════════════════════════
//
// 2026-09-20 起它是「導覽 + 等某個元素 + 固定睡 settle 毫秒」,之後變成 openStory 的薄包裝(不驗渲染完成 / 健康)。
// 起因:`action-bar-toolbar-invariant.mjs` 用 `waitUntil:'load'` + 固定睡 900ms 當「已渲染」的代理,慢的 runner 上假紅,
// 還指控「示範沒有消費 DataToolbar」—— 拿當時剛好成立的觀察量(過了 900ms)代替要保證的性質(元素在畫面上),M37。
// 最後一個呼叫點是 story-demo-focus-invariant.mjs 的節流對照組(刻意重現那個代理),已改成直接呼叫 openStory +
// 顯式的固定睡眠。現在**全部**瀏覽器閘都走下方的 openStory;不要再加回「等元素 + 固定睡眠」的共用入口。

// ═══════════════════════════════════════════════════════════════════════════
// openStory —— 「這則 story 真的渲染完成了」的**唯一**實作(全部瀏覽器閘共用)
// ═══════════════════════════════════════════════════════════════════════════
//
// **為什麼有這個**(2026-09-25):同一天四支閘各自長出一份「等 story 真的畫完」——
// focus-geometry-browser-audit(loadStory)、overflow-indicator-containment(settleAndProbe)、
// 舊的欄位尺寸對照工具(shot 裡的四步等待,2026-12-22 由 state-compare.mjs 接手)、量檢視態字級的那一支(gotoStory + waitForFunction,2026-12-23 併進 field-view-font-size-invariant)。
// 四份判準各不相同(有的看 render phase、有的看 DOM 靜止幾毫秒、有的看影格、有的只看元素出現),
// 修一份其他三份不會跟著好 —— 正是 M17 禁止的平行實作。現在收成這一支,四支閘都呼叫它。
//
// 要保證的性質(M37,逐字):**被量的是「這則 story 在 Storybook 回報渲染完成(含 play / afterEach)之後」的畫面,
// 而且那個畫面不是 Storybook 的錯誤頁、不是空的、沒有關鍵資源缺檔、沒有頁面例外,畫面裡每張圖都載完。**
// (最後一句 2026-10-14 加,見上方「圖片就緒」區塊;opts.images = false 才不驗)
// 任何一項等不到或不成立 → 丟 StoryRenderInstrumentError(儀器失效:沒量到,不是產品裁決),
// 訊息點名 story id、附 Storybook 錯誤頁原文與同源 404 / 失敗請求。**絕不回「成功」、也絕不靜默略過。**
//
// 依序:
//   1. 導覽前先掛好監聽(關鍵資源失敗、頁面例外、進行中請求)—— 事後才掛會漏掉最早的那一筆;只算**本次導覽之後發出**的請求
//      (上一則 story 被導覽中斷的請求會晚到,不能算到這一則頭上);opts.notFound 可併入伺服器端的 404 帳本;
//      opts.images(預設 true)另開一份圖片請求帳本(trackImageRequests,只記新文件發出的)
//   1b. opts.demoImages = 'local'(預設):示範圖主機的圖片在瀏覽器裡就地換成同尺寸的本機合成圖、真站沒有這種網址的就地回 404
//      (serveDemoImagesLocally,每個分頁裝一次、整個分頁生命期有效);'network' = 照常向遠端要真圖(跟已提交基準圖比 /
//      寫基準 / 給人看的截圖)。裝不起來 → kind 'demo-images'
//   1e. Storybook iframe:preview 文件的 FEATURES.highlight 定成 false(Storybook 10 的整合 highlight 不啟動;
//      opts.storybookHighlight = true 保留原樣;理由見「量測頁不開 Storybook 10 的整合 highlight」區塊)
//   2. goto(load);導覽本身失敗 → kind 'navigation'
//      opts.previewFrame(管理介面)→ 等那個 iframe 元素、之後 3–9 步都在它的內容框架裡做;等不到 → kind 'preview-frame'
//   3. Storybook iframe(網址是 …/iframe.html,或 opts.storybook = true)且 requireRenderFinished:
//      等 `__STORYBOOK_PREVIEW__.currentRender` 是**這一則**(知道 id 時 render.id 必須相等)且 phase 走到 finished
//     (或 opts.finishedPhases 允許的 play 之後的 phase);錯誤頁(sb-show-errordisplay)/ 無預覽頁(sb-show-nopreview)
//      也是終點 → 各自丟對應 kind。這一步的本體 awaitStorybookRender 也由 waitForStoryRender 輸出(不是導覽觸發的切換用)
//   4. render-health(lib/storybook-render-health.mjs):根節點有內容(或 portal)、無關鍵資源失敗、無頁面例外
//   5. requestsSettled:渲染期間發出的請求全部結束(document 模式的資料請求用;**圖片不靠這一步**,見 8b —— 「請求結束」
//      是「圖已畫上」的網路層代理,R1e 的每趟多等 30 秒就是它跟著第三方主機的快慢走)
//   6. waitFor:選擇器(attached)或頁面函式(回 truthy 為止)—— 等**被量的元素本身**
//   7. beforeSettle(page):呼叫端在「靜止判定」之前要做的事(例:截圖前 blur)
//   8. fonts:document.fonts.ready(字寬會改幾何)
//   8a. code(預設 true):沒有還在下載的程式片段(script / stylesheet / font)、React 沒有壓著還沒放上畫面的更新(上限 timeoutMs)
//      → 等不到 kind 'code-timeout' 點名網址;8b 與 9 之後片段又有動靜就從這一步重來。判定見「程式片段就緒」區塊
//   8b. images(預設 true):畫面範圍內每張 <img> / CSS 背景圖 complete、naturalWidth > 0(不呼叫 decode(),理由見 awaitFrameImages),且帳本裡的圖片請求
//      都有結果(上限 opts.imagesTimeoutMs,預設 = timeoutMs)。環境性失敗 → kind 'image-failed'、等不到 → 'image-timeout',
//      都點名網址;確定性失敗(RFC 保留名稱、同源 404)照拍,列在回傳的 images.deterministicFailures。判定見「圖片就緒」區塊
//   9. settleFrames:**連續 N 個影格**沒有任何 DOM 變動、也沒有進行中的有限長度動畫(無限動畫不算,它永遠不停)。
//      用影格不用毫秒:元件「量寬 → setState → 重畫」是一格一格推進的,機器慢只是等久一點,不會提早取樣。
//      probe(可選):在最後一個靜止影格的**同一個 task** 裡執行,回傳前不讓頁面再跑任何東西
//      images 開著時,最後一個靜止影格裡若還有畫面內的 <img> 沒載完(靜止期間才掛上的圖)或帳本又有新的圖片請求 →
//      回到 8b 再等、再靜止一次(同一個 imagesTimeoutMs 上限),probe 只在「靜止 + 沒有圖在路上」的那一格執行。
//      8b + 9 的本體 settleImagesAndFrames 也由 waitForImages 呼叫(互動之後才截圖用,同一份判定)
//      opts.pendingTimers(預設 false):靜止另要求「沒有排隊中的短計時器」—— 導覽前以 init script 裝計時器帳本(第 1c 步),
//      play / 渲染排下的延遲反應(Tooltip 500ms 延遲開啟等)到點、畫完、動畫跑完才算靜止;取代「開完固定睡 N 毫秒」(「計時器帳本」區塊)
//  10. 有做 5–9 任一步時再驗一次 render-health(等待期間冒出的例外也要算)
// 逾時(timeoutMs / settleTimeoutMs / navigationTimeoutMs)只是「等不到」的上限,不是「已渲染」的代理 ——
// 成功一律由上面的訊號本身決定;慢的機器只會等久一點。
//
// 用法:
//   const r = await openStory(page, url)                                   // 渲染完成 + 健康 + 字型
//   const r = await openStory(page, url, { settleFrames: 10, probe: countPlus })   // r.probe = 靜止當下的量測
//   try { await openStory(page, url, { waitFor: '[data-x]' }) }
//   catch (e) { if (e instanceof StoryRenderInstrumentError) … e.kind / e.storyId / e.detail … }
// 回傳 { storyId, storybook, phase, ms, settle: { framesWaited, lateChanges, longestBrokenQuiet } | null, probe, images: { checked, loaded, deterministicFailures } | null, frame }
//
// requireRenderFinished 只適用 viewMode=story(docs 頁沒有同一套 render phase);非 Storybook 頁會略過第 3 步。
//
// **管理介面(index.html)裡的 story**(2026-09-25 加,取代 data-table-hover-latency 的私有副本):
//   openStory(page, `${origin}/index.html?path=/story/${id}`, { previewFrame: '#storybook-preview-iframe', waitFor: '[data-x]' })
//   導覽的是管理介面,第 3–9 步(渲染完成 / render-health / waitFor / 字型 / 靜止 / probe)改在那個 iframe 的內容框架裡做;
//   story id 取 opts.storyId,沒給就從網址的 path=/story/<id> 取(兩者都沒有 → TypeError:「有某一則渲染完成」≠「這一則」)。
//   settleFrames 在這個模式下**同時**看 preview 與外層管理介面兩份文件(外掛面板收到結果後的重畫、iframe 位置的位移也要停)。
//   回傳的 frame = 量測所在的 Frame(呼叫端之後的量測用它)。beforeSettle 仍收到最外層 page。
//   **不是導覽觸發的切換**(管理介面裡點側欄換 story:Storybook channel 驅動,沒有網址可以交給 openStory)→ 用下方的 waitForStoryRender。
//
// **哪些 phase 算「渲染完成」**(opts.finishedPhases,預設 ['finished']):Storybook 10.6 的 phase 依序是
//   preparing → loading → rendering → playing → played → completing → completed → afterEach → finished
//  (storybook/dist/preview/runtime.js StoryRender.render;8.6 沒有 completing —— 10.x 在 completing 等畫面上的有限動畫跑完,最多 5 秒)。
//   只准額外接受 play 跑完之後才會走到的 'completing' / 'completed' / 'afterEach' —— 給「afterEach 靠計時器推進、在假時鐘暫停下永遠走不到 finished」的閘用
//  (menu-message-row:a11y addon 在 afterEach 跑 axe)。10.x 多了 'completing':它用 setTimeout(100ms 起、5 秒上限)等畫面上的有限動畫,
//   假時鐘暫停時計時器不走,render 就停在 completing(2026-11-25 升級後 menu-message-row 實測停在這裡)—— 它也是 play 跑完之後的 phase,
//   性質同 afterEach。更早的 phase 代表 story 或 play 還沒跑完,傳進來一律 TypeError。

/** openStory 等不到或判不健康時丟的例外:**儀器失效(沒量到),不是產品裁決**。 */
export class StoryRenderInstrumentError extends Error {
  constructor({ storyId, url = '', kind, reason, storybookError = '', failedRequests = [], phase = null, cause } = {}) {
    const parts = [reason]
    if (storybookError) parts.push(`Storybook 錯誤:${storybookError}`)
    // 帳上的失敗請求含遠端(圖片等),不只同源。原因裡已逐字點名的**完整網址**不再重印一次;同源條目(「404 /路徑」)一律保留 ——
    // 呼叫端與測試靠它認出是哪個檔缺了(this.failedRequests 仍是完整清單)
    const unnamed = failedRequests.filter((entry) => {
      const named = String(entry).replace(/^\d{3} /, '').replace(/\([^()]*\)$/, '')
      return !(/^[a-z][a-z0-9+.-]*:\/\//i.test(named) && String(reason).includes(named))
    })
    if (unnamed.length) parts.push(`404 / 載入失敗的請求:${unnamed.join(', ')}`)
    const detail = parts.join(';')
    super(`${INSTRUMENT_FAIL_MARKER} story「${storyId}」沒有量到 —— ${detail}。這是儀器失效(沒量到),不是產品裁決:元件不一定有問題,但這次不能算通過`,
      cause ? { cause } : undefined)
    this.name = 'StoryRenderInstrumentError'
    this.storyId = storyId
    this.url = url
    /** navigation | preview-frame | render-timeout | render-wait-failed | storybook-error | no-preview | render-errored | not-story | render-health | requests-timeout | wait-for-timeout | dom-not-settled | timer-ledger | capture-not-stable | demo-images | image-failed | image-timeout */
    this.kind = kind
    this.reason = reason
    /** 不含 story id 與「不是產品裁決」那句的原因全文(呼叫端自己點名 story 時用) */
    this.detail = detail
    this.storybookError = storybookError
    this.failedRequests = failedRequests
    this.phase = phase
  }
}

const firstLine = (value) => String(value?.message ?? value).split('\n')[0]

function storyIdOf(url) {
  try { return new URL(url).searchParams.get('id') } catch { return null }
}

function isStorybookIframe(url) {
  try { return /\/iframe\.html$/.test(new URL(url).pathname) } catch { return false }
}

/** 管理介面網址(index.html?path=/story/<id>)裡的 story id;不是這種網址回 null。 */
function managerStoryIdOf(url) {
  try { return new URL(url).searchParams.get('path')?.match(/^\/story\/([^/?#]+)$/)?.[1] ?? null } catch { return null }
}

// play 跑完之後才會走到的 phase(見 openStory 區塊註解);'finished' 恆算完成
const FINISHED_PHASE_CHOICES = ['completing', 'completed', 'afterEach', 'finished']
function normalizeFinishedPhases(finishedPhases) {
  if (!Array.isArray(finishedPhases) || finishedPhases.length === 0 || finishedPhases.some((phase) => !FINISHED_PHASE_CHOICES.includes(phase))) {
    throw new TypeError(`finishedPhases 只接受 ${FINISHED_PHASE_CHOICES.join(' / ')} 組成的非空陣列(play 跑完之後才會走到的 phase),實得 ${JSON.stringify(finishedPhases)} —— 更早的 phase 代表 story 或 play 還沒跑完,不能當「渲染完成」`)
  }
  return [...new Set([...finishedPhases, 'finished'])]
}

// 頁面端:這一則 story 的渲染走到終點了沒(waitForFunction 用;回 false = 還沒)
function storybookRenderState({ storyId, finished, ledgerKey }) {
  const cls = document.body?.classList
  if (cls?.contains('sb-show-errordisplay')) return { state: 'error-display' }
  if (cls?.contains('sb-show-nopreview')) return { state: 'no-preview' }
  const render = window.__STORYBOOK_PREVIEW__?.currentRender
  if (!render || (storyId && render.id !== storyId)) return false
  if (finished.includes(render.phase) || render.phase === 'errored' || render.phase === 'aborted') {
    // 10.x:play 拋錯後 phase 照樣走到 finished(見「渲染錯誤帳本」)—— 這一次 render 進過 errored 就是 errored
    const ledger = ledgerKey ? window[ledgerKey] : null
    const erroredBefore = render.renderId != null && ledger?.erroredRenders?.some((e) => e.renderId === String(render.renderId))
    return { state: erroredBefore ? 'errored' : render.phase, main: Boolean(cls?.contains('sb-show-main')), bodyClass: document.body.className }
  }
  return false
}

// 頁面端:等不到終點時,最後看到的是什麼(寫進訊息,讓「等不到」說得出停在哪)
function storybookLastSeen() {
  const render = window.__STORYBOOK_PREVIEW__?.currentRender
  if (!window.__STORYBOOK_PREVIEW__) return '頁面上沒有 Storybook 預覽(__STORYBOOK_PREVIEW__ 不存在:預覽腳本沒載起來)'
  if (!render) return '預覽已起來但沒有 currentRender(story 還沒開始渲染)'
  return `currentRender = ${render.id ?? '(無 id)'} / ${render.phase ?? '(無 phase)'};body class = ${document.body.className || '(無)'}`
}

// 頁面端:Storybook 錯誤頁的原文
function storybookErrorText() {
  const message = (document.getElementById('error-message')?.textContent || '').trim()
  const stack = (document.getElementById('error-stack')?.textContent || '').trim().split('\n')[0]
  // 10.x 的 play 拋錯不顯示錯誤頁:原文從渲染錯誤帳本拿(鍵名同 RENDER_ERROR_LEDGER_KEY;本函式序列化進頁面,不能引用外部常數)
  const play = (window.__dsStorybookRenderErrors?.playErrors ?? []).slice(-1)[0] || ''
  return [message, stack && !message.includes(stack) ? stack : '', !message && play ? `play 拋錯:${play}` : ''].filter(Boolean).join(' | ').slice(0, 300)
}

// 頁面端:連續 frames 個影格沒有 DOM 變動、也沒有進行中的有限長度動畫。**以 page.evaluate 序列化傳入,不得引用外部變數。**
// includeParent(previewFrame 模式):同時看外層的管理介面文件 —— 外掛面板收到結果後的重畫、版面位移(iframe 位置)也要停,
// 兩份文件在**同一段**連續影格裡都沒動才算靜止;讀不到外層文件(跨來源)回 parentUnreadable,不得當成「外層沒動」。
// timers(計時器帳本的全域名,見「計時器帳本」區塊;null = 不看):每一格另看帳本 —— 還有排隊中的短計時器 = 這一格不算靜止
//(計時器到點前 DOM 完全不動,只看 DOM 與動畫的話,Tooltip 的 500ms 延遲開啟會被當成「已經停了」)。
// 要求看帳本、文件裡卻沒有帳本 → timerLedgerMissing(證明不了沒有排隊中的反應,不得當成「沒有計時器」)。
// 等不到時另回 moving(最近一直在變的是誰、還在跑的動畫)與 pendingTimers(ledgerKey 指的帳本在的話,不管這一次有沒有要求看):
// 只用來寫訊息,不進判定(2026-12-26:訊息只說「等不到靜止」,分不出是機器慢還是頁面停不下來)。
// react(預設等):React 畫到一半或壓著還沒放上畫面的更新先放上去(「程式片段就緒」區塊);frames 0 = 只等這個。
function waitForQuietFrames({ frames, capMs, includeParent = false, timers = null, ledgerKey = null, react = true }) {
  const frame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()))
  const docs = [document]
  if (includeParent && window.parent !== window) {
    try { docs.push(window.parent.document) } catch { return Promise.resolve({ ok: false, parentUnreadable: true, framesWaited: 0, lateChanges: 0, longestBrokenQuiet: 0 }) }
  }
  const ledgers = timers ? docs.map((doc) => doc.defaultView?.[timers]) : []
  if (ledgers.some((ledger) => !ledger || typeof ledger.pending !== 'function')) {
    return Promise.resolve({ ok: false, timerLedgerMissing: true, framesWaited: 0, lateChanges: 0, longestBrokenQuiet: 0 })
  }
  const pendingTimers = () => ledgers.flatMap((ledger) => ledger.pending())
  // 無限動畫(載入中轉圈)不算「還在動」—— 它永遠不會停,而且不改版面
  const finiteAnimationRunning = () => docs.some((doc) => doc.getAnimations().some((animation) => {
    if (animation.playState !== 'running') return false
    const end = animation.effect?.getComputedTiming?.().endTime
    return Number.isFinite(end)
  }))
  // 找 React 的根要走一遍整頁,只在開頭(frames 0)與快要判靜止的那一格做
  const reactRoots = () => docs.flatMap((doc) => [...doc.querySelectorAll('*')].flatMap((el) => Object.keys(el)
    .filter((key) => key.startsWith('__reactContainer$')).map((key) => el[key]?.stateNode).filter(Boolean)))
  return (async () => {
    let quiet = 0, longestBrokenQuiet = 0, lateChanges = 0, framesWaited = 0, timerFrames = 0
    let recent = []
    const nameOf = (node, changing) => {
      const el = node?.nodeType === 1 ? node : node?.parentElement
      if (!el) return '(已拿掉的節點)'
      const mark = [...el.attributes].filter((a) => a.name !== changing && (a.name === 'id' || a.name === 'role' || a.name.startsWith('data-'))).slice(0, 3).map((a) => `[${a.name}${a.value ? `=${a.value.slice(0, 24)}` : ''}]`).join('')
      return `${el.localName}${mark}`
    }
    const moving = () => {
      const seen = new Map()
      for (const r of recent) { const key = `${nameOf(r.target, r.attributeName)} ${r.type === 'attributes' ? r.attributeName : r.type === 'characterData' ? '文字' : '子節點'}`; seen.set(key, (seen.get(key) ?? 0) + 1) }
      const nodes = [...seen].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([key, n]) => `${key} ×${n}`)
      const animations = docs.flatMap((doc) => doc.getAnimations()).filter((a) => a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming?.().endTime))
        .slice(0, 5).map((a) => `動畫 ${a.animationName ?? a.transitionProperty ?? a.id ?? ''}(${nameOf(a.effect?.target)})`)
      return [...nodes, ...animations]
    }
    const waiting = () => (timers ? ledgers : docs.map((doc) => ledgerKey && doc.defaultView?.[ledgerKey]).filter(Boolean)).flatMap((ledger) => ledger.pending())
    const done = (ok) => ({ ok, framesWaited, lateChanges, longestBrokenQuiet, ...(timers ? { timerFrames } : {}), ...(ok ? {} : { moving: moving(), pendingTimers: waiting() }) })
    const start = performance.now()
    // 先等正在畫的,再等畫好但壓著的(前一件做完才會有後一件);回 false = 上限內沒做完
    const finishReact = async () => {
      if (!react) return true
      const roots = reactRoots()
      for (const [field, none] of [['callbackNode', null], ['timeoutHandle', -1]]) {
        for (const [root, work] of roots.map((one) => [one, one[field] ?? none])) {
          while (work !== none && root[field] === work) {
            if (performance.now() - start > capMs) return false
            await frame()
            framesWaited++
          }
        }
      }
      return true
    }
    if (frames <= 0) return done(await finishReact())
    const reset = (records) => {
      if (records) recent = [...recent, ...records].slice(-60)
      if (quiet > longestBrokenQuiet) longestBrokenQuiet = quiet
      quiet = 0; lateChanges++
    }
    const observer = new MutationObserver(reset)
    for (const doc of docs) observer.observe(doc.documentElement, { subtree: true, childList: true, characterData: true, attributes: true })
    try {
      while (quiet < frames) {
        if (performance.now() - start > capMs) return done(false)
        await frame()
        framesWaited++
        if (finiteAnimationRunning()) reset()
        // 排隊中的計時器:這一格不算靜止,但不是「版面變動」(不計 lateChanges,另記 timerFrames)
        else if (timers && pendingTimers().length) { if (quiet > longestBrokenQuiet) longestBrokenQuiet = quiet; quiet = 0; timerFrames++ }
        else quiet++
        // 放上去的更新會改 DOM → observer 把 quiet 歸零,重新數
        if (quiet >= frames && !(await finishReact())) return done(false)
      }
    } finally { observer.disconnect() }
    return done(true)
  })()
}

// ═══════════════════════════════════════════════════════════════════════════
// 計時器帳本 —— 「這一下的反應還在計時器裡排隊」的證據(2026-10-14)
// ═══════════════════════════════════════════════════════════════════════════
//
// **為什麼有這個**:waitForQuietFrames 只看 DOM 變動與進行中的有限動畫;靠計時器延後的反應(Tooltip 的 delayDuration 500ms、
// HoverCard openDelay 700ms)在計時器到點前 DOM 完全不動,靜止判定看不到 —— 呼叫端只能固定睡 N 毫秒去賭「計時器已經到點」(M37)。
// visual-audit 原本(2026-10-14 前)就是這樣:滑過後固定睡 250ms、互動類 story 開完固定睡 1200ms。2026-10-14 實測(本機 CPU ×1):滑過之後約 450ms
// 就截圖,而那一刻 5 個滑過場景(fileupload / button / tag 的 × 鈕、fileitem、inlineedit)的 Tooltip 500ms 計時器還剩約 100ms ——
// 機器快一點拍到「還沒開」、慢一點拍到「淡入到一半」(T10 的 150ms 淡入 + 放大),重拍後立刻再比就差 0.49%(6317 像素)。
//
// 要保證的性質(逐字):**截圖 / 量測的那一格,這個頁面沒有排隊中的短計時器(延遲 ≤ PENDING_TIMER_HORIZON_MS、還沒到點也沒被取消)、
// 沒有進行中的有限動畫、連續 N 格沒有 DOM 變動。** 機器慢只會等久一點(計時器晚到點、影格晚跑),不會提早拍。
//
// 帳本:以 init script 在文件的第一支腳本之前包住 setTimeout / clearTimeout / clearInterval,記下延遲 ≤ 門檻、還沒到點也沒被取消的計時器
// (到點或取消就移出)。不改計時器的行為(同一個原生計時器、同一個 id、同一個延遲)。
// **不追**:setInterval(週期性,同無限動畫 —— 永遠不停)、延遲超過門檻的計時器(Toast 自動關閉 ≥ 5 秒、FileViewer 閒置 2.5 秒收起工具列、
// react-zoom-pan-pinch 初始化的 5 秒、本檔自己的 30 秒圖片上限)—— 那些是「之後才會發生的另一件事」,不是這一下的反應;等它們會改變拍到的時刻。
// 門檻 2000ms:DS 所有滑過延遲 ≤ 700ms(tokens/motion/motion.ts 的 MOTION_DELAY_*),留約 3 倍餘裕。
// 限制:在帳本裝上之前就建立的計時器看不到(所以由 openStory 在導覽前以 init script 裝;互動之後才要的,帳本也必須在互動之前就在);
// 遞迴自我重排的短計時器(輪詢)會讓靜止永遠不成立 → 等滿上限回失敗(儀器失效、點名排隊中的延遲),不會被當成「已經停了」。

/** 計時器帳本的門檻:延遲超過這個值的 setTimeout 不算「這一下的反應」(理由見「計時器帳本」區塊)。 */
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「門檻 2000 毫秒在兩者之間(位置是 AI 推導)」
export const PENDING_TIMER_HORIZON_MS = 2000
const PENDING_TIMER_LEDGER_KEY = '__dsPendingTimerLedger__'
const TIMER_LEDGER_MISSING_REASON = '要求等排隊中的計時器,但這份文件裡沒有計時器帳本(沒用 openStory({ pendingTimers: true }) 開、或沒先 installPendingTimerLedger)—— 證明不了沒有排隊中的反應,不能當成「沒有計時器」'
const describePendingTimers = (delays) => (Array.isArray(delays) && delays.length
  ? `;仍有 ${delays.length} 個計時器在排隊(延遲 ${[...new Set(delays)].slice(0, 5).map((ms) => `${ms}ms`).join(' / ')})`
  : '')
/** 等不到靜止時的說明(各檢查共用一份):走了幾格、變了幾次、最近一直在變的是誰、還有哪些計時器。格數少 = 機器慢;格數多又一直是同幾個 = 頁面停不下來 */
export const describeUnsettled = ({ framesWaited, lateChanges, longestBrokenQuiet, moving = [], pendingTimers }) =>
  `走了 ${framesWaited} 格、變動 ${lateChanges} 次、最長連續靜止 ${longestBrokenQuiet} 格${moving.length ? `;最近在變:${moving.join('、')}` : ''}${describePendingTimers(pendingTimers)}`

// 頁面端:裝帳本(init script 與 evaluate 共用)。**序列化傳入,不得引用外部變數。** 同一份文件裝第二次不重包。
function installTimerLedgerInPage({ key, horizonMs }) {
  if (Object.prototype.hasOwnProperty.call(globalThis, key)) return
  const nativeSetTimeout = globalThis.setTimeout
  const nativeClearTimeout = globalThis.clearTimeout
  const nativeClearInterval = globalThis.clearInterval
  const pending = new Map()
  globalThis.setTimeout = function setTimeout(handler, delay, ...args) {
    const ms = Number(delay) > 0 ? Number(delay) : 0
    if (typeof handler !== 'function' || ms > horizonMs) return nativeSetTimeout.call(globalThis, handler, delay, ...args)
    let id = 0
    id = nativeSetTimeout.call(globalThis, function (...callbackArgs) { pending.delete(id); return handler.apply(this, callbackArgs) }, delay, ...args)
    pending.set(id, ms)
    return id
  }
  // clearInterval 也清得掉 setTimeout 的 id(同一個 id 空間)
  globalThis.clearTimeout = function clearTimeout(id) { pending.delete(id); return nativeClearTimeout.call(globalThis, id) }
  globalThis.clearInterval = function clearInterval(id) { pending.delete(id); return nativeClearInterval.call(globalThis, id) }
  Object.defineProperty(globalThis, key, { value: Object.freeze({ horizonMs, pending: () => [...pending.values()] }), enumerable: false })
}

// ═══════════════════════════════════════════════════════════════════════════
// 渲染錯誤帳本(2026-11-25,Storybook 10.6.9 升級)
// ═══════════════════════════════════════════════════════════════════════════
//
// **為什麼要有**:8.6 的 play 一拋錯,StoryRender 就停在 phase 'errored' 並顯示錯誤頁 —— 「走到 finished」等於「play 沒拋錯」。
// 10.x 的核心預設參數 `throwPlayFunctionExceptions: false`(storybook/dist/preview/runtime.js 的 core annotations),
// play 拋錯只 console.error,phase 照樣 errored → completing → completed → afterEach → finished,而且**不顯示錯誤頁**。
// 於是「finished」不再保證 play 跑完 —— 升級當天全量截圖抓到 9 個檔的 play 全部靜默失敗(`await import('storybook/test')`
// 在 10.x 建置被改寫成 `import(__STORYBOOK_MODULE_TEST__)`),openStory 照樣回「渲染完成」(M37:沒觀察到 ≠ 沒發生)。
// 要量的性質是「這一次渲染有沒有進過 errored」:在每份文件第一支腳本之前攔 `__STORYBOOK_ADDONS_CHANNEL__` 的指派,
// 訂 STORY_RENDER_PHASE_CHANGED('storyRenderPhaseChanged',帶 renderId / storyId / newPhase)與
// PLAY_FUNCTION_THREW_EXCEPTION('playFunctionThrewException',帶序列化的錯誤);storybookRenderState 看到這一次 render 的
// renderId 進過 errored,就回 errored(awaitStorybookRender 照舊丟 render-errored)。
// 對照組:scripts/tests/test-open-story.mjs「play 拋錯但 phase 照樣走到 finished(10.x 形狀)」。
export const RENDER_ERROR_LEDGER_KEY = '__dsStorybookRenderErrors'
function installRenderErrorLedgerInPage(key) {
  if (window[key]) return
  const ledger = { erroredRenders: [], playErrors: [], hooked: false }
  Object.defineProperty(window, key, { value: ledger, configurable: true })
  const hook = (channel) => {
    if (!channel || typeof channel.on !== 'function' || channel[key]) return
    try {
      Object.defineProperty(channel, key, { value: true })
      channel.on('storyRenderPhaseChanged', (event) => {
        if (event?.newPhase === 'errored') ledger.erroredRenders.push({ renderId: String(event.renderId), storyId: event.storyId })
      })
      channel.on('playFunctionThrewException', (error) => {
        ledger.playErrors.push(String(error?.message ?? error).split('\n')[0].slice(0, 300))
      })
      ledger.hooked = true
    } catch { /* 拿不到就是沒裝上:hooked 留 false */ }
  }
  let current
  try {
    Object.defineProperty(window, '__STORYBOOK_ADDONS_CHANNEL__', {
      configurable: true, enumerable: true,
      get() { return current },
      set(value) { current = value; hook(value) },
    })
  } catch { /* 已被定義成不可改:退回下方的一次性補掛 */ }
  // 不用計時器輪詢:這支 init script 也跑在非 Storybook 的文件裡,輪詢會永遠排著一個 0ms 計時器,
  // 讓計時器帳本判「還有反應在排隊」而永遠不靜止(test-open-story 的 export-tooltip 一格實際踩到)。只在 DOMContentLoaded 補掛一次。
  document.addEventListener('DOMContentLoaded', () => hook(window.__STORYBOOK_ADDONS_CHANNEL__ ?? window.__STORYBOOK_PREVIEW__?.channel), { once: true })
}
const renderErrorLedgerPages = new WeakSet()
/** 這個分頁之後載入的每一份文件(含 iframe)裝渲染錯誤帳本;openStory 自己會呼叫,同一分頁只裝一次。 */
export async function installRenderErrorLedger(page) {
  if (!page || typeof page.addInitScript !== 'function') throw new TypeError('installRenderErrorLedger:page 必須是 Playwright 的 Page')
  if (renderErrorLedgerPages.has(page)) return
  await page.addInitScript(installRenderErrorLedgerInPage, RENDER_ERROR_LEDGER_KEY)
  renderErrorLedgerPages.add(page)
}

// ═══════════════════════════════════════════════════════════════════════════
// 量測頁不開 Storybook 10 的整合 highlight(2026-11-26)
// ═══════════════════════════════════════════════════════════════════════════
//
// **為什麼**:Storybook 9 起 highlight 併進核心(main 設定 `features.highlight`,storybook 型別註解原文
// 「Enable the integrated highlight addon」「@default true」)。preview 端的 useHighlights
// (storybook/dist/preview/runtime.js「src/highlight/useHighlights.ts」)在每次 render 進 'loading' 時 resetState,
// highlights 換成新的空陣列 → 在 #storybook-root 掛 subtree childList 的 MutationObserver;之後 story 裡**每一批 DOM 增刪**
// 都 elements.set(新的空 Map) → 重跑 `document.body.querySelectorAll('*')` + 每個元素 getComputedStyle(找可捲動元素掛 scroll 監聽)。
// 8.6 的 @storybook/addon-highlight 沒有這段。虛擬捲動的 DataTable 每一格都在增刪列 → 每一格多付一次整頁樣式計算,
// 主執行緒被吃掉,CDP 送幀出現 > 100ms 的缺口(test-data-table-scroll-perception 的 delayed 對照組 5 次全作廢)。
// 整支閘的耗時:同一台機器修前 / 修後(2026-11-26,不節流,各跑一次)perception 步驟 371 → 352s、handles 步驟 470 → 457s,兩面都綠。
// 這 3–5% 的差落在同機重跑的散布之內(同一批量測裡前 13 支閘修後反而 398 → 406s、還有一支 31s 的單次離群),
// **不能**據此說 highlight 佔整支閘多少時間;有實測直接撐住的只有捲動量測期間的送幀缺口:delayed 對照組(--cpu-throttle=3)
// 修前 25/25 次作廢、修後 5 輪都有效。CI 上 Storybook 10 整支 job 變慢沒有歸因到 highlight。A/B 全部數字在引入這段與其後更正的 commit 訊息。
// 閘量的是元件,不是 Storybook 的開發工具;所以 openStory 開 Storybook iframe 時,在 iframe.html 第一支腳本之前把
// `window.FEATURES.highlight` 定成 false —— Storybook 自己文件化的開關(等同 main 設定 `features.highlight: false`),
// 只作用在這個分頁的 preview 文件。給讀者看的預覽站(storybook-static / 部署預覽)與管理介面(index.html)照舊;
// a11y 閘(audit-a11y.mjs、data-table-multi-sort-invariant.mjs)用 AxeBuilder 掃整頁、沒有 exclude:修前 body 裡多一個
// #storybook-highlights-root(排除它的是 Storybook 自己的 addon-a11y,不是我們的閘),關掉之後掃描範圍少了這個 div,
// 所以以實測為準:DataTable 48 則 + 前 40 則,修前 / 修後每則違規逐條相同、audit-error 0 / 0(2026-11-26)。
// 挑回 0.1.0-beta.151 後全量複核(2026-11-26,同一份 SB10 建置):openStory 預設開的頁 body 裡 #storybook-highlights-root
// 0/3 則、storybookHighlight: true 3/3 則(兩面探針:開的那面量得到它,關的那面的 0 才算數);npm run a11y:check -- --gate 全量 1110 則
// exit 0,audit-error 0;與 infra/governance/baseline/a11y-baseline.json 逐則逐規則比:756 組裡比基線多 0 組、
// 比基線少 4 組(color-contrast 節點 −1~−2,coachmark / combobox / field / select 各一則),其餘相同。
// opts.storybookHighlight = true 保留 Storybook 原樣(要量 highlight 本身的閘用;目前沒有)。
// 對照組:scripts/tests/test-open-story.mjs 真實建置段「Storybook highlight 關 / 開兩面」。
function disableStorybookHighlightInPage() {
  // 只動 preview 文件(iframe.html);管理介面與非 Storybook 頁原樣
  if (!/\/iframe\.html$/.test(location.pathname)) return
  let features
  try {
    Object.defineProperty(window, 'FEATURES', {
      configurable: true, enumerable: true,
      get() { return features },
      set(value) { features = value && typeof value === 'object' ? { ...value, highlight: false } : value },
    })
  } catch { /* 已被定義成不可改:Storybook 照原樣(test-open-story 的開 / 關兩面會紅) */ }
}
const storybookHighlightModes = new WeakMap()
/** 這個分頁之後載入的 Storybook preview 文件不開整合 highlight;openStory 自己會呼叫(storybookHighlight: false,預設)。 */
export async function disableStorybookHighlight(page) {
  if (!page || typeof page.addInitScript !== 'function') throw new TypeError('disableStorybookHighlight:page 必須是 Playwright 的 Page')
  if (storybookHighlightModes.get(page) === false) return
  if (storybookHighlightModes.get(page) === true) throw new TypeError('disableStorybookHighlight:這個分頁先前以 storybookHighlight: true 開過(init script 裝上後整個分頁有效)—— 換一個分頁')
  await page.addInitScript(disableStorybookHighlightInPage)
  storybookHighlightModes.set(page, false)
}

const timerLedgerPages = new WeakSet()
/**
 * 在這個分頁之後載入的每一份文件(含 iframe)第一支腳本之前裝計時器帳本;currentDocument: true 另裝進目前的文件
 * (只看得到裝上之後建立的計時器 —— 互動之前裝,互動的反應就看得到)。同一個分頁裝第二次只補目前文件。
 * openStory({ pendingTimers: true }) 自己會呼叫;不用 openStory 開頁的呼叫端才需要直接呼叫。
 * @param {object} page  Playwright 的 Page
 * @param {{ currentDocument?: boolean }} [options]
 */
export async function installPendingTimerLedger(page, { currentDocument = false } = {}) {
  if (!page || typeof page.addInitScript !== 'function') throw new TypeError('installPendingTimerLedger:page 必須是 Playwright 的 Page')
  const arg = { key: PENDING_TIMER_LEDGER_KEY, horizonMs: PENDING_TIMER_HORIZON_MS }
  if (!timerLedgerPages.has(page)) {
    await page.addInitScript(installTimerLedgerInPage, arg)
    timerLedgerPages.add(page)
  }
  if (currentDocument) await page.evaluate(installTimerLedgerInPage, arg)
}

/**
 * **互動之後**等「版面真的停了」(2026-09-25,待辦總帳 C5)—— 與 openStory 第 9 步同一份靜止判定(waitForQuietFrames:
 * 連續 frames 個影格沒有任何 DOM 變動、也沒有進行中的有限長度動畫 / CSS 過渡)。
 *
 * 取代「點開浮層後固定睡 N 毫秒」:那是「浮層已開、開啟動畫已停」的代理(M37)。慢的機器上固定睡眠會提早量,
 * 把「還沒開」讀成「這裡沒有浮層 / 不適用」—— 覆蓋率在沒有任何訊號的情況下縮水(overlay-footer-gutter 的點開下拉、
 * dialog-height H5 的點開 dialog、focus-indicator 的點開檢視器都是這個形狀)。
 * 用影格不用毫秒:點擊觸發的 React 更新與開啟動畫是一格一格推進的,主執行緒忙時影格也不跑,所以機器慢只會等久一點;
 * 點擊若什麼都沒觸發,版面本來就靜止,等滿 frames 格就回來 —— 「這一下沒開出任何東西」因此也是可靠的結論,不是提早放棄。
 * 限制:靠計時器延後才開的東西(例:有 openDelay 的 HoverCard / Tooltip)預設不在這個保證裡 —— 帶 pendingTimers: true
 * (「計時器帳本」區塊:排隊中的短計時器也算「還沒停」;帳本要在互動之前就裝上),或等元素本身。
 * 這個分頁用 openStory 開過的話,點開才下載的程式片段也會等到(「程式片段就緒」區塊;code: false 才不等,只給對照組)。
 * 圖片不在這個保證裡(下載完成不改 DOM):互動之後要截圖 / 量圖片的,互動前開 trackImageRequests、互動後再 waitForImages(「圖片就緒」區塊)。
 * @param {object} target  Playwright 的 Page 或 Frame
 * @param {{ frames?: number, capMs?: number, pendingTimers?: boolean, code?: boolean }} [options]  capMs 只是「等不到」的天花板
 * @returns {Promise<{ ok: boolean, framesWaited: number, lateChanges: number, longestBrokenQuiet: number, timerFrames?: number, moving?: string[], pendingTimers?: number[], timerLedgerMissing?: true, pendingCode?: string[] }>}
 *   ok:false = capMs 內等不到靜止(moving = 最近在變的節點與動畫、pendingTimers = 那一刻還在排隊的延遲、pendingCode = 還沒下載完的程式片段;訊息用 describeUnsettled 寫)或要求看帳本卻沒有帳本(timerLedgerMissing)——
 *   呼叫端必須當**儀器失效**,不得當成「沒開」也不得當成「已開」
 */
export async function settleAfterInteraction(target, { frames = 10, capMs = 10_000, pendingTimers = false, code = true } = {}) {
  if (!target || typeof target.evaluate !== 'function') throw new TypeError('settleAfterInteraction:target 必須是 Playwright 的 Page 或 Frame')
  if (!Number.isInteger(frames) || frames < 1) throw new TypeError(`settleAfterInteraction:frames 必須是 ≥ 1 的整數,實得 ${JSON.stringify(frames)}`)
  if (typeof pendingTimers !== 'boolean') throw new TypeError(`settleAfterInteraction:pendingTimers 必須是 true / false,實得 ${JSON.stringify(pendingTimers)}`)
  if (typeof code !== 'boolean') throw new TypeError(`settleAfterInteraction:code 必須是 true / false,實得 ${JSON.stringify(code)}`)
  return quietFrames(target, { frames, capMs, timers: pendingTimers ? PENDING_TIMER_LEDGER_KEY : null, ledgerKey: PENDING_TIMER_LEDGER_KEY }, { code })
}

/**
 * 同一份靜止判定,等不到直接丟儀器失效(BL-821:取代「互動之後固定睡 N 毫秒」)。預設連排隊中的短計時器一起等 ——
 * 「過一段時間再看有沒有反應」也用這一支:沒有計時器在排隊、沒有動畫在跑、連續 frames 格沒變,就是不會再有反應。
 * 帳本要在互動之前就裝:openStory 帶 pendingTimers: true,或開分頁後先 installPendingTimerLedger(page)。
 * @param {object} target  Playwright 的 Page 或 Frame
 * @param {string} [what]  剛做了什麼(寫進錯誤訊息)
 * @param {{ frames?: number, capMs?: number, pendingTimers?: boolean }} [options]
 */
export async function untilSettled(target, what = '互動', { frames = 10, capMs = 10_000, pendingTimers = true } = {}) {
  const r = await settleAfterInteraction(target, { frames, capMs, pendingTimers })
  if (r.ok) return r
  const why = r.timerLedgerMissing ? TIMER_LEDGER_MISSING_REASON : `${capMs}ms 內版面沒有停下來(${r.pendingCode ? `程式片段還沒下載完:${describeCode(r.pendingCode)}` : describeUnsettled(r)})`
  const url = typeof target.url === 'function' ? target.url() : ''
  throw new StoryRenderInstrumentError({ storyId: storyIdOf(url) ?? '(畫面)', url, kind: r.timerLedgerMissing ? 'timer-ledger' : 'dom-not-settled', reason: `${what}之後${why}` })
}

// ═══════════════════════════════════════════════════════════════════════════
// 截圖前的確定性 —— 「同一個建置、同一台機器、同一個最終畫面,拍兩次逐位元組相同」(2026-10-14)
// ═══════════════════════════════════════════════════════════════════════════
//
// **為什麼有這個**:visual-regression 重拍 job 的穩定性那一步是「重拍寫基準 → 立刻再拍一次比」。本機照同一個跑法(--update-baseline
// 再比、示範圖走真站位元組 + 0.05–1.5 秒隨機延遲)3 輪 × 132 場景,舊流程每輪 9–11 張不是逐位元組相同。計時器那一類由上方
// 「計時器帳本」處理;剩下兩類都不是 story 的差別,是**截圖那一格的光柵狀態取決於走到最終畫面的時序**(M37:拿「拍的時候剛好是這樣」
// 代替「畫面就是這樣」):
//   (1) 無限動畫(載入中轉圈、Skeleton 微光):拍到的相位隨截圖時刻變 —— circularprogress-default 最大通道差 240、button-state-behavior 38;
//   (2) 縮放顯示的圖片(頭像、FileViewer 的圖、Dialog 名單):同一份位元組,光柵出的像素隨「圖到達 / 解碼 / 光柵」的先後變
//       (最大通道差 ≤ 11,pixelmatch 0.1 判不出來,但逐位元組不同):合成器的圖片解碼快取裡同時可能有原尺寸解碼(圖片就緒那一步原本
//       呼叫的 img.decode() 放進去、鎖一小段時間)與光柵時的縮尺解碼、放大縮小動畫(Dialog 進場、FileViewer 置中縮放)期間別的尺寸的解碼,
//       最後一次光柵拿到哪一份取決於時序;瓦片光柵完就不會再重畫,所以同一次載入之內穩定、跨載入不同。
//
// 要保證的性質(逐字):**截圖那一格的像素只由「畫面的最終狀態」決定,不由「怎麼走到這個狀態」的時序決定。**
// 做法(都在靜止判定成立之後、截圖之前):
//   (1) 每個無限動畫(document.getAnimations() 裡 endTime 無限、正在跑的)暫停在第 0 毫秒 —— 使用者看到的第一格;跟著捲動位置走的(ScrollTimeline)不碰;有限動畫此時已跑完(靜止判定);
//       SVG 的 SMIL 動畫(<animate> / <animateTransform> …)不在 getAnimations() 裡,同一件事用每個 <svg> 的 pauseAnimations() + setCurrentTime(0) 做;
//   (2) 清掉這個分頁的圖片解碼 / 光柵快取(CDP Memory.simulatePressureNotification critical),再等 frames 格靜止 ——
//       截圖那一格的圖一律從原始位元組、在最終尺寸重新解碼與光柵。圖片就緒那一步也不再呼叫 decode()(它鎖住的原尺寸解碼清不掉)。
// 文字游標:Playwright 截圖預設 caret:'hide',不另處理。rAF 驅動的動畫(逐幀改屬性)不在 (1) 裡,由 (2) 之後的靜止判定擋(還在動 = 等不到靜止 = 儀器失效)。
// SMIL 在 2026-11-04 補進 (1)(MASTER-TODO 3k / SH-x4):AgentPanel 標誌動畫類 5 則 × 4 格,同一份建置用舊拍法連拍兩次 18 格有差,補了之後 0 差。
// 失敗(清不掉快取 / 等不到靜止)= 儀器失效(kind 'capture-not-stable'),不靜默照拍。
// 實測(本機,真站位元組 + 隨機延遲):只拿掉 decode() → 8 則有圖的場景剩 2 則跨載入不同;拿掉 decode() + 清快取 → 全部與「圖立刻到」那一次逐位元組相同;
// 保留 decode() + 清快取 → 更糟(Dialog 名單 6 次 6 種),所以兩步都要。

/**
 * 截圖之前呼叫(靜止判定已成立之後):無限動畫停在第 0 毫秒、清圖片解碼 / 光柵快取、再等 frames 格靜止(「截圖前的確定性」區塊)。
 * @param {object} page  Playwright 的 Page(要開 CDP session)
 * @param {{ frames?: number, capMs?: number, label?: string, code?: boolean }} [options]  code: false 只給對照組(「程式片段就緒」區塊)
 * @returns {Promise<{ frozenAnimations: number, frozenSvgTimelines: number, framesWaited: number }>}
 * @throws {StoryRenderInstrumentError} kind 'capture-not-stable':清不掉快取或等不到靜止
 */
export async function prepareStableScreenshot(page, { frames = 3, capMs = 10_000, label = '', code = true } = {}) {
  if (!page || typeof page.context !== 'function' || typeof page.evaluate !== 'function') throw new TypeError('prepareStableScreenshot:page 必須是 Playwright 的 Page')
  if (!Number.isInteger(frames) || frames < 1) throw new TypeError(`prepareStableScreenshot:frames 必須是 ≥ 1 的整數,實得 ${JSON.stringify(frames)}`)
  const pageUrl = page.url()
  const fail = (reason, cause) => new StoryRenderInstrumentError({ storyId: label || pageUrl, url: pageUrl, kind: 'capture-not-stable', reason, cause })
  const frozenAnimations = await page.evaluate(() => {
    let n = 0
    for (const animation of document.getAnimations()) {
      if (animation.timeline !== document.timeline) continue // 跟著捲動位置走的:位置由捲動決定、不會自己動;它的時間是百分比,寫 0 毫秒會丟錯
      const end = animation.effect?.getComputedTiming?.().endTime
      if (Number.isFinite(end) || animation.playState !== 'running') continue
      animation.pause()
      animation.currentTime = 0
      n++
    }
    return n
  })
  // SMIL:時間軸屬於每份 <svg> 文件片段;有沒有 <animate> 都停在第 0 秒(沒有動畫的 svg 停了也不變)。只數「裡面真的有 SMIL 動畫」的那幾份
  const frozenSvgTimelines = await page.evaluate(() => {
    let n = 0
    for (const svg of document.querySelectorAll('svg')) {
      if (typeof svg.pauseAnimations !== 'function') continue
      svg.pauseAnimations()
      svg.setCurrentTime(0)
      if (svg.querySelector('animate, animateTransform, animateMotion, set')) n++
    }
    return n
  })
  let cdp = null
  try {
    cdp = await page.context().newCDPSession(page)
    await cdp.send('Memory.simulatePressureNotification', { level: 'critical' })
  } catch (error) {
    throw fail(`清不掉圖片解碼 / 光柵快取(CDP Memory.simulatePressureNotification):${firstLine(error)} —— 截到的像素會取決於走到這個畫面的時序`, error)
  } finally {
    await cdp?.detach().catch(() => {})
  }
  const settled = await quietFrames(page, { frames, capMs }, { code })
  if (settled.pendingCode) throw fail(`${capMs / 1000} 秒內程式片段沒下載完:${describeCode(settled.pendingCode)}`)
  if (!settled.ok) throw fail(`清快取後 ${capMs / 1000} 秒內版面沒有連續靜止 ${frames} 個影格(等了 ${settled.framesWaited} 格,期間變動 ${settled.lateChanges} 次)`)
  return { frozenAnimations, frozenSvgTimelines, framesWaited: settled.framesWaited }
}

// 頁面端:焦點連續 frames 個影格落在同一個元素上。**以 page.evaluate 序列化傳入,不得引用外部變數。**
// 焦點搬家不改 DOM(`.focus()` 不產生 mutation record),所以 waitForQuietFrames 看不到它 —— 這裡逐影格讀 activeElement。
function waitForStableFocus({ frames, capMs }) {
  const frame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()))
  const describe = (el) => {
    if (!el || el === document.body || el === document.documentElement) return 'BODY'
    const role = el.getAttribute('role')
    const name = el.getAttribute('aria-label') || (el.textContent || '').trim().slice(0, 24)
    return `${el.tagName.toLowerCase()}${role ? `[${role}]` : ''}${el.id ? `#${el.id}` : ''}「${name}」`
  }
  return (async () => {
    let quiet = 0, changes = 0, framesWaited = 0
    let last = document.activeElement
    const start = performance.now()
    while (quiet < frames) {
      if (performance.now() - start > capMs) return { ok: false, framesWaited, changes, active: describe(last) }
      await frame()
      framesWaited++
      const now = document.activeElement
      if (now !== last) { changes++; quiet = 0; last = now } else quiet++
    }
    return { ok: true, framesWaited, changes, active: describe(last) }
  })()
}

/**
 * **負向主張的觀測窗**(2026-09-27,M37):「焦點沒被搶回 / 沒被搬走」這種主張不能靠固定睡 N 毫秒再讀一次 ——
 * 睡得比搶焦點的那一步短就假綠(慢的機器上關閉動畫還沒跑完、Radix FocusScope 卸載後的 setTimeout 0 還沒到),
 * 睡得長只是把同一個賭注押大一點。改成:先等**該事件的證據**(浮層卸載、版面靜止 —— settleAfterInteraction),
 * 再用這支證明「相反證據穩定 N 個影格」:焦點連續 frames 個影格都落在同一個元素上,之後呼叫端才讀落點。
 * 焦點搬家不改 DOM,settleAfterInteraction 看不到它,所以要另外逐影格讀 activeElement。
 * 用影格不用毫秒:主執行緒忙時影格也不跑,機器慢只會等久一點;搶焦點是同步或下一個 macrotask 的事,一格之內就看得到。
 * @param {object} target  Playwright 的 Page 或 Frame
 * @param {{ frames?: number, capMs?: number }} [options]  capMs 只是「等不到」的天花板
 * @returns {Promise<{ ok: boolean, framesWaited: number, changes: number, active: string }>}
 *   ok:false = capMs 內焦點一直在跳 —— 呼叫端必須當**儀器失效**,不得當成「沒被搶」也不得當成「被搶了」;
 *   changes = 觀測期間焦點換了幾次(呼叫端可用它說明「搶焦點發生在等待期間」);active = 最後落點的描述(只供訊息)
 */
export async function waitForFocusStable(target, { frames = 10, capMs = 10_000 } = {}) {
  if (!target || typeof target.evaluate !== 'function') throw new TypeError('waitForFocusStable:target 必須是 Playwright 的 Page 或 Frame')
  if (!Number.isInteger(frames) || frames < 1) throw new TypeError(`waitForFocusStable:frames 必須是 ≥ 1 的整數,實得 ${JSON.stringify(frames)}`)
  return target.evaluate(waitForStableFocus, { frames, capMs })
}

// ═══════════════════════════════════════════════════════════════════════════
// 指標落點 —— 「點觸發欄位自己的表面」與「把指標停到中性位置」的**唯一**實作(2026-10-01)
// ═══════════════════════════════════════════════════════════════════════════
//
// **為什麼有這兩支**:掃全部 story、逐一點開每個 `[role="combobox"]` 的閘(overlay-footer-gutter、select-all-footer)原本用
// Playwright 的預設點法 —— 點元素**正中央**,點完指標就停在那裡。那是「點開這個下拉」的代理(M37):正中央剛好是欄位空白處時成立,
// 正中央落在欄位裡的 Tag 頭像 / 頭像堆疊 / Tag × 上時就不成立 —— 2026-09-30 欄位內搜尋框改成與 Tag 同列後,PeoplePicker
// 「多人 × 欄位內搜尋」第 3 格高度 60 → 32,正中央變成「Eric Tsai」那顆頭像:指標落在頭像上,名片卡(322×374)
// 打開並蓋住第 4 格,第 4 格點不到(overlay-footer-gutter 兩次全掃都紅在 Timeout;select-all-footer 9 次紅 4 次)。
// 同一天另一則(「+N 浮出清單移除驗證」)正中央是頭像堆疊的「+N」,指標停在那裡 → 名單卡打開蓋住第 2 格,被默默算成「被遮罩蓋住」而沒量。
// 當時滑鼠點下去就開卡;2026-12-23 起點下去的焦點不開(hover-card.spec.md「Keyboard 行為」),會開的是**指標停在上面**超過開啟延遲。
// 兩種仍然實測得到(test-open-story.mjs 的真實對照):停在正中央沒有動;點完留在原地就開下一則,頭像剛好在指標底下。
// 產品沒有錯 —— 錯的是量具:指標碰的不是「欄位」,而是欄位裡另一個有自己行為的東西。
//
// 要保證的性質(逐字):**按下去的那一點,elementFromPoint 是觸發欄位自己(或它裡面沒有自己行為的部分:空白、文字、欄位內輸入框);
// 不在它裡面任何一個自有行為的東西上(按鈕、連結、Tag、頭像、頭像堆疊 / +N、任何 Radix 觸發點)**;
// 以及**每次開關之後,指標不停在任何一個會因滑過而打開東西的元素上**。
//
// 用法:
//   const at = await ownSurfacePosition(handle)                    // { ok, position, why } —— position 相對元素 padding box 左上角(Playwright click 的 position 同義)
//   await handle.click({ position: at.position, timeout })          // 由 Playwright 自己做可操作性檢查(被蓋住照樣會失敗)
//   const at = await ownSurfacePosition(handle, { prefer: 'end' }) // 從右端往左找(箭頭那一側;預設 'center' = 離正中央最近的點)
//   await parkPointer(page)                                         // { ok, x, y, neutral } —— 已經移過去了;neutral:false = 整個畫面找不到中性位置(停在最後一個候選)
// 兩支的判準都在頁面端函式裡,也匯出給必須在自己的 page.evaluate 裡用同一份判準的閘(OWN_SURFACE_EXCLUDE)。

/** 觸發欄位裡「有自己行為」的東西:按在這些上面不算按在欄位上。刻意包含 `[data-state]`(Radix 的 Tooltip / HoverCard / Popover 觸發點都帶它)。 */
export const OWN_SURFACE_EXCLUDE = 'button, a[href], [role="button"], [data-collection-remove], [data-tag-root], [data-avatar-size], [data-avatar-stack], [data-overflow-indicator], [data-state]'
/** 滑過會有反應的東西:指標不得停在這些上面。 */
const HOVER_REACTIVE = 'a[href], button, [role="button"], [data-state], [tabindex], input, textarea, select, [data-radix-popper-content-wrapper], [role="dialog"], [data-tag-root], [data-avatar-size], [data-overflow-indicator], [title]'

// 頁面端:在 el 上找一個自己的表面點。**以 evaluate 序列化傳入,不得引用外部變數。**
function ownSurfacePointInPage(el, { prefer, exclude }) {
  if (!el || !el.isConnected || el.getClientRects().length === 0) return { ok: false, why: '看不見或不在文件裡' }
  el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' })
  const r = el.getBoundingClientRect()
  const cx = r.left + r.width / 2
  const cy = r.top + r.height / 2
  const xs = []
  for (let x = r.left + 3; x <= r.right - 3; x += 6) xs.push(x)
  xs.push(cx)
  const ys = [cy, r.top + Math.min(r.height / 2, 14)]
  for (let y = r.top + 4; y <= r.bottom - 4; y += 8) ys.push(y)
  const points = []
  for (const y of ys) for (const x of xs) points.push([x, y])
  if (prefer === 'end') points.sort((a, b) => (Math.abs(a[1] - cy) - Math.abs(b[1] - cy)) || (b[0] - a[0]))
  else points.sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy))
  const own = (hit) => {
    if (!hit || !el.contains(hit)) return false
    for (let n = hit; n && n !== el; n = n.parentElement) if (n.matches(exclude)) return false
    return true
  }
  for (const [x, y] of points) {
    if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue
    const hit = document.elementFromPoint(x, y)
    if (own(hit)) {
      return { ok: true, x, y, position: { x: x - (r.left + el.clientLeft), y: y - (r.top + el.clientTop) }, hit: hit === el ? 'self' : hit.tagName.toLowerCase() }
    }
  }
  return { ok: false, why: '整個觸發欄位上找不到自己的表面(被蓋住,或全被 Tag / 頭像 / 按鈕佔滿)' }
}

// 頁面端:找一個中性的指標停放點(命中的是 html / body / 沒有任何滑過反應的祖先)。**以 evaluate 序列化傳入,不得引用外部變數。**
function neutralPointInPage({ reactive }) {
  const w = innerWidth, h = innerHeight
  const candidates = [[w - 2, h - 2], [2, h - 2], [w - 2, 2], [2, 2], [w / 2, h - 2], [w - 2, h / 2], [2, h / 2], [w / 2, 2]]
  for (const [x, y] of candidates) {
    const hit = document.elementFromPoint(x, y)
    if (!hit || hit === document.documentElement || hit === document.body || !hit.closest(reactive)) return { x, y, neutral: true }
  }
  return { x: candidates[0][0], y: candidates[0][1], neutral: false }
}

/**
 * 觸發欄位(或任何會被點開的元素)上「自己的表面」的點,相對它的 padding box 左上角 —— 直接交給 Playwright 的 `click({ position })`。
 * 會先把元素捲到畫面中央(Playwright 之後再捲也不影響相對位置)。
 * @param {import('playwright').ElementHandle} handle
 * @param {{ prefer?: 'center' | 'end' }} [options]  center(預設)= 離正中央最近的點;end = 同一列從右端往左(箭頭那一側)
 * @returns {Promise<{ ok: boolean, position?: { x: number, y: number }, x?: number, y?: number, hit?: string, why?: string }>}
 *   ok:false = 找不到自己的表面(被蓋住或全被佔滿)—— 呼叫端**不得**退回點正中央(那正是這支要取代的代理),要照「被蓋住」計數並印出
 */
export async function ownSurfacePosition(handle, { prefer = 'center' } = {}) {
  if (!handle || typeof handle.evaluate !== 'function') throw new TypeError('ownSurfacePosition:handle 必須是 Playwright 的 ElementHandle')
  if (prefer !== 'center' && prefer !== 'end') throw new TypeError(`ownSurfacePosition:prefer 只能是 'center' 或 'end',實得 ${JSON.stringify(prefer)}`)
  return handle.evaluate(ownSurfacePointInPage, { prefer, exclude: OWN_SURFACE_EXCLUDE }).catch((error) => ({ ok: false, why: `量不到(${String(error?.message || error).split('\n')[0]})` }))
}

/**
 * 把指標停到畫面上一個中性的位置(滑過不會打開任何東西),並回傳停在哪。每次開關浮層之後呼叫,免得指標留在剛才點的地方,
 * 把那裡的名片卡 / 名單卡 / Tooltip 打開、蓋住下一個要點的東西。
 * @param {import('playwright').Page} page
 * @returns {Promise<{ x: number, y: number, neutral: boolean }>}  neutral:false = 候選位置都有反應(仍停在第一個候選,呼叫端可印出)
 */
export async function parkPointer(page) {
  if (!page || typeof page.evaluate !== 'function' || !page.mouse) throw new TypeError('parkPointer:page 必須是 Playwright 的 Page')
  const spot = await page.evaluate(neutralPointInPage, { reactive: HOVER_REACTIVE })
  await page.mouse.move(spot.x, spot.y)
  return spot
}

// 頁面端:docs 頁渲染到哪了(waitForDocsRender 用;回 false = 還沒)。**以 waitForFunction 序列化傳入,不得引用外部變數。**
function docsRenderState({ docsId }) {
  const cls = document.body?.classList
  if (cls?.contains('sb-show-errordisplay')) return { state: 'error-display' }
  if (cls?.contains('sb-show-nopreview')) return { state: 'no-preview' }
  const render = window.__STORYBOOK_PREVIEW__?.currentRender
  if (!render || render.type !== 'docs' || (docsId && render.id !== docsId)) return false
  if (typeof render.isPreparing === 'function' && render.isPreparing()) return false
  const docs = document.getElementById('storybook-docs')
  // 被 Storybook 藏起來的 docs 容器(切去看 story 時的 `hidden`)有內容也不算:那正是 docs 競態閘要抓的殭屍
  if (!docs || docs.hasAttribute('hidden') || docs.childElementCount === 0) return false
  return { state: 'rendered', id: render.id }
}

/**
 * **docs 頁**(viewMode=docs,或管理介面裡點開元件節點)真的渲染出來了 —— 全部閘共用的唯一判定(2026-09-25,待辦總帳 C5;
 * 取代 storybook-docs-race-invariant 的私有輪詢與 verify-published-deploy 的 DOCS_SETTLED,M17)。
 * docs 頁沒有 story 那一套 render phase(`@storybook/core` preview-api 的 CsfDocsRender 只有 preparing 旗標、渲染完 emit DOCS_RENDERED),
 * 所以判定是:Storybook 的 currentRender 是 **docs**(給 docsId 時必須是這一則)、不在 preparing、`#storybook-docs` 沒被藏起來而且有內容;
 * 錯誤頁 / 無預覽頁當場停。可選 settleFrames:之後再等版面連續 N 個影格靜止(docs 裡的 story 是陸續畫出來的)。
 * 等不到 / 錯誤頁 / 無預覽 / 不靜止 → 丟 StoryRenderInstrumentError(儀器失效,不是產品裁決)。
 * @param {object} target  Playwright 的 Page 或 Frame(管理介面 → preview iframe 的內容框架)
 * @param {{ docsId?: string, timeoutMs?: number, settleFrames?: number, label?: string, url?: string, notFound?: string[] }} [options]
 * @returns {Promise<{ docsId: string, ms: number }>}
 */
export async function waitForDocsRender(target, options = {}) {
  const { docsId = null, timeoutMs = STORY_WAIT_CAP_MS, settleFrames = 0, url = '', notFound = null } = options
  if (!target || typeof target.waitForFunction !== 'function' || typeof target.evaluate !== 'function') {
    throw new TypeError('waitForDocsRender:target 必須是 Playwright 的 Page 或 Frame')
  }
  const label = options.label ?? docsId ?? '(docs 頁)'
  const from = Array.isArray(notFound) ? notFound.length : 0
  const t0 = Date.now()
  const instrument = (kind, reason, extra = {}) => new StoryRenderInstrumentError({
    storyId: label, url, kind, reason, ...extra,
    failedRequests: Array.isArray(notFound) ? [...new Set(notFound.slice(from))].map((path) => `404 ${path}`).slice(0, 8) : [],
  })
  await leaveBlankDocument(target, { timeoutMs, instrument })
  let done = null
  try {
    const handle = await target.waitForFunction(docsRenderState, { docsId }, { timeout: timeoutMs, polling: 'raf' })
    done = await handle.jsonValue()
  } catch (error) {
    if (error?.name !== 'TimeoutError') throw instrument('render-wait-failed', `等 docs 頁渲染時等待本身中斷:${firstLine(error)}`, { cause: error })
    const lastSeen = await target.evaluate(() => {
      const render = window.__STORYBOOK_PREVIEW__?.currentRender
      const docs = document.getElementById('storybook-docs')
      return `currentRender = ${render ? `${render.type ?? '?'} / ${render.id ?? '(無 id)'}` : '(無)'};#storybook-docs ${docs ? `${docs.hasAttribute('hidden') ? 'hidden、' : ''}子節點 ${docs.childElementCount}` : '(不存在)'}`
    }).catch(() => '讀不到頁面狀態')
    throw instrument('render-timeout', `${timeoutMs / 1000} 秒內等不到 docs 頁渲染出來(最後看到:${lastSeen})`)
  }
  if (done.state === 'error-display') {
    throw instrument('storybook-error', 'Storybook 顯示錯誤頁(docs 渲染拋錯或模組載入失敗)', { storybookError: await target.evaluate(storybookErrorText).catch(() => '') })
  }
  if (done.state === 'no-preview') throw instrument('no-preview', 'Storybook 顯示「無預覽」頁(索引裡沒有這一則 docs)')
  if (settleFrames > 0) {
    const settled = await quietFrames(target, { frames: settleFrames, capMs: timeoutMs })
    if (!settled.ok) throw instrument('dom-not-settled', `docs 頁渲染出來後 ${timeoutMs / 1000} 秒內版面沒有連續靜止 ${settleFrames} 個影格(等了 ${settled.framesWaited} 格,期間變動 ${settled.lateChanges} 次)`)
  }
  return { docsId: done.id, ms: Date.now() - t0 }
}

/**
 * 等 iframe 換到要載入的那一頁(openStory 的 previewFrame 模式、waitForStoryRender、waitForDocsRender 開始等之前都先過這裡)。
 * 剛掛上的 iframe 先是一份空白文件,要載入的那一頁晚一點才換進來,管理介面的 load 不等它。等待不能掛在空白文件上:外面的程式取過這個 iframe 的
 * `contentWindow`(管理介面傳訊就會),空白文件就有執行環境可以掛;換頁時 Chromium 沿用同一個 `window`(HTML 規格:同源的第一次換頁),
 * 不通知「執行環境拆掉了」,Playwright 不會重掛,掛在空白文件上的影格回呼又跟著那份文件停掉 —— 頁面早就渲染完,照樣空等到上限。
 * 看的是 Playwright 收到的換頁;已經換過的、不是 iframe 的當場回來,到上限還沒換 = 丟儀器失效。
 */
async function leaveBlankDocument(target, { timeoutMs, instrument }) {
  if (!target.parentFrame?.()) return
  try {
    await target.waitForURL((url) => url.href !== 'about:blank', { waitUntil: 'commit', timeout: timeoutMs })
  } catch (error) {
    throw instrument('preview-frame', error?.name === 'TimeoutError' ? `${timeoutMs / 1000} 秒內 preview iframe 沒有換到要載入的那一頁(還停在一開始的空白文件)` : `等 preview iframe 換頁時等待本身中斷:${firstLine(error)}`, { cause: error })
  }
}

/**
 * 第 3 步本體(openStory 與 waitForStoryRender 共用,**唯一實作**):在 target(Page 或 Frame)裡等 Storybook 回報**這一則**
 * 渲染走到 finished(或 finishedPhases 允許的 play 之後的 phase),錯誤頁 / 無預覽頁 / errored / 不是 story 畫面各自丟對應 kind。
 * target 在等待期間重新載入(管理介面的 preview 離開渲染完整的 docs 頁時會整個 reload)不影響:Playwright 的 waitForFunction
 * 會在新的執行環境裡續等(playwright-core frames.js retryWithProgressAndTimeouts);輪詢用的是 Playwright 自己保存的 rAF,假時鐘暫停也照跑。
 * @returns {Promise<string>} 終點的 phase
 */
async function awaitStorybookRender(target, storyId, { timeoutMs, finished, instrument }) {
  const deadline = Date.now() + timeoutMs
  let done = null
  for (;;) {
    try {
      const handle = await target.waitForFunction(storybookRenderState, { storyId, finished, ledgerKey: RENDER_ERROR_LEDGER_KEY }, { timeout: Math.max(1, deadline - Date.now()), polling: 'raf' })
      done = await handle.jsonValue()
      break
    } catch (error) {
      if (error?.name === 'TimeoutError') break
      // 拿結果的那一瞬間 preview 剛好重新載入(執行環境被換掉)→ 還有時間就續等同一個訊號;其他錯(頁面關了、frame 被拆掉)= 儀器失效
      if (/Execution context was destroyed|Cannot find context/i.test(String(error?.message)) && Date.now() < deadline) continue
      throw instrument('render-wait-failed', `等 Storybook 回報渲染完成時等待本身中斷:${firstLine(error)}`, { cause: error })
    }
  }
  if (!done) {
    const lastSeen = await target.evaluate(storybookLastSeen).catch(() => '讀不到頁面狀態')
    throw instrument('render-timeout', `${timeoutMs / 1000} 秒內等不到 Storybook 回報這則 story 渲染完成(最後看到:${lastSeen})`)
  }
  const phase = done.state
  if (phase === 'error-display') {
    throw instrument('storybook-error', 'Storybook 顯示錯誤頁(story 不存在、模組載入失敗或渲染拋錯)',
      { storybookError: await target.evaluate(storybookErrorText).catch(() => ''), phase })
  }
  if (phase === 'no-preview') {
    throw instrument('no-preview', 'Storybook 顯示「無預覽」頁(索引裡沒有這則 story,或沒有任何 story 被選到)', { phase })
  }
  if (!finished.includes(phase)) {
    throw instrument('render-errored', `Storybook 回報渲染結果 = ${phase}`,
      { storybookError: await target.evaluate(storybookErrorText).catch(() => ''), phase })
  }
  if (!done.main) throw instrument('not-story', `渲染完成但畫面不是 story(body class:${done.bodyClass || '(無)'})`, { phase })
  return phase
}

/**
 * **不是由導覽觸發的** story 切換用的「這一則真的渲染完成了」—— 與 openStory 第 3 步同一份實作(awaitStorybookRender)。
 * 例:管理介面裡點側欄換 story(Storybook channel 驅動,preview iframe 不一定重新導覽,沒有網址可以交給 openStory)。
 * 等不到 / 錯誤頁 / 無預覽頁 / errored → 丟 StoryRenderInstrumentError(儀器失效,不是產品裁決),附伺服器 404 帳本裡本次新增的路徑。
 * 只做第 3 步:要 render-health / waitFor / 靜止的,請用 openStory(導覽觸發,含 previewFrame 模式)。
 * @param {object} target  Playwright Page 或 Frame(例:(await page.$('#storybook-preview-iframe')).contentFrame())
 * @param {object} options
 * @param {string} options.storyId                  必填 ——「有某一則渲染完成」不等於「這一則渲染完成」(M37)
 * @param {string} [options.label]                  訊息裡點名用(預設 = storyId)
 * @param {string} [options.url]                    寫進例外的網址(僅供訊息)
 * @param {number} [options.timeoutMs]              等不到的上限(預設 30000;不是「已渲染」的代理)
 * @param {string[]} [options.finishedPhases]       見 openStory(預設 ['finished'])
 * @param {string[]} [options.notFound]             伺服器端 404 帳本(startA11yStaticServer().notFound)
 * @param {number} [options.notFoundFrom]           帳本從第幾筆起算(預設 = 呼叫當下的長度;切換前先記下長度再傳,切換途中的 404 才算得到)
 * @returns {Promise<{ storyId: string, phase: string, ms: number }>}
 */
export async function waitForStoryRender(target, options = {}) {
  const { storyId, url = '', timeoutMs = STORY_WAIT_CAP_MS, finishedPhases = ['finished'], notFound = null } = options
  if (!target || typeof target.waitForFunction !== 'function' || typeof target.evaluate !== 'function') {
    throw new TypeError('waitForStoryRender:target 必須是 Playwright 的 Page 或 Frame')
  }
  if (typeof storyId !== 'string' || !storyId) {
    throw new TypeError('waitForStoryRender:storyId 必填 ——「有某一則渲染完成」不等於「這一則渲染完成」')
  }
  const finished = normalizeFinishedPhases(finishedPhases)
  const label = options.label ?? storyId
  const from = Number.isInteger(options.notFoundFrom) ? options.notFoundFrom : (Array.isArray(notFound) ? notFound.length : 0)
  const t0 = Date.now()
  const instrument = (kind, reason, extra = {}) => new StoryRenderInstrumentError({
    storyId: label, url, kind, reason, ...extra,
    failedRequests: Array.isArray(notFound) ? [...new Set(notFound.slice(from))].map((path) => `404 ${path}`).slice(0, 8) : [],
  })
  await leaveBlankDocument(target, { timeoutMs, instrument })
  const phase = await awaitStorybookRender(target, storyId, { timeoutMs, finished, instrument })
  return { storyId: label, phase, ms: Date.now() - t0 }
}

/**
 * 開一則 story,證明它真的渲染完成才回傳;證明不了就丟 StoryRenderInstrumentError。語意見上方區塊註解。
 * @param {object} page  Playwright Page
 * @param {string} url
 * @param {object} [options]
 * @param {string|Function|null} [options.waitFor]  選擇器(attached)或頁面函式(回 truthy 為止)
 * @param {*} [options.waitForArg]                  waitFor 是函式時傳給它的參數
 * @param {number|'raf'} [options.waitForPolling]   waitFor 是函式時的輪詢方式(預設 'raf')
 * @param {number} [options.settleFrames]           連續幾個影格無 DOM 變動才算靜止(0 = 不等)
 * @param {Function} [options.probe]                在靜止當下同一個 task 裡執行的頁面函式(箭頭函式或 function 運算式)
 * @param {*} [options.probeArg]                    傳給 probe 的參數(須可 JSON 序列化)
 * @param {boolean} [options.requireRenderFinished] Storybook iframe 時等 render phase 走到終點(預設 true)
 * @param {boolean} [options.health]                跑 render-health(預設 true)
 * @param {boolean} [options.fonts]                 等 document.fonts.ready(預設 true)
 * @param {boolean} [options.requestsSettled]       等渲染期間發出的請求全部結束(預設 false;document 模式的資料請求用,圖片看 images)
 * @param {boolean} [options.code]                  等延遲載入的程式片段下載完、放上畫面(預設 true;false 只給對照組,見「程式片段就緒」區塊)
 * @param {boolean} [options.images]                畫面內每張圖載完、帳本裡的圖片請求都有結果(預設 true;見「圖片就緒」區塊)
 * @param {number} [options.imagesTimeoutMs]        等圖片的上限(預設 = timeoutMs)
 * @param {'local'|'network'} [options.demoImages]  示範圖主機的取法(預設 'local' = 本機同尺寸合成圖;'network' = 遠端真圖,給跟基準圖比 / 給人看的截圖)
 * @param {Function} [options.beforeSettle]         async (page) => {},在字型 / 靜止判定之前執行
 * @param {boolean} [options.storybook]             覆寫「這是不是 Storybook iframe」(預設看網址是否為 …/iframe.html;有 previewFrame 時預設 true)
 * @param {string[]} [options.finishedPhases]       哪些 phase 算渲染完成(預設 ['finished'];只准加 'completing' / 'completed' / 'afterEach',見區塊註解)
 * @param {boolean} [options.storybookHighlight]  Storybook iframe 時保留 Storybook 10 的整合 highlight(預設 false = preview 文件裡 FEATURES.highlight 定成 false;見「量測頁不開 Storybook 10 的整合 highlight」)
 * @param {string} [options.previewFrame]           導覽的是管理介面時,preview iframe 的選擇器(例 '#storybook-preview-iframe');第 3–9 步改在它的內容框架裡做
 * @param {string} [options.storyId]                第 3 步要等的 story id(預設 = 網址的 id 參數;previewFrame 模式再退到 path=/story/<id>)
 * @param {string[]} [options.notFound]           伺服器端 404 帳本(startA11yStaticServer().notFound);本次新增的列進失敗訊息
 * @param {string} [options.label]                  訊息裡點名用(預設 = story id,沒有則用網址)
 * @param {number} [options.timeoutMs]              等渲染完成 / waitFor / 請求結束各自的上限(預設 30000)
 * @param {number} [options.navigationTimeoutMs]    goto 的上限(預設 60000)
 * @param {number} [options.settleTimeoutMs]        等靜止的上限(預設 10000)
 * @param {number} [options.healthTimeoutMs]        render-health 等根節點有內容的上限(預設 5000;previewFrame 模式 30000,理由見解構處)
 */
export async function openStory(page, url, options = {}) {
  const {
    waitFor = null, waitForArg, waitForPolling = 'raf',
    settleFrames = 0, probe = null, probeArg = null,
    requireRenderFinished = true, health = true, fonts = true, requestsSettled = false,
    beforeSettle = null, previewFrame = null, storybook = previewFrame ? true : isStorybookIframe(url), notFound = null,
    timeoutMs = STORY_WAIT_CAP_MS, navigationTimeoutMs = 60_000, settleTimeoutMs = 10_000,
    images = true, imagesTimeoutMs = timeoutMs, code = true, demoImages = 'local', pendingTimers = false,
    storybookHighlight = false,
    // previewFrame 模式預設 30 秒(render-health 的上限):管理介面與 preview 同源、共用同一條主執行緒,story finished 之後
    // 管理介面自己的外掛面板重畫會把它塞住好幾秒 —— 2026-09-25 實測 CPU ×6 下 story 已 finished、根節點有內容,
    // 5 秒上限卻因為檢查本身排不到執行而被判成「empty story root」(誤紅);30 秒下同一趟通過、之後 0 次版面變動。
    // 上限只是「等不到」的天花板,成功仍由訊號本身決定,放寬不會造成假綠。
    healthTimeoutMs = previewFrame ? 30_000 : 5_000,
  } = options
  // 呼叫端寫錯選項 = 程式錯誤,導覽前就丟(不是儀器失效,也不能默默退回預設)
  const finished = normalizeFinishedPhases(options.finishedPhases ?? ['finished'])
  if (previewFrame != null && (typeof previewFrame !== 'string' || !previewFrame)) throw new TypeError('openStory:previewFrame 必須是 preview iframe 的選擇器字串')
  if (typeof images !== 'boolean') throw new TypeError(`openStory:images 必須是 true / false,實得 ${JSON.stringify(images)}`)
  if (typeof code !== 'boolean') throw new TypeError(`openStory:code 必須是 true / false,實得 ${JSON.stringify(code)}`)
  if (demoImages !== 'local' && demoImages !== 'network') throw new TypeError(`openStory:demoImages 只能是 'local' 或 'network',實得 ${JSON.stringify(demoImages)}`)
  if (!Number.isInteger(imagesTimeoutMs) || imagesTimeoutMs <= 0) throw new TypeError(`openStory:imagesTimeoutMs 必須是正整數,實得 ${JSON.stringify(imagesTimeoutMs)}`)
  if (typeof pendingTimers !== 'boolean') throw new TypeError(`openStory:pendingTimers 必須是 true / false,實得 ${JSON.stringify(pendingTimers)}`)
  if (pendingTimers && !(settleFrames > 0)) throw new TypeError('openStory:pendingTimers 要搭配 settleFrames > 0(計時器是在靜止判定的每一格裡看的)')
  const priorDemoImages = demoImageModes.get(page)
  if (priorDemoImages && priorDemoImages !== demoImages) {
    throw new TypeError(`openStory:這個分頁先前用 demoImages='${priorDemoImages}' 開過,不能改成 '${demoImages}'(本機代換裝上後整個分頁有效、HTTP 快取也會混進另一種圖)—— 換一個瀏覽器 / 分頁`)
  }
  demoImageModes.set(page, demoImages)
  if (typeof storybookHighlight !== 'boolean') throw new TypeError(`openStory:storybookHighlight 必須是 true / false,實得 ${JSON.stringify(storybookHighlight)}`)
  if (storybook && storybookHighlightModes.has(page) && storybookHighlightModes.get(page) !== storybookHighlight) {
    throw new TypeError(`openStory:這個分頁先前用 storybookHighlight=${storybookHighlightModes.get(page)} 開過,不能改成 ${storybookHighlight}(init script 裝上後整個分頁有效)—— 換一個分頁`)
  }
  const storyId = options.storyId ?? storyIdOf(url) ?? (previewFrame ? managerStoryIdOf(url) : null)
  if (previewFrame && storybook && requireRenderFinished && !storyId) {
    throw new TypeError('openStory:previewFrame 模式要知道等哪一則(opts.storyId 或網址 path=/story/<id>)——「有某一則渲染完成」不等於「這一則渲染完成」')
  }
  const label = options.label ?? storyId ?? String(url).slice(0, 120)
  const t0 = Date.now()
  // 第 3–9 步的量測對象:一般是 page 本身;previewFrame 模式在導覽後換成 preview iframe 的內容框架
  let target = page

  // 1. 導覽前掛監聽
  const origin = (() => { try { return new URL(url).origin } catch { return null } })()
  const failed = []
  const describe = (requestUrl) => {
    try { const u = new URL(requestUrl); return u.origin === origin ? u.pathname : requestUrl.slice(0, 160) } catch { return String(requestUrl).slice(0, 160) }
  }
  // 只記**新文件發出**的請求(加上導覽請求本身):上一則 story 的文件在新文件 commit 之前還活著、還會發請求,
  // 那些請求隨即被導覽中斷(net::ERR_ABORTED)並在這之後才回報 —— 不是這一則的問題。以主框架 commit(framenavigated)
  // 為界,而不是「監聽掛上之後」:掛上監聽到 commit 之間那一段,舊文件照樣在發請求(field-view 對照組 B 實際踩到)。
  const seen = new Set()
  const inflight = new Set()
  let committed = false
  const onFrameNavigated = (frame) => { if (frame === page.mainFrame()) committed = true }
  trackCodeRequests(page)
  const onRequest = (request) => {
    if (!committed && !request.isNavigationRequest()) return
    seen.add(request)
    if (requestsSettled) inflight.add(request)
  }
  const onResponse = (response) => {
    if (response.status() >= 400 && seen.has(response.request())) failed.push(`${response.status()} ${describe(response.url())}`)
  }
  const onRequestFailed = (request) => {
    inflight.delete(request)
    if (seen.has(request)) failed.push(`${describe(request.url())}(${request.failure()?.errorText ?? '失敗'})`)
  }
  const onRequestFinished = (request) => inflight.delete(request)
  page.on('framenavigated', onFrameNavigated)
  page.on('request', onRequest)
  page.on('response', onResponse)
  page.on('requestfailed', onRequestFailed)
  page.on('requestfinished', onRequestFinished)
  // 圖片請求帳本(8b 用):只記新文件發出的(同上方 seen 的界線)—— DOM 看不到「失敗後被拆掉的 <img>」與不掛進 DOM 的預載
  const imageLedger = images ? trackImageRequests(page, { accept: (request) => committed || request.isNavigationRequest() }) : null
  // 伺服器端的 404 帳本(startA11yStaticServer().notFound)是最確定的來源:瀏覽器事件可能晚到,伺服器記的不會
  const ledgerStart = Array.isArray(notFound) ? notFound.length : 0
  // render-health 監聽的是整個 page:上一則 story 被本次導覽中斷的 script 請求(net::ERR_ABORTED)會在這之後才回報,
  // 被它算成「這一則的關鍵資源失敗」而誤判儀器失效(test-open-story.mjs 的「晚到的 story 檔」與「上一則還在發請求」兩題實際踩到)。
  // 不改 render-health 本身(其他閘也用它),只給它一個「只轉送新文件發出的請求」的 page 視圖(同上方 seen 的界線)。
  const scoped = new Map()
  const currentOnly = (event, handler) => (payload) => {
    if (event === 'requestfailed' && !seen.has(payload)) return
    if (event === 'response' && !seen.has(payload.request())) return
    handler(payload)
  }
  // 事件(請求 / 例外)聽的是整個 page(含 preview iframe 發的請求);檢查畫面的 evaluate / waitForFunction 走量測對象(target)
  const scopedPage = {
    on(event, handler) { const wrapped = currentOnly(event, handler); scoped.set(handler, wrapped); page.on(event, wrapped) },
    off(event, handler) { page.off(event, scoped.get(handler) ?? handler); scoped.delete(handler) },
    evaluate: (...args) => target.evaluate(...args),
    waitForFunction: (...args) => target.waitForFunction(...args),
  }
  const monitor = health ? createRenderHealthMonitor(scopedPage, { mode: storybook ? 'storybook' : 'document' }) : null

  const instrument = (kind, reason, extra = {}) => new StoryRenderInstrumentError({
    storyId: label, url, kind, reason, ...extra,
    failedRequests: [...new Set([
      ...(Array.isArray(notFound) ? notFound.slice(ledgerStart).map((path) => `404 ${path}`) : []),
      ...failed,
    ])].slice(0, 8),
  })
  const assertHealthy = async () => {
    if (!monitor) return
    try {
      await monitor.assertHealthy({ label, timeoutMs: healthTimeoutMs })
    } catch (error) {
      const storybookError = storybook ? await target.evaluate(storybookErrorText).catch(() => '') : ''
      // render-health 的訊息前綴是「render health:<label>:」—— 例外本身會點名 story,去掉重複的那段
      const reason = firstLine(error).replace(`render health:${label}:`, '').replace(/^render health:/, '')
      throw instrument('render-health', reason, { storybookError: reason.includes(storybookError) ? '' : storybookError })
    }
  }

  try {
    // 1b. 示範圖主機 → 本機同尺寸合成圖(每個分頁裝一次;'network' = 照常向遠端要真圖)
    if (demoImages === 'local') {
      try { await serveDemoImagesLocally(page) } catch (error) {
        throw instrument('demo-images', `裝不起示範圖的本機代換(CDP Fetch):${firstLine(error)} —— 量下去會改向遠端要圖,結果取決於網路`, { cause: error })
      }
    }

    // 1c. 計時器帳本(pendingTimers):導覽前以 init script 裝,新文件的第一支腳本之前就在記(「計時器帳本」區塊)
    if (pendingTimers) await installPendingTimerLedger(page)
    // 1d. 渲染錯誤帳本(Storybook iframe 才需要;10.x play 拋錯後 phase 照樣走到 finished,見「渲染錯誤帳本」區塊)
    if (storybook) await installRenderErrorLedger(page)
    // 1e. Storybook 10 的整合 highlight 不開(storybookHighlight: false,預設;見「量測頁不開 Storybook 10 的整合 highlight」區塊)
    if (storybook && !storybookHighlight) await disableStorybookHighlight(page)
    else if (storybook) storybookHighlightModes.set(page, true)

    // 2. 導覽
    try {
      await page.goto(url, { waitUntil: 'load', timeout: navigationTimeoutMs })
    } catch (error) {
      throw instrument('navigation', `導覽失敗:${firstLine(error)}`, { cause: error })
    }

    // 2b. 管理介面:量測對象換成 preview iframe 的內容框架(iframe 元素本身等不到 = 儀器失效)
    if (previewFrame) {
      const handle = await page.waitForSelector(previewFrame, { state: 'attached', timeout: timeoutMs }).catch(() => null)
      const frame = await handle?.contentFrame().catch(() => null)
      if (!frame) throw instrument('preview-frame', `${timeoutMs / 1000} 秒內在頁面上等不到 preview iframe「${previewFrame}」(或它沒有內容框架)`)
      target = frame
      await leaveBlankDocument(target, { timeoutMs, instrument })
    }

    // 3. Storybook 自己的渲染完成訊號(含 play / afterEach)—— 與 waitForStoryRender 同一份實作
    let phase = null
    if (storybook && requireRenderFinished) phase = await awaitStorybookRender(target, storyId, { timeoutMs, finished, instrument })

    // 4. 錯誤頁文字 / 空畫面 / 關鍵資源失敗 / 頁面例外
    await assertHealthy()

    // 5. 渲染期間發出的請求全部結束
    if (requestsSettled) {
      const deadline = Date.now() + timeoutMs
      while (inflight.size) {
        if (Date.now() > deadline) {
          throw instrument('requests-timeout', `請求 ${timeoutMs / 1000} 秒未結束:${[...inflight].slice(0, 3).map((r) => describe(r.url())).join(', ')}`)
        }
        await page.waitForTimeout(50) // 固定等待:輪詢間隔,等的是請求結束
      }
    }

    // 6. 被量的元素本身
    if (waitFor) {
      const appeared = typeof waitFor === 'string'
        ? await target.waitForSelector(waitFor, { timeout: timeoutMs, state: 'attached' }).then(() => true, () => false)
        : await target.waitForFunction(waitFor, waitForArg, { timeout: timeoutMs, polling: waitForPolling }).then(() => true, () => false)
      if (!appeared) {
        const what = typeof waitFor === 'string' ? `「${waitFor}」` : '呼叫端指定的元素(waitFor 函式)'
        throw instrument('wait-for-timeout', `${timeoutMs / 1000} 秒內沒等到${what}`, { phase })
      }
    }

    // 7. 呼叫端在靜止判定前要做的事
    if (beforeSettle) await beforeSettle(page)

    // 8. 字型
    if (fonts) await target.evaluate(() => document.fonts.ready.then(() => true))

    // 8b + 9. 圖片就緒 → 版面靜止(影格)+ 同一個 task 裡的量測 —— 與 waitForImages 共用 settleImagesAndFrames(唯一實作):
    // 圖到了才會觸發的版面變動(FileViewer onLoad → fit-to-page)落在靜止判定的觀測窗裡;最後一格還有圖在路上就回頭再等。
    const { verdict: imagesVerdict, settle, probe: probed } = await settleImagesAndFrames(target, {
      images, ledger: imageLedger, origin, imagesTimeoutMs, code, codeTimeoutMs: timeoutMs, settleFrames, settleTimeoutMs, pendingTimers,
      includeParent: Boolean(previewFrame), probe, probeArg, stage: '渲染完成後',
      fail: (kind, reason) => instrument(kind, reason, { phase }),
    })

    // 10. 等待期間冒出的例外 / 失敗也要算
    if (waitFor || beforeSettle || settleFrames > 0 || requestsSettled || images) await assertHealthy()

    // frame = 量測所在的 Frame(previewFrame 模式是 preview iframe 的內容框架;一般是主框架)
    // images = 圖片就緒的摘要(checked / loaded = 畫面內檢查 / 載完的張數;deterministicFailures = 照拍的確定性失敗)
    const imageSummary = imagesVerdict ? { checked: imagesVerdict.checked, loaded: imagesVerdict.loaded, deterministicFailures: imagesVerdict.deterministicFailures } : null
    return { storyId: label, storybook, phase, ms: Date.now() - t0, settle, probe: probed, images: imageSummary, frame: target === page ? page.mainFrame() : target }
  } finally {
    page.off('framenavigated', onFrameNavigated)
    page.off('request', onRequest)
    page.off('response', onResponse)
    page.off('requestfailed', onRequestFailed)
    page.off('requestfinished', onRequestFinished)
    imageLedger?.dispose()
    monitor?.dispose()
  }
}
