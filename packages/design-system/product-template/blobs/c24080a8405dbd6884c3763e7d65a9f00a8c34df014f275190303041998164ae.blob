#!/usr/bin/env node
// @implements packages/design-system/ds-canonical/references/keyboard-model-canonical.md#工具列:整條一站 「- **宣告了就要有**:`role="toolbar"` 也受「鐵律」管;產品端由 `scripts/audit-consumer-a11y.mjs` 量。」
// @implements packages/design-system/ds-canonical/skills/design-system-audit/SKILL.md#Group P — World-class tier 「WCAG AA contrast ≥ 4.5:1(text)/ 3:1(large text / UI)」
// @implements packages/design-system/src/patterns/header-canonical/header-canonical.spec.md#7. Element contract(實作層,2026-05-20) 「產品端 `npm run verify:consumer` 的 `audit:a11y` 在建置後的頁面靠這幾個記號找到頁首、量總高 = `--chrome-header-height`(上方「3. Vertical rhythm」B 家族;對照表 `packages/design-system/tools/ui-geometry/contract.json` 的 `chrome-header-height` 列)—— 用 `className` 改了高(例 `h-14`)Tailwind 會換掉高度 class,記號不會跟著被換掉,所以量得到」
// audit-consumer-a11y.mjs — Phase 5 consumer-side a11y check on built apps
//
// 在 consumer repo CI 跑(audit.yml 後 build step):
//   1. apps/*/dist 已 build(只量網頁 app:根目錄有 index.html 或建出 dist/index.html 的;不是網頁 app 的略過並列名,見 discoverBuiltApps)
//   2. serve each app from an owned ephemeral 127.0.0.1 capability
//   3. Playwright + @axe-core 跑 WCAG 2 A+AA
//   4. fail = block PR
//
// 對齊 DS repo `npm run a11y:check`(scripts/gates/browser/audit-a11y.mjs)的 consumer-side equivalent。
//
// **「頁面真的渲染出來了」由共用的 openStory(document 模式)證明,不再用固定睡眠代替**(2026-09-25,M37)。
// 錨例:app 的 bundle 404(dist/assets 缺檔)或 bundle 載入後什麼都沒掛上時,`#root` 是空的,axe 對一個
// 空白頁當然找不到任何違規 —— 舊版(`networkidle` + 固定睡 1000ms、沒有任何渲染檢查)於是印出
// 「✅ All apps pass WCAG 2 A + AA」、exit 0。要保證的性質是「axe 量的是 app 真正渲染出來的畫面」,
// 量的卻是「網路靜了、又過了一秒」。現在:根節點沒有內容 / 關鍵資源(document/script/stylesheet)缺檔 /
// 頁面例外 → 以 INSTRUMENT-FAIL(儀器失效:沒量到,不是產品裁決)的名義紅,並點名 app 與缺的檔。
//
// 交付面:這支腳本隨 fork 治理套件與 published template 交付給 consumer,所以它 import 的
// `lib/launch-browser.mjs` 與其依賴 `lib/storybook-render-health.mjs` 一併登記進四個發送清單:
// build-fork-governance.mjs 的 MANAGED_FILE_SOURCES / infra/governance/inventory/managed-repos.json /
// published-template-mirror-policy.json / build-published-template-mirror.mjs 的 ALLOWLIST;另外
// consumer-source-harness.mjs 的 TRUSTED_PRODUCT_CHECK_FILES(staged 的受保護檢查器)也必須是完整閉包。
// fork 產生器、mirror 產生器、test-consumer-source-harness 各有相依閉包檢查,test-setup-governance 由本檔的
// import 閉包推導清單並比對四個發送清單 —— 漏登記的相對 import 會當場擋下(2026-09-25 兩面實跑)。
// 先前為了不擴張交付面而就地抄一份 SANDBOX_ARGS;現在 launch-browser 本來就要交付,單一住所改回直接 import(M17)。
//
// **既有欠債清單**(2026-11-30,BL-101;workspace 升 0.1.0-beta.155 被擋的回報):產品 repo 的
// `governance/a11y-debt-baseline.json`(產品自有;沒有這個檔 = 清單是空的)登記升級前就存在的違規,
// 單位是「app × axe 規則 → 違規節點數」(對照 DS 自己的基線 scripts/lib/a11y-gate.mjs「storyId|ruleId → 節點數」)。
// 判定:登記過的不擋;新的規則或節點數比登記多 → 紅;比登記少 → 綠並提示用 --prune 縮短清單;
// 任何一個 app 量不到(INSTRUMENT-FAIL)照舊紅,清單蓋不掉它,--record / --prune 也拒寫。
// 清單只准經 `npm run audit:a11y -- --record --by <誰> --reason <理由>` 變長(每次變長是一筆帶理由的登記,PR diff 看得到)、
// 經 `--prune` 變短;`entriesSha256` 綁住登記與條目,手改(包括手加一條沒理由的)→ 紅(同 content-debt-baseline 的作法)。
//
// **DS 開發提醒**(2026-12-11 BL-429;規則住 DS 的 `packages/design-system/src/lib/README.md`「dev-warnings.ts:開發提醒的出口與認領」):
// DS 的開發檢查只在非正式建置跑(2026-12-11 協調者採乙案:正式建置不帶登記表與字句),所以每個網頁 app 另建一份**開發模式建置**
// (`NODE_ENV=development vite build`,用 app 自己的 vite 與 vite.config,輸出到這次獨佔的暫存資料夾;見 buildDevModeApp),
// 在那一份的頁面程式跑之前放 DS 的收集器(`globalThis.__QIJENCHEN_DS_DEV_WARNINGS__ = []`),DS 把每則提醒記下來(代號 / 類別 / 哪一個 / 字句)。
// **axe 照舊量正式建置**(apps/*/dist = 使用者拿到的那一份):開發模式建置的 DOM 不保證等於正式建置 —— app 自己 `import.meta.env.DEV`
// 才出現的東西(除錯面板等)在開發模式建置裡會出現(Vite 文件:NODE_ENV 不是 production 時 import.meta.env.PROD 為假),拿它量 a11y 是拿代理量。
// 代號登記表讀已安裝的 DS(`dist/lib/dev-warnings.js`,同一份出口)。判定:
//   沒認領的提醒 → 紅;寫錯類(misuse)的提醒 → 紅(不能認領,只能改寫法);認領了寫錯類的代號 → 紅;認領了不存在的代號 → 紅;
//   認領了、這次沒觸發 → 只印(提醒多半取決於資料,測試資料重現不了不代表產品不會觸發;對照 ESLint reportUnusedDisableDirectives 預設只警告)。
// 認領檔 `governance/ds-dev-warning-claims.txt`(產品自有;沒有這個檔 = 一條都沒認領):一行一條 `代號 | 哪一個 | 理由`,`#` 開頭是註解;
// 「哪一個」= 提醒記下的名字(DataTable = 根元素的 aria-label → aria-labelledby 指到的字 → id;讀不到名字的寫 `-`)。
// 開發提醒收入口頁與 audit-pages.json 的每一頁(剛打開的樣子),不收互動狀態。
//
// **量哪些畫面**(2026-12-22,BL-734):入口頁一定量;產品在 apps/<app>/audit-states.json 明列入口頁上打得開的狀態(loadAuditStates),
// 在 apps/<app>/audit-pages.json 明列入口頁以外的頁面與那一頁的狀態(loadAuditPages)。每一頁走同一支 measureAuditPage、同一套判定。
// 一頁要寫一個只有它才看得到的元素:等它出現才量;一直沒出現、或入口頁上就看得到 → INSTRUMENT-FAIL(網址打錯會退回首頁,量到的是首頁)。
// 違規代號前綴 page-<id>--(狀態再接 state-<id>--),欠債逐頁登記。沒列的不猜著開,每次印出沒量到哪裡(unmeasuredPages、站內連結提示)。
//
// **宣告受限的環境不硬擋**(BL-576;2026-12-16 user:「沒有 github 的環境你會如何調整？應該不會硬擋天生有環境限制的消費者？」):
// 找不到 setup 裝好的 Chromium、這台也沒有裝好的 Chrome / Edge,而且這個 repo 提交的 governance/npm-registry.json 宣告了 closedNetwork、
// 沒宣告 playwrightBrowserMirror(= 宣告了「這個環境拿不到瀏覽器」)→ 不開瀏覽器,印一行「沒量到:<哪一項>,原因 <宣告>」,改量不需瀏覽器的四條 axe 同名規則
// (建出來的 dist/index.html:html-has-lang / html-lang-valid / document-title / meta-viewport;判定照同一份欠債清單),結束碼看這四條。
// 沒宣告受限卻找不到瀏覽器 → 照常去量、量不到就 INSTRUMENT-FAIL 紅(不靠「裝不起來」推斷受限,M37)。判定:browserMeasurementPlan。
//
// **UI 幾何**(2026-12-19,BL-710;產品擁有者經產品 session 轉述(BL-710 source[0]):「反正你要確保我們整個產品repo不要再重複造輪寫檢查」):同一次開瀏覽器、同一個正式建置頁面,
// axe 量完接著量 DS 的 UI 幾何對照表 —— 頁首總高 = --chrome-header-height、側欄單行列高 = 欄位高、工具列欄位到操作群 ≥ --layout-space-loose、
// 圓角照用途(不是浮層外殼不用浮層那一檔)。量具、判定與對照表都讀已安裝的 DS(@qijenchen/design-system/tools/ui-geometry/:
// index.mjs + contract.json;對照表由 DS 從規格原句與 componentMeta 產生),這支不寫任何判準數字,產品不必再自寫 check-ui-geometry。
// 量 rect 數字不比像素;每個 token 在元素自己的密度脈絡裡當場讀值。寬度量兩種(UI_GEOMETRY_VIEWPORTS:1440 / 1024,與產品原本自寫的那支相同),
// 換寬度後等版面連續靜止才量(settleAfterInteraction,不用固定睡眠)。違規以 `ui-geometry-<對照表那一列的 id>` 的代號併進上面那份欠債清單
// (圓角分 ui-geometry-radius-r0…r4;同一個元素兩種寬度都違規算兩個),--record / --prune / 判定全部照舊。
// 讀不到 DS 的量具或對照表、token 讀不到值、量具回傳少一列 → INSTRUMENT-FAIL(沒量到,不是通過)。範圍 = 上面「量哪些畫面」。
//
// **截字與撐破**(2026-12-22):同兩種寬度,量入口頁與宣告頁剛打開的樣子,不量互動狀態。單行文字被切掉而且滑過去看不到全文 = `ui-geometry-text-cut`;字畫到框外 = `ui-geometry-text-spill`。
// 「看不看得到全文」用真的滑鼠移上去看,所以 DS 元件自帶的提示、產品自己的提示都算;量法、不判的情況與引用的規格句住 DS 的 tools/ui-geometry/text-fit.mjs。
// 登記的是**哪一格**,不是幾列(一格一個代號):列數跟著這台電腦的字型寬窄變,同一份產品會在自己電腦過、在 CI 紅。登記過的那一格不再切字 → 紅,要 --prune。
//
// **瀏覽器順序**(2026-12-19,0.1.0-beta.168 系統瀏覽器):setup 裝的鎖定版 Chromium(從 Playwright CDN 或宣告的 playwrightBrowserMirror 裝進來的都是它)
// → 這台電腦已經裝好的 Google Chrome / Microsoft Edge(scripts/lib/playwright-runtime.mjs findSystemChromium)→ 都沒有才照上一段:
// 宣告了受限 = 印「沒量到」、沒宣告 = INSTRUMENT-FAIL。每次印出這次用的是哪一個瀏覽器與版本(系統瀏覽器不是鎖定版,讀結果時要知道)。
// **系統瀏覽器先開對照頁**(2026-12-19,BL-738):完整版 Chrome / Edge 不帶 --single-process(launch-browser.mjs SYSTEM_BROWSER_ARGS);
// 用它量 app 之前,先用同一台、同參數、同一個靜態伺服器開一頁「模組 script 把字寫進 #root」的對照頁(checkSystemBrowser)。
// 開不出來 = 這台的瀏覽器在這裡量不了(不是 app 的事):宣告了受限 = 印「沒量到」(原因指名那一台、哪一步)、不擋;沒宣告 = INSTRUMENT-FAIL。
// 對照頁開得出來、app 的頁面卻沒渲染 = 不是環境限制,照舊 INSTRUMENT-FAIL 紅。錨例:794ff5b10 CI 封閉格帶 --single-process 開 Chrome,頁面空白 → 擋下宣告受限的環境(空白是否由 --single-process 造成是推論,見 launch-browser.mjs SYSTEM_BROWSER_ARGS)。
//
// 既有登記的說明寫錯(或含 repo 擁有者禁用的字)→ `npm run audit:a11y -- --amend <登記 id> --reason <新說明>`(BL-434,
// 與 governance:debt --amend 同參數、同行為):只換那一筆的 reason,其他不動、重算 entriesSha256;不用 build、不開瀏覽器;
// 登記不存在、新說明為空或超過上限 → 紅並指名,不寫檔。不另記修改紀錄欄位(舊說明不寫回檔案;改了什麼看 PR diff)。

import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, lstatSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { chromium } from 'playwright'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { resolveA11yStaticFile, startA11yStaticServer } from './lib/a11y-static-server.mjs'
import { INSTRUMENT_FAIL_MARKER, PENDING_TIMER_HORIZON_MS, SANDBOX_ARGS, SYSTEM_BROWSER_ARGS, StoryRenderInstrumentError, capBrowserClose, launchAgainIfClosedAtStart, openStory, settleAfterInteraction } from './lib/launch-browser.mjs'
import { PLAYWRIGHT_BROWSER_INSTALL_COMMAND, findSystemChromium, launchProvisionedChromium, playwrightInstallRoot, resolveLaunchPlaywrightRuntime } from './lib/playwright-runtime.mjs'
import { DECLARED_UNMEASURED_MARKER, readNpmRegistryPolicy } from './lib/npm-registry-mirror.mjs'

const require = createRequire(import.meta.url)
const axeBundle = require.resolve('axe-core/axe.min.js')
const SCRIPT_PATH = fileURLToPath(import.meta.url)

const APPS_DIR = 'apps'

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function nonEmptySingleLine(value, label) {
  if (typeof value !== 'string' || !value || /[\0\r\n]/.test(value)) throw new Error(`${label} must be a non-empty single-line string`)
  return value
}

/** Refuse malformed transport output instead of treating missing `length` as zero violations. */
export function validateAxeViolations(violations) {
  if (!Array.isArray(violations)) throw new Error('axe result violations must be an array')
  for (const [violationIndex, violation] of violations.entries()) {
    if (!isRecord(violation)) throw new Error(`axe violation ${violationIndex} must be an object`)
    nonEmptySingleLine(violation.id, `axe violation ${violationIndex} id`)
    nonEmptySingleLine(violation.description, `axe violation ${violationIndex} description`)
    if (!Array.isArray(violation.nodes) || violation.nodes.length === 0) {
      throw new Error(`axe violation ${violation.id} nodes must be a non-empty array`)
    }
    for (const [nodeIndex, node] of violation.nodes.entries()) {
      if (!isRecord(node)) throw new Error(`axe violation ${violation.id} node ${nodeIndex} must be an object`)
      if (typeof node.html !== 'string' || !node.html) throw new Error(`axe violation ${violation.id} node ${nodeIndex} html must be non-empty`)
      if (!Array.isArray(node.target) || node.target.length === 0) {
        throw new Error(`axe violation ${violation.id} node ${nodeIndex} target must be a non-empty array`)
      }
      for (const target of node.target) {
        const validTarget = typeof target === 'string'
          ? target.length > 0
          : Array.isArray(target) && target.length > 0 && target.every(part => typeof part === 'string' && part.length > 0)
        if (!validTarget) throw new Error(`axe violation ${violation.id} node ${nodeIndex} target is malformed`)
      }
    }
  }
  return violations
}

// 路徑上有沒有「任何東西」(含懸空的符號連結):existsSync 會跟著連結走,懸空連結回 false ——
// 那會把一個壞掉的入口讀成「沒有入口」而略過。這裡只問有沒有,型別與連結由 resolveA11yStaticFile 判。
function pathEntryExists(path) {
  try {
    lstatSync(path)
    return true
  } catch (error) {
    if (error?.code === 'ENOENT' || error?.code === 'ENOTDIR') return false
    throw error
  }
}

/**
 * apps/ 底下哪些是要量的網頁 app、哪些不是網頁 app(2026-11-29,BL-074 workspace 回報)。
 *
 * 錨例:workspace 有 6 個只有程式庫的 app(build 只有 `tsc -b`、沒有 index.html),舊版把 apps/ 底下每個資料夾都當網頁 app,
 * 第一個沒有 dist/index.html 的就 throw,整支 0.4 秒結束、7 個真的網頁 app 一個都沒量。
 *
 * 判法(不是網頁 app ≠ 建置壞了,兩者分開):
 * - app 根目錄有 index.html(Vite 的入口)或建置輸出有 dist/index.html → 網頁 app,dist/index.html 必須是合格的單一實體檔才量;
 *   有入口卻沒建出來 = 建置壞了或還沒 build,照舊擋下(M37:沒觀察到 ≠ 沒發生,不准靜默略過)。
 * - 兩者都沒有 → 不是網頁 app(沒有頁面可量),略過並由呼叫端列出名字。
 *
 * @returns {{ apps: string[], skipped: string[] }} apps = 要量的網頁 app;skipped = 不是網頁 app、這次沒量的
 */
export function discoverBuiltApps(appsDir = APPS_DIR) {
  if (!existsSync(appsDir)) return { apps: [], skipped: [] }
  const appsInfo = lstatSync(appsDir)
  if (!appsInfo.isDirectory() || appsInfo.isSymbolicLink()) throw new Error('apps root must be a regular non-symlink directory')
  const candidates = []
  for (const name of readdirSync(appsDir).sort()) {
    const appPath = join(appsDir, name)
    const info = lstatSync(appPath)
    if (info.isSymbolicLink()) throw new Error(`${name}: app root may not be a symlink`)
    if (info.isDirectory()) candidates.push(name)
  }
  const apps = []
  const skipped = []
  for (const app of candidates) {
    const appPath = join(appsDir, app)
    const distPath = join(appPath, 'dist')
    const hasSourceEntry = pathEntryExists(join(appPath, 'index.html'))
    const hasBuiltEntry = pathEntryExists(join(distPath, 'index.html'))
    if (!hasSourceEntry && !hasBuiltEntry) {
      skipped.push(app)
      continue
    }
    const indexPath = resolveA11yStaticFile(distPath, '/index.html')
    if (!indexPath) {
      throw new Error(`${app}: dist/index.html must be one physically contained single-link regular file`
        + `(${hasSourceEntry ? 'app 根目錄有 index.html = 網頁 app,卻沒建出合格的 dist/index.html —— 建置壞了或還沒 build' : 'dist/index.html 不是合格的單一實體檔'})`)
    }
    apps.push(app)
  }
  return { apps, skipped }
}

// 第三方授權聲明(BL-778;規則正本 = DS third-party-licenses.md「規則」:對外散布的建置產物打包了第三方程式就要附聲明)。
// 只看用 `vite build` 打包 DS 的網頁 app 建出來的 dist:沒有 THIRD_PARTY_NOTICES.txt、是空的、或共用外掛寫的那一份跟已安裝的 DS
// 對不上(版本 / 聲明全文)→ 一筆 third-party-notices,併進同一份欠債清單:聲明由部署端另附這類情況用 --record 寫明是誰、為什麼。
// 逐套件齊不齊、授權種類可不可以隨產物散布,由外掛在建置當下判(不合就印警告、在聲明檔標「需要人工確認」;傳 strict 才中止);產品自製的聲明檔只看在不在,內容由產品負責。
const NOTICES_RULE = 'third-party-notices'
export function buildNoticesViolations(appPath) {
  const manifest = resolveA11yStaticFile(appPath, '/package.json')
  if (!manifest) return []
  let pkg = null
  let unreadable = null
  try { pkg = JSON.parse(readFileSync(manifest, 'utf8')) } catch (error) { unreadable = error.message }
  const deps = { ...pkg?.dependencies, ...pkg?.devDependencies }
  if (!unreadable && (!deps.vite || !deps['@qijenchen/design-system'] || !/(?:^|&&|;)\s*vite\s+build(?:\s|$)/.test(pkg?.scripts?.build))) return []
  const file = `${basename(appPath)}/dist/THIRD_PARTY_NOTICES.txt`
  const violation = (why) => [{
    id: NOTICES_RULE,
    description: 'Distributed builds must carry the license notices of the third-party code they bundle',
    nodes: [{ html: file, target: [file], failureSummary: why }],
  }]
  if (unreadable) return violation(`${basename(appPath)}/package.json 讀不到或不是 JSON(${unreadable})—— 判斷不了要不要附授權聲明`)
  const notices = resolveA11yStaticFile(join(appPath, 'dist'), '/THIRD_PARTY_NOTICES.txt')
  let text
  try { text = notices && readFileSync(notices, 'utf8') } catch (error) { return violation(`${file} 讀不到:${error.message}`) }
  if (!text?.trim()) return violation(`${file} 不存在或是空的 —— 在 vite.config.ts 加入 thirdPartyNoticesPlugin()(寫法:node_modules/@qijenchen/storybook-config/README.md)再重新建置`)
  // 只比對外掛明列 DS 的輸出;自製聲明、沒有打包 DS 的站不比內容。
  if (!text.includes('@qijenchen/storybook-config (addons/third-party-notices)') || !/^(?:  - )?@qijenchen\/design-system /m.test(text)) return []
  try {
    const installed = createRequire(manifest).resolve('@qijenchen/design-system/package.json')
    const version = JSON.parse(readFileSync(installed, 'utf8')).version
    const source = readFileSync(join(dirname(installed), 'THIRD_PARTY_NOTICES.md'), 'utf8')
    if (source.trim() && text.includes(`\n@qijenchen/design-system ${version}\n`) && text.includes(source)) return []
    return violation(`${file} 與已安裝的 DS ${version} 版本或聲明全文不符 —— 重新建置,部署的檔案一起換掉`)
  } catch (error) {
    return violation(`${file} 量不到對不對得上:已安裝的 DS 聲明讀不到(${error.message})`)
  }
}

/**
 * 瀏覽器量不量、用哪一個(BL-576;0.1.0-beta.168 補系統瀏覽器):
 *   `{ mode: 'measure', browser: 'provisioned' }` = setup 裝的鎖定版 Chromium(CDN 或 playwrightBrowserMirror 裝的);
 *   `{ mode: 'measure', browser: 'system', systemBrowser }` = 沒有鎖定版,用這台裝好的 Chrome / Edge(findSystemChromium 的回傳),
 *     而且它在這裡**開得出對照頁**(systemBrowserCheck.ok;checkSystemBrowser);
 *   `{ mode: 'declared-unmeasured', reason, hint }` = 提交的設定宣告 closedNetwork、沒宣告 playwrightBrowserMirror,而且沒有鎖定版、
 *     這台沒有 Chrome / Edge **或** 有但開不出對照頁 → 列「沒量到」(原因指名是哪一種)、只量靜態規則;
 *   `{ mode: 'instrument-fail', reason }` = 沒宣告受限(或宣告了鏡像 = 該裝得到)、沒有鎖定版、這台的 Chrome / Edge 開不出對照頁 → INSTRUMENT-FAIL 紅;
 *   兩種都沒有、沒宣告受限 → `{ mode: 'measure', browser: 'provisioned' }` 照常去量,量不到就 INSTRUMENT-FAIL 紅。
 * 對照頁(BL-738,2026-12-19)把「這台的瀏覽器在這裡量得了」當成量出來的事實,不從「檔案在」推斷(M37):開不出對照頁 = 儀器量不了,
 * 宣告受限的環境照 BL-576 印「沒量到」不擋;對照頁開得出來、app 的頁面卻沒渲染 = 不是環境限制,照舊 INSTRUMENT-FAIL 紅(auditUrlWithAxe)。
 */
export function browserMeasurementPlan({ policy, browserFound, systemBrowser = null, systemBrowserCheck = null }) {
  if (browserFound) return { mode: 'measure', browser: 'provisioned' }
  if (systemBrowser && !isRecord(systemBrowserCheck)) throw new TypeError('browserMeasurementPlan:有系統瀏覽器時要給對照頁的結果(systemBrowserCheck),不得只憑檔案在就量')
  if (systemBrowser && systemBrowserCheck.ok === true) return { mode: 'measure', browser: 'system', systemBrowser }
  const declared = Boolean(policy?.closedNetwork && !policy.playwrightBrowserMirror)
  const unusable = systemBrowser
    ? `這台裝好的 ${systemBrowser.label} 在這裡開不出對照頁(${String(systemBrowserCheck.detail ?? '沒有原因').split('\n')[0]})`
    : null
  if (declared) {
    return {
      mode: 'declared-unmeasured',
      reason: `${policy.configPath ?? 'governance/npm-registry.json'} 宣告 closedNetwork、沒宣告 playwrightBrowserMirror(這個環境拿不到 Playwright 瀏覽器),`
        + (unusable ?? '這台也沒有裝好的 Google Chrome / Microsoft Edge'),
      hint: unusable
        ? `要量全部:宣告 playwrightBrowserMirror 後重跑 npm run setup:all,或讓這台的 ${systemBrowser.label} 開得起來(原因見上)`
        : '要量全部:這台裝 Google Chrome 或 Microsoft Edge,或宣告 playwrightBrowserMirror 後重跑 npm run setup:all',
    }
  }
  if (unusable) {
    return {
      mode: 'instrument-fail',
      reason: `setup 裝的鎖定版 Chromium 不在這台,${unusable};沒有宣告受限(governance/npm-registry.json 沒有 closedNetwork,或宣告了 playwrightBrowserMirror)`
        + ` —— 在 repo 根目錄跑 npm run setup:all(或 ${PLAYWRIGHT_BROWSER_INSTALL_COMMAND})裝鎖定版`,
    }
  }
  return { mode: 'measure', browser: 'provisioned' }
}

/** auditUrlWithAxe 與對照頁共用的啟動選項:系統瀏覽器(完整版 Chrome / Edge)用 SYSTEM_BROWSER_ARGS(沒有 --single-process,見 launch-browser.mjs),鎖定版用 SANDBOX_ARGS。 */
export function auditBrowserLaunchOptions(executablePath = null) {
  return executablePath
    ? { headless: true, args: [...SYSTEM_BROWSER_ARGS], executablePath }
    : { headless: true, args: [...SANDBOX_ARGS] }
}

const CONTROL_PAGE_TEXT = 'audit:a11y 對照頁:這台的瀏覽器跑得動模組 script'

/**
 * 對照頁(BL-738):用這台的 Chrome / Edge、同一組啟動參數、同一個靜態伺服器、同一套「真的渲染完成」(openStory document 模式),
 * 開一頁由模組 script 把字寫進 #root 的頁面,再用 page.evaluate 讀回那句字(axe 與 UI 幾何也靠 evaluate)。
 * 回 `{ ok: true, version }` 或 `{ ok: false, detail }`(啟動失敗、頁面沒渲染、讀回不符都算;detail 第一行指名哪一步)。
 * extraArgs 只給測試(例:`--blink-settings=scriptEnabled=false` 造一台「起得來、跑不動 script」的瀏覽器,症狀與 794ff5b10 CI 那種空白頁相同 —— 重現的是症狀,不是原因)。
 */
export async function checkSystemBrowser({
  systemBrowser,
  startServer = startStaticServer,
  browserType = chromium,
  launchContext = {},
  extraArgs = [],
  healthTimeoutMs = 15_000,
} = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'audit-a11y-control-'))
  let server
  let browser
  try {
    writeFileSync(join(dir, 'index.html'), '<!doctype html>\n<html lang="zh-Hant"><head><meta charset="utf-8"><title>audit:a11y 對照頁</title>'
      + '<script type="module" src="/control.js"></script></head><body><div id="root"></div></body></html>\n')
    writeFileSync(join(dir, 'control.js'), `const line = document.createElement('p')\nline.textContent = ${JSON.stringify(CONTROL_PAGE_TEXT)}\ndocument.getElementById('root').append(line)\n`)
    server = await startServer({ app: '對照頁', distPath: dir })
    const options = auditBrowserLaunchOptions(systemBrowser.executablePath)
    try {
      browser = capBrowserClose(await launchAgainIfClosedAtStart(() => launchProvisionedChromium(browserType, { ...options, args: [...options.args, ...extraArgs] }, launchContext)))
    } catch (error) {
      return { ok: false, detail: `啟動失敗:${String(error?.message ?? error).split('\n')[0]}` }
    }
    const page = await (await browser.newContext()).newPage()
    try {
      await openStory(page, server.origin, {
        storybook: false,
        label: '對照頁',
        notFound: Array.isArray(server.notFound) ? server.notFound : null,
        requestsSettled: true,
        images: false,
        healthTimeoutMs,
      })
    } catch (error) {
      return { ok: false, detail: `頁面沒渲染:${error instanceof StoryRenderInstrumentError ? error.detail : String(error?.message ?? error).split('\n')[0]}` }
    }
    const text = await page.evaluate(() => document.getElementById('root')?.textContent ?? null)
    if (text !== CONTROL_PAGE_TEXT) return { ok: false, detail: `讀回不符:#root 是 ${JSON.stringify(text)}` }
    return { ok: true, version: browser.version() }
  } catch (error) {
    return { ok: false, detail: String(error?.message ?? error).split('\n')[0] }
  } finally {
    await browser?.close().catch(() => {})
    try { await server?.stop() } catch { /* 收尾失敗不改判定 */ }
    rmSync(dir, { recursive: true, force: true })
  }
}

/** 這台找得到 setup 裝好、與鎖定版相符的 Chromium 嗎(與 launchProvisionedChromium 同一套找法)。 */
export function provisionedBrowserFound({ root = playwrightInstallRoot(), environment = process.env } = {}) {
  return Boolean(resolveLaunchPlaywrightRuntime({ root, environment }).runtime)
}

/** 這台裝好的 Chrome / Edge(只看檔案在不在;沒有回 null)。與 launchProvisionedChromium 的 executablePath 搭配。 */
export function systemBrowserFound({ platform = process.platform, environment = process.env } = {}) {
  return findSystemChromium({ platform, environment })
}

/** 宣告受限時補量的規則(axe-core 同名規則;只看建出來的 dist/index.html,不需瀏覽器)。 */
export const STATIC_A11Y_RULES = Object.freeze(['html-has-lang', 'html-lang-valid', 'document-title', 'meta-viewport'])
export { DECLARED_UNMEASURED_MARKER }

function htmlAttribute(tag, name) {
  const match = tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'))
  return match ? (match[1] ?? match[2] ?? match[3] ?? '') : null
}

/**
 * dist/index.html 的靜態 a11y 規則(回 axe violations 同形狀,給同一份欠債清單判)。判法照 axe-core 同名規則:
 * html-has-lang = <html> 有非空 lang;html-lang-valid = lang 是語言代碼形狀;document-title = <title> 有字;
 * meta-viewport = viewport 不得 user-scalable=no / 0,maximum-scale 不得小於 2。
 */
export function staticA11yViolations(html) {
  const text = String(html ?? '')
  const violations = []
  const add = (id, description, target, snippet) => violations.push({ id, description, nodes: [{ html: snippet || target, target: [target] }] })
  const htmlTag = text.match(/<html\b[^>]*>/i)?.[0] ?? null
  const lang = htmlTag ? htmlAttribute(htmlTag, 'lang') : null
  if (!lang || !lang.trim()) add('html-has-lang', '<html> element must have a lang attribute', 'html', htmlTag)
  else if (!/^[a-z]{2,3}(?:-[a-z0-9]{1,8})*$/i.test(lang.trim())) add('html-lang-valid', '<html> element must have a valid value for the lang attribute', 'html', htmlTag)
  const title = text.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)
  if (!title || !title[1].replace(/<[^>]*>/g, '').trim()) add('document-title', 'Documents must have <title> element to aid in navigation', 'html', title?.[0])
  for (const meta of text.match(/<meta\b[^>]*>/gi) ?? []) {
    if ((htmlAttribute(meta, 'name') ?? '').toLowerCase() !== 'viewport') continue
    const settings = Object.fromEntries((htmlAttribute(meta, 'content') ?? '').toLowerCase().split(/[,;]/)
      .map((pair) => pair.split('=').map((part) => part.trim())).filter(([key]) => key))
    const maximum = settings['maximum-scale'] === undefined ? null : Number(settings['maximum-scale'])
    if (['no', '0'].includes(settings['user-scalable']) || (maximum !== null && Number.isFinite(maximum) && maximum < 2)) {
      add('meta-viewport', 'Zooming and scaling must not be disabled', 'meta[name="viewport"]', meta)
    }
  }
  return violations
}

export async function startStaticServer({ distPath } = {}) {
  return startA11yStaticServer({ rootDirectory: distPath, defaultFile: 'index.html' })
}

/**
 * 開發模式建置(收 DS 開發提醒用;見檔頭)。Vite 第一手文件 https://vite.dev/guide/env-and-mode 「NODE_ENV and Modes」:
 * `NODE_ENV=development vite build` 建出 process.env.NODE_ENV = 'development' 的 bundle(`--mode development` 不會)。
 * 用 app 自己裝的 vite 與它自己的 vite.config;輸出到 outDir(呼叫端給的獨佔暫存資料夾),不碰 dist/。
 * 建不出來 = 看不到提醒 → 丟錯,呼叫端判儀器失效(不讀成「沒有提醒」)。
 */
export function buildDevModeApp({ appDir, outDir }) {
  let viteBin
  try {
    viteBin = join(dirname(createRequire(join(appDir, 'package.json')).resolve('vite/package.json')), 'bin/vite.js')
  } catch (error) {
    throw new Error(`開發模式建置:找不到 app 自己的 vite(${error.message.split('\n')[0]})`)
  }
  const result = spawnSync(process.execPath, [viteBin, 'build', '--outDir', outDir, '--emptyOutDir', '--logLevel', 'warn'], {
    cwd: appDir,
    env: { ...process.env, NODE_ENV: 'development' },
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  })
  if (result.status !== 0) {
    const output = `${result.stderr || ''}${result.stdout || ''}`.trim().split('\n').slice(-20).join('\n')
    throw new Error(`開發模式建置失敗(exit ${result.status ?? result.signal}):${output || result.error?.message || '沒有輸出'}`)
  }
  if (!resolveA11yStaticFile(outDir, '/index.html')) throw new Error('開發模式建置沒產出 index.html')
}

// ── 既有欠債清單(governance/a11y-debt-baseline.json;見檔頭)──────────────────────────────────────────
export const A11Y_DEBT_BASELINE_PATH = 'governance/a11y-debt-baseline.json'
export const A11Y_DEBT_KIND = 'consumer-a11y-debt-baseline'
const A11Y_DEBT_NOTE = 'Pre-existing WCAG 2 A + AA violations per app and axe rule, plus DS UI-geometry rules (ui-geometry-*), as violating node counts. Recorded counts do not block; '
  + 'a new rule or a higher count blocks. Grows only through `npm run audit:a11y -- --record --by <who> --reason <why>`, shrinks through '
  + '`npm run audit:a11y -- --prune`; entriesSha256 binds registrations and entries, so a hand edit blocks.'
const APP_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/
const RULE_ID = /^[a-z0-9][a-z0-9-]*$/
const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/
const RELEASE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z][0-9A-Za-z.-]*)?(?:\+[0-9A-Za-z][0-9A-Za-z.-]*)?$/

function debtFail(message) {
  throw new Error(`${A11Y_DEBT_BASELINE_PATH}:${message}`)
}
function closedKeys(value, keys, label) {
  if (!isRecord(value)) debtFail(`${label} must be an object`)
  const extra = Object.keys(value).filter(key => !keys.includes(key))
  const missing = keys.filter(key => !Object.hasOwn(value, key))
  if (extra.length || missing.length) debtFail(`${label} keys must be exactly ${keys.join(', ')}(extra: ${extra.join(', ') || '—'};missing: ${missing.join(', ') || '—'})`)
}
function debtKey(app, ruleId) {
  return `${app}|${ruleId}`
}
const TEXT_FIT_KEY = /(?:\||--)ui-geometry-text-/
const compareText = (left, right) => (left < right ? -1 : left > right ? 1 : 0)

/** registrations + entries 的摘要;寫入端與判定端用同一支 */
export function a11yDebtDigest({ registrations, entries }) {
  return createHash('sha256').update(JSON.stringify({ registrations, entries })).digest('hex')
}

/**
 * 驗清單的封閉形狀並轉成 `app|ruleId → { nodes, registration }`。每一條必須指向一筆有 by / reason 的登記
 * (清單變長而沒有理由 → 這裡丟),摘要不符(手改)→ 丟。丟出的錯一律讓閘紅,不讀成「沒有欠債」。
 */
export function parseA11yDebtBaseline(document) {
  closedKeys(document, ['schemaVersion', 'kind', 'note', 'registrations', 'entries', 'entriesSha256'], 'baseline')
  if (document.schemaVersion !== 1) debtFail('schemaVersion must be 1')
  if (document.kind !== A11Y_DEBT_KIND) debtFail(`kind must be ${A11Y_DEBT_KIND}`)
  if (typeof document.note !== 'string') debtFail('note must be a string')
  if (!Array.isArray(document.registrations) || !Array.isArray(document.entries)) debtFail('registrations and entries must be arrays')
  const registrations = new Map()
  for (const [index, registration] of document.registrations.entries()) {
    const label = `registrations[${index}]`
    closedKeys(registration, ['id', 'by', 'reason', 'recordedAt', 'release'], label)
    if (registration.id !== index + 1) debtFail(`${label}.id must be ${index + 1}(ids run 1, 2, 3…)`)
    if (typeof registration.by !== 'string' || !registration.by.trim() || registration.by.length > 200 || /[\0\r\n]/.test(registration.by)) {
      debtFail(`${label}.by must name who recorded it(single line, 1–200 characters)`)
    }
    if (typeof registration.reason !== 'string' || !registration.reason.trim() || registration.reason.length > 2000) {
      debtFail(`${label}.reason must state why the debt is accepted(1–2000 characters)—a registration without a reason blocks`)
    }
    if (typeof registration.recordedAt !== 'string' || !ISO_INSTANT.test(registration.recordedAt)) debtFail(`${label}.recordedAt must be an ISO-8601 UTC instant`)
    if (registration.release !== null && (typeof registration.release !== 'string' || !RELEASE.test(registration.release))) debtFail(`${label}.release must be null or an exact version`)
    registrations.set(registration.id, registration)
  }
  const entries = new Map()
  const used = new Set()
  let previousKey = null
  for (const [index, entry] of document.entries.entries()) {
    const label = `entries[${index}]`
    closedKeys(entry, ['app', 'ruleId', 'nodes', 'registration'], label)
    if (typeof entry.app !== 'string' || !APP_NAME.test(entry.app)) debtFail(`${label}.app must be an apps/<name> directory name`)
    if (typeof entry.ruleId !== 'string' || !RULE_ID.test(entry.ruleId)) debtFail(`${label}.ruleId must be an axe rule id`)
    if (!Number.isSafeInteger(entry.nodes) || entry.nodes <= 0) debtFail(`${label}.nodes must be a positive integer`)
    if (!registrations.has(entry.registration)) debtFail(`${label}.registration ${entry.registration} does not name a registration(an entry without a reason blocks)`)
    const key = debtKey(entry.app, entry.ruleId)
    if (previousKey !== null && compareText(previousKey, key) >= 0) debtFail(`${label} must be sorted by app then ruleId without duplicates(${key})`)
    previousKey = key
    used.add(entry.registration)
    entries.set(key, { nodes: entry.nodes, registration: entry.registration })
  }
  for (const id of registrations.keys()) if (!used.has(id)) debtFail(`registration ${id} has no entry left(run --prune)`)
  if (document.entriesSha256 !== a11yDebtDigest(document)) {
    debtFail('entriesSha256 does not match registrations + entries — the file was edited by hand. Restore it from Git, '
      + 'or record through `npm run audit:a11y -- --record --by <who> --reason <why>` / shrink through `--prune`')
  }
  return { registrations: document.registrations, entries }
}

/** 沒有檔 = 空清單(present: false);有檔就要合法,不合法丟錯(閘紅)。 */
export function loadA11yDebtBaseline(path) {
  if (!existsSync(path)) return { present: false, registrations: [], entries: new Map() }
  const info = lstatSync(path)
  if (!info.isFile() || info.isSymbolicLink()) debtFail('must be a regular file')
  let document
  try {
    document = JSON.parse(readFileSync(path, 'utf8'))
  } catch (error) {
    debtFail(`is not valid JSON(${error.message})`)
  }
  return { present: true, ...parseA11yDebtBaseline(document) }
}

/** 量到的違規 → `app|ruleId → 節點數`(validateAxeViolations 驗過的輸入) */
export function createConsumerA11yFingerprints(violationsByApp) {
  const fingerprints = new Map()
  for (const [app, violations] of Object.entries(violationsByApp)) {
    for (const violation of violations) {
      const key = debtKey(app, violation.id)
      fingerprints.set(key, (fingerprints.get(key) || 0) + violation.nodes.length)
    }
  }
  return fingerprints
}

/**
 * 判定表:新規則或節點數變多 → regressions(紅);變少或消失 → improved(綠 + 提示 --prune)。
 * `unmeasured` = 這次量不到的 app(INSTRUMENT-FAIL):它們的登記**不得**算成「0 個 → 變少」—— 沒量到不是沒有(M37 第八種形狀;
 * 2026-12-04 BL-107 第 1 項:修前把量不到的 app 的每一筆登記印成「N recorded → 0 now」並提示 --prune)。改列 notMeasured。
 * 截字與撐破一格一條(textFitAxeViolations):登記過的那一格不再切 → gone(紅,要 --prune,免得以後同一格又切卻被舊登記蓋住);
 * 還是會切、只是這台的字型放得下(在 `fits` 裡)→ fitting(只印,--prune 也不刪)。
 */
export function evaluateConsumerA11yDebt({ fingerprints, baseline, unmeasured = [], fits = new Set() }) {
  const skip = new Set(unmeasured)
  const regressions = []
  const improved = []
  const notMeasured = []
  const gone = []
  const fitting = []
  for (const [key, now] of [...fingerprints.entries()].sort(([left], [right]) => compareText(left, right))) {
    const recorded = baseline.entries.get(key)?.nodes || 0
    if (now > recorded) regressions.push({ key, recorded, now })
  }
  for (const [key, { nodes }] of baseline.entries) {
    if (skip.has(key.slice(0, key.indexOf('|')))) { notMeasured.push({ key, recorded: nodes }); continue }
    const now = fingerprints.get(key) || 0
    if (now >= nodes) continue
    const list = !TEXT_FIT_KEY.test(key) ? improved : fits.has(key) ? fitting : gone
    list.push({ key, recorded: nodes, now })
  }
  return { ok: regressions.length === 0 && gone.length === 0, regressions, improved, notMeasured, gone, fitting }
}

/**
 * --record / --prune 寫出的下一份清單(純函式)。record:只變長 —— 新規則或節點數變多的條目改成量到的數、指向這次的登記;
 * 其他條目原樣保留(變少的不在這裡縮,縮短只走 prune)。prune:只變短 —— 每條取 min(登記, 量到),量到 0 的拿掉(`fits` 裡的留著),沒有條目的登記拿掉並重新編號。
 * 回傳 null = 沒有東西要寫。
 */
export function proposeA11yDebtBaseline({ mode, fingerprints, baseline, by, reason, recordedAt, release, fits = new Set() }) {
  const byKey = new Map([...baseline.entries].map(([key, value]) => [key, { ...value }]))
  let registrations = baseline.registrations.map(registration => ({ ...registration }))
  let changed = false
  if (mode === 'record') {
    const id = registrations.length + 1
    for (const [key, now] of fingerprints) {
      if (now > (byKey.get(key)?.nodes || 0)) {
        byKey.set(key, { nodes: now, registration: id })
        changed = true
      }
    }
    if (changed) registrations.push({ id, by, reason, recordedAt, release })
  } else if (mode === 'prune') {
    for (const [key, value] of [...byKey]) {
      const now = fingerprints.get(key) || 0
      if (now >= value.nodes || fits.has(key)) continue
      changed = true
      if (now === 0) byKey.delete(key)
      else value.nodes = now
    }
    if (changed) {
      const usedIds = [...new Set([...byKey.values()].map(value => value.registration))].sort((left, right) => left - right)
      const renumber = new Map(usedIds.map((oldId, index) => [oldId, index + 1]))
      registrations = usedIds.map(oldId => ({ ...registrations[oldId - 1], id: renumber.get(oldId) }))
      for (const value of byKey.values()) value.registration = renumber.get(value.registration)
    }
  } else {
    throw new Error(`unknown debt mode:${mode}`)
  }
  if (!changed) return null
  const entries = [...byKey.entries()]
    .sort(([left], [right]) => compareText(left, right))
    .map(([key, value]) => {
      const separator = key.indexOf('|')
      return { app: key.slice(0, separator), ruleId: key.slice(separator + 1), nodes: value.nodes, registration: value.registration }
    })
  const document = { schemaVersion: 1, kind: A11Y_DEBT_KIND, note: A11Y_DEBT_NOTE, registrations, entries }
  return { ...document, entriesSha256: a11yDebtDigest(document) }
}

/**
 * --amend 寫出的下一份清單(純函式):只換登記 `id` 的 reason;by / recordedAt / release、note、所有條目不動,重算 entriesSha256。
 * 輸入先照 parseA11yDebtBaseline 驗(手改過的清單不能拿來改,先從 Git 還原);新說明的空 / 上限由同一支 parseA11yDebtBaseline 判。
 * 回傳 { document, changed, registration };丟錯 = 不寫檔。
 */
export function amendA11yDebtBaseline({ document, id, reason }) {
  parseA11yDebtBaseline(document)
  const previous = document.registrations.find(registration => registration.id === id)
  if (!previous) {
    debtFail(`registration ${id} does not exist(registrations: ${document.registrations.map(registration => `#${registration.id}`).join(', ') || 'none'})`)
  }
  const next = {
    schemaVersion: document.schemaVersion,
    kind: document.kind,
    note: document.note,
    registrations: document.registrations.map(registration => (registration.id === id ? { ...registration, reason } : { ...registration })),
    entries: document.entries.map(entry => ({ ...entry })),
  }
  const amended = { ...next, entriesSha256: a11yDebtDigest(next) }
  parseA11yDebtBaseline(amended)
  return { document: amended, changed: previous.reason !== reason, registration: amended.registrations.find(registration => registration.id === id) }
}

/** --amend 的執行端:不量、不 build,只讀清單、改一筆說明、寫回(拒絕時不寫) */
export function runConsumerA11yAmend({ debtPath, id, reason, logger = console }) {
  if (!existsSync(debtPath)) {
    logger.error(`❌ --amend refused:${A11Y_DEBT_BASELINE_PATH} does not exist, so there is no registration to amend; nothing was written`)
    return 1
  }
  let result
  try {
    const info = lstatSync(debtPath)
    if (!info.isFile() || info.isSymbolicLink()) debtFail('must be a regular file')
    let document
    try {
      document = JSON.parse(readFileSync(debtPath, 'utf8'))
    } catch (error) {
      debtFail(`is not valid JSON(${error.message})`)
    }
    result = amendA11yDebtBaseline({ document, id, reason })
  } catch (error) {
    logger.error(`❌ --amend refused, nothing was written:${error.message}`)
    return 1
  }
  if (!result.changed) {
    logger.log(`✅ --amend:registration #${id} already has this reason; ${A11Y_DEBT_BASELINE_PATH} unchanged`)
    return 0
  }
  writeFileSync(debtPath, `${JSON.stringify(result.document, null, 2)}\n`)
  logger.log(`✅ --amend changed the reason of registration #${id} in ${A11Y_DEBT_BASELINE_PATH}; its registrant (${result.registration.by}), `
    + `time (${result.registration.recordedAt}), release and all ${result.document.entries.length} entr${result.document.entries.length === 1 ? 'y' : 'ies'} are unchanged, entriesSha256 recomputed. `
    + 'Commit it in this PR so reviewers see the diff.')
  return 0
}

/** 空清單(範本附的那一份;與 --prune 清空後寫出的形狀相同) */
export function emptyA11yDebtBaseline() {
  const document = { schemaVersion: 1, kind: A11Y_DEBT_KIND, note: A11Y_DEBT_NOTE, registrations: [], entries: [] }
  return { ...document, entriesSha256: a11yDebtDigest(document) }
}

// ── DS 開發提醒的認領(governance/ds-dev-warning-claims.txt;見檔頭)───────────────────────────────────
export const DS_DEV_WARNING_CLAIMS_PATH = 'governance/ds-dev-warning-claims.txt'
const DEV_WARNING_CODE = /^[a-z0-9]+(?:-[a-z0-9]+)*\/[a-z0-9]+(?:-[a-z0-9]+)*$/
/** 讀不到名字的提醒在認領檔與輸出裡都寫成這個 */
export const DEV_WARNING_NO_SUBJECT = '-'

/** 認領檔 → { claims: [{ code, subject, reason, line }], errors: [{ line, why }] }(純函式;一行一條 `代號 | 哪一個 | 理由`) */
export function parseDsDevWarningClaims(text) {
  const claims = []
  const errors = []
  const seen = new Set()
  String(text).split(/\r?\n/).forEach((raw, index) => {
    const line = index + 1
    const trimmed = raw.trim()
    if (!trimmed || trimmed.startsWith('#')) return
    const first = trimmed.indexOf('|')
    const second = first < 0 ? -1 : trimmed.indexOf('|', first + 1)
    if (second < 0) { errors.push({ line, why: '要寫成「代號 | 哪一個 | 理由」三欄' }); return }
    const code = trimmed.slice(0, first).trim()
    const subject = trimmed.slice(first + 1, second).trim()
    const reason = trimmed.slice(second + 1).trim()
    if (!DEV_WARNING_CODE.test(code)) { errors.push({ line, why: `代號「${code}」不是「元件/情況」的寫法` }); return }
    if (!subject) { errors.push({ line, why: '「哪一個」是空的(讀不到名字的提醒寫 -)' }); return }
    if (!reason) { errors.push({ line, why: '理由是空的:每一條認領都要寫為什麼承擔這個代價' }); return }
    const key = `${code}|${subject}`
    if (seen.has(key)) { errors.push({ line, why: `「${code} | ${subject}」重複認領` }); return }
    seen.add(key)
    claims.push({ code, subject, reason, line })
  })
  return { claims, errors }
}

/** 沒有檔 = 一條都沒認領(present: false);有檔就要是一般檔案 */
export function loadDsDevWarningClaims(path) {
  if (!existsSync(path)) return { present: false, claims: [], errors: [] }
  const info = lstatSync(path)
  if (!info.isFile() || info.isSymbolicLink()) return { present: true, claims: [], errors: [{ line: 0, why: 'must be a regular file' }] }
  return { present: true, ...parseDsDevWarningClaims(readFileSync(path, 'utf8')) }
}

/**
 * 代號登記表:讀已安裝的 DS 建出來的出口(`@qijenchen/design-system/dist/lib/dev-warnings.js`,DS 端唯一一份)。
 * 從這支腳本自己的位置解析套件(消費端 = 產品 repo 的 node_modules;DS repo = workspace 連結,要先 build:lib)。
 * 回 { registry: Map<代號, { kind, summary }>, collectorKey };讀不到 → 丟錯(呼叫端判儀器失效,不讀成「沒有提醒」)。
 */
export async function loadDsDevWarningRegistry({ resolveFrom = SCRIPT_PATH, modulePath: explicitPath = null } = {}) {
  const modulePath = explicitPath
    ?? join(dirname(createRequire(resolveFrom).resolve('@qijenchen/design-system/package.json')), 'dist/lib/dev-warnings.js')
  if (!existsSync(modulePath)) throw new Error(`讀不到 DS 開發提醒的代號登記表 ${modulePath}(DS 版本太舊,或 DS repo 還沒 build:lib)`)
  const mod = await import(pathToFileURL(modulePath).href)
  if (!isRecord(mod.DS_DEV_WARNINGS) || typeof mod.DS_DEV_WARNING_COLLECTOR_KEY !== 'string') {
    throw new Error(`${modulePath} 沒有 DS_DEV_WARNINGS / DS_DEV_WARNING_COLLECTOR_KEY`)
  }
  const registry = new Map()
  for (const [code, entry] of Object.entries(mod.DS_DEV_WARNINGS)) {
    if (!isRecord(entry) || (entry.kind !== 'misuse' && entry.kind !== 'tradeoff')) throw new Error(`代號登記表的「${code}」形狀不對`)
    registry.set(code, { kind: entry.kind, summary: String(entry.summary ?? '') })
  }
  return { registry, collectorKey: mod.DS_DEV_WARNING_COLLECTOR_KEY }
}

/** 頁面讀回的紀錄:陣列,每筆 { code, subject, message };形狀不對丟錯(不讀成 0 則) */
export function validateDsDevWarningRecords(records) {
  if (!Array.isArray(records)) throw new Error('DS dev-warning records must be an array')
  return records.map((record, index) => {
    if (!isRecord(record) || typeof record.code !== 'string' || typeof record.message !== 'string') {
      throw new Error(`DS dev-warning record ${index} must have string code and message`)
    }
    const subject = typeof record.subject === 'string' && record.subject.trim() ? record.subject.trim() : DEV_WARNING_NO_SUBJECT
    return { code: record.code, subject, message: record.message }
  })
}

/**
 * 判定(純函式):recordsByApp = { app: 紀錄[] }、claims = parseDsDevWarningClaims 的 claims、registry = 代號 → { kind }。
 * 回 { red: [...], claimed: [...], unusedClaims: [...] };red 每筆帶 type:
 *   unclaimed(乙類沒認領)/ misuse(甲類,不能認領)/ unknown-record(頁面記到登記表沒有的代號)/
 *   claimed-misuse(認領了甲類代號)/ claimed-unknown(認領了不存在的代號)。
 * 同一個 app × 代號 × 哪一個只算一次。
 */
export function evaluateDsDevWarnings({ recordsByApp, claims, registry }) {
  const red = []
  const claimed = []
  const used = new Set()
  const claimFor = new Map(claims.map((claim) => [`${claim.code}|${claim.subject}`, claim]))
  for (const [app, records] of Object.entries(recordsByApp)) {
    const seen = new Set()
    for (const record of records) {
      const key = `${record.code}|${record.subject}`
      if (seen.has(key)) continue
      seen.add(key)
      const entry = registry.get(record.code)
      if (!entry) { red.push({ type: 'unknown-record', app, ...record }); continue }
      if (entry.kind === 'misuse') { red.push({ type: 'misuse', app, ...record }); continue }
      const claim = claimFor.get(key)
      if (claim && registry.get(claim.code)?.kind === 'tradeoff') {
        used.add(key)
        claimed.push({ app, ...record, reason: claim.reason, line: claim.line })
      } else {
        red.push({ type: 'unclaimed', app, ...record })
      }
    }
  }
  const unusedClaims = []
  for (const claim of claims) {
    const entry = registry.get(claim.code)
    if (!entry) red.push({ type: 'claimed-unknown', ...claim })
    else if (entry.kind === 'misuse') red.push({ type: 'claimed-misuse', ...claim })
    else if (!used.has(`${claim.code}|${claim.subject}`)) unusedClaims.push(claim)
  }
  return { red, claimed, unusedClaims }
}

const DEV_WARNING_RED_TEXT = {
  unclaimed: '選擇的代價,沒有認領',
  misuse: '寫錯類,不能認領,要改掉這個寫法',
  'unknown-record': 'DS 記下了登記表沒有的代號(DS 端的錯,請回報)',
  'claimed-misuse': '認領了寫錯類的代號(寫錯只能改,不能認領)',
  'claimed-unknown': '認領了不存在的代號(拼錯,或 DS 已移除這則提醒)',
}

/** 把判定印出來;回傳要不要紅 */
export function reportDsDevWarnings({ verdict, claimErrors, logger = console }) {
  for (const { line, why } of claimErrors) logger.error(`❌ ${DS_DEV_WARNING_CLAIMS_PATH}:${line} ${why}`)
  for (const item of verdict.claimed) {
    logger.log(`ℹ️ DS dev warning claimed — ${item.app} › ${item.code} | ${item.subject}(${DS_DEV_WARNING_CLAIMS_PATH}:${item.line}):${item.message}`)
  }
  for (const claim of verdict.unusedClaims) {
    logger.log(`ℹ️ ${DS_DEV_WARNING_CLAIMS_PATH}:${claim.line} 認領了「${claim.code} | ${claim.subject}」,這次沒有觸發(只印、不紅:提醒多半取決於資料)`)
  }
  if (verdict.red.length > 0) {
    logger.error(`❌ ${verdict.red.length} DS dev warning(s) not covered by ${DS_DEV_WARNING_CLAIMS_PATH}:`)
    for (const item of verdict.red) {
      const where = item.app ? `${item.app} › ` : `${DS_DEV_WARNING_CLAIMS_PATH}:${item.line} `
      logger.error(`   - ${where}${item.code} | ${item.subject}:${DEV_WARNING_RED_TEXT[item.type]}${item.message ? `\n     ${item.message}` : ''}`)
      if (item.type === 'unclaimed') logger.error(`     要承擔就在 ${DS_DEV_WARNING_CLAIMS_PATH} 加一行:${item.code} | ${item.subject} | <理由>`)
    }
  }
  return claimErrors.length > 0 || verdict.red.length > 0
}

function installedDesignSystemRelease(repo) {
  try {
    const version = JSON.parse(readFileSync(join(repo, 'node_modules/@qijenchen/design-system/package.json'), 'utf8')).version
    return typeof version === 'string' && RELEASE.test(version) ? version : null
  } catch {
    return null
  }
}

// ── UI 幾何(BL-710;見檔頭「UI 幾何」)────────────────────────────────────────────────────────────────
/** 量兩種寬度(與產品原本自寫的 check-ui-geometry 相同:1440 / 1024);高度只影響要不要捲,不影響這幾條判準 */
export const UI_GEOMETRY_VIEWPORTS = Object.freeze([Object.freeze({ width: 1440, height: 900 }), Object.freeze({ width: 1024, height: 768 })])
export const UI_GEOMETRY_RULE_PREFIX = 'ui-geometry-'

// 原視窗的登記沿用原代號。只在換寬後出現的節點另計，不能借用原視窗的既有欠債。
function measuredAxe(sample, scope) {
  const widths = sample.geometry
  if (!Array.isArray(widths)) throw new Error(`UI 幾何沒有量（${scope}缺 geometry）`)
  if (widths.length !== UI_GEOMETRY_VIEWPORTS.length
    || UI_GEOMETRY_VIEWPORTS.some(({ width, height }, i) => widths[i]?.viewport?.width !== width || widths[i]?.viewport?.height !== height)) {
    throw new Error(`沒有量到${scope}的完整寬度`)
  }
  const original = validateAxeViolations(sample.violations)
  const key = (id, node) => JSON.stringify([id, node.elementId ?? node.target])
  const seen = new Set(original.flatMap(({ id, nodes }) => nodes.map((node) => key(id, node))))
  const extra = new Map()
  for (const { viewport, axe } of widths) {
    for (const { id, description, nodes } of validateAxeViolations(axe)) {
      for (const node of nodes) {
        const name = key(id, node)
        if (seen.has(name)) continue
        seen.add(name)
        const group = extra.get(id) ?? { id: `responsive--${id}`, description, nodes: [] }
        group.nodes.push({ ...node, target: [`寬 ${viewport.width}px`, ...node.target] })
        extra.set(id, group)
      }
    }
  }
  return [...original, ...extra.values()]
}

/**
 * 從已安裝的 DS 讀量具、判定與對照表(`@qijenchen/design-system/tools/ui-geometry/`)。回 { probe, judge, describe, contract, path };
 * 讀不到 / 形狀不對 → 丟錯(呼叫端判儀器失效,不讀成「沒有違規」)。DS repo 自己 = workspace 連結到 packages/design-system。
 */
export async function loadInstalledUiGeometry({ resolveFrom = SCRIPT_PATH, modulePath: explicitPath = null } = {}) {
  const modulePath = explicitPath
    ?? join(dirname(createRequire(resolveFrom).resolve('@qijenchen/design-system/package.json')), 'tools/ui-geometry/index.mjs')
  if (!existsSync(modulePath)) throw new Error(`讀不到 DS 的 UI 幾何量具 ${modulePath}(DS 版本太舊?要 0.1.0-beta.168 以上)`)
  const mod = await import(pathToFileURL(modulePath).href)
  for (const name of ['UI_GEOMETRY_PROBE', 'judgeUiGeometry', 'describeUiGeometryViolation', 'loadUiGeometryContract']) {
    if (typeof mod[name] !== 'function') throw new Error(`${modulePath} 沒有 ${name}`)
  }
  for (const name of ['loadAcceptedContrast', 'measureTextFit', 'describeTextFit']) {
    if (typeof mod[name] !== 'function') throw new Error(`${modulePath} 沒有 ${name}`)
  }
  return { textFit: { measure: mod.measureTextFit, describe: mod.describeTextFit, rules: mod.TEXT_FIT_RULES }, acceptedContrast: mod.loadAcceptedContrast(), probe: mod.UI_GEOMETRY_PROBE, judge: mod.judgeUiGeometry, describe: mod.describeUiGeometryViolation, contract: mod.loadUiGeometryContract(), path: modulePath }
}

/**
 * 每種寬度量到的結果判完 → 併進 axe 違規的同一個形狀(代號 ui-geometry-<id>,一個違規元素 = 一個節點),欠債清單照舊算。
 * 任一寬度的 instrument 不是空的 → 丟錯(儀器失效)。回 { violations, counts }(counts = 每一列在每種寬度量到幾個,給報告)。
 */
export function uiGeometryAxeViolations({ measurements, geometry }) {
  if (!Array.isArray(measurements) || measurements.length === 0) throw new Error('UI 幾何量具沒有回傳任何寬度的結果')
  const byId = new Map()
  const counts = {}
  for (const entry of measurements) {
    if (!isRecord(entry) || !isRecord(entry.viewport) || !isRecord(entry.result)) throw new Error('UI 幾何量具回傳的形狀不對')
    const width = entry.viewport.width
    const judged = geometry.judge(entry.result, geometry.contract)
    if (judged.instrument.length > 0) throw new Error(`UI 幾何量不到(寬 ${width}px):${judged.instrument.join(';')}`)
    for (const [rule, n] of Object.entries(judged.counts)) (counts[rule] ??= []).push(`${width}px ${n}`)
    for (const violation of judged.violations) {
      const id = `${UI_GEOMETRY_RULE_PREFIX}${violation.id}`
      const line = geometry.describe(violation).replace(/[\r\n]+/g, ' ')
      const group = byId.get(id) ?? { id, description: `${violation.text}(DS 規格 ${violation.spec})`, nodes: [] }
      const el = violation.element
      group.nodes.push({
        html: `<${el.tag}${el.cls ? ` class="${el.cls.slice(0, 160)}"` : ''}>`,
        target: [`寬 ${width}px › <${el.tag}>${el.label ? ` 「${el.label}」` : ''}`],
        failureSummary: `寬 ${width}px:${line}`,
      })
      byId.set(id, group)
    }
  }
  return { violations: [...byId.values()], counts }
}

/**
 * 截字與撐破(DS tools/ui-geometry/text-fit.mjs)併進同一個形狀。代號 = ui-geometry-text-cut / ui-geometry-text-spill + 那一格(cell)的摘要,
 * 所以清單登記的是一格一條:登記了這一格,蓋不到別格;同一格切幾列、哪幾種寬度切,都是同一條。
 * 回 { violations, fits };fits = 這次沒有切、換一套較寬的字型仍會切的格子(滑過看得到全文的不算)。
 */
export function textFitAxeViolations({ measurements, textFit }) {
  if (!Array.isArray(measurements) || measurements.length !== UI_GEOMETRY_VIEWPORTS.length
    || measurements.some((entry, i) => entry.viewport?.width !== UI_GEOMETRY_VIEWPORTS[i].width || !['rows', 'readable', 'clips'].every(name => Array.isArray(entry[name])))) {
    throw new Error('截字與撐破沒有量到完整寬度')
  }
  const ruleId = ({ id, cell }) => {
    if (!textFit.rules[id]) throw new Error(`截字量具回傳不認得的規則 ${id}`)
    if (typeof cell !== 'string' || !cell) throw new Error('截字量具沒有回傳這段字在哪一格(cell)')
    return `${UI_GEOMETRY_RULE_PREFIX}${id}--${createHash('sha256').update(cell).digest('hex').slice(0, 8)}`
  }
  const cut = new Map()
  for (const { viewport, rows } of measurements) for (const row of rows) {
    const id = ruleId(row)
    const { seen } = cut.get(id) ?? cut.set(id, { row, seen: new Map() }).get(id)
    seen.set(viewport.width, (seen.get(viewport.width) ?? 0) + 1)
  }
  const settled = new Set([...cut.keys(), ...measurements.flatMap(({ readable }) => readable.map(ruleId))])
  return {
    violations: [...cut].map(([id, { row, seen }]) => {
      const where = [...seen].map(([width, count]) => `寬 ${width}px ${count} 處`).join('、')
      return {
        id,
        description: `${textFit.rules[row.id].text}(DS 規格 ${textFit.rules[row.id].spec})`,
        nodes: [{
          html: `<${row.tag}${row.cls ? ` class="${row.cls.slice(0, 160)}"` : ''}>`,
          target: [`${where} › <${row.tag}>`],
          failureSummary: `${where} <${row.tag} class="${row.cls.slice(0, 120)}">:${textFit.describe(row)}`,
        }],
      }
    }),
    fits: [...new Set(measurements.flatMap(({ clips }) => clips.map(ruleId)))].filter(id => !settled.has(id)),
  }
}

/**
 * 「這個 app 的頁面沒有渲染出來」的儀器失效(沒量到,不是產品裁決)。訊息以 INSTRUMENT-FAIL 開頭、點名 app,
 * 附缺的檔(同源 404)與失敗原因 —— 絕不被讀成「0 個違規」。
 */
export class ConsumerAppRenderError extends Error {
  constructor({ app, cause }) {
    const detail = cause instanceof StoryRenderInstrumentError ? cause.detail : String(cause?.message ?? cause).split('\n')[0]
    super(`${INSTRUMENT_FAIL_MARKER} app「${app}」的頁面沒有渲染出來 —— ${detail}。`
      + '這是儀器失效(沒量到),不是產品裁決:axe 沒有對一個空白 / 半載入的頁面下結論,這次不能算通過', { cause })
    this.name = 'ConsumerAppRenderError'
    this.app = app
    this.kind = cause instanceof StoryRenderInstrumentError ? cause.kind : 'unknown'
    this.failedRequests = cause instanceof StoryRenderInstrumentError ? cause.failedRequests : []
  }
}

// 只補入口頁缺少語意的舊版元素。加在這次的量測副本，不改出貨合約、DOM、其他 app 或互動狀態。
// 量具已回傳每個尺寸的欄位高與頭像下限，這裡只配對，不另訂 px 或另跑量具。
const handHeader = id => '#' + id + ':not([data-slot="chrome-header"])'
function entryLayoutPlan(contract, layout) {
  const plan = structuredClone(contract)
  const header = plan.rules.find(r => r.id === 'chrome-header-height')
  const sidebar = plan.rules.find(r => r.id === 'sidebar-row-height')
  const rows = layout.filter(item => item.layout === 'sidebar-row')
  for (const item of layout) {
    const select = '#' + item.id // id 與狀態同一個受限字元集
    if (item.layout === 'header') {
      // 明列的手刻頁首先量，量具的 seen 會扣掉自動辨識的同一列。ChromeHeader 自帶內層標頭列，仍走原本的量法。
      header.targets.unshift({ select: handHeader(item.id) })
    } else {
      if (!sidebar.tiers.some(t => t.size === item.size)) throw new Error(`宣告的 ${select} size 不在 DS 側欄尺寸中`)
      plan.rules.push({ ...sidebar, id: 'entry-' + item.id, select })
    }
  }
  // 已命中一般選擇器的舊版列也只量一次。明列的列保留自己的 id，量完歸回原規則判定。
  if (rows.length) sidebar.select = `:is(${sidebar.select}):not(${rows.map(item => '#' + item.id).join(',')})`
  return plan
}

// 每次、每個 app 都說清楚這次沒量到哪裡(BL-734)。要逐頁量的頁面由產品列在 audit-pages.json;沒列的不猜,
// 建出來的其他 html 列得出名字就點名。綠燈只代表量到的那些畫面。
export function unmeasuredPages(distPath, stateCount, pages = []) {
  const listed = new Set(pages.map(({ address }) => decodeURIComponent(address.split(/[?#]/, 1)[0]).slice(1)))
  const built = readdirSync(distPath, { recursive: true }).map((path) => String(path).replaceAll('\\', '/'))
    .filter((path) => path.endsWith('.html') && path !== 'index.html' && !listed.has(path)).sort()
  const states = stateCount ? `與${pages.length ? '這些頁面' : '它'}打得開的 ${stateCount} 個宣告狀態` : '，未宣告互動情境 (audit-states.json)'
  return (pages.length ? `本次量入口頁、${pages.length} 個宣告頁面${states}。沒量到：audit-pages.json 沒列的頁面與網址`
    : `本次只量入口頁${states}，未列其他頁面 (audit-pages.json)。沒量到：這個 app 的其他頁面與網址`)
    + (built.length ? `，含建出來的 ${built.slice(0, 5).join('、')}${built.length > 5 ? ` 等 ${built.length} 個` : ''}` : '')
}

function bindEntryLayout(measurements, layout) {
  for (const { width } of UI_GEOMETRY_VIEWPORTS) {
    const measured = measurements.find(m => m.viewport?.width === width)?.result?.measured
    for (const item of layout) {
      const header = item.layout === 'header'
      const key = 'entry-' + item.id
      const rows = header ? measured?.['chrome-header-height']?.filter(m => m.target === handHeader(item.id)) : measured?.[key]
      const where = `宣告的 #${item.id} (${width}px)`
      if (rows?.length !== 1 || rows[0].multiLine) throw new Error(`${where} 需要唯一可見的手刻頁首或單行側欄列`)
      rows[0].label = ('#' + item.id + ' ' + rows[0].label).trim()
      if (header) continue
      const [row] = rows
      if (row.size != null && row.size !== item.size) throw new Error(`${where} 宣告 ${item.size} 與 data-sidebar-size=${row.size} 矛盾`)
      measured['sidebar-row-height'].push({ ...row, size: item.size })
      delete measured[key]
    }
  }
}

// apps/<app>/audit-states.json 由產品選擇安全的本機測試情境，不從頁面猜哪些按鈕可以按。
// 例 [{"id":"search","trigger":"Search","role":"dialog","name":"Search","returnFocus":true}]。
// 只在產品承諾 Escape 關窗後焦點回原觸發器時加 returnFocus。未宣告時不送按鍵。
// id 也進入欠債鍵，改用另一個畫面不會沿用入口頁的額度。不接受腳本、選擇器或網址。
export function loadAuditStates(appDir) {
  const path = join(appDir, 'audit-states.json')
  if (!pathEntryExists(path)) return []
  if (!lstatSync(path).isFile()) throw new Error(`${path} 必須是一般檔案`)
  return parseAuditStates(JSON.parse(readFileSync(path, 'utf8')), path)
}

function parseAuditStates(states, path) {
  if (!Array.isArray(states) || !states.length) throw new Error(`${path} 必須列出至少一個待量狀態`)
  const ids = new Set()
  for (const state of states) {
    if (!isRecord(state) || typeof state.id !== 'string' || !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(state.id) || ids.has(state.id)) {
      throw new Error(`${path} 需要唯一的 id`)
    }
    ids.add(state.id)
    if ('layout' in state) {
      const row = state.layout === 'sidebar-row'
      if ((!row && state.layout !== 'header') || (row && typeof state.size !== 'string')
        || Object.keys(state).some(key => !['id', 'layout'].includes(key) && !(row && key === 'size'))) {
        throw new Error(`${path} ${state.id} 只能宣告 layout: header 或 sidebar-row 加 size`)
      }
      continue
    }
    if ('via' in state && (!Array.isArray(state.via) || !state.via.length)) throw new Error(`${path} ${state.id}.via 必須是非空的操作清單`)
    if ('returnFocus' in state && (state.returnFocus !== true || !['dialog', 'alertdialog'].includes(state.role))) {
      throw new Error(`${path} ${state.id} 僅 dialog / alertdialog 能宣告 returnFocus: true`)
    }
    if ('menuDialog' in state && (state.menuDialog !== true || state.role !== 'dialog'
      || state.via?.length !== 1 || state.via[0]?.role !== 'menu')) {
      throw new Error(`${path} ${state.id} 的 menuDialog 僅支援明列一個 menu 再開 dialog`)
    }
    // 前置操作只能開原有的四種唯讀狀態。工具列只驗指定按鈕的鍵盤行為，不點擊。
    for (const step of [...(state.via ?? []), state]) {
      const toolbar = step === state && state.role === 'toolbar'
      const allowed = ['trigger', 'role', 'name']
      if (step === state) allowed.push('id', 'via', 'menuDialog', toolbar ? 'next' : 'returnFocus')
      if (!isRecord(step) || Object.keys(step).some((key) => !allowed.includes(key))
        || (!toolbar && !['dialog', 'alertdialog', 'menu', 'tabpanel'].includes(step.role))) throw new Error(`${path} ${state.id} 操作欄位或 role 不合法`)
      for (const key of toolbar ? ['trigger', 'name', 'next'] : ['trigger', 'name']) {
        if (!nonEmptySingleLine(step[key], `${path} ${state.id}.${key}`).trim()) throw new Error(`${path} ${state.id}.${key} 不可空白`)
      }
      // Playwright 比對可及名稱時會先把連續空白折成一格，避免同一顆按鈕被當作移焦成功。
      if (toolbar && step.trigger.trim().replace(/\s+/g, ' ') === step.next.trim().replace(/\s+/g, ' ')) throw new Error(`${path} ${state.id} 工具列的 trigger 和 next 不可相同`)
    }
  }
  return states
}

// apps/<app>/audit-pages.json 由產品列出入口頁以外要逐頁打開的畫面(BL-734)。
// 例 [{"id":"projects","path":"#/projects","role":"heading","name":"Projects","states":[…同 audit-states.json]}]。
// path 只收這個 app 自己的網址(#、? 或站內路徑)。role + name 是只有那一頁才看得到的元素:等它出現才量,
// 入口頁上就看得到則分不出有沒有換頁(網址打錯會退回首頁,同一個畫面量兩次還是綠),算沒量到。
// id 進入欠債鍵(page-<id>--),換一頁不會沿用入口頁的額度。
const AUDIT_PAGE_ROLES = ['heading', 'region', 'main', 'complementary', 'article', 'form', 'table', 'grid', 'treegrid', 'list', 'tabpanel', 'dialog']
const AUDIT_PAGE_BASE = 'http://app.invalid/'
const pageAddress = (path) => {
  try {
    const { origin, pathname, search, hash } = new URL(path, AUDIT_PAGE_BASE)
    decodeURIComponent(pathname)
    return origin === new URL(AUDIT_PAGE_BASE).origin ? pathname.replace(/^\/index\.html$/, '/') + search + hash : null
  } catch {
    return null
  }
}
export function loadAuditPages(appDir) {
  const path = join(appDir, 'audit-pages.json')
  if (!pathEntryExists(path)) return []
  if (!lstatSync(path).isFile()) throw new Error(`${path} 必須是一般檔案`)
  const pages = JSON.parse(readFileSync(path, 'utf8'))
  if (!Array.isArray(pages) || !pages.length) throw new Error(`${path} 必須列出至少一個頁面`)
  const ids = new Set()
  const addresses = new Set(['/'])
  return pages.map((page) => {
    if (!isRecord(page) || typeof page.id !== 'string' || !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(page.id) || ids.has(page.id)) {
      throw new Error(`${path} 需要唯一的 id`)
    }
    ids.add(page.id)
    if (Object.keys(page).some((key) => !['id', 'path', 'role', 'name', 'states'].includes(key)) || !AUDIT_PAGE_ROLES.includes(page.role)) {
      throw new Error(`${path} ${page.id} 欄位或 role 不合法(role 只收 ${AUDIT_PAGE_ROLES.join(' / ')})`)
    }
    for (const key of ['path', 'name']) {
      if (!nonEmptySingleLine(page[key], `${path} ${page.id}.${key}`).trim()) throw new Error(`${path} ${page.id}.${key} 不可空白`)
    }
    const address = pageAddress(page.path)
    if (!address || addresses.has(address)) throw new Error(`${path} ${page.id}.path 要是這個 app 自己的網址,而且不是入口頁、沒有重複`)
    addresses.add(address)
    return { ...page, address, states: 'states' in page ? parseAuditStates(page.states, `${path} ${page.id}.states`) : [] }
  })
}

// 網址對不到建置裡的檔:路由寫在路徑裡的 app(/projects)靠主機把它導回 index.html,這裡照樣給 index.html;
// 帶副檔名的(help.html)沒建出來就是缺檔,不拿首頁頂替。回傳 null = 檔案在,由靜態站照常供檔。
function pageFallbackHtml(distPath, { id, address }) {
  const pathname = address.split(/[?#]/, 1)[0]
  if (pathname === '/' || resolveA11yStaticFile(distPath, pathname)) return null
  if (/\.[^/]*$/.test(pathname)) throw new Error(`audit-pages.json ${id} 的 ${pathname} 不在建置結果裡`)
  return readFileSync(resolveA11yStaticFile(distPath, '/index.html'), 'utf8')
}

// 選單關閉時項目會卸載。只有產品明列的雙步驟路徑才用原選單按鈕驗證還焦。
function firstAuditStep(state) {
  const first = state.via?.[0] ?? state
  if (!state.menuDialog) return first
  return { ...first, menuFor: state.id, returnFocus: state.returnFocus }
}

// 選單項目開窗時會卸載。只驗最後的 dialog 會漏掉選單本身的問題。
// 只重播產品明列、帶 data-audit-opens 的單層選單，不推測其他前置動作。
// 獨立視窗免得量完 1024px 改變原路徑的選取與焦點。明列的單步選單保留原本的欠債鍵。
// 雙連字號不可能出現在產品的狀態 id，避免撞名或套用既有狀態的額度。
export function auditTargets(cases) {
  const states = cases.filter(item => !item.layout)
  const menus = states.filter(item => !item.via && item.role === 'menu')
  return states.flatMap(state => {
    if (!state.menuDialog) return [state]
    const { role, trigger, name, menuFor } = firstAuditStep(state)
    if (menus.some(menu => menu.trigger === trigger && menu.name === name)) return [state]
    return [{ id: `menu--${state.id}`, role, trigger, name, menuFor }, state]
  })
}

function auditOpener(page, scope, { trigger, role, menuDialog, menuFor, id }) {
  const named = (type) => scope.getByRole(type, trigger ? { name: trigger, exact: true } : { disabled: false })
  if (menuDialog || menuFor) {
    const key = menuDialog ? id : menuFor
    if (typeof key !== 'string' || !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(key)) throw new Error('無效的選單路徑識別碼')
    // 兩個控制項都須明列同一個狀態。只接受非提交按鈕和前一步選單內的純項目，不從位置或文案猜。
    if (!trigger || (menuDialog && (scope === page || role !== 'dialog')) || (menuFor && role !== 'menu')) {
      throw new Error('選單路徑需經過具名選單才能開啟對話框')
    }
    const blocked = 'a, form, label, summary, [contenteditable], [inert], [aria-disabled="true" i], [disabled], [data-disabled]'
    const controls = 'button, input, select, textarea, [role="link"], [role="button"], [role="menuitem"]'
    const unsafe = `${blocked}, ${controls}`
    const marked = `[data-audit-opens="${key}"]:not(:is(${blocked})):not(:is(${unsafe}) *):not(:has(${unsafe}))`
    if (menuFor) {
      return named('button').and(page.locator(`button[type="button"]${marked}:not([form]):is([aria-haspopup="menu"], [aria-haspopup="true"])`))
    }
    return named('menuitem').and(page.locator(`div[role="menuitem"]${marked}:not([aria-haspopup]:not([aria-haspopup="dialog"]))`))
  }
  const tab = role === 'tabpanel'
  const popup = role === 'menu' ? '[aria-haspopup="menu"], [aria-haspopup="true"]' : '[aria-haspopup="dialog"]'
  // 必須是真正宣告能開此類浮層的按鈕 / 搜尋欄，或分頁。排除超連結及提交 / 重設表單。
  const opener = tab ? named('tab') : named('button').or(named('textbox')).or(named('searchbox')).and(page.locator(popup))
  return opener.and(page.locator(':is(button[type="button"], button:not([type], form *, [form]), input[type="search"], input[type="text"], input:not([type]), [role="tab"]:not(a, button, input))'))
}

// 僅盤點入口原視窗上符合操作條件的浮層觸發器。重用前置步驟只算一次，不讀出名稱也不試點。
async function unlistedPopups(page, states) {
  const eligible = (step) => auditOpener(page, page, step)
  const all = eligible({ role: 'menu' }).or(eligible({ role: 'dialog' })).filter({ visible: true })
  const first = states.map(firstAuditStep).filter(({ role }) => ['menu', 'dialog', 'alertdialog'].includes(role))
  const covered = first.map(eligible).reduce((union, next) => union ? union.or(next) : next, null)
  return await all.count() - (covered ? await all.and(covered).count() : 0)
}

async function openAuditState(page, state, timeout, scope = page) {
  const { role, name } = state
  if (role === 'toolbar') {
    const target = scope.getByRole(role, { name, exact: true })
    if (await target.count() !== 1 || !await target.isVisible()) throw new Error('需有唯一可見的具名工具列')
    return { target }
  }
  // 浮層可能透過 portal 開在別處；下一個觸發點仍須在前一步剛打開的範圍裡。
  const target = page.getByRole(role, { name, exact: true })
  if (await target.count()) throw new Error('操作前目標已出現，無法證明切換成功')
  if (state.menuDialog && await scope.getByRole('menu').count()) throw new Error('選單內另有選單，無法確定操作範圍')
  const eligible = auditOpener(page, scope, state)
  if (await eligible.count() !== 1) throw new Error('需有唯一、可安全開啟的控制項')
  const original = state.returnFocus && !state.menuDialog ? await eligible.elementHandle({ timeout }) : null
  // 欄位選單在滑入欄頭時才接收指標事件。只移入已宣告按鈕所在的欄頭，
  // 再由 Playwright 照常確認按鈕可見、可用且沒有被遮住。
  if (role === 'menu') {
    const header = eligible.locator('xpath=ancestor::*[@role="columnheader"][1]')
    if (await header.count()) await header.hover({ timeout })
  }
  await eligible.click({ timeout })
  await target.waitFor({ state: 'visible', timeout })
  return { target, original }
}

// BL-732：只在宣告還焦且成功後，觀察原觸發器。取可見矩形九個樣點，不重按產品按鈕。
// 這是遮擋線索，無從推論整顆都點不到。原生 label 可能代按，局部遮擋也可能仍能操作。
function observeReturnedTrigger(el) {
  if (el !== document.activeElement || el.matches(':disabled') || el.closest('[inert], [aria-disabled="true" i]')
    || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return 'skip'
  const rect = el.getBoundingClientRect()
  const left = Math.max(0, rect.left), top = Math.max(0, rect.top)
  const width = Math.min(innerWidth, rect.right) - left, height = Math.min(innerHeight, rect.bottom) - top
  if (width <= 0 || height <= 0) return 'skip'
  for (const x of [0.1, 0.5, 0.9]) for (const y of [0.1, 0.5, 0.9]) {
    const stack = document.elementsFromPoint(left + x * width, top + y * height)
    const hit = stack[0]
    if (!hit || !stack.includes(el)) return 'skip'
    if (el.contains(hit) || hit.closest('label')?.control === el) return 'direct-or-label'
  }
  return 'covered'
}

// 同一頁只按一次 Escape。等候關窗、延後還焦與動畫完成，再核對原始 DOM 節點；焦點錯置是產品違規。
async function checkDialogFocus(page, state, { target, original, entered }, timeout, frames) {
  const fail = async (phase, description) => {
    const active = await page.evaluate(() => document.activeElement?.tagName ?? '無')
    return [{
      id: `dialog-focus-${phase}`, description,
      nodes: [{ html: `<${active}>`, target: [state.menuDialog ? state.via[0].trigger : state.trigger], failureSummary: `${description}，目前焦點在 ${active}` }],
    }]
  }
  const panel = await target.elementHandle({ timeout })
  if (!entered || !await panel.evaluate((el) => el.contains(document.activeElement))) return fail('entry', '開窗後應將焦點移入並留在對話框')
  await page.keyboard.press('Escape')
  try {
    await panel.waitForElementState('hidden', { timeout })
    await page.waitForFunction((el) => el === document.activeElement || !el.isConnected, original, { timeout })
  } catch (error) {
    if (error.name !== 'TimeoutError') throw error
  }
  const settled = await settleAfterInteraction(page, { frames: Math.max(1, frames), capMs: timeout })
  if (!settled.ok) throw new Error('Escape 後版面沒有連續靜止')
  if (await panel.isVisible() || await target.isVisible()) return fail('escape', 'Escape 應關閉對話框')
  if (!await original.evaluate((el) => el === document.activeElement)) return fail('return', '關窗後應將焦點還給原觸發器')
  return []
}

// keyboard-model-canonical.md「工具列:整條一站 + ← →」：僅在產品明列兩顆按鈕時執行。
async function checkToolbar(page, state, target, timeout, frames) {
  const button = (name) => target.getByRole('button', { name, exact: true }).and(page.locator('button'))
  const first = button(state.trigger)
  const next = button(state.next)
  for (const control of [first, next]) {
    if (await control.count() !== 1 || !await control.isVisible() || !await control.isEnabled()) throw new Error('工具列需有唯一且可用的具名起點與下一顆按鈕')
  }
  const findings = []
  const html = await target.evaluate((el) => `<${el.localName} role="toolbar">`)
  const fail = (id, description) => findings.push({
    id, description, nodes: [{ html, target: [state.name, state.trigger],
      failureSummary: `${description}。請使用 DS Toolbar，若按鈕各自是 Tab 停點請改為 role="group"` }],
  })
  const press = async (key) => {
    await page.keyboard.press(key)
    const settled = await settleAfterInteraction(page, { frames: Math.max(1, frames), capMs: timeout })
    if (!settled.ok || !await target.isVisible()) throw new Error(`${key} 後工具列消失或畫面未穩定`)
  }
  const focused = (control) => control.evaluate((el) => el === document.activeElement)
  const pressFromFirst = async (key) => {
    await first.focus({ timeout })
    if (!await focused(first)) throw new Error('無法將焦點放到指定的工具列按鈕')
    await press(key)
  }
  const tabbable = await first.evaluate((el) => el.tabIndex >= 0)
  const leaves = async (key) => {
    await pressFromFirst(key)
    return target.evaluate((el) => !el.contains(document.activeElement))
  }
  const forward = await leaves('Tab')
  const backward = await leaves('Shift+Tab')
  if (!tabbable || !forward || !backward) {
    fail('toolbar-tab', '指定起點應是工具列唯一的 Tab 停點，按 Tab 或 Shift+Tab 應離開工具列')
  }
  await pressFromFirst('ArrowRight')
  if (!await focused(next)) {
    fail('toolbar-arrow', `按 → 後焦點應移到「${state.next}」`)
    return { focus: findings, arrowLeft: false }
  }
  // 不另設焦點。兩顆按鈕都由同一條工具列掌管才驗回程。巢狀元件自己接方向鍵，
  // 但 data-toolbar-radios 交回工具列（roving-list-keyboard.ts 的 nestedCompositeOf）。
  const arrowLeft = await next.evaluate((el, { root, start }) => {
    const owner = (node) => node.closest('[role="radiogroup"]:not([data-toolbar-radios]), [role="toolbar"], [role="tablist"], [role="listbox"], [role="menubar"], [role="grid"], [role="tree"], [role="treegrid"], [role="slider"], [role="spinbutton"]')
    return owner(start) === root && owner(el) === root
  }, { root: await target.elementHandle({ timeout }), start: await first.elementHandle({ timeout }) })
  if (arrowLeft) {
    await press('ArrowLeft')
    if (!await focused(first)) fail('toolbar-arrow', `從「${state.next}」按 ← 後焦點應回到「${state.trigger}」`)
  }
  return { focus: findings, arrowLeft }
}

// 保留呼叫端 Map 的讀法。JSON 預設把 Map 寫成 {}，重播就會遺失待確認的規則與視窗。
class ManualReview extends Map {
  toJSON() { return [...this] }
}

function reviewEntries(value, label) {
  // 舊的測試替身可省略此欄。實測回傳 Map，從 JSON 重播時只接受相同內容的配對陣列。
  if (value === undefined) return []
  const entries = value instanceof Map ? [...value] : value
  const invalid = () => { throw new Error(`${label} 的人工確認紀錄無法判讀`) }
  if (!Array.isArray(entries)) invalid()
  const seen = new Set()
  const views = new Set(['原視窗', ...UI_GEOMETRY_VIEWPORTS.map(({ width }) => `${width}px`)])
  for (const pair of entries) {
    if (!Array.isArray(pair) || pair.length !== 2) invalid()
    const [reason, widths] = pair
    if (typeof reason !== 'string' || !/^[a-z0-9_-]+(?:\/[a-z0-9_-]+)?$/i.test(reason) || seen.has(reason)) invalid()
    seen.add(reason)
    if (!Array.isArray(widths) || !widths.length || widths.length !== new Set(widths).size) invalid()
    for (const width of widths) if (!views.has(width)) invalid()
  }
  return entries
}

const ENTRY_PAGE_LABEL = '入口頁'

// html 有值 = 這個網址由主機導回 index.html(pageFallbackHtml):導覽請求直接給那一份,其他檔案照常向靜態站要。
async function openAuditTab(context, url, html) {
  const tab = await context.newPage()
  if (html !== null) await tab.route((address) => address.pathname === new URL(url).pathname, (route) => route.request().isNavigationRequest()
    ? route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html }) : route.fallback(), { times: 1 })
  return tab
}

// 宣告頁自己的元素(audit-pages.json 的 role + name):看得見才算那一頁打開了。
const ownElement = (tab, { role, name }) => tab.getByRole(role, { name, exact: true }).filter({ visible: true })
async function waitForOwnElement(tab, item, timeout) {
  try {
    await ownElement(tab, item).first().waitFor({ state: 'visible', timeout })
  } catch (cause) {
    // 名字少一個字也對不上,把那一頁同角色的元素念出來,照著改清單就好
    const seen = []
    for (const element of (await tab.getByRole(item.role).filter({ visible: true }).all()).slice(0, 5)) {
      seen.push((await element.ariaSnapshot()).split('\n')[0].replace(/^- |:$/g, ''))
    }
    throw new Error(`沒有出現 ${item.role} ${item.name}（看得到的 ${item.role}：${seen.join('、') || '沒有'}）`, { cause })
  }
}

// 開一頁、量一頁(含那一頁宣告的互動狀態)。入口頁與 audit-pages.json 的每一頁走同一支,判法與等候條件相同。
async function measureAuditPage(context, {
  url, app, label, html = null, notFound, axeBundlePath, settleFrames, healthTimeoutMs, uiGeometry, uiGeometryViewports, auditStates, entryContract,
  // shown(tab):等到這一頁自己的元素出現;opened(tab):開好之後、量之前的核對
  shown = null, opened = null,
  // 網址一開就帶著對話框的頁(role: dialog):背後被遮住的字色照互動狀態那一套,不判
  overlay = false,
}) {
  const page = await openAuditTab(context, url, html)
  // 載入列在網路已靜止後仍可能整批換成資料。只等畫面上宣告忙碌的區塊，
  // 不讓背景輪詢阻塞整頁。刻意展示載入狀態仍可量，但要說明範圍。
  const loading = []
  const waitForContent = async (sample, label) => {
    const busy = sample.locator('[aria-busy="true" i]:visible:not([aria-hidden="true"], [aria-hidden="true"] *)').first()
    try {
      await busy.waitFor({ state: 'hidden', timeout: Math.min(healthTimeoutMs, PENDING_TIMER_HORIZON_MS) })
    } catch (error) {
      if (error.name !== 'TimeoutError') throw error
      loading.push(label)
    }
  }
  // 共用的「真的渲染完成了」:document 模式 = 根節點(#root / main / body)有內容、document/script/stylesheet
  // 沒有缺檔、沒有頁面例外、渲染期間發出的請求全部結束、版面靜止 —— 任何一項不成立就丟,不量。
  // images: false(2026-10-14):axe 的裁決不看像素,圖片載到或載不到造成的 DOM 變化(<img> 換成縮寫)在 requestsSettled
  // 等到每個請求有結果之後就已發生;這支會被鏡像到 consumer repo 跑,不在那裡新增「遠端圖連不到 = 儀器失效」這種與 a11y 無關的紅。
  try {
    await openStory(page, url, {
      storybook: false,
      beforeSettle: async () => {
        await shown?.(page)
        await waitForContent(page, label)
      },
      label: app,
      notFound,
      requestsSettled: true,
      images: false,
      settleFrames,
      healthTimeoutMs,
    })
  } catch (error) {
    if (label === ENTRY_PAGE_LABEL) throw new ConsumerAppRenderError({ app, cause: error })
    throw new Error(`沒有打開：${error.message}`, { cause: error })
  }
  await opened?.(page)

  // 狀態與入口頁走同一套 axe / 幾何。僅開一個瀏覽器，無宣告時不加頁面或互動。
  const measure = async (sample, target = null) => {
    const assertTarget = async () => {
      if (target && !(await target.isVisible())) throw new Error('量測時目標已消失')
    }
    await sample.addScriptTag({ path: axeBundlePath })
    await assertTarget()
    // axe 會因其他元素出現而為同一節點改寫 selector。用頁內物件辨識，不改 DOM；
    // 跨 frame 沒有 elementRef，保留 axe 的完整 target 路徑。
    const probe = await sample.evaluateHandle(({ accepted, overlay }) => {
      const ids = new WeakMap()
      let serial = 0
      // 1. 浮層打開時,背後 aria-hidden 或 inert 的內容正被遮罩蓋住,那個當下的字色不判(入口頁已經量過它平常的樣子)。
      // 2. DS 自己畫、規格已接受對比的元素不判(accepted-contrast.json):認元素,也認字色真的是那顆 token。
      //    浮層自己裡面標 aria-hidden 的字仍然看得到、照判。
      const behindOverlay = (el) => {
        const hidden = overlay && el?.closest('[aria-hidden="true"], [inert]')
        return Boolean(hidden) && !hidden.closest('[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [role="tooltip"]')
      }
      const skipContrast = (node) => {
        const el = node.element
        if (!el) return false
        if (behindOverlay(el)) return true
        if (!accepted || !accepted.selectors.some((selector) => el.matches(selector))) return false
        const ratio = Math.max(0, ...(node.any ?? []).map((check) => check.data?.contrastRatio ?? 0))
        if (ratio < accepted.minContrast) return false
        const swatch = document.createElement('span')
        swatch.style.color = `var(${accepted.token})`
        el.append(swatch)
        const same = getComputedStyle(swatch).color === getComputedStyle(el).color && getComputedStyle(el).getPropertyValue(accepted.token).trim() !== ''
        swatch.remove()
        return same
      }
      return async () => {
        const { violations: raw, incomplete } = await window.axe.run({
          runOnly: ['wcag2a', 'wcag2aa'], resultTypes: ['violations', 'incomplete'], elementRef: true,
        })
        const violations = raw
          .map((rule) => rule.id === 'color-contrast' ? { ...rule, nodes: rule.nodes.filter((node) => !skipContrast(node)) } : rule)
          .filter((rule) => rule.nodes.length)
        // axe 判不出的項目只傳回規則與原因。避免把背景重疊、文字太短等情況算成通過或既有欠債。
        const review = new Set()
        for (const { id, nodes } of incomplete) for (const node of nodes) {
          if (id === 'color-contrast' && behindOverlay(node.element)) continue
          const reason = node.any?.find((check) => check.data?.messageKey)?.data.messageKey
          review.add(typeof reason === 'string' && /^[a-z0-9_-]+$/i.test(reason) ? `${id}/${reason}` : id)
        }
        for (const { nodes } of violations) for (const node of nodes) {
          if (!node.element) continue
          if (!ids.has(node.element)) ids.set(node.element, ++serial)
          node.elementId = ids.get(node.element)
          delete node.element
        }
        return { violations, review: [...review] }
      }
    }, { accepted: uiGeometry?.acceptedContrast ?? null, overlay: overlay || target !== null })
    const review = new ManualReview()
    const scan = async (width) => {
      const result = await probe.evaluate((run) => run())
      for (const reason of result.review) {
        if (!review.has(reason)) review.set(reason, [])
        review.get(reason).push(width)
      }
      return validateAxeViolations(result.violations)
    }
    const violations = await scan('原視窗')
    const geometry = uiGeometry ? [] : null
    if (uiGeometry) for (const viewport of uiGeometryViewports) {
      await sample.setViewportSize(viewport)
      const settled = await settleAfterInteraction(sample, { frames: Math.max(1, settleFrames), capMs: healthTimeoutMs })
      if (!settled.ok) throw new Error(`寬 ${viewport.width}px 時版面沒有連續靜止，UI 幾何沒量到`)
      await assertTarget()
      const contract = target ? uiGeometry.contract : entryContract ?? uiGeometry.contract
      const result = await sample.evaluate(uiGeometry.probe, contract)
      geometry.push({ viewport: { ...viewport }, result, axe: await scan(`${viewport.width}px`) })
    }
    await assertTarget()
    await probe.dispose()
    return { violations, geometry, review }
  }
  const unlisted = await unlistedPopups(page, auditStates)
  const links = await page.evaluate(sameSiteLinks)
  const { violations, geometry, review } = await measure(page)
  // 截字與撐破要真的滑過去看有沒有全文,會動到滑鼠與捲動,所以排在這一頁其他量測都做完之後;
  // 不量互動狀態:在那裡移動滑鼠會改到選單的作用列與還焦的結果。
  const textFit = uiGeometry?.textFit ? [] : null
  if (textFit) for (const viewport of uiGeometryViewports) {
    await page.setViewportSize(viewport)
    const settled = await settleAfterInteraction(page, { frames: Math.max(1, settleFrames), capMs: healthTimeoutMs })
    if (!settled.ok) throw new Error(`寬 ${viewport.width}px 時版面沒有連續靜止，截字沒量到`)
    textFit.push({ viewport: { ...viewport }, ...await uiGeometry.textFit.measure(page) })
  }
  const states = []
  for (const state of auditStates) {
    const sample = await openAuditTab(context, url, html)
    const errors = []
    // 用 context 攔截，包含 window.open 開新頁的第一個請求。僅允許讀取本機靜態建置。
    const allowAssets = (route) => {
      const req = route.request()
      if (req.method() === 'GET' && !req.isNavigationRequest() && new URL(req.url()).origin === new URL(url).origin) return route.continue()
      errors.push('操作引發非同源讀取、寫入或導覽')
      return route.abort()
    }
    try {
      sample.on('pageerror', (error) => errors.push(error.message))
      const pending = new Set()
      let opened
      let visited = 0
      // Playwright 的 WebSocket 攔截要在文件建立前掛上，否則點擊時仍能直接連線。
      await sample.routeWebSocket('**/*', (ws) => {
        errors.push('操作開啟 WebSocket')
        return ws.close()
      })
      await openStory(sample, url, {
        storybook: false, label: state.id, notFound, images: false, requestsSettled: true, settleFrames, healthTimeoutMs,
        beforeSettle: async () => {
          await shown?.(sample)
          await context.route('**/*', allowAssets)
          sample.on('popup', () => errors.push('操作開啟新頁'))
          sample.on('request', (request) => pending.add(request))
          sample.on('requestfinished', (request) => pending.delete(request))
          sample.on('requestfailed', () => errors.push('操作後請求失敗'))
          sample.on('response', (r) => {
            if (r.status() >= 400) errors.push(`操作需要的資源讀取失敗 (${r.status()})`)
          })
          let scope = sample
          let menuButton
          for (const step of (state.menuDialog ? [firstAuditStep(state)] : state.via ?? [])) {
            try {
              const { target, original } = await openAuditState(sample, step, healthTimeoutMs, scope)
              if (state.menuDialog) menuButton = original
              const settled = await settleAfterInteraction(sample, { frames: Math.max(1, settleFrames), capMs: healthTimeoutMs })
              if (errors.length || pending.size || !settled.ok || !await target.isVisible()) throw new Error(errors[0] ?? '前置畫面未穩定或請求尚未完成')
              scope = target
              visited++
            } catch (cause) {
              throw new Error(`前置第 ${visited + 1} 步（${step.trigger}）失敗：${cause.message}`, { cause })
            }
          }
          opened = await openAuditState(sample, state, healthTimeoutMs, scope)
          if (state.menuDialog) opened.original = menuButton
          await waitForContent(sample, state.id)
        },
      })
      if (!opened || pending.size || errors.length) throw new Error(errors[0] ?? '未達到目標狀態或尚有請求未完成')
      if (state.returnFocus) opened.entered = await opened.target.evaluate((el) => el.contains(document.activeElement))
      const result = { id: state.id, ...await measure(sample, opened.target) }
      if (state.via) result.via = visited
      if (state.role === 'toolbar') Object.assign(result, await checkToolbar(sample, state, opened.target, healthTimeoutMs, settleFrames))
      if (state.returnFocus) {
        result.focus = await checkDialogFocus(sample, state, opened, healthTimeoutMs, settleFrames)
        if (!result.focus.length) result.pointer = await opened.original.evaluate(observeReturnedTrigger).catch(() => 'unmeasured')
      }
      states.push(result)
      if (pending.size || errors.length) throw new Error(errors[0] ?? '量測時仍有請求未完成')
    } catch (cause) {
      throw new Error(`狀態 ${state.id} (${state.role} ${state.name}) 未量到：${cause.message}`, { cause })
    } finally {
      await sample.close()
      await context.unroute('**/*', allowAssets)
    }
  }
  await page.close()
  return { violations, geometry, review, textFit, states, unlisted, loading, links }
}

// 頁面上看得見的站內連結(同頁錨點與檔案下載不算):只用來提示還有哪些頁面沒列進 audit-pages.json,不照著開。
function sameSiteLinks() {
  const found = new Set()
  for (const link of document.querySelectorAll('a[href]')) {
    const { origin, pathname, search, hash } = new URL(link.href, location.href)
    if (origin !== location.origin || link.hasAttribute('download') || !link.checkVisibility()) continue
    if (/\.(?!html$)[^/.]+$/i.test(pathname)) continue
    if (hash.length > 1 && pathname === location.pathname && search === location.search && link.getRootNode().querySelector(`[id="${CSS.escape(hash.slice(1))}"]`)) continue
    found.add(pathname + search + (hash === '#' ? '' : hash))
  }
  return [...found]
}

export async function auditUrlWithAxe({
  url,
  app = url,
  notFound = null,
  browserType = chromium,
  axeBundlePath = axeBundle,
  // 版面連續靜止幾個影格才開始量(影格不是毫秒:慢的機器只會等久一點,不會提早取樣)。0 = 不等靜止。
  settleFrames = 10,
  // 「根節點出現內容」的等待上限(不是「已渲染」的代理 —— 成功一律由根節點真的有內容決定)。
  healthTimeoutMs = 15_000,
  // DS 開發提醒的收集器名(代號登記表給的;見檔頭「DS 開發提醒」)與開發模式建置的網址。任一個沒給 = 不收集,
  // 回傳的 devWarnings 是 null(呼叫端判儀器失效)。axe 一律量 url(正式建置)。
  devWarningCollectorKey = null,
  devWarningUrl = null,
  devWarningNotFound = null,
  // 找瀏覽器的依據(repo 根目錄 / 環境變數)只給測試注入;預設 = 載入的 Playwright 所在的 repo 與 process.env
  launchContext = {},
  // 系統裝的 Chrome / Edge 的執行檔(browserMeasurementPlan 的 systemBrowser.executablePath);null = setup 裝的鎖定版
  executablePath = null,
  // UI 幾何(loadInstalledUiGeometry 的回傳);null = 不量,回傳的 geometry 是 null(呼叫端判儀器失效)
  uiGeometry = null,
  uiGeometryViewports = UI_GEOMETRY_VIEWPORTS,
  auditStates = [],
  entryContract = null,
  // 入口頁以外要逐頁量的頁面:loadAuditPages 的項目 + { auditStates, entryContract, html, devHtml }
  auditPages = [],
} = {}) {
  let browser
  try {
    // 用 repo 共用的沙箱參數(`lib/launch-browser.mjs` 的單一住所),不要自己起一套 ——
    // 2026-09-21 夜間 harness 實測:裸 launch 在受限沙箱起不來,而全 repo 其他瀏覽器閘都能跑,
    // 差別就只在這組參數。同一份程式在不同環境給不同答案,本身就是量具問題。
    // 瀏覽器用 setup:all 裝好、與 package-lock 對版的那一份(`lib/playwright-runtime.mjs`,BL-021):雲端映像的
    // PLAYWRIGHT_BROWSERS_PATH 只有別版時不再整批 INSTRUMENT-FAIL;真的找不到時,錯誤第一行(摘要只印第一行)指名要的 revision 與安裝法。
    // 系統瀏覽器(完整版 Chrome / Edge)不帶 --single-process(auditBrowserLaunchOptions;BL-738)。剛開就自己關掉時再開一次,跟別的瀏覽器檢查一樣
    browser = capBrowserClose(await launchAgainIfClosedAtStart(() => launchProvisionedChromium(browserType, auditBrowserLaunchOptions(executablePath), launchContext)))
    const context = await browser.newContext([{ auditStates }, ...auditPages].some((item) => item.auditStates.length) ? { serviceWorkers: 'block' } : {})
    const shared = { app, axeBundlePath, settleFrames, healthTimeoutMs, uiGeometry, uiGeometryViewports }
    const entry = await measureAuditPage(context, {
      ...shared, url, label: ENTRY_PAGE_LABEL, notFound, auditStates, entryContract,
      opened: async (tab) => {
        for (const item of auditPages) {
          if (await ownElement(tab, item).count()) throw new Error(`audit-pages.json ${item.id} 的 ${item.role} ${item.name} 在入口頁就看得到，分不出有沒有換頁`)
        }
      },
    })
    const pages = []
    for (const item of auditPages) {
      try {
        pages.push({ id: item.id, ...await measureAuditPage(context, {
          ...shared, url: new URL(item.address, url).href, html: item.html ?? null, label: `頁面 ${item.id}`, notFound,
          auditStates: item.auditStates, entryContract: item.entryContract, shown: (tab) => waitForOwnElement(tab, item, healthTimeoutMs), overlay: item.role === 'dialog',
        }) })
      } catch (cause) {
        throw new Error(`頁面 ${item.id} (${item.path}) 未量到：${cause.message}`, { cause })
      }
    }
    // DS 開發提醒:每一頁(入口頁與宣告頁)另開一頁開開發模式建置(另一個 origin),收集器只掛在這一頁、在 DS 的任何程式跑之前就放;同一套「真的渲染完成」才讀。
    // 同一個 context 開第二頁、不開第二個 context:SANDBOX_ARGS 的 --single-process 下第二個 context 一開就被關(2026-12-11 本機實測)。
    // 收集器不是陣列(被頁面蓋掉)= null:沒量到,不讀成 0 則
    let devWarnings = null
    if (devWarningCollectorKey && devWarningUrl) for (const item of [null, ...auditPages]) {
      const address = item ? new URL(item.address, devWarningUrl).href : devWarningUrl
      const devPage = await openAuditTab(context, address, item?.devHtml ?? null)
      await devPage.addInitScript((key) => { globalThis[key] = [] }, devWarningCollectorKey)
      try {
        await openStory(devPage, address, {
          storybook: false,
          label: `${app}(開發模式建置${item ? `,頁面 ${item.id}` : ''})`,
          ...(item ? { beforeSettle: () => waitForOwnElement(devPage, item, healthTimeoutMs) } : {}),
          notFound: devWarningNotFound,
          requestsSettled: true,
          images: false,
          settleFrames,
          healthTimeoutMs,
        })
      } catch (error) {
        throw new ConsumerAppRenderError({ app, cause: error })
      }
      const records = await devPage.evaluate((key) => {
        const value = globalThis[key]
        return Array.isArray(value) ? value.map((record) => ({ code: record?.code, subject: record?.subject ?? null, message: record?.message })) : null
      }, devWarningCollectorKey)
      await devPage.close()
      devWarnings = records && [...(devWarnings ?? []), ...records]
      if (!records) break
    }
    return { ...entry, pages, devWarnings, browserVersion: browser.version() }
  } finally {
    await browser?.close()
  }
}

export async function runConsumerA11yAudit({
  requireBrowser = false,
  appsDir = APPS_DIR,
  logger = console,
  startServer = startStaticServer,
  auditUrl = auditUrlWithAxe,
  auditOptions = {},
  // 既有欠債清單:gate(預設)= 照清單判;record / prune = 量完寫出下一份清單(by / reason 只給 record)
  debt = { mode: 'gate' },
  debtPath = join(dirname(appsDir), A11Y_DEBT_BASELINE_PATH),
  // DS 開發提醒(見檔頭):認領檔 + 代號登記表(預設讀已安裝的 DS)
  devWarningClaimsPath = join(dirname(appsDir), DS_DEV_WARNING_CLAIMS_PATH),
  loadDevWarningRegistry = loadDsDevWarningRegistry,
  // 開發模式建置(收 DS 開發提醒;見 buildDevModeApp)
  buildDevApp = buildDevModeApp,
  now = () => new Date(),
  // 宣告受限時不硬擋(見檔頭;browserMeasurementPlan)。測試注入用;預設 = 這個 repo 提交的 governance/npm-registry.json 與 setup 裝的 Chromium
  readRegistryPolicy = readNpmRegistryPolicy,
  browserFound = provisionedBrowserFound,
  // 鎖定版找不到時找這台裝好的 Chrome / Edge(0.1.0-beta.168 系統瀏覽器);測試注入 () => null 模擬「沒有系統瀏覽器」
  systemBrowser = systemBrowserFound,
  // 找到系統瀏覽器時先開對照頁(BL-738;checkSystemBrowser):開不出來 = 這台的瀏覽器在這裡量不了,不是 app 的事
  systemBrowserCheck = checkSystemBrowser,
  // UI 幾何(見檔頭):量具、判定、對照表讀已安裝的 DS
  loadUiGeometry = loadInstalledUiGeometry,
} = {}) {
  let apps
  let skipped
  const errors = []
  const violationsByApp = {}
  const fits = new Set()
  let manualReview = false
  const devWarningsByApp = {}

  // 清單先讀:壞掉的清單不能等量完才發現,也絕不讀成「沒有欠債」
  let baseline
  try {
    baseline = loadA11yDebtBaseline(debtPath)
  } catch (error) {
    logger.error(`❌ invalid a11y debt baseline:${error.message}`)
    return 1
  }
  // 認領檔與代號登記表也先讀:認領檔寫壞、或讀不到登記表(看不到提醒)都不能讀成「沒有提醒」
  const claims = loadDsDevWarningClaims(devWarningClaimsPath)
  if (claims.errors.length > 0) {
    for (const { line, why } of claims.errors) logger.error(`❌ ${DS_DEV_WARNING_CLAIMS_PATH}:${line} ${why}`)
    return 1
  }
  let devWarningRegistry
  try {
    devWarningRegistry = await loadDevWarningRegistry()
  } catch (error) {
    logger.error(`❌ ${INSTRUMENT_FAIL_MARKER} DS dev-warning registry unreadable — DS 開發提醒看不到,不是「沒有提醒」:${error.message}`)
    return 1
  }
  let uiGeometry
  try {
    uiGeometry = await loadUiGeometry()
  } catch (error) {
    logger.error(`❌ ${INSTRUMENT_FAIL_MARKER} DS UI 幾何量具讀不到 —— 對照表(@qijenchen/design-system/tools/ui-geometry/contract.json)的每一列這次都沒量到,不是「沒有違規」:${error.message}`)
    return 1
  }

  try {
    ({ apps, skipped } = discoverBuiltApps(appsDir))
  } catch (error) {
    logger.error(`❌ invalid consumer build:${error.message}`)
    return 1
  }

  if (skipped.length > 0) {
    logger.log(`Skipped (not web apps — no index.html at the app root and no dist/index.html; nothing to audit): ${skipped.join(', ')}`)
  }

  if (apps.length === 0) {
    // 一個頁面都沒量到 ≠ 0 個違規:不印「通過」,照舊紅(M37)。全部略過時明說是哪幾個、為什麼。
    if (skipped.length > 0) {
      logger.error(`❌ No web app to audit — all ${skipped.length} app(s) under apps/ were skipped as non-web (${skipped.join(', ')}). `
        + 'Nothing was measured; this is not "0 violations"')
    } else {
      logger.error('❌ No apps/*/dist found — run `npm run build` first')
    }
    return 1
  }

  logger.log(`Apps to audit: ${apps.join(', ')}`)

  let policy
  try {
    policy = readRegistryPolicy(dirname(appsDir))
  } catch (error) {
    logger.error(`❌ invalid governance/npm-registry.json:${error.message}`)
    return 1
  }
  const provisioned = browserFound()
  const found = provisioned ? null : systemBrowser()
  let check = null
  if (found) {
    check = await systemBrowserCheck({ systemBrowser: found, startServer })
    logger.log(check?.ok === true
      ? `對照頁:這台裝好的 ${found.label} 開得出來(${check.version ?? '版本沒讀到'})`
      : `對照頁:這台裝好的 ${found.label} 開不出來 —— ${String(check?.detail ?? '對照頁沒有回結果').split('\n')[0]}`)
  }
  const plan = browserMeasurementPlan({ policy, browserFound: provisioned, systemBrowser: found, systemBrowserCheck: check ?? (found ? { ok: false, detail: '對照頁沒有回結果' } : null) })
  if (plan.mode === 'instrument-fail') {
    logger.error(`❌ ${INSTRUMENT_FAIL_MARKER} audit:a11y 的瀏覽器量測沒有可用的瀏覽器:${plan.reason}。這是儀器失效(沒量到),不是通過`)
    return 1
  }
  if (plan.mode === 'declared-unmeasured') {
    if (debt.mode === 'record' || debt.mode === 'prune') {
      logger.error(`❌ --${debt.mode} refused:瀏覽器量測這次沒量到(${plan.reason}),${A11Y_DEBT_BASELINE_PATH} was not written`)
      return 1
    }
    logger.log(`⚠️  ${DECLARED_UNMEASURED_MARKER}audit:a11y 的瀏覽器量測(axe WCAG 2 A + AA 全部規則、DS 開發提醒、DS UI 幾何:tools/ui-geometry/contract.json 的每一列),原因 ${plan.reason}。`
      + `這次只量不需瀏覽器的 ${STATIC_A11Y_RULES.join(' / ')}(建出來的 dist/index.html);${plan.hint}`)
    const staticByApp = {}
    for (const app of apps) {
      const indexPath = resolveA11yStaticFile(join(appsDir, app, 'dist'), '/index.html')
      staticByApp[app] = validateAxeViolations([...staticA11yViolations(readFileSync(indexPath, 'utf8')), ...buildNoticesViolations(join(appsDir, app))])
      logger.log(`  ${app}:${staticByApp[app].length ? staticByApp[app].map((violation) => violation.id).join(', ') : `0 violations(${STATIC_A11Y_RULES.length} static rules)`}`)
      for (const violation of staticByApp[app].filter((item) => item.id === NOTICES_RULE)) logger.log(`     · ${violation.nodes[0].failureSummary}`)
    }
    const fingerprints = createConsumerA11yFingerprints(staticByApp)
    const regressions = [...fingerprints.entries()]
      .filter(([key, count]) => count > (baseline.entries.get(key)?.nodes || 0))
      .map(([key, count]) => ({ key, recorded: baseline.entries.get(key)?.nodes || 0, now: count }))
    if (regressions.length > 0) {
      logger.error(`❌ static a11y rules found issues not covered by ${A11Y_DEBT_BASELINE_PATH}:`)
      for (const { key, recorded, now: count } of regressions) logger.error(`   - ${key.replace('|', ' › ')}:${count} node(s)${recorded ? `, ${recorded} recorded` : ', not recorded'}`)
      return 1
    }
    if (requireBrowser) {
      logger.error('DS_REQUIRE_BROWSER=1 requires a browser measurement. Only the static checks ran.')
      return 1
    }
    logger.log(`✅ ${STATIC_A11Y_RULES.length} static a11y rules pass in ${apps.length} web app(s); the browser measurement was not run (see the ${DECLARED_UNMEASURED_MARKER} line above) — not a WCAG pass`)
    return 0
  }

  const browserLabel = plan.browser === 'system'
    ? `這台裝好的 ${plan.systemBrowser.label}(Playwright channel '${plan.systemBrowser.channel}';不是鎖定版)`
    : 'setup 裝的鎖定版 Playwright Chromium'
  let browserVersionLogged = false
  for (const app of apps) {
    logger.log(`\n=== Auditing ${app} ===`)
    const distPath = join(appsDir, app, 'dist')
    let server
    let devServer
    let devOutDir
    const ownedLoopback = (candidate) => candidate && /^http:\/\/127\.0\.0\.1:\d+$/.test(candidate.origin || '') && typeof candidate.stop === 'function'
    try {
      // 一頁的互動狀態與舊版標記;入口頁讀 audit-states.json,其他頁讀 audit-pages.json 那一筆的 states
      const statePlan = (cases) => {
        const layout = cases.filter(item => item.layout)
        return { auditStates: auditTargets(cases), layout, entryContract: layout.length ? entryLayoutPlan(uiGeometry.contract, layout) : null }
      }
      const { auditStates, layout, entryContract } = statePlan(loadAuditStates(join(appsDir, app)))
      const auditPages = loadAuditPages(join(appsDir, app)).map((item) => ({ ...item, ...statePlan(item.states), html: pageFallbackHtml(distPath, item) }))
      server = await startServer({ app, distPath })
      if (!ownedLoopback(server)) throw new Error('static server did not return an owned IPv4 loopback capability')
      // DS 開發提醒只在開發模式建置裡有(見檔頭):另建一份到這次獨佔的暫存資料夾,a11y 量的 dist/ 不動
      devOutDir = mkdtempSync(join(tmpdir(), 'ds-dev-warnings-'))
      await buildDevApp({ app, appDir: join(appsDir, app), outDir: devOutDir })
      for (const item of auditPages) item.devHtml = pageFallbackHtml(devOutDir, item)
      devServer = await startServer({ app, distPath: devOutDir })
      if (!ownedLoopback(devServer)) throw new Error('static server (development-mode build) did not return an owned IPv4 loopback capability')
      const measured = await auditUrl({
        ...auditOptions,
        auditStates,
        entryContract,
        auditPages,
        url: server.origin,
        app,
        // 伺服器端的同源 404 帳本:缺檔時點名是哪個檔(瀏覽器事件可能晚到,伺服器記的不會)
        notFound: Array.isArray(server.notFound) ? server.notFound : null,
        devWarningCollectorKey: devWarningRegistry.collectorKey,
        devWarningUrl: devServer.origin,
        devWarningNotFound: Array.isArray(devServer.notFound) ? devServer.notFound : null,
        executablePath: plan.browser === 'system' ? plan.systemBrowser.executablePath : null,
        uiGeometry,
      })
      if (!isRecord(measured)) throw new Error('audit result must be { violations, devWarnings, geometry }')
      if (!browserVersionLogged) {
        logger.log(`  瀏覽器:${browserLabel}${typeof measured.browserVersion === 'string' && measured.browserVersion ? ` ${measured.browserVersion}` : '(版本沒讀到)'}`)
        browserVersionLogged = true
      }
      const reportReview = (sample, label) => {
        const review = reviewEntries(sample.review, label)
        if (!review.length) return
        manualReview = true
        const reasons = review.map(([reason, widths]) => `${reason} (${widths.join(' / ')})`)
        logger.log(`  待人工確認 ${label}：${reasons.join('、')}`)
      }
      // 其他頁與互動狀態會重測整個外框。只縮短同站、同規則、各寬度有序明細皆與入口相同的輸出。
      // 明細相同不代表同一個 DOM 節點。每一頁、每個狀態仍有自己的判定和登記。
      const repeatedGeometry = new Map()
      const violations = []
      let entryGeometry = []
      const addFindings = (findings, prefix, geometryFindings) => {
        for (const finding of findings) {
          const violation = prefix ? { ...finding, id: prefix + finding.id } : finding
          violations.push(violation)
          if (prefix && geometryFindings.includes(finding) && entryGeometry.some(entry => isDeepStrictEqual(entry, finding))) {
            repeatedGeometry.set(violation, finding.id)
          }
        }
      }
      // 入口頁(page = null)與 audit-pages.json 的每一頁同一套判定,只差欠債鍵的前綴與印出來的稱呼。
      const judgePage = (sample, { auditStates, layout }, page = null) => {
        const name = page ? `頁面 ${page.id}` : '入口頁'
        const prefix = page ? `page-${page.id}--` : ''
        const axe = measuredAxe(sample, page ? `${name} ` : name)
        if (layout.length) bindEntryLayout(sample.geometry, layout)
        const verdict = uiGeometryAxeViolations({ measurements: sample.geometry, geometry: uiGeometry })
        const textFit = uiGeometry.textFit ? textFitAxeViolations({ measurements: sample.textFit, textFit: uiGeometry.textFit }) : { violations: [], fits: [] }
        for (const id of textFit.fits) fits.add(debtKey(app, prefix + id))
        const findings = validateAxeViolations([...axe, ...verdict.violations, ...textFit.violations, ...(page ? [] : buildNoticesViolations(join(appsDir, app)))])
        if (page) {
          logger.log(`  ${name} (${page.path})：axe 與 UI 幾何已量測，${findings.length} 條違規${page.html === null ? '' : '。建置裡沒有這個檔，照主機導回 index.html 的方式開'}`)
        } else {
          logger.log(`  UI 幾何量到:${Object.entries(verdict.counts).map(([rule, perWidth]) => `${rule} ${perWidth.join(' / ')}`).join(';')}`)
          logger.log(`  ${unmeasuredPages(distPath, [{ auditStates }, ...auditPages].reduce((sum, item) => sum + item.auditStates.length, 0), auditPages)}`)
        }
        reportReview(sample, name)
        if (sample.loading?.length) {
          manualReview = true
          logger.log(`  提示 ${sample.loading.join('、')} 等候後仍有 aria-busy，未確認載入後的內容`)
        }
        if (sample.unlisted > 0) {
          logger.log(`  提示 ${page ? `${name} ` : '入口'}原視窗有 ${sample.unlisted} 個浮層觸發器未列為第一步，請確認 ${page ? 'audit-pages.json 那一頁的 states' : 'audit-states.json'} 是否涵蓋代表情境`)
        }
        addFindings(findings, prefix, verdict.violations)
        if (!page) entryGeometry = verdict.violations
        for (const [i, state] of auditStates.entries()) judgeState(sample.states?.[i], state, page ? `${name} ` : '', prefix)
      }
      const judgeState = (sample, state, owner, prefix) => {
        const label = `${owner}狀態 ${state.id}`
        if (sample?.id !== state.id) throw new Error(`沒有量到${label} 的完整寬度`)
        reportReview(sample, owner + state.id)
        const findings = measuredAxe(sample, `${label} `)
        const view = uiGeometryAxeViolations({ measurements: sample.geometry, geometry: uiGeometry })
        findings.push(...view.violations)
        if (state.via && state.via.length !== sample.via) throw new Error(`沒有量到${label} 的完整前置步驟`)
        const keys = state.returnFocus ? '焦點與 Escape' : state.role === 'toolbar'
          ? `Tab、Shift+Tab、ArrowRight${sample.arrowLeft ? '、ArrowLeft' : ''}` : ''
        if (keys) {
          if (!Array.isArray(sample.focus)) throw new Error(`沒有量到${label} 的焦點`)
          findings.push(...validateAxeViolations(sample.focus))
        }
        const focus = keys ? `、${keys}（${sample.geometry.at(-1).viewport.width}px）` : ''
        const via = state.via ? `前置 ${sample.via} 步，` : ''
        logger.log(`  ${label} (${state.role} ${state.name})：${via}axe 與 UI 幾何${focus}已量測，${findings.length} 條違規`)
        if (sample.pointer === 'covered') logger.log(`  提示 ${owner}${state.id}（${sample.geometry.at(-1).viewport.width}px）關窗還焦後，原觸發器 9 個樣點均先命中其他元素，請確認指標操作`)
        if (sample.pointer === 'unmeasured') logger.log(`  提示 ${owner}${state.id} 關窗還焦後未量到指標落點`)
        addFindings(findings, `${prefix}state-${state.id}--`, view.violations)
      }
      judgePage(measured, { auditStates, layout })
      for (const [i, page] of auditPages.entries()) {
        const sample = measured.pages?.[i]
        if (sample?.id !== page.id) throw new Error(`沒有量到頁面 ${page.id}`)
        judgePage(sample, page, page)
      }
      const listed = new Set(['/', ...auditPages.map(({ address }) => address)])
      const unlistedLinks = [...new Set([measured, ...(measured.pages ?? [])].flatMap(({ links }) => links ?? []).map(pageAddress))].filter((address) => address && !listed.has(address))
      if (unlistedLinks.length) logger.log(`  提示 量到的畫面上有 ${unlistedLinks.length} 個站內連結沒列進 audit-pages.json：${unlistedLinks.slice(0, 5).join('、')}${unlistedLinks.length > 5 ? ' 等' : ''}`)
      // devWarnings 不是陣列 = 收集器沒量到(不讀成 0 則)
      const devWarnings = validateDsDevWarningRecords(measured.devWarnings)

      violationsByApp[app] = violations
      devWarningsByApp[app] = devWarnings
      logger.log(devWarnings.length > 0 ? `  ${devWarnings.length} DS dev warning(s)` : '  0 DS dev warnings')
      if (violations.length > 0) {
        logger.log(`  ${violations.length} WCAG / UI-geometry violation rule(s):`)
        for (const violation of violations) {
          const recorded = baseline.entries.get(debtKey(app, violation.id))?.nodes || 0
          const verdict = violation.nodes.length > recorded
            ? (recorded ? `❌ more than the ${recorded} recorded` : '❌ not recorded')
            : `recorded ${recorded}`
          logger.log(`     - ${violation.id}: ${violation.description}(${violation.nodes.length} node(s); ${verdict})`)
          if (repeatedGeometry.has(violation)) {
            logger.log(`         · 明細同入口 ${repeatedGeometry.get(violation)}，仍獨立判定`)
            continue
          }
          if (violation.id === NOTICES_RULE || violation.id.startsWith(UI_GEOMETRY_RULE_PREFIX) || /^(?:page-|state-|responsive--)/.test(violation.id)) {
            for (const node of violation.nodes) {
              const target = violation.id === NOTICES_RULE || violation.id.includes(UI_GEOMETRY_RULE_PREFIX) ? '' : `${node.target.join(' › ')} `
              logger.log(`         · ${target}${node.failureSummary ?? node.html}`)
            }
          }
        }
      } else {
        logger.log('  ✅ 0 WCAG violations, 0 UI-geometry violations')
      }
    } catch (error) {
      if (error instanceof ConsumerAppRenderError) {
        logger.error(`  ❌ ${error.message}`)
      } else {
        logger.error(`  ❌ ${INSTRUMENT_FAIL_MARKER} a11y audit infrastructure error:${error.message}`)
      }
      errors.push({ app, auditError: error.message })
    } finally {
      await server?.stop()
      await devServer?.stop()
      if (devOutDir) rmSync(devOutDir, { recursive: true, force: true })
    }
  }

  logger.log('')
  const fingerprints = createConsumerA11yFingerprints(violationsByApp)
  const verdict = evaluateConsumerA11yDebt({ fingerprints, baseline, fits, unmeasured: errors.filter((item) => item.auditError).map((item) => item.app) })
  // **「儀器失效」與「產品有問題」要分開報**(2026-09-21)。
  // 原本兩者共用 errors 陣列、共用同一句「N app(s) have a11y issues」——
  // 於是瀏覽器起不來會被報成「這個 app 有無障礙問題」,指控一個不存在的問題。
  // 兩邊都照樣紅(缺證據不得放行),但**訊息必須指向正確的方向**,
  // 否則下一個人會拿著錯的線索去查錯的地方。欠債清單只蓋得到「量到了、而且登記過」的違規,蓋不到儀器失效。
  const infrastructure = errors.filter((item) => item.auditError)
  if (infrastructure.length > 0) {
    logger.error(`❌ ${INSTRUMENT_FAIL_MARKER}:${infrastructure.length} app(s) 量不到(儀器失效,不是產品有問題;沒量到不等於 0 個違規):`)
    for (const item of infrastructure) logger.error(`   - ${item.app}:${String(item.auditError).split('\n')[0]}`)
    if (verdict.notMeasured.length > 0) {
      logger.error(`   ${verdict.notMeasured.length} recorded entr${verdict.notMeasured.length === 1 ? 'y was' : 'ies were'} not measured (their app failed above) — not compared, not prunable:`)
      for (const { key, recorded } of verdict.notMeasured) logger.error(`   - ${key.replace('|', ' › ')}:${recorded} recorded, not measured`)
    }
  }
  if (debt.mode === 'record' || debt.mode === 'prune') {
    if (infrastructure.length > 0) {
      logger.error(`❌ --${debt.mode} refused:the scan is incomplete, so ${A11Y_DEBT_BASELINE_PATH} was not written`)
      return 1
    }
    const next = proposeA11yDebtBaseline({
      mode: debt.mode,
      fingerprints,
      baseline,
      fits,
      by: debt.by,
      reason: debt.reason,
      recordedAt: now().toISOString(),
      release: installedDesignSystemRelease(dirname(appsDir)),
    })
    if (!next) {
      logger.log(`✅ --${debt.mode}:nothing to ${debt.mode === 'record' ? 'record (no violation above the recorded counts)' : 'prune (every recorded count still occurs)'}; ${A11Y_DEBT_BASELINE_PATH} unchanged`)
      return 0
    }
    parseA11yDebtBaseline(next)
    writeFileSync(debtPath, `${JSON.stringify(next, null, 2)}\n`)
    logger.log(`✅ --${debt.mode} wrote ${A11Y_DEBT_BASELINE_PATH}:${next.entries.length} entr${next.entries.length === 1 ? 'y' : 'ies'}, `
      + `${next.registrations.length} registration(s). Commit it in this PR so reviewers see the diff and the reason.`)
    return 0
  }
  if (verdict.regressions.length > 0) {
    const apps = new Set(verdict.regressions.map(({ key }) => key.slice(0, key.indexOf('|'))))
    logger.error(`❌ ${apps.size} app(s) have a11y issues (WCAG or DS UI geometry) not covered by ${A11Y_DEBT_BASELINE_PATH}${baseline.present ? '' : '(no baseline file: nothing is recorded)'}:`)
    for (const { key, recorded, now: count } of verdict.regressions) {
      logger.error(`   - ${key.replace('|', ' › ')}:${count} node(s)${recorded ? `, ${recorded} recorded` : ', not recorded'}`)
    }
    logger.error('   Fix them, or — when an accepted product decision keeps them — register them in the PR with '
      + '`npm run audit:a11y -- --record --by <who> --reason <why>` (docs: governance/consumer-governance.md「Recorded a11y debt」)')
  }
  if (verdict.gone.length > 0) {
    logger.error(`❌ ${verdict.gone.length} recorded place(s) no longer cut text — remove them with \`npm run audit:a11y -- --prune\`, so that a new cut there blocks again:`)
    for (const { key } of verdict.gone) logger.error(`   - ${key.replace('|', ' › ')}`)
  }
  if (verdict.fitting.length > 0) {
    logger.log(`ℹ️ ${verdict.fitting.length} recorded place(s) fit with this machine's fonts and stay recorded (wider fonts still cut them):`)
    for (const { key } of verdict.fitting) logger.log(`   - ${key.replace('|', ' › ')}`)
  }
  const devVerdict = evaluateDsDevWarnings({ recordsByApp: devWarningsByApp, claims: claims.claims, registry: devWarningRegistry.registry })
  const devWarningsRed = reportDsDevWarnings({ verdict: devVerdict, claimErrors: [], logger })
  if (verdict.improved.length > 0) {
    // 已登記的數量減少，也可能是背景重疊讓 axe 無法判讀，或內容尚未載入。
    const action = manualReview ? '先確認待複核內容是否影響計數，再決定是否執行' : 'shrink the list with'
    logger.log(`ℹ️ ${verdict.improved.length} recorded entr${verdict.improved.length === 1 ? 'y' : 'ies'} now below the recorded count — ${action} \`npm run audit:a11y -- --prune\`:`)
    for (const { key, recorded, now: count } of verdict.improved) logger.log(`   - ${key.replace('|', ' › ')}:${recorded} recorded → ${count} now`)
  }
  if (infrastructure.length > 0 || !verdict.ok || devWarningsRed) return 1
  const skippedNote = skipped.length > 0 ? ` (skipped ${skipped.length} non-web app(s): ${skipped.join(', ')})` : ''
  const pending = '⚠️ Browser checks complete, manual review pending'
  if (fingerprints.size > 0) {
    // 有登記過的違規還在:綠,但不是「通過 WCAG」—— recordedA11yDebt 是登記的欠債,不是合規宣稱
    const remaining = [...fingerprints.values()].reduce((sum, count) => sum + count, 0)
    const summary = manualReview ? pending : `✅ No WCAG 2 A + AA violation beyond ${A11Y_DEBT_BASELINE_PATH} in ${apps.length} web app(s)`
    logger.log(`${summary}${skippedNote}; `
      + `recordedA11yDebt=${remaining} node(s) still present (recorded debt, not a compliance claim; WCAG and DS UI-geometry rules both counted)`)
    return 0
  }
  const subject = skipped.length ? `${apps.length} web app(s)` : 'apps'
  const summary = manualReview
    ? pending
    : `✅ All ${subject} pass WCAG 2 A + AA automated checks and the DS UI-geometry rules on the entry, the pages in audit-pages.json and the declared states only`
  logger.log(summary + skippedNote
    + ` (axe: initial viewport + ${UI_GEOMETRY_VIEWPORTS.map(({ width }) => width + 'px').join(' / ')})`)
  return 0
}

const USAGE = 'usage: audit-consumer-a11y.mjs [--repo <candidate>] [--record --by <who> --reason <why> | --prune | --amend <registration id> --reason <new reason>]'

/** 封閉的 CLI 文法:未知 / 重複參數、record 缺 by / reason、prune 帶 by / reason、amend 缺 reason 或帶 by 一律拒絕 */
export function parseConsumerA11yArgs(argv) {
  const parsed = { repo: null, mode: 'gate', by: null, reason: null, registration: null }
  const seen = new Set()
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index]
    if (seen.has(argument)) throw new Error(`duplicate argument:${argument}`)
    seen.add(argument)
    if (argument === '--record' || argument === '--prune') {
      if (parsed.mode !== 'gate') throw new Error('--record, --prune and --amend are mutually exclusive')
      parsed.mode = argument.slice(2)
    } else if (argument === '--amend') {
      if (parsed.mode !== 'gate') throw new Error('--record, --prune and --amend are mutually exclusive')
      const value = argv[index + 1]
      if (typeof value !== 'string' || !/^[1-9][0-9]{0,15}$/.test(value)) throw new Error('--amend needs the registration id to change (a positive integer)')
      parsed.mode = 'amend'
      parsed.registration = Number(value)
      index += 1
    } else if (argument === '--repo' || argument === '--by' || argument === '--reason') {
      const value = argv[index + 1]
      if (typeof value !== 'string' || !value.trim() || value.startsWith('--')) throw new Error(`${argument} needs a value`)
      parsed[argument.slice(2)] = value
      index += 1
    } else {
      throw new Error(`unknown argument:${argument}`)
    }
  }
  if (parsed.mode === 'record' && (!parsed.by || !parsed.reason)) throw new Error('--record needs --by <who> and --reason <why>: every growth of the list carries a reason')
  if (parsed.mode === 'amend' && (!parsed.reason || parsed.by)) throw new Error('--amend <id> needs --reason <new reason> and takes no --by (the registrant and time stay as recorded)')
  if (parsed.mode !== 'record' && parsed.mode !== 'amend' && (parsed.by || parsed.reason)) throw new Error('--by / --reason only go with --record (and --reason with --amend)')
  if (parsed.by && (parsed.by.length > 200 || /[\0\r\n]/.test(parsed.by))) throw new Error('--by must be one line of at most 200 characters')
  if (parsed.reason && parsed.reason.length > 2000) throw new Error('--reason must be at most 2000 characters')
  return parsed
}

const IS_MAIN = Boolean(process.argv[1]) && realpathSync(process.argv[1]) === realpathSync(SCRIPT_PATH)
if (IS_MAIN) {
  let args
  try {
    args = parseConsumerA11yArgs(process.argv.slice(2))
  } catch (error) {
    console.error(`${error.message}\n${USAGE}`)
    process.exit(2)
  }
  const repo = resolve(args.repo ?? process.cwd())
  process.exitCode = args.mode === 'amend'
    ? runConsumerA11yAmend({ debtPath: join(repo, A11Y_DEBT_BASELINE_PATH), id: args.registration, reason: args.reason })
    : await runConsumerA11yAudit({
      appsDir: join(repo, APPS_DIR),
      requireBrowser: process.env.DS_REQUIRE_BROWSER === '1',
      debt: { mode: args.mode, by: args.by, reason: args.reason },
    })
}
