#!/usr/bin/env node
/**
 * Visual verification for DS Devmode addon(`npm run devmode:test`)— covers:
 *   1. Position layer renders for `position: absolute` element
 *   2. Canvas redline at small distance(< 8px)— no number label, line only
 *   3. Compact red label visual width verification
 *   4. 兩者距離(pin one element, hover another)
 *   5. UI flow canvas(只供測試的小流程:取景、版面、手勢、交接、元件名稱、畫布內外的選取、等待回饋;只在靜態建置上量)
 *
 * Each case:
 *   1. Open the story itself(Storybook iframe)and prove it rendered + the target exists(shared openStory)
 *   2. Open the manager(toolbar + panel live there)and prove it rendered(openStory, document mode)
 *   3. Activate addon via toolbar button → wait until the addon reports active
 *   4. Pin the target via dispatchEvent → wait for the redline overlay + the panel payload
 *   5. Screenshot full panel + canvas into ./tmp/(relative to cwd)
 *
 * 需要一個跑著的 Storybook:預設 dev server `http://localhost:6006`(`npm run storybook`);
 * `SB_URL=<origin>`(或 `SB_PORT=<port>`)可指到任何一份 Storybook,例如靜態建置。
 *
 * `--part=1/2`、`--part=2/2`:CI 分兩格跑(ci.yml verify-browser-cursor 的 b、c)。第 2 份只有流程畫布的「畫布手勢」,其餘都在第 1 份;不寫 = 全部。
 * 為什麼這樣切(2026-12-27 本機 4 核實測):手勢跟其他十一案同時開、一條線跑到底要 411 秒,CI 那一格貼近 15 分上限;拆開後第 1 份 162 秒、第 2 份(手勢分兩半同時跑)263 秒。
 * 為什麼流程畫布一次最多三案(2026-12-28 本機 4 核實測,各一趟):十一案一起開,機器上另有 4 核在忙時只過 13/17,四案等畫布出現超過 15–21 秒,印成產品失敗;
 * 一次三案同樣的忙法 17/17。空機器上兩種都 17/17,總時間一樣(150、152 秒),最高負載 18.8 → 6.7。時限不動,案數不變。
 *
 * **2026-09-25 根因修正(M37:沒量到被讀成沒發生)**:
 *   · 舊版在**同一個 `--single-process` 瀏覽器**上每個案例 `newContext()` + `close()` —— 共用啟動參數
 *     (lib/launch-browser.mjs 檔頭)明說這樣「第一個過、第二個當場崩」:實測第 2 個案例就
 *     `browserContext.newPage: Target page, context or browser has been closed`,5 組截圖只產出 1 組。
 *     現在每個案例重開一次瀏覽器。
 *   · 舊版 `networkidle` + 固定睡 1500ms 當「已渲染」,找不到目標元素印「SKIP」後繼續,結尾不論如何 exit 0。
 *     實測 6 個案例裡 4 個指向**早已不存在的 story**(button 展示 all-variants、tag 展示 with-icon),
 *     這 4 個一直是「SKIP」—— 這支工具長期只驗了 1/6,而輸出看起來是綠的。
 *     現在:story 開不起來 / 目標元素不在 / 伺服器連不上 = 儀器失效(INSTRUMENT-FAIL),addon 沒有反應 = 產品失敗,
 *     兩者都 exit 1 並點名案例;只有全部案例都產出截圖才 exit 0。
 *     失效的 4 個案例改指向同一批元素現在所在的 story(Button 設計原則「變體 選擇」有同一組
 *     新增 / 取消 / 前往設定;Tag 設計原則「圖示」有同一種 border-transparent 的 Tag)。
 *     2026-12-11(BL-432 連結三種樣子之後):「變體選擇」的 link 那一條不再放範例,「前往設定」不在了 ——
 *     button-link-span 改量「三種連結怎麼選」按鈕組裡的按鈕型連結「匯入既有專案」,far-sibling 的遠端改成「查看更多」。
 *   · 固定睡眠一律換成等「那件事本身」:工具列按鈕變成 Disable、iframe 裡出現紅線 overlay、
 *     面板出現 Layer properties / 兩者距離。
 *   · 滑鼠點完面板分頁後停在分頁上,視窗拉高後那個位置落進預覽 iframe,真實 hover 會把釘選模式的 sibling
 *     換掉(far-sibling 截到的是別的元素)—— 現在先把滑鼠停到 manager 左上角,sibling hover 放在最後一次版面變動之後。
 */
import fs from 'fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'
import {
  closeBrowserBetweenRounds, INSTRUMENT_FAIL_MARKER,
  StoryRenderInstrumentError,
  launchBrowserOrSkip,
  openStory,
} from '../lib/launch-browser.mjs'
import { startA11yStaticServer } from '../lib/a11y-static-server.mjs'
import { runLanes } from '../lib/browser-lanes.mjs'
import { describeCjkFont, probeCjkFont } from '../lib/cjk-font-probe.mjs'

/** 儀器失效:沒量到(story / manager / 目標元素 / 伺服器),不是 addon 的問題。 */
class InstrumentStepError extends Error {}

const GESTURES = '畫布手勢'
const PART_ARG = process.argv.find((a) => a.startsWith('--part='))?.slice('--part='.length)
if (PART_ARG !== undefined && !['1/2', '2/2'].includes(PART_ARG)) {
  console.error(`✗ ${INSTRUMENT_FAIL_MARKER}:--part 只有 1/2 與 2/2,收到「${PART_ARG}」`)
  process.exit(1)
}
const inPart = (name) => !PART_ARG || (name === GESTURES) === (PART_ARG === '2/2')

// 小面板可省略「DS Devmode」標題，短內容也可以不溢出。直接量實際的面板根節點。
async function measurePanel(page) {
  const result = await page.evaluate(() => {
    const panels = [...document.querySelectorAll('.ds-devmode-root')].filter(el =>
      el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && el.clientWidth && el.clientHeight,
    )
    if (panels.length !== 1) return { ok: false, count: panels.length }
    const [panel] = panels
    const { x, y, width: w, height: h } = panel.getBoundingClientRect()
    if (!w || !h) return { ok: false, count: 0 }
    return { ok: true, rect: { x, y, w, h }, scrollHeight: panel.scrollHeight }
  })
  if (!result.ok) throw new InstrumentStepError(`DS Devmode 可量測面板應為 1 個，實得 ${result.count} 個`)
  return result
}

// 只讀產品原始碼的頂層常數。留言、字串或無法靜態判讀的算式不能充當分界。
function readMaxLine(source) {
  const file = ts.createSourceFile('overlay.ts', source, ts.ScriptTarget.Latest)
  const matches = file.statements.filter(ts.isVariableStatement)
    .filter(s => s.declarationList.flags & ts.NodeFlags.Const)
    .flatMap(s => s.declarationList.declarations)
    .filter(d => ts.isIdentifier(d.name) && d.name.text === 'MAX_LINE')
  const value = matches[0]?.initializer
  const limit = value && ts.isNumericLiteral(value) ? Number(value.text) : NaN
  if (file.parseDiagnostics.length || matches.length !== 1 || !Number.isFinite(limit) || limit <= 0) {
    throw new InstrumentStepError('無法確認 overlay.ts 的 MAX_LINE')
  }
  return limit
}

if (process.argv.includes('--selftest-panel')) {
  const { default: assert } = await import('node:assert/strict')
  assert.equal(readMaxLine('const MAX_LINE = 123'), 123)
  for (const code of ['// const MAX_LINE = 123', 'const MAX_LINE = getLimit()', 'const MAX_LINE = 0', 'const MAX_LINE = 1; const MAX_LINE = 2']) {
    assert.throws(() => readMaxLine(code), InstrumentStepError)
  }
  const browser = await launchBrowserOrSkip()
  try {
    const page = await browser.newPage()
    const panel = '<div class="ds-devmode-root" style="width:200px;height:80px;overflow:auto">Layer properties</div>'
    await page.setContent('<div class="ds-devmode-root" hidden></div>' + panel)
    assert.equal((await measurePanel(page)).scrollHeight, 80)
    await page.setContent(panel.replace('Layer properties', '<div style="height:300px"></div>'))
    assert.equal((await measurePanel(page)).scrollHeight, 300)
    for (const html of ['<div>DS Devmode</div>', panel.replace('80px', '0px'), '<div style="opacity:0">' + panel + '</div>', panel + panel]) {
      await page.setContent(html)
      await assert.rejects(measurePanel(page), InstrumentStepError)
    }
    console.log('DS Devmode 面板與分界自測通過（3 正例、8 反例）')
  } finally { await closeBrowserBetweenRounds(browser) }
  process.exit(0)
}

// 2026-09-29(待辦總帳 N33 接進 CI 時抓到):舊寫法預設 `http://localhost:6006`,本機剛好有人開著 dev server 就綠、
// CI 沒有就 ECONNREFUSED —— 綠燈是「別人剛好開著」的代理(M37)。現在:明給 SB_URL / SB_PORT 才用外部的;
// 沒給就跟其他瀏覽器閘一樣,從本次獨佔的 storybook-static 建置快照起本機靜態站(lib/a11y-static-server.mjs)。
let staticServer = null
let STATIC_DIR = null
let BASE
if (process.env.SB_URL) BASE = process.env.SB_URL.replace(/\/+$/, '')
else if (process.env.SB_PORT) BASE = `http://localhost:${process.env.SB_PORT}`
else {
  // `--static=<dir>`(與其他瀏覽器閘同名旗標)可指到別的建置目錄;預設 repo 根的 storybook-static(必須是真目錄,不接受 symlink)
  const staticArg = process.argv.find((a) => a.startsWith('--static='))
  const staticDir = path.resolve(staticArg ? staticArg.slice('--static='.length) : 'storybook-static')
  STATIC_DIR = staticDir
  staticServer = await startA11yStaticServer({ rootDirectory: staticDir, defaultFile: 'index.html' })
  BASE = staticServer.origin
}
console.log(`Storybook:${BASE}${staticServer ? '(本次自起的靜態站,來源 storybook-static)' : '(外部指定)'}`)
const OUT_DIR = 'tmp'
// 每一步「等某個東西出現」的上限 —— 只是等不到的上限,不是「已經好了」的代理;成功一律由那個東西真的出現決定。
// 流程畫布的案例同時開十幾個瀏覽器,機器忙時光是把頁面打開就要 23–30 秒(4 核同開 22 個實測),20 秒會把慢讀成沒有。
const STEP_TIMEOUT_MS = 60_000
// 流程畫布的案例最晚跑到什麼時候,從這支腳本開始算。CI 那一格 15 分鐘會整格被砍,砍掉就看不出停在哪一案;要在那之前自己停下來並指名。
// 從案例開始算不行:前面的面板案例和取景先花掉的時間會把它推過 15 分鐘。
const RUN_LIMIT_MS = 10 * 60_000
const timeLeft = () => Math.max(1, Math.round(RUN_LIMIT_MS - performance.now()))
// 開頁健康檢查自己的上限,30 秒是 scripts/lib/storybook-render-health.mjs 允許的最大值。
const HEALTH_TIMEOUT_MS = 30_000
// 工具列開關(manager.tsx 的 ToggleButton:role=switch、aria-label 固定、狀態在 aria-checked)。
// 2026-11-25 升 Storybook 10 前是 IconButton 的 title 文字(Enable / Disable …)—— 文字是狀態的代理,
// 現在直接量開關本身的狀態(M37)。
const DEVMODE_TOGGLE = 'button[role="switch"][aria-label="DS Devmode"]'
const VIEWPORT = { width: 1600, height: 1000 }

const tests = [
  {
    name: 'avatar-status-dot',
    storyId: 'design-system-components-avatar-設計原則--with-badge-overlay-rule',
    // 狀態點 2026-12-19 起是 PresenceDot 的 <svg data-presence-status>(BL-425 五種形狀),不再是 span.rounded-full —— 直接用它自己的屬性找,不靠 class 猜
    targetSelector: 'svg[data-presence-status]',
    desc: 'Avatar status dot(PresenceDot SVG)— position:absolute, tiny ~11x11(40px 頭像)',
  },
  {
    // 按鈕型連結(variant="link",有高度與內距、字包在 span.px-1 裡)。2026-12-11 起「變體選擇」只留指向「三種連結怎麼選」的說明
    //(BL-432 連結三種樣子),按鈕型連結的範例搬到那一則的按鈕組(「匯入既有專案」)—— 量的仍是 link 鈕裡那個 span 的內部距離
    name: 'button-link-span',
    storyId: 'design-system-components-button-設計原則--link-shape-rule',
    targetSelector: 'button:has-text("匯入既有專案") span.px-1',
    desc: 'Button link span — distance interior idiom(parent padding 12 扣後 = 0)',
  },
  {
    name: 'button-itself',
    storyId: 'design-system-components-button-設計原則--variant-rule',
    targetSelector: 'button:has-text("新增")',
    desc: 'Button itself — distance to story container content area',
  },
  {
    name: 'tag-with-border',
    storyId: 'design-system-components-tag-設計原則--icon-rule',
    targetSelector: 'div.inline-flex.rounded-md.border',
    desc: 'Tag — has border-transparent 1px, expects Border 1/1/1/1',
  },
  {
    name: 'far-sibling',
    storyId: 'design-system-components-button-設計原則--variant-rule',
    targetSelector: 'button:has-text("新增")',
    // Button「變體選擇」整理後，text 只留圖示按鈕。仍測同頁、同欄、超過紅線上限的目標。
    desc: '釘選新增，移到工具列的設定按鈕（遠距離）',
    siblingHover: 'button[aria-label="設定"]',
    far: true,
  },
  {
    name: 'sibling-distance',
    storyId: 'design-system-components-button-設計原則--variant-rule',
    targetSelector: 'button:has-text("新增")',
    desc: '釘選新增，移到下一列的儲存草稿（近距離，只截 canvas）',
    siblingHover: 'button:has-text("儲存草稿")',
    canvasOnly: true,
  },
]

const firstLine = (value) => String(value?.message ?? value).split('\n')[0]

/** 產品失敗:story 與目標都在,是 addon 自己沒有反應。 */
class AddonStepError extends Error {}

async function instrumentStep(label, promise) {
  try { return await promise } catch (error) { throw new InstrumentStepError(`${label}:${firstLine(error)}`) }
}
async function addonStep(label, promise) {
  try { return await promise } catch (error) { throw new AddonStepError(`${label}:${firstLine(error)}`) }
}

/** 在瀏覽器裡跑的程式、整個案例,都可能一直不回來。到時限就指名是哪一步,算沒量到。 */
async function capped(label, promise, ms = STEP_TIMEOUT_MS) {
  let timer
  const late = new Promise((_, reject) => { timer = setTimeout(() => reject(new InstrumentStepError(`${label}:等了 ${Math.round(ms / 1000)} 秒沒有回來`)), ms) })
  try { return await Promise.race([promise, late]) } finally { clearTimeout(timer) }
}

// ── 前置:伺服器與 story 索引。連不上 / 案例指向不存在的 story → 儀器失效(舊版會一路 SKIP 到 exit 0)──
let indexEntries
try {
  const response = await fetch(`${BASE}/index.json`)
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  indexEntries = (await response.json()).entries || {}
} catch (error) {
  console.error(`✗ ${INSTRUMENT_FAIL_MARKER}:連不上 Storybook(${BASE}/index.json:${firstLine(error)}${error?.cause ? ` / ${firstLine(error.cause.code ?? error.cause)}` : ''})`)
  console.error('   先 `npm run storybook`(預設 http://localhost:6006),或以 SB_URL=<origin> 指到一份跑著的 Storybook。')
  console.error('   這是儀器失效(沒量到),不是產品裁決 —— 一張截圖都沒有產出。')
  process.exit(1)
}

fs.mkdirSync(OUT_DIR, { recursive: true })

async function runCase(t) {
  if (!indexEntries[t.storyId]) {
    throw new InstrumentStepError(`story「${t.storyId}」不在 ${BASE}/index.json 裡(改名或被刪了?)—— 案例指向的東西不存在`)
  }
  const shots = []
  // `--single-process` 開不了第二個 browser context:每個案例重開一次瀏覽器(lib/launch-browser.mjs 檔頭)
  const browser = await launchBrowserOrSkip({}, { hint: 'devmode:test 需要 Chromium 才能截 DS Devmode 的圖。' })
  try {
    const page = await browser.newPage({ viewport: VIEWPORT })

    // 1. story 本身真的渲染完成、目標元素在(共用 openStory;錯誤頁 / 空畫面 / 缺檔 / 例外都會在這裡丟)
    try {
      await openStory(page, `${BASE}/iframe.html?id=${encodeURIComponent(t.storyId)}&viewMode=story`, {
        label: t.storyId,
        waitFor: t.targetSelector,
        timeoutMs: STEP_TIMEOUT_MS,
        healthTimeoutMs: HEALTH_TIMEOUT_MS,
      })
    } catch (error) {
      throw new InstrumentStepError(error instanceof StoryRenderInstrumentError ? `story「${t.storyId}」:${error.detail}` : firstLine(error))
    }

    // 2. manager(工具列與面板住在這裡):document 模式證明 manager 本身渲染出來、沒有缺檔 / 例外
    try {
      await openStory(page, `${BASE}/?path=/story/${encodeURIComponent(t.storyId)}`, {
        storybook: false,
        label: `manager(${t.storyId})`,
        waitFor: DEVMODE_TOGGLE,
        timeoutMs: STEP_TIMEOUT_MS,
        // manager bundle 比單則 story 重得多:共用預設 5s 在機器忙的時候不夠(2026-09-25 實測:與全 story 掃描並跑時
        // manager #root 5s 內仍空 → 誤判儀器失效)。上限拉到它允許的最大值,成功仍由 #root 真的有內容決定。
        healthTimeoutMs: HEALTH_TIMEOUT_MS,
      })
    } catch (error) {
      if (error instanceof StoryRenderInstrumentError && error.kind === 'wait-for-timeout') {
        throw new AddonStepError(`manager 渲染完成,但工具列沒有 DS Devmode 按鈕(addon 沒有註冊?)`)
      }
      throw new InstrumentStepError(error instanceof StoryRenderInstrumentError ? `manager:${error.detail}` : firstLine(error))
    }
    const iframe = page.frameLocator('#storybook-preview-iframe')
    const target = iframe.locator(t.targetSelector).first()
    await instrumentStep(`manager 的預覽 iframe 裡等不到目標 ${t.targetSelector}`, target.waitFor({ state: 'attached', timeout: STEP_TIMEOUT_MS }))

    // 3. 啟用 addon:等 addon 自己回報「已啟用」(preview 收到 TOGGLE 後回播,開關的 aria-checked 變 true)
    await page.locator(DEVMODE_TOGGLE).first().click()
    await addonStep('按下工具列後 DS Devmode 沒有啟用(開關沒有變成 aria-checked=true)',
      page.locator(`${DEVMODE_TOGGLE}[aria-checked="true"]`).first().waitFor({ state: 'visible', timeout: STEP_TIMEOUT_MS }))

    const measure = await target.evaluate((el) => {
      const r = el.getBoundingClientRect()
      const cs = getComputedStyle(el)
      const parent = el.parentElement
      const pr = parent?.getBoundingClientRect()
      return {
        rect: { w: r.width, h: r.height, x: r.left, y: r.top },
        position: cs.position,
        parentRect: pr ? { w: pr.width, h: pr.height } : null,
        distanceLeft: pr ? r.left - pr.left : null,
        distanceRight: pr ? pr.right - r.right : null,
        distanceTop: pr ? r.top - pr.top : null,
        distanceBottom: pr ? pr.bottom - r.bottom : null,
      }
    })
    console.log(`  Element:`, JSON.stringify(measure))

    // 4. 釘選:等 iframe 裡真的畫出紅線 overlay
    await target.evaluate((el) => el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })))
    await addonStep('釘選後預覽裡沒有畫出紅線 overlay(#__ds_devmode_overlay__)',
      iframe.locator('#__ds_devmode_overlay__ > *').first().waitFor({ state: 'attached', timeout: STEP_TIMEOUT_MS }))

    // 面板:點 DS Devmode 分頁,等面板收到釘選資料
    // 分頁量 role=tab 本身:8.6 是 <button role="tab">,10.x 的 react-aria Tabs 是 <div role="tab">(2026-11-25 升級;標籤名是代理,M37)
    const tab = page.locator('[role="tab"]:has-text("DS Devmode")').first()
    await addonStep('面板列沒有 DS Devmode 分頁', tab.waitFor({ state: 'visible', timeout: STEP_TIMEOUT_MS }))
    await tab.click()
    await addonStep('DS Devmode 面板沒有收到釘選資料(沒有 Layer properties)',
      page.getByText('Layer properties', { exact: true }).first().waitFor({ state: 'visible', timeout: STEP_TIMEOUT_MS }))
    // 滑鼠停到 manager 左上角(任何視窗高度都在預覽 iframe 之外)。不停開的話它留在分頁上,
    // 下面把視窗拉高後分頁的位置會落進預覽 iframe → 真實的 mouseover 把釘選模式的 sibling 換成滑鼠底下那個元素
    //(2026-09-25 實測:far-sibling 截圖裡量的是「pressed prop」說明文字,不是當時的遠端「前往設定」)。
    await page.mouse.move(1, 1)

    // sibling 測距:hover 另一個元素,等面板出現 兩者距離。放在最後一個版面變動(拉高視窗)之後、截圖之前
    let siblingBottom = null
    const hoverSibling = async () => {
      if (!t.siblingHover) return
      const sibling = iframe.locator(t.siblingHover).first()
      await instrumentStep(`預覽 iframe 裡等不到 sibling ${t.siblingHover}`, sibling.waitFor({ state: 'attached', timeout: STEP_TIMEOUT_MS }))
      // 量最後一次排版的實際邊距，避免換標籤或挪位置後，兩案只剩同一側。見 ds-devmode/utils/overlay.ts 的 MAX_LINE。
      const [a, b] = await Promise.all([target.boundingBox(), sibling.boundingBox()])
      if (!a || !b || a.x + a.width <= b.x || b.x + b.width <= a.x) throw new InstrumentStepError('兩個可見按鈕必須同欄')
      siblingBottom = b.y + b.height
      const gap = b.y - (a.y + a.height)
      const overlay = new URL('../../packages/storybook-config/addons/ds-devmode/utils/overlay.ts', import.meta.url)
      const limit = readMaxLine(await instrumentStep('無法讀取 overlay.ts', fs.promises.readFile(overlay, 'utf8')))
      console.log(`  Sibling gap: ${gap}px (MAX_LINE ${limit}px)`)
      if (gap < 1 || (gap > limit) !== Boolean(t.far)) throw new InstrumentStepError(`按鈕邊距 ${gap}px 不符${t.far ? '遠' : '近'}距離案例`)
      await sibling.evaluate((el) => el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, cancelable: true })))
      const distance = page.getByText('兩者距離', { exact: true }).first()
      await addonStep('hover sibling 後面板沒有出現 兩者距離', distance.waitFor({ state: 'visible', timeout: STEP_TIMEOUT_MS }))
      console.log(`  Sibling: ${(await distance.locator('..').textContent())?.replace(/\s+/g, ' ').trim()}`)
    }

    const canvasShot = async (name, height) => {
      const iframeRect = await page.locator('#storybook-preview-iframe').boundingBox()
      if (!iframeRect) throw new InstrumentStepError('量不到預覽 iframe 的位置,canvas 截圖沒有產出')
      // 保留原裁切範圍，若第二個按鈕較低，納入整顆按鈕和外框。
      if (siblingBottom !== null) height = Math.max(height, Math.ceil(siblingBottom - iframeRect.y) + 4)
      const path = `${OUT_DIR}/visual-${name}-canvas.png`
      await page.screenshot({
        path,
        clip: { x: iframeRect.x, y: iframeRect.y, width: Math.min(iframeRect.width, 800), height: Math.min(iframeRect.height, height) },
      })
      shots.push(path)
      console.log(`  Canvas: ${path}`)
    }

    if (t.canvasOnly) {
      await hoverSibling()
      await canvasShot(t.name, 200)
      return shots
    }

    const panelScrollResult = await measurePanel(page)
    console.log(`  Panel scroll info: ${JSON.stringify(panelScrollResult)}`)

    // 視窗拉高截完整面板:等兩個影格讓版面跟上新視窗(影格不是毫秒,慢的機器只會等久一點)
    await page.setViewportSize({ width: VIEWPORT.width, height: 1500 })
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    await hoverSibling()

    const fullPath = `${OUT_DIR}/visual-${t.name}-full.png`
    await page.screenshot({ path: fullPath, fullPage: false })
    shots.push(fullPath)

    await canvasShot(t.name, 400)

    const anatomyRect = await page.evaluate(() => {
      const heads = Array.from(document.querySelectorAll('div')).filter(d => d.textContent?.startsWith('Layer properties'))
      if (heads.length === 0) return null
      const head = heads[heads.length - 1]
      const next = head.nextElementSibling
      if (!next) return null
      const r = next.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) return null
      return { x: Math.max(0, r.left - 10), y: Math.max(0, head.getBoundingClientRect().top - 5), w: Math.min(r.width + 20, 1400), h: Math.min(r.height + 50, 350) }
    })
    // 面板已證明收到資料(Layer properties 可見),量不到它的區塊 = 面板沒有畫出 anatomy → addon 的問題,不是略過
    if (!anatomyRect) throw new AddonStepError('面板有 Layer properties 標題,但 anatomy 區塊量不到(寬或高為 0)—— 面板截圖沒有產出')
    const anatomyPath = `${OUT_DIR}/visual-${t.name}-panel.png`
    await page.screenshot({ path: anatomyPath, clip: { x: anatomyRect.x, y: anatomyRect.y, width: anatomyRect.w, height: anatomyRect.h } })
    shots.push(anatomyPath)
    console.log(`  Panel: ${anatomyPath}`)
    return shots
  } finally {
    await closeBrowserBetweenRounds(browser)
  }
}

// ── 流程畫布 ──────────────────────────────────────────────────────────────────────
// 用一則只供測試的小流程走完「取景 → 畫布 → 手勢 → 交接」，再量元件名稱與等待時的回饋。
// 取景寫在建置的暫存副本，不改動共用的 storybook-static。
const FLOW_STORY = 'design-system-internal-uiflow-展示--manage-orders'
const PLAIN_FLOW_STORY = 'design-system-internal-uiflow-展示--view-orders'
const TASK_FLOW_STORIES = ['design-system-internal-uiflow-展示--two-tasks', 'design-system-internal-uiflow-展示--four-tasks']
const DOTS_STORY = 'design-system-components-carousel-展示--product-image-gallery'
const CHECKBOX_STORY = 'design-system-components-datatable-展示--boolean-control'
const BOARD_STORY = 'design-system-components-appshell-展示--board-view-by-status'
const COVERED_FLOW_STORY = 'design-system-internal-uiflow-展示--covered-cards'
const FLOW_TOOLS = path.resolve('packages/storybook-config/ui-flow-tools')

function runTool(label, args) {
  return new Promise((resolve, reject) => {
    // 比案例的時限早 5 秒停,才來得及收掉它的瀏覽器、印出它做到哪;同時到的話,這支腳本先結束,它會留在機器上繼續跑
    const child = spawn(process.execPath, args, { stdio: ['ignore', 'pipe', 'pipe'], timeout: Math.max(1, timeLeft() - 5_000) })
    let text = ''
    child.stdout.on('data', (data) => (text += data))
    child.stderr.on('data', (data) => (text += data))
    child.on('error', reject)
    child.on('exit', (code, signal) => {
      if (code === 0) return resolve(text)
      // 工具用 2 表示情境沒有擺成(儀器失效);到時限被停掉、被系統收掉,也都是沒量到。其他都是產品失敗。
      // 到時限要看 child.killed:瀏覽器先被收掉,它剩下的項目會全部失敗,用 1 結束,看起來像產品壞。
      const stopped = child.killed ? '到時限被停掉' : signal && `被外面收掉(${signal})`
      const Failure = code === 2 || stopped ? InstrumentStepError : AddonStepError
      reject(new Failure(`${label} ${stopped || `exit ${code}`}\n${text.trim().slice(-1500)}`))
    })
  })
}

async function runFlowCases() {
  for (const story of [FLOW_STORY, PLAIN_FLOW_STORY, ...TASK_FLOW_STORIES, BOARD_STORY, DOTS_STORY, CHECKBOX_STORY, COVERED_FLOW_STORY]) if (!indexEntries[story]) throw new InstrumentStepError(`story「${story}」不在索引裡`)
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ds-ui-flow-'))
  let server
  try {
    fs.cpSync(staticServer.snapshot?.dir ?? STATIC_DIR, root, { recursive: true })
    process.env.UI_FLOW_CACHE = path.join(root, '.cache')
    console.log((await runTool('流程取景', [path.join(FLOW_TOOLS, 'sync.mjs'), root, '--write'])).trim().split('\n').at(-1))
    server = await startA11yStaticServer({ rootDirectory: root, defaultFile: 'index.html', snapshot: false })
    const flow = (story) => [`${server.origin}/iframe.html?id=${encodeURIComponent(story)}`, path.join(root, 'ui-flow', story, 'graph.json')]
    const [url, graph] = flow(FLOW_STORY)
    const cases = [
      ['畫布版面', () => runTool('check-canvas', [path.join(FLOW_TOOLS, 'check-canvas.mjs'), url, graph])],
      ['沒有備註的畫布', () => runTool('check-canvas', [path.join(FLOW_TOOLS, 'check-canvas.mjs'), ...flow(PLAIN_FLOW_STORY)])],
      ['兩條與四條任務各一列', async () => {
        for (const story of TASK_FLOW_STORIES) await runTool('check-canvas --rows', [path.join(FLOW_TOOLS, 'check-canvas.mjs'), ...flow(story), '--rows'])
      }],
      ['備註指錯元素時中止', checkNoteTargets],
      ['畫布文字的對比', () => checkContrast(server.origin)],
      ['面板一開始收著，打開在右側', () => checkPanelStart(server.origin)],
      // 兩半同時跑,都跑完才算;一半紅了也等另一半,兩邊的原因都印
      [GESTURES, async () => {
        const halves = await Promise.allSettled([1, 2].map((half) => runTool(`check-gestures 第 ${half} 半`, [path.join(FLOW_TOOLS, 'check-gestures.mjs'), url, graph, `--half=${half}`])))
        const red = halves.filter(({ reason }) => reason).map(({ reason }) => reason)
        if (red.length) throw new (red.every((r) => r instanceof InstrumentStepError) ? InstrumentStepError : AddonStepError)(red.map((r) => r.message).join('\n'))
      }],
      ['取景與原型交接', () => runTool('check-handoff', [path.join(FLOW_TOOLS, 'check-handoff.mjs'), url, graph])],
      ['面板的元件名稱', () => withFlow(server.origin, checkComponentNames)],
      ['畫布內外只有一個選取', () => withFlow(server.origin, checkOneSelection)],
      ['真實範例的元件名稱', () => checkOwnership(server.origin)],
      ['整張可點的卡片，裡面的元素仍選得到', () => checkCoveredCard(server.origin)],
      ['不是圖示的 svg 不叫圖示', () => checkDrawings(server.origin)],
      ['等待時的回饋', () => checkWaiting(server.origin)],
      ['名稱晚到時版面不動、標題區對齊', () => checkLateNames(server.origin)],
    ].filter(([name]) => inPart(name))
    // 每一案跑完就印,不等全部:有一案不回來時,看得出是哪一案。
    // 一次最多三案(為什麼:檔頭)
    return await runLanes({ items: cases, lanes: 3, openLane: async () => null, closeLane: async () => {}, run: async ([name, run]) => {
      const t = { name, storyId: FLOW_STORY }, started = Date.now()
      try {
        await capped(`「${name}」沒有跑完`, run(), timeLeft())
        console.log(`  ✓ ${name}(${Math.round((Date.now() - started) / 1000)} 秒)`)
        return { t, ok: true, shots: [] }
      } catch (reason) {
        console.error(`  ✗ ${name}:${reason?.message ?? reason}`)
        return { t, ok: false, kind: reason instanceof InstrumentStepError ? 'instrument' : 'addon', reason: firstLine(reason) }
      }
    } })
  } finally {
    await server?.stop()
    fs.rmSync(root, { recursive: true, force: true })
  }
}

/** 改版後找不到備註的元素，取景要中止，不能留下指錯位置的備註。用真的版面逐一量，正確的寫法也要量得到。 */
async function checkNoteTargets() {
  const { checkNoteSpecs, measureNotes } = await import(pathToFileURL(path.join(FLOW_TOOLS, 'shots.mjs')).href)
  const save = { role: 'button', name: '儲存' }
  const cases = [
    ['唯一的按鈕', '<button>儲存</button>', save, null],
    ['同名但指定範圍', '<button>儲存</button><section aria-label="訂單"><button>儲存</button></section>', { ...save, scope: { role: 'region', name: '訂單' } }, null],
    ['找不到', '<button>送出</button>', save, /找到 0 個/],
    ['文字找不到', '<p>A-1025</p>', { visibleText: 'A-1026' }, /找到 0 個/],
    ['有兩個', '<button>儲存</button><button>儲存</button>', save, /找到 2 個/],
    ['被遮住', '<button>儲存</button><div style="position:fixed;inset:0;background:white"></div>', save, /中心被遮擋/],
    ['在畫面外', '<button style="position:absolute;top:2000px">儲存</button>', save, /超出畫面/],
  ]
  const browser = await launchBrowserOrSkip({}, { hint: 'devmode:test 需要 Chromium 才能檢查備註的位置。' })
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    const wrong = []
    const outcome = (run) => run().then(() => null, (error) => error.message)
    const judge = (name, message, expected) => {
      if (expected ? !expected.test(message ?? '') : message) wrong.push(`${name}:應${expected ? `中止並說明 ${expected.source}` : '量得到'}，實得 ${message ?? '通過'}`)
    }
    for (const [name, html, target, expected] of cases) {
      await page.setContent(html)
      judge(name, await outcome(() => measureNotes(page, [{ target, text: '說明' }])), expected)
    }
    await page.setContent('<button>儲存</button>')
    const boxes = await measureNotes(page, [{ target: save, text: '說明' }])
    const spec = (rect) => ({ nodes: [{ spec: { rect } }] })
    judge('規格有這個元素', await outcome(async () => checkNoteSpecs(boxes, spec(boxes[0]))), null)
    judge('規格沒有這個元素', await outcome(async () => checkNoteSpecs(boxes, spec({ ...boxes[0], width: boxes[0].width - 4 }))), /沒有可檢閱的規格/)
    if (wrong.length) throw new AddonStepError(wrong.join('；'))
  } finally {
    await closeBrowserBetweenRounds(browser)
  }
}

/** 工具列、流程標籤與備註在淺色與深色都要讀得清楚。整站的無障礙掃描只看淺色。 */
async function checkContrast(origin) {
  const { default: AxeBuilder } = await import('@axe-core/playwright')
  const wrong = []
  // 測試用的 Chromium 以單一程序執行，開第二個 context 會當掉，所以每個主題各開一個瀏覽器。
  await Promise.all(['light', 'dark'].map(async (theme) => {
    const browser = await launchBrowserOrSkip({}, { hint: 'devmode:test 需要 Chromium 才能檢查畫布的對比。' })
    try {
      const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage()
      await openStory(page, `${origin}/iframe.html?id=${encodeURIComponent(FLOW_STORY)}&viewMode=story&globals=theme:${theme}`, { label: FLOW_STORY, waitFor: '.uf-notes[aria-pressed="true"]', timeoutMs: STEP_TIMEOUT_MS, healthTimeoutMs: HEALTH_TIMEOUT_MS })
      const shown = await page.evaluate(() => document.documentElement.dataset.theme)
      if (shown !== theme) throw new InstrumentStepError(`主題沒有切到 ${theme}，實得 ${shown}`)
      const zoom = page.getByRole('button', { name: '放大', exact: true })
      // 「返回線」平常沒按下，按下的樣子也要讀得清楚。
      await page.getByRole('button', { name: '返回線', exact: true }).click()
      for (const step of ['總覽', '放大']) {
        // 放大到備註的文字展開，連結與內文才量得到。
        if (step === '放大') {
          for (let i = 0; i < 20 && !(await page.locator('.uf-world[data-notes="text"]').count()); i++) await zoom.click()
          await addonStep('放大後備註的文字沒有展開', page.locator('.uf-card a').first().waitFor({ timeout: STEP_TIMEOUT_MS }))
        }
        await page.waitForFunction(() => !document.querySelector('.uf-scroll').dataset.animating)
        // 畫布沒有跨網站的內嵌頁，直接在這一頁量，不另開空白頁彙整。
        const { violations, passes } = await new AxeBuilder({ page }).include('.uf-app').withRules(['color-contrast']).setLegacyMode().analyze()
        const failed = violations.flatMap((rule) => rule.nodes).map((node) => `${node.html.slice(0, 70)} ${node.any[0].data.contrastRatio}`)
        const measured = passes.flatMap((rule) => rule.nodes).length
        if (!measured && !failed.length) throw new InstrumentStepError(`${theme} ${step} 沒有量到任何文字`)
        wrong.push(...failed.map((text) => `${theme} ${step} ${text}`))
      }
    } finally {
      await closeBrowserBetweenRounds(browser)
    }
  }))
  if (wrong.length) throw new AddonStepError(`對比不足:${wrong.join('；')}`)
}

/** 面板一開始收著，範例用整個寬高，換範例也不會自己打開。不管怎麼打開都在右側，換範例仍開著。移到下方的人照他放的。 */
async function checkPanelStart(origin) {
  const browser = await launchBrowserOrSkip({}, { hint: 'devmode:test 需要 Chromium 才能檢查面板一開始的樣子。' })
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    const button = (name) => page.getByRole('button', { name, exact: true })
    const [show, hide, toRight, toBottom] = ['Show addon panel', 'Hide addon panel', 'Move addon panel to right', 'Move addon panel to bottom'].map(button)
    const steps = page.frameLocator('#storybook-preview-iframe').locator('[data-step] img')
    const seen = (what, target) => addonStep(what, target.waitFor({ timeout: STEP_TIMEOUT_MS }))
    const open = async (story) => {
      await page.goto(`${origin}/?path=/story/${encodeURIComponent(story)}`)
      await instrumentStep('找不到開或收面板的按鈕', show.or(hide).first().waitFor({ timeout: STEP_TIMEOUT_MS }))
    }
    // 點目錄換到同一個元件的另一則，再換回來。
    const others = [NAMED_STORY.replace(/--.*/, '--disabled'), NAMED_STORY]
    for (const story of others) if (!indexEntries[story]) throw new InstrumentStepError(`story「${story}」不在索引裡`)
    const nextStory = async () => {
      const [story] = others
      others.reverse()
      await instrumentStep(`目錄裡點不到「${story}」`, page.locator(`#storybook-explorer-tree a[href*="${story}"], #storybook-explorer-tree [data-item-id="${story}"] a`).first().click({ timeout: STEP_TIMEOUT_MS }))
      await instrumentStep(`沒有換到「${story}」`, page.waitForURL((url) => url.searchParams.get('path') === `/story/${story}`, { timeout: STEP_TIMEOUT_MS }))
      await instrumentStep('換範例後找不到開或收面板的按鈕', show.or(hide).first().waitFor({ timeout: STEP_TIMEOUT_MS }))
    }
    await open(FLOW_STORY)
    if (await hide.isVisible()) throw new AddonStepError('第一次打開時面板應該收著')
    await instrumentStep('畫布沒有出現', steps.nth(1).waitFor({ timeout: STEP_TIMEOUT_MS }))
    const [first, second] = [await steps.nth(0).boundingBox(), await steps.nth(1).boundingBox()]
    if (second.x < first.x + first.width) throw new AddonStepError('面板收著時，1440 寬的流程畫布應該橫排')
    // 流程畫布那一則不在目錄裡，沒有下一則。換範例從一般範例開始。
    await open(NAMED_STORY)
    await nextStory()
    if (await hide.isVisible()) throw new AddonStepError('換範例時面板自己打開了')
    const inspect = page.locator(DEVMODE_TOGGLE).first()
    const example = page.frameLocator('#storybook-preview-iframe').locator('#storybook-root button').first()
    for (const [name, story, press] of [
      ['「Show addon panel」', NAMED_STORY, () => show.click()],
      ['Alt+A', NAMED_STORY, () => page.locator('body').press('Alt+a')],
      ['開啟 Dev Mode', NAMED_STORY, () => inspect.click()],
      ['Dev Mode 開著、面板收著時點範例裡的元素', NAMED_STORY, async () => {
        await inspect.click()
        await hide.click()
        await seen('面板關不起來', show)
        await example.click()
      }],
      ['點流程畫布上的畫面', FLOW_STORY, async () => {
        await instrumentStep('畫布沒有出現', steps.nth(1).waitFor({ timeout: STEP_TIMEOUT_MS }))
        await steps.nth(1).click()
      }],
    ]) {
      // 每一種都從沒開過面板的分頁開始。第二次打開時分頁列已經捲過，量不到第一次的樣子。
      await page.evaluate(() => sessionStorage.clear())
      await open(story)
      if (story === NAMED_STORY) await instrumentStep('範例沒有出現', example.waitFor({ timeout: STEP_TIMEOUT_MS }))
      await press()
      await seen(`${name}，面板沒有在右側打開`, toBottom)
      const { width } = await page.locator('#storybook-panel-root').boundingBox()
      if (Math.abs(width - 400) > 2) throw new AddonStepError(`${name}，打開的面板應該寬 400 px，實得 ${width}`)
      if (await inspect.getAttribute('aria-checked') === 'true') {
        // 分頁列放不下時，兩端的箭頭晚一點才出現，又擠掉一截，分頁再自己捲回來。中間那一下本來就會被切到，
        // 所以等到箭頭在、位置停住、整個露出來；一直沒露出來才算沒過（2026-12-26 run 51872726511：慢機器量到中間那一下）。
        const settled = await page.waitForFunction(() => {
          const el = [...document.querySelectorAll('[role="tab"]')].find((one) => one.textContent.trim() === 'DS Devmode')
          if (!el) return false
          const list = el.closest('[role="tablist"]'), room = list.parentElement
          const { x, y, width, height } = el.getBoundingClientRect(), spot = [x, y, width].join()
          const still = window.tabState?.spot === spot
          // 內縮 2 px 取樣:字寬有小數，分頁右緣比看得到的右緣多不到 1 px 是正常的（實量 0.4），緊貼邊緣取樣會把它當成被切掉。切掉 3 px 以上照樣量得到。
          const cut = [2, width / 2, width - 2].filter((at) => !el.contains(document.elementFromPoint(x + at, y + height / 2))).length
          const arrows = list.scrollWidth <= room.clientWidth || !!room.parentElement.querySelector('[aria-label^="Scroll "]')
          window.tabState = { spot, selected: el.ariaSelected === 'true', cut, arrows }
          return still && arrows && window.tabState.selected && !cut
        }, null, { polling: 500, timeout: STEP_TIMEOUT_MS }).then(() => true, () => false)
        if (!settled) {
          const tab = await page.evaluate(() => window.tabState)
          // 工具列與面板都開了、分頁卻不在 = addon 沒有反應，不是沒量到
          if (!tab) throw new AddonStepError(`${name}，找不到 DS Devmode 分頁`)
          if (!tab.arrows) throw new InstrumentStepError(`${name}，分頁列放不下，兩端的箭頭卻一直沒有出現`)
          throw new AddonStepError(`${name}，DS Devmode 分頁${!tab.selected ? '沒有被選中' : tab.cut ? '沒有整個露出來' : '的位置一直停不下來'}`)
        }
      }
      if (story !== NAMED_STORY) continue
      await nextStory()
      if (!await hide.isVisible()) throw new AddonStepError(`${name}打開後，換範例時面板自己關了`)
      others.sort((a) => (a === NAMED_STORY ? 1 : -1))
    }
    // 側欄和面板都關著時，Storybook 當成全螢幕。點元素只該打開面板，讀者關掉的側欄不能跟著回來。
    const tree = page.locator('#storybook-explorer-tree')
    for (const [name, key] of [['關掉側欄', 'Alt+s'], ['進全螢幕', 'Alt+f']]) {
      await page.evaluate(() => sessionStorage.clear())
      await open(NAMED_STORY)
      await instrumentStep('範例沒有出現', example.waitFor({ timeout: STEP_TIMEOUT_MS }))
      await inspect.click()
      await hide.click()
      await seen('面板關不起來', show)
      await page.locator('body').press(key)
      await instrumentStep(`${name}之後側欄還在`, tree.waitFor({ state: 'hidden', timeout: STEP_TIMEOUT_MS }))
      await example.click()
      await seen(`${name}再點元素，面板沒有打開`, page.locator('#storybook-panel-root'))
      await page.waitForTimeout(500) // 固定等待:要證明側欄沒有自己回來,沒有畫面可等,留時間讓它真的會回來時看得到
      if (await tree.isVisible()) throw new AddonStepError(`${name}再點元素，側欄自己打開了`)
    }
    // Dev Mode 會攔下畫布裡的按下。檢視模式選單開著時，點空白處也要收。
    await page.evaluate(() => sessionStorage.clear())
    await open(NAMED_STORY)
    await instrumentStep('範例沒有出現', example.waitFor({ timeout: STEP_TIMEOUT_MS }))
    await inspect.click()
    const opened = page.locator('.mode-menu[open]')
    await instrumentStep('檢視模式選單打不開', page.locator('.mode-menu > summary').click({ timeout: STEP_TIMEOUT_MS }).then(() => opened.waitFor({ timeout: STEP_TIMEOUT_MS })))
    const preview = await page.locator('#storybook-preview-iframe').boundingBox()
    await page.mouse.click(preview.x + preview.width - 40, preview.y + preview.height - 40)
    await addonStep('檢視模式選單開著，點畫布空白處沒有收', opened.waitFor({ state: 'hidden', timeout: STEP_TIMEOUT_MS }))
    await page.evaluate(() => sessionStorage.clear())
    await open(NAMED_STORY)
    await show.click()
    await toBottom.click()
    await seen('面板移不到下方', toRight)
    // 另開分頁:Storybook 只留下永久記住的設定。
    await page.evaluate(() => sessionStorage.clear())
    await open(NAMED_STORY)
    if (await show.isVisible()) await show.click()
    await seen('讀者移到下方的面板，下次沒有留在下方', toRight)
  } finally {
    await closeBrowserBetweenRounds(browser)
  }
}

async function withFlow(origin, run, prepare) {
  const browser = await launchBrowserOrSkip({}, { hint: 'devmode:test 需要 Chromium 才能檢查流程畫布。' })
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
    await prepare?.(page)
    await page.goto(`${origin}/?path=/story/${encodeURIComponent(FLOW_STORY)}`)
    const canvas = page.frameLocator('#storybook-preview-iframe')
    // 畫布還沒打開 = 沒量到,不能算成畫布沒有反應。
    await instrumentStep('流程畫布沒有打開', canvas.locator('.uf-world').waitFor({ timeout: STEP_TIMEOUT_MS }))
    return await run(page, canvas)
  } finally {
    await closeBrowserBetweenRounds(browser)
  }
}

/** 名稱取自公開匯出。正式建置壓縮過，產品包裝過的按鈕仍要認得出來，原生標籤不能誤標。 */
async function checkComponentNames(page, canvas) {
  const screens = canvas.locator('[data-step] img')
  await screens.first().waitFor()
  await page.waitForFunction(() => !!document.querySelector('#storybook-preview-iframe').contentDocument.querySelector('.uf-dot, .uf-transition'))
  const pick = async (step, box) => {
    const image = canvas.locator(`[data-step="${step}"] img`).first()
    const { x, y, width, height } = await image.boundingBox()
    await page.mouse.click(x + (width * (box.x + box.width / 2)) / 1440, y + (height * (box.y + box.height / 2)) / 900)
  }
  const spec = async (step) => {
    const file = await page.evaluate(async ([story, id]) => {
      const response = await fetch(`./ui-flow/${story}/${id}.spec.bin`)
      return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json()
    }, [FLOW_STORY, step])
    return file.nodes.map((node) => node.spec)
  }
  const nodes = await spec('list')
  const buttons = nodes.filter((node) => node.tag === 'button')
  const wrong = buttons.filter((node) => node.component !== 'Button')
  if (buttons.length < 3 || wrong.length) throw new AddonStepError(`按鈕應標為 Button，實得 ${JSON.stringify(buttons.map((node) => node.component))}`)
  const plain = nodes.filter((node) => ['main', 'ul', 'li', 'h1'].includes(node.tag) && (node.component || node.within))
  if (plain.length) throw new AddonStepError(`產品自己的標籤誤標為 ${plain.map((node) => `${node.tag}=${node.component ?? node.within}`).join('、')}`)
  const inner = nodes.find((node) => node.tag === 'svg' && node.within === 'Button')
  if (!inner) throw new AddonStepError('按鈕裡的圖示沒有標出所屬的 Button')
  const field = (await spec('form')).find((node) => node.tag === 'input')
  if (field?.within !== 'Input' || field.component) throw new AddonStepError(`輸入框的內層應標為位於 Input 內，實得 ${JSON.stringify([field?.component, field?.within])}`)
  // 點一下只有選取框與面板會變。畫面和連線要是跟著整批重算，慢電腦就要多等。
  // 面板收著時，第一次點選會打開它，畫布變窄、整批重排是應該的。先打開，量的才是點選本身。
  await page.getByRole('button', { name: 'Show addon panel', exact: true }).click()
  await addonStep('面板沒有打開', page.getByRole('button', { name: 'Hide addon panel', exact: true }).waitFor({ timeout: STEP_TIMEOUT_MS }))
  await page.waitForFunction(() => {
    const { width } = document.querySelector('#storybook-preview-iframe').getBoundingClientRect()
    const steady = window.paneWidth === width
    window.paneWidth = width
    return steady
  }, null, { polling: 300 })
  const redrawn = (keep) => screens.evaluateAll((images, keep) => {
    const props = images.map((image) => image[Object.keys(image).find((key) => key.startsWith('__reactProps$'))])
    if (keep) window.beforePick = props
    return props.length ? props.filter((value, i) => !value || value !== window.beforePick[i]).length : NaN
  }, keep)
  await instrumentStep('讀不到畫布圖片的 React 屬性', redrawn(true).then((missing) => { if (missing !== 0) throw Error(`${missing} 張`) }))
  await pick('list', buttons[0].rect)
  const label = page.locator('.ds-devmode-root .layers > .fact:not(.parts) [data-ds-component]')
  await addonStep('面板沒有顯示元件名稱', label.first().waitFor({ timeout: STEP_TIMEOUT_MS }))
  const shown = await label.first().getAttribute('data-ds-component')
  if (shown !== 'Button') throw new AddonStepError(`面板應顯示 Button，實得 ${shown}`)
  const again = await redrawn(false)
  if (again !== 0) throw new AddonStepError(`點選一個元件卻重算了 ${again} 張畫面`)
}

/**
 * 頁面與畫布各有一個檢視器，共用一個面板。最後選的那一個留著，另一個要放手；沒放手的會在頁面下一次變動時把自己的送回面板。
 * 產品會在畫布上方放自己的內容，DS 的範例沒有，這裡補一段。
 */
async function checkOneSelection(page, canvas) {
  const title = page.locator('.ds-devmode-root .path strong'), outside = canvas.locator('#outside-canvas'), screen = canvas.locator('[data-step="list"] img').first()
  await instrumentStep('畫面沒有出現', screen.waitFor({ timeout: STEP_TIMEOUT_MS }))
  const { edges } = await page.evaluate(async (story) => (await fetch(`./ui-flow/${story}/anchors.json`)).json(), FLOW_STORY)
  await canvas.locator('#storybook-root').evaluate((root) => root.insertAdjacentHTML('beforebegin', '<header id="outside-canvas" style="padding:12px 24px"><b>訂單流程說明</b></header>'))
  await page.locator(DEVMODE_TOGGLE).click()
  const shows = (when, text) => addonStep(`${when}，面板沒有寫「${text}」`, title.filter({ hasText: text }).waitFor({ timeout: STEP_TIMEOUT_MS }))
  // 面板打開後畫布變窄，畫面跟著縮，所以每次都重讀位置。
  const over = async (to) => {
    const { x, y, width, height } = await screen.boundingBox(), button = edges.find((edge) => edge.from === 'list' && edge.to === to)
    await page.mouse.move(x + (width * (button.x + button.width / 2)) / 1440, y + (height * (button.y + button.height / 2)) / 900, { steps: 4 })
  }
  // 檢視器在下一格重讀。等三格，回傳這次變動送了幾次、最後送的是誰、頁面上還有沒有它畫的框。
  const change = () => outside.evaluate(async () => {
    const channel = window.__STORYBOOK_ADDONS_CHANNEL__, seen = []
    const note = (info) => seen.push(info)
    channel.on('ds-devmode/inspect', note)
    document.body.toggleAttribute('data-changed')
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame)
    channel.off('ds-devmode/inspect', note)
    return { sent: seen.length, last: channel.last('ds-devmode/inspect')[0].tag, page: document.getElementById('__ds_devmode_overlay__')?.childElementCount ?? 0, canvas: document.querySelectorAll('.uf-stage').length }
  })
  const keeps = async (when, want) => {
    const { last, page: drawn, canvas: inside } = await change()
    if (last !== want || !!drawn !== (want === 'header') || !!inside !== (want === 'button'))
      throw new AddonStepError(`${when}，頁面變動一次後應只剩 <${want}>，實得面板 <${last}>、畫布外的框${drawn ? '還在' : '沒有'}、畫布裡的框${inside ? '還在' : '沒有'}`)
  }
  await outside.hover()
  await shows('游標移到畫布外的內容', 'header')
  const alive = await change()
  if (!alive.sent) throw new InstrumentStepError('頁面變動時檢視器沒有重讀，後面量不到')
  await over('form')
  await page.mouse.down()
  await page.mouse.up()
  await shows('從畫布外移進來點按鈕', '按鈕')
  await keeps('從畫布外移進來點按鈕', 'button')
  // 焦點在流程工具列時點畫布外，焦點不能被送進畫布，不然方向鍵會移動畫布，而不是在剛點的內容裡換一層。
  const tool = canvas.getByRole('button', { name: '放大', exact: true }), world = canvas.locator('.uf-world')
  const place = () => world.evaluate((el) => { const { x, y } = el.getBoundingClientRect(); return `${x.toFixed(1)}, ${y.toFixed(1)}` })
  await tool.focus()
  await outside.click()
  await shows('再點畫布外的內容', 'header')
  await over('second')
  await keeps('再點畫布外的內容、游標經過那張畫面', 'header')
  const focused = await tool.evaluate((el) => el === document.activeElement ? '' : document.activeElement.outerHTML.slice(0, 80))
  if (focused) throw new AddonStepError(`點畫布外之後，焦點從流程工具列跑到 ${focused}`)
  const before = await place()
  await page.keyboard.press('ArrowDown')
  const { last } = await change(), after = await place()
  if (last !== 'b' || after !== before) throw new AddonStepError(`點畫布外之後按方向鍵，應選到裡面的 <b>、畫布不動，實得 <${last}>、畫布從 ${before} 到 ${after}`)
}

/**
 * 標題按鈕的可點範圍蓋滿整張卡片，瀏覽器在卡片裡只回報那顆按鈕。滑過、點選、流程畫布和載入的原型都要選到指著的元素。
 * 用真的滑鼠：同一顆按鈕裡移動不會再有 mouseover，派送事件量不到這一段。
 */
const CARD = '[data-work-item-card]:has([data-tag-root])'
async function checkCoveredCard(origin) {
  const browser = await launchBrowserOrSkip({}, { hint: 'devmode:test 需要 Chromium 才能檢查整張可點的卡片。' })
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    const wrong = []
    const open = async (story, waitFor) => {
      await openStory(page, `${origin}/iframe.html?id=${encodeURIComponent(story)}&viewMode=story`, { label: story, waitFor, timeoutMs: STEP_TIMEOUT_MS, healthTimeoutMs: HEALTH_TIMEOUT_MS })
      await page.evaluate(() => {
        window.__STORYBOOK_ADDONS_CHANNEL__.on('ds-devmode/inspect', (payload) => (window.__inspected = payload))
        window.__STORYBOOK_ADDONS_CHANNEL__.emit('ds-devmode/toggle', 'live')
      })
    }
    // 四個點都從畫面量。除了標題，都要真的被標題按鈕蓋住，否則這一案什麼都沒量到。
    const points = (selector) => page.locator(selector).first().evaluate((card) => {
      const parts = { 狀態圖示: card.querySelector(':scope > :last-child svg'), 優先度標籤: card.querySelector('[data-tag-root]'), 標題: card.querySelector('[data-card-title]'), 空白處: card }
      return Object.entries(parts).map(([name, el]) => {
        const { x, y, width, height } = el.getBoundingClientRect()
        const [px, py] = name === '空白處' ? [x + 5, y + height / 2] : name === '標題' ? [x + 5, y + 8] : [x + width / 2, y + height / 2]
        return { name, x: px, y: py, tag: el.localName, box: { width, height }, covered: document.elementFromPoint(px, py)?.closest('[data-card-title]') !== null }
      })
    })
    // 量相鄰距離時，另一個元素只有外框，沒有標籤名。
    const answers = async (where, want, peer = false) => {
      const got = () => page.evaluate((peer) => {
        const info = window.__inspected, box = peer ? info?.compareRect : info?.rect
        return box ? { tag: peer ? null : info.tag, box } : null
      }, peer)
      const same = (one) => one && (peer || one.tag === want.tag) && ['width', 'height'].every((side) => Math.abs(one.box[side] - want.box[side]) < 1)
      const end = Date.now() + 5_000
      let last = await got()
      while (!same(last) && Date.now() < end) {
        await page.waitForTimeout(50) // 固定等待:每次間隔 50 毫秒重讀,等到對或 5 秒為止
        last = await got()
      }
      if (!same(last)) wrong.push(`${where}${want.name}:應選到 <${want.tag}> ${want.box.width}×${want.box.height}，實得 ${last ? `<${last.tag ?? '另一個元素'}> ${last.box.width}×${last.box.height}` : '沒有選取'}`)
    }

    await open(BOARD_STORY, CARD)
    const spots = await points(CARD)
    if (spots.some(({ covered }) => !covered)) throw new InstrumentStepError(`看板範例的標題按鈕沒有蓋滿卡片:${spots.filter(({ covered }) => !covered).map(({ name }) => name).join('、')}`)
    // 從標題進去，再一路在同一顆按鈕裡移動。
    const [status, tag, title, blank] = spots
    for (const spot of [title, status, tag, blank, title]) {
      await page.mouse.move(spot.x, spot.y)
      await answers('滑過', spot)
    }
    for (const spot of spots) {
      await page.mouse.click(spot.x, spot.y)
      await answers('點選', spot)
      if (spot === status) {
        await page.mouse.move(tag.x, tag.y)
        await answers('量相鄰距離', tag, true)
      }
      await page.evaluate(() => {
        window.__inspected = null
        window.__STORYBOOK_ADDONS_CHANNEL__.emit('ds-devmode/toggle', 'live')
      })
    }

    // 圓點比可點的範圍小。點在圓點外、仍按得到它的地方，選到的還是圓點，不是後面的圖片。
    await open(DOTS_STORY, '[aria-roledescription="carousel"] button')
    const dot = await page.evaluate(() => {
      for (const el of document.querySelectorAll('[aria-roledescription="carousel"] button')) {
        const { x, y, width, height } = el.getBoundingClientRect()
        const px = x + width / 2, py = y - 4
        if (document.elementFromPoint(px, py) === el) return { name: '圓點外圍', x: px, y: py, tag: 'button', box: { width, height } }
      }
      return null
    })
    if (!dot) throw new InstrumentStepError('輪播範例裡沒有可點範圍比自己大的圓點')
    await page.mouse.move(dot.x, dot.y)
    await answers('滑過', dot)
    await page.mouse.click(dot.x, dot.y)
    await answers('點選', dot)

    // 格子裡只有一顆核取方塊，它鋪滿的地方沒有別的內容，整格選到的都是它。
    await open(CHECKBOX_STORY, '[role="cell"] [role="checkbox"]')
    const only = await page.locator('[role="cell"] [role="checkbox"]').first().evaluate((el) => {
      const cell = el.closest('[role="cell"]').getBoundingClientRect(), { width, height, right } = el.getBoundingClientRect()
      const px = (right + cell.right) / 2, py = cell.y + cell.height / 2
      return document.elementFromPoint(px, py) === el ? { name: '核取方塊旁的空白', x: px, y: py, tag: 'button', box: { width, height } } : null
    })
    if (!only) throw new InstrumentStepError('表格範例的核取方塊沒有鋪滿格子')
    await page.mouse.move(only.x, only.y)
    await answers('滑過', only)
    await page.mouse.click(only.x, only.y)
    await answers('點選', only)

    // 只蓋住卡片一半的按鈕沒有鋪滿，那一半選到的還是按鈕。現有的元件都沒有這種，自己放一張。
    for (const [name, inset] of [['只蓋左半', '0 50% 0 0'], ['只蓋上半', '0 0 50% 0']]) {
      // 選取會停住滑過，每張都要重新開始。
      await page.evaluate(() => {
        window.__inspected = null
        window.__STORYBOOK_ADDONS_CHANNEL__.emit('ds-devmode/toggle', 'live')
      })
      const half = await page.evaluate(([name, inset]) => {
        document.querySelector('#half-covered')?.remove()
        document.body.insertAdjacentHTML('beforeend', `<div id="half-covered" style="position:fixed;inset:0 auto auto 0;z-index:9999;width:300px;height:200px;background:white"><style>#half-covered button::before{content:"";position:absolute;inset:${inset}}</style><button style="width:60px;height:24px">開啟</button><p style="position:absolute;right:0;bottom:0">A-1025</p></div>`)
        const el = document.querySelector('#half-covered button'), { width, height } = el.getBoundingClientRect()
        return { name, x: 100, y: 60, tag: 'button', box: { width, height }, covered: document.elementFromPoint(100, 60) === el }
      }, [name, inset])
      if (!half.covered) throw new InstrumentStepError(`${name}的按鈕沒有蓋到要量的點`)
      await page.mouse.move(half.x, half.y)
      await answers('滑過', half)
      await page.mouse.click(half.x, half.y)
      await answers('點選', half)
    }

    // 畫布先答取景時存下的位置，按「檢查原型」後改由載入的原型回答。兩段都要選到同一個元素。
    await open(COVERED_FLOW_STORY, '[data-step] img')
    const recorded = await page.evaluate(async (story) => {
      const response = await fetch(`ui-flow/${encodeURIComponent(story)}/board.spec.bin`)
      if (!response.ok) return null
      const { nodes } = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json()
      const at = nodes.findIndex(({ spec }) => spec.recorded.startsWith('標籤'))
      const icon = nodes.slice(0, Math.max(at, 0)).findLast(({ spec }) => spec.tag === 'svg')
      return icon && [['優先度標籤', nodes[at].spec], ['狀態圖示', icon.spec]].map(([name, { tag, rect }]) => ({ name, tag, rect, box: rect }))
    }, COVERED_FLOW_STORY)
    if (!recorded) wrong.push('流程畫布:取景檔裡沒有卡片裡的狀態圖示與優先度標籤')
    else {
      const image = await page.locator('[data-step="board"] img').first().boundingBox()
      const at = ({ rect: { x, y, width, height } }) => [image.x + ((x + width / 2) / 1440) * image.width, image.y + ((y + height / 2) / 900) * image.height]
      for (const spot of recorded) {
        await page.mouse.click(...at(spot))
        await answers('流程畫布點選', spot)
      }
      // 用最後選的圖示檢查原型:它的位置不隨字寬變,兩種瀏覽器設定量出來一樣。
      const spot = recorded.at(-1)
      const owner = await page.evaluate(() => {
        const key = window.__inspected?.layers?.path.at(-1).key
        window.__inspected = null
        window.__STORYBOOK_ADDONS_CHANNEL__.emit('ds-devmode/request-live', key)
        return key
      })
      await addonStep('流程畫布按「檢查原型」後沒有載入原型', page.waitForFunction((key) => window.__inspected?.layers && window.__inspected.layers.path.at(-1).key !== key, owner, { timeout: STEP_TIMEOUT_MS }))
      await answers('流程畫布檢查原型', spot)
      await page.mouse.move(...at(recorded[0]))
      await answers('流程畫布檢查原型後量相鄰距離', recorded[0], true)
    }
    if (wrong.length) throw new AddonStepError(wrong.join('；'))
  } finally {
    await closeBrowserBetweenRounds(browser)
  }
}

/** 每個等待點都要有回饋，正常速度下不得閃出提示，卡住時說得出原因和下一步。 */
// 用真的表格、觸發器與輪播，確認使用者自己的內容不被說成元件的內部。每則都有一個該認出的元件當對照。
// 表格收到產品的函式：格子本身是表格的，格子裡的內容分不清是誰畫的，不標。
const TABLE_STORY = 'design-system-components-circularprogress-展示--inline-cell-loading'
const OWNERSHIP = [
  [TABLE_STORY, [['[role="cell"] span.text-fg-muted:not([data-ds-component])', null], ['[role="cell"]', { within: 'DataTable' }], ['[role="columnheader"]', { within: 'DataTable' }], ['[role="columnheader"] button', { component: 'ItemInlineActionButton' }]]],
  // 選單列按鈕接手觸發器，觸發器再接手一般按鈕。樣子來自選單列按鈕，觸發器只加行為。
  ['design-system-components-sidebar-展示--icon-collapse', [['button[aria-label="Alan Chen,帳號與設定"]', { component: 'SidebarMenuButton' }], ['button[aria-label="Alan Chen,帳號與設定"] [data-sidebar="menu-label"]', null]]],
  ['design-system-components-carousel-展示--homepage-hero-banner', [['[aria-roledescription="slide"]', { component: 'CarouselItem' }], ['[aria-roledescription="slide"] > div', null]]],
  // 資料再多，表格仍要認得出來。數字與文字不能把讀取的額度用完。
  ['design-system-components-datatable-展示--virtual-scroll', [['[role="table"]', { component: 'DataTable' }], ['[role="cell"]', { within: 'DataTable' }]]],
  // 行事曆收到產品的函式，格線又在裡面一層。格線、星期列和日期格仍是行事曆的，格子裡的內容不標。
  ['design-system-components-calendar-展示--product-composed-toolbar', [['[role="grid"]', { within: 'Calendar' }], ['[role="columnheader"]', { within: 'Calendar' }], ['[role="gridcell"]', { within: 'Calendar' }], ['[role="gridcell"] *', null]]],
  // 圖示先交給 Empty，再由 Empty 交給 Avatar 畫。用的是只畫底圈的那一份頭像，沒有匯出。
  ['design-system-components-dialog-展示--empty-tab-panel', [['[data-avatar-size] svg', { within: 'Avatar' }]]],
  // 月曆明細的分類用不帶頭像的那一份下拉，照樣是 Select。
  ['design-system-components-calendar-設計規格--detail-open', [['[data-calendar-detail-field="category"] [data-tag-root]', { component: 'Select' }]]],
  // 檔案清單的格線在裡面一層，又收到產品的函式（每一列的動作）。
  ['design-system-components-fileupload-展示--open-from-page-and-file-actions', [['[data-file-upload-list]', { within: 'FileUpload' }], ['[data-file-upload-row]', { within: 'FileUpload' }]]],
  // 範本 App 用安裝的套件，不是原始碼。
  ['apps-template-appshell-dashboard--default', [['[data-sidebar="menu-button"]', { component: 'SidebarMenuButton' }]]],
]
async function checkOwnership(origin) {
  const browser = await launchBrowserOrSkip({}, { hint: 'devmode:test 需要 Chromium 才能檢查元件名稱。' })
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
    const wrong = []
    for (const [story, cases] of OWNERSHIP) {
      if (!indexEntries[story]) throw new InstrumentStepError(`story「${story}」不在索引裡`)
      await openStory(page, `${origin}/iframe.html?id=${encodeURIComponent(story)}&viewMode=story`, { label: story, waitFor: cases[0][0], timeoutMs: STEP_TIMEOUT_MS, healthTimeoutMs: HEALTH_TIMEOUT_MS })
      await page.evaluate(() => {
        window.__STORYBOOK_ADDONS_CHANNEL__.on('ds-devmode/inspect', (payload) => (window.__inspected = payload))
        window.__STORYBOOK_ADDONS_CHANNEL__.emit('ds-devmode/toggle', 'live')
      })
      // 名稱在面板出現後才載入，載入完成會再送一次。到齊才比對。
      for (const [selector, expected] of cases) {
        const target = page.locator(selector).first()
        await instrumentStep(`「${story}」找不到 ${selector}`, target.waitFor({ timeout: STEP_TIMEOUT_MS }))
        await target.evaluate((el) => {
          window.__inspected = null
          el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }))
        })
        await addonStep(`「${story}」選取 ${selector} 後，元件名稱沒有載入完成`, page.waitForFunction(() => window.__inspected?.layers && !window.__inspected.layers.names, null, { timeout: STEP_TIMEOUT_MS }))
        const { component, within } = await page.evaluate(() => window.__inspected.layers.path.at(-1))
        const got = { ...(component && { component }), ...(within && { within }) }
        if (JSON.stringify(got) !== JSON.stringify(expected ?? {})) wrong.push(`${story} ${selector}:應為 ${JSON.stringify(expected ?? {})}，實得 ${JSON.stringify(got)}`)
      }
    }
    if (wrong.length) throw new AddonStepError(wrong.join('\n'))
  } finally {
    await closeBrowserBetweenRounds(browser)
  }
}
const NAMED_STORY = 'design-system-components-button-展示--default'
async function checkWaiting(origin) {
  const never = () => {}
  const status = (canvas, text) =>
    addonStep(`沒有顯示「${text}」`, canvas.getByText(text).first().waitFor({ timeout: STEP_TIMEOUT_MS }))
  // 先載的圖都載完。提示要等全部載完才收，只等第一張就看，別張還在路上時會誤判
  const loaded = (canvas, what) => capped(`${what},先載的圖沒有載完`, canvas.locator('.uf-world').evaluate(async (world) => {
    const early = () => [...world.querySelectorAll('.uf-open img')].filter((img) => img.loading !== 'lazy')
    while (!early().length || !early().every((img) => img.complete)) await new Promise((next) => setTimeout(next, 50))
  }))
  // 資料到齊、瀏覽器手上的工作都做完之後，提示要已經收掉
  const quiet = async (canvas, what) => {
    await addonStep(`${what},資料到齊後沒有畫出連線`, canvas.locator('.uf-transition').first().waitFor({ state: 'attached' }))
    await loaded(canvas, what)
    // 閒置通知一定要寫時限:畫面上有動畫、機器又忙時,瀏覽器一直沒有空檔,不寫就永遠不回來
    const left = await capped(`${what},瀏覽器手上的工作沒有做完`, canvas.locator('.uf-world').evaluate(async (world) => {
      for (let i = 0; i < 2; i++) await new Promise((next) => requestIdleCallback(next, { timeout: 1000 }))
      return world.hasAttribute('data-uf-waiting')
    }))
    if (left) throw new AddonStepError(`${what},資料到齊後仍顯示載入提示`)
  }
  // 連線資料晚到，圖已經先畫好。沒有圖片雜湊的資料不會讓圖再載一次，提示收不收不能只靠圖的載入事件
  const lateMap = (what, strip) => {
    let release
    const gate = new Promise((resolve) => (release = resolve))
    return withFlow(origin, async (_, canvas) => {
      await status(canvas, '正在載入流程連線…')
      await loaded(canvas, what)
      release()
      await quiet(canvas, what)
    }, (page) => page.route('**/anchors.json', async (route) => {
      const response = await route.fetch()
      const map = strip(await response.json())
      await gate
      await route.fulfill({ response, json: map })
    }))
  }
  await Promise.all([
    lateMap('流程連線晚到', (map) => map),
    lateMap('沒有圖片雜湊的流程連線晚到', ({ images: _images, thumbs: _thumbs, ...map }) => map),
    withFlow(origin, async (_, canvas) => {
      await status(canvas, '正在載入流程連線…')
    }, (page) => page.route('**/anchors.json', never)),
    withFlow(origin, async (_, canvas) => {
      await status(canvas, '正在載入畫面…')
    }, (page) => page.route(/\/ui-flow\/.*\.(png|webp)/, never)),
    withFlow(origin, async (page, canvas) => {
      const image = canvas.locator('[data-step="list"] img').first()
      await image.waitFor()
      await quiet(canvas, '一般打開')
      await page.route('**/iframe.html*', never)
      await image.click()
      await status(canvas, '的規格…')
      await canvas.getByRole('button', { name: '取消', exact: true }).last().click()
      await addonStep('取消後提示仍留著', canvas.locator('.uf-progress').waitFor({ state: 'detached', timeout: STEP_TIMEOUT_MS }))
    }, (page) => page.route('**/*.spec.bin*', never)),
    // 元件名稱在第一次選取之後才載入。擋住它，尺寸要照樣出現，面板要說明名稱還沒到；放行後提示消失。
    (async () => {
      const browser = await launchBrowserOrSkip({}, { hint: 'devmode:test 需要 Chromium 才能檢查元件名稱。' })
      try {
        const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
        await page.goto(`${origin}/?path=/story/${encodeURIComponent(NAMED_STORY)}`)
        const target = page.frameLocator('#storybook-preview-iframe').locator('#storybook-root button').first()
        await instrumentStep(`「${NAMED_STORY}」沒有按鈕`, target.waitFor({ timeout: STEP_TIMEOUT_MS }))
        let release
        const gate = new Promise((resolve) => (release = resolve))
        await page.route(/\/assets\/.*\.js/, (route) => gate.then(() => route.continue()))
        await page.clock.install()
        await page.locator(DEVMODE_TOGGLE).click()
        await target.click()
        const panel = page.locator('.ds-devmode-root')
        await addonStep('元件名稱還沒到時，尺寸也沒有出現', panel.locator('.dims').waitFor({ timeout: STEP_TIMEOUT_MS }))
        await page.clock.runFor(500)
        const note = panel.locator('.layers [role="status"]')
        const says = (text) => addonStep(`沒有顯示「${text}」`, note.filter({ hasText: text }).waitFor({ timeout: STEP_TIMEOUT_MS }))
        await says('正在載入設計系統元件名稱…')
        await page.clock.runFor(10000)
        await says('載入較久')
        release()
        await page.clock.resume()
        await addonStep('名稱到齊後沒有顯示，或提示仍留著', panel.locator('.layers > .fact:not(.parts) [data-ds-component="Button"]').first().waitFor({ timeout: STEP_TIMEOUT_MS }).then(() => note.waitFor({ state: 'detached', timeout: STEP_TIMEOUT_MS })))
      } finally {
        await closeBrowserBetweenRounds(browser)
      }
    })(),
  ])
}

/** 展開的階層:標籤不斷開，字不超出自己那一列，截短的名稱停上去看得到全文。「目前選取」的圖層名稱寫完整，也寫元件名稱；
 * 面板夠寬時整列看得到。component 是「目前選取」的元件，cut 是截短了幾個名稱。 */
const readTrail = (trail, component, wide) => trail.evaluate((list, { component, wide }) => {
  const problems = [], lines = (el) => { const all = document.createRange(); all.selectNodeContents(el); return [...all.getClientRects()].filter((r) => r.width) }
  let cut = 0
  if (list.scrollWidth > list.clientWidth) problems.push('要左右捲才看得完')
  for (const row of list.children) {
    const [name, origin] = ['.name', '.component'].map((part) => row.querySelector(part)), current = row.matches('[aria-current]')
    const say = (what) => problems.push(`的「${row.textContent.trim()}」${what}`)
    if (new Set(lines(row.querySelector('code')).map((r) => r.top)).size > 1) say('標籤斷成兩行')
    if (Math.max(...lines(row).map((r) => r.bottom)) > row.getBoundingClientRect().bottom) say('超出自己那一列')
    for (const [part, hint] of [[name, row.title], [origin, origin?.title]]) {
      if (!part || part.scrollWidth <= part.clientWidth) continue
      cut += 1
      if (!hint.includes(part.textContent)) say(`的「${part.textContent}」被截短，停上去也看不到全名`)
    }
    if (!current) continue
    if (origin?.textContent !== component) say(`沒有寫元件「${component}」`)
    if (wide && row.getBoundingClientRect().bottom > list.getBoundingClientRect().bottom) say('沒有整列露出來')
  }
  return { problems, cut }
}, { component, wide })

/** svg 不一定是圖示。遮罩挖了洞時，上面有一張只管哪裡按得到、什麼都沒畫的 svg，點下去要選到畫出顏色的那一層。圖表和標尺的箭頭也不是圖示。 */
const MASK_STORY = 'design-system-components-appshell-展示--coexisting-dialog-open-overlay'
const CHART_STORY = 'design-system-components-chart-展示--bar-chart-revenue'
const ARROW_STORY = 'design-system-components-button-設計規格--inspector'
async function checkDrawings(origin) {
  const browser = await launchBrowserOrSkip({}, { hint: 'devmode:test 需要 Chromium 才能檢查 svg 的稱呼。' })
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    const wrong = [], panel = page.locator('.ds-devmode-root'), heading = panel.locator('.path strong')
    const open = async (story, inside) => {
      await page.goto(`${origin}/?path=/story/${encodeURIComponent(story)}&panel=right`)
      const target = page.frameLocator('#storybook-preview-iframe').locator(inside).first()
      await instrumentStep(`「${story}」沒有「${inside}」`, target.waitFor({ state: 'attached', timeout: STEP_TIMEOUT_MS }))
      await page.locator(DEVMODE_TOGGLE).click()
      return target
    }
    const mask = await open(MASK_STORY, '[data-coexistence-mask-hit]')
    // 遮罩可能不只一張，被上面那張蓋住的按不到。畫面排好才有，所以等到找得到為止。
    const spot = () => mask.evaluate(() => {
      for (let y = 8; y < innerHeight; y += 16) for (let x = 8; x < innerWidth; x += 16) if (document.elementFromPoint(x, y)?.closest('[data-coexistence-mask-hit]')) return [x, y]
      return null
    })
    let at = await spot()
    for (const end = Date.now() + STEP_TIMEOUT_MS; !at && Date.now() < end; at = await spot()) await page.waitForTimeout(50) // 固定等待:每次間隔 50 毫秒重看,等到有或時限為止
    if (!at) throw new InstrumentStepError('遮罩上沒有一點按得到，量不到選到誰')
    const frame = await page.locator('#storybook-preview-iframe').boundingBox()
    await page.mouse.click(frame.x + at[0], frame.y + at[1])
    await addonStep('點遮罩後沒有選到畫出顏色的那一層', heading.filter({ hasText: /^容器/ }).waitFor({ timeout: STEP_TIMEOUT_MS }))
    // 面板第一次有內容時，標題先出來，顏色那一段晚一格才畫（ds-devmode/Panel.tsx 的 filled）。等顏色本身，不在標題出來那一刻就數。
    await addonStep('點遮罩後沒有寫出它的顏色 --overlay', panel.locator('.token', { hasText: '--overlay' }).first().waitFor({ timeout: STEP_TIMEOUT_MS }))

    // 標尺的箭頭只有線條，跟圖示長得一樣，但又細又長。
    for (const [what, story, inside, position] of [['圖表', CHART_STORY, 'svg.recharts-surface', { x: 4, y: 4 }], ['標尺的箭頭', ARROW_STORY, 'svg:not([viewBox]):has(> line)']]) {
      const drawing = await open(story, inside)
      await drawing.dblclick({ position })
      await addonStep(`選到${what}後沒有叫它「圖形」`, heading.filter({ hasText: /^圖形/ }).waitFor({ timeout: STEP_TIMEOUT_MS }))
      if (await panel.locator('.layers > .fact', { hasText: '圖示來源' }).count()) wrong.push(`${what}不是圖示，卻寫了「圖示來源」`)
    }
    if (wrong.length) throw new AddonStepError(wrong.join('；'))
  } finally {
    await closeBrowserBetweenRounds(browser)
  }
}

/** 元件和圖示的名稱比面板晚到。第一次選取時，從選到、出現等待提示到名稱到齊，下面的內容一次都不能移，標題區每一刻都要對齊。
 * 只有選到的不是元件時例外：名稱到齊才知道沒有「元件」可寫，那一列收掉，下面往上移那一列的高度，只移一次。之後改選 next
 * 再選回來，那一列一刻都不能出現，下面也不能動。rows 是名稱到齊後「元件」「圖示來源」的值，寫開頭的字。 */
const FIELD_STORY = 'design-system-components-combobox-展示--remote-search-hint'
const LATE_NAMES = [
  // 位置和舊名都長，名稱到了不能多折一行。
  { story: 'design-system-patterns-item-anatomy--inline-action-open-triggers', pick: '[data-probe="menu"] svg', title: '圖示', rows: ['ItemInlineActionButton 內', 'lucide-react舊名'], early: true },
  { side: 'bottom', story: 'design-system-components-button-展示--icon-only', pick: 'svg.lucide-trash', title: '圖示', rows: ['Button 內', 'lucide-react舊名'], compare: 'button' },
  // 設計系統自己畫的圖示不在套件裡，這一列一開始就在，名稱到了才寫明。
  { side: 'bottom', story: 'design-system-components-alert-展示--fixed', pick: 'svg', title: '圖示', rows: ['Status', '不在 lucide-react 裡'] },
  // 星星只填色，沒有描邊。
  { story: 'design-system-components-rating-展示--read-only-product-rating', pick: 'svg.lucide-star', title: '圖示', rows: ['Rating 內', 'lucide-react'] },
  // 圖示不在任何元件裡。只收「元件」那一列，「圖示來源」照樣在。
  { story: 'design-system-patterns-item-anatomy--inspector', pick: 'svg.lucide-mail', title: '圖示', rows: ['lucide-react'] },
  // 前兩個子層並排剛好放得下，補上元件名稱就放不下。名稱到了不能多折一行。
  { story: FIELD_STORY, pick: '[data-field-mode]', title: '欄位', rows: ['Combobox'] },
  // early:名稱還沒到就先展開階層。名稱到了放不下，標籤仍不能斷開，下面也不能動。
  { width: 320, story: FIELD_STORY, pick: '[data-field-mode]', title: '欄位', rows: ['Combobox'], early: true },
  // 不是元件的圖層。
  { story: FIELD_STORY, pick: 'div:has(> div > [data-field-mode])', at: { x: 40, y: 4 }, title: '容器', rows: [], next: '[data-field-mode]' },
  // 子層的名稱和元件名都很長，一張小卡放不下。
  { story: 'design-system-patterns-item-anatomy--inline-action-open-triggers', pick: 'div:has(> [data-probe="menu"])', at: { x: 10, y: 8 }, deep: true, title: '文字', rows: [], next: '[data-probe="menu"]' },
  // 旁邊有元件，也有容器。量距離時只換第一列。
  { story: 'design-system-components-button-展示--icon-only', pick: 'button', title: '按鈕', rows: ['Button'], compare: 'button' },
  // 面板很窄。舊名放不下只能截短，不能多折一行。四個方向的距離折成兩行，量距離時只寫一行，那一列的高度也不能變。
  { width: 280, story: 'design-system-patterns-item-anatomy--inline-action-open-triggers', pick: '[data-probe="menu"] svg', title: '圖示', rows: ['ItemInlineActionButton 內', 'lucide-react舊名'], compare: 'button' },
  // 四個子層都有名稱。點兩顆頭像中間的空白，選到整排。
  { side: 'bottom', story: 'design-system-components-avatar-展示--modes', pick: 'div:has(> :nth-child(4):last-child)', at: { x: 56, y: 30 }, title: '水平排列', rows: [], next: 'div:has(> :nth-child(4):last-child) > :last-child' },
  // 格子本身屬於表格。按住 Ctrl 點到裡面的字，分不清是誰畫的，跟不是元件的一樣沒有那一列。
  { story: TABLE_STORY, pick: '[role="cell"]', at: { x: 4, y: 4 }, title: '儲存格', rows: ['DataTable 內'] },
  { story: TABLE_STORY, pick: '[role="cell"] span.text-fg-muted:not([data-ds-component])', deep: true, title: '文字', rows: [], next: '[role="cell"]' },
  // 階層很多，清單自己捲動。面板很窄時，字也不能疊到下一列。
  { width: 280, story: TABLE_STORY, pick: '[role="cell"]', at: { x: 4, y: 4 }, title: '儲存格', rows: ['DataTable 內'], early: true },
]
/** 標題區的規則，面板在右側和下方都一樣。第一行只有標題，最右邊是「父層」「階層」。往下每一列都是標籤和值：標籤對著值的第一行，
 * 值從同一條線開始，列和列之間是面板原有的那種線。整個元素的尺寸在下面第一個段落標題的最右邊。
 * 整個面板只列有話說的列。沒有值的不出現，不寫「無」「—」，也不留白。
 * 子層和同層的小卡放不下時，名稱和元件名都要看得懂：名稱至少留六個字寬，再窄就不比元件名短。 */
const readHeader = (page, width) => page.evaluate((width) => {
  const root = document.querySelector('.ds-devmode-root'), panel = root.getBoundingClientRect()
  const all = (selector) => [...root.querySelectorAll(selector)]
  const rect = (el) => el.getBoundingClientRect()
  const middle = (el) => (rect(el).top + rect(el).bottom) / 2
  const line = (el, side) => {
    const style = getComputedStyle(el), { left, width } = rect(el)
    return [style[`border${side}Width`], style[`border${side}Style`], style[`border${side}Color`], Math.round(left - panel.left), Math.round(root.clientWidth - width)].join(' ')
  }
  const title = root.querySelector('.path strong'), path = rect(title.parentElement), buttons = all('.path button')
  const rows = all('.layers > .fact, [data-ds-spacing] > .fact'), head = root.querySelector('section .head'), size = head.querySelector('.dims')
  const lines = [line(root.querySelector('.bar'), 'Bottom'), ...rows.map((row) => row.previousElementSibling ? line(row, 'Top') : line(row.parentElement.previousElementSibling, 'Bottom')), line(rows.at(-1).parentElement, 'Bottom')]
  // 面板在下方時，下面分成三欄，另外兩欄有自己的起點。
  const values = [...all('.fact > :last-child'), ...(panel.width < 850 ? all('.val') : [])].map((value) => rect(value).left)
  // 面板拉窄後，標題可以截短。280 px 時放不下的舊名，和自己佔一列的元件名稱也可以。
  const cut = all('.dims, .fact > div:not(.part-list) ' + (width < 320 ? ':not(.note, :only-child)' : '*') + (width ? '' : ', .path strong')).filter((el) => el.scrollWidth > el.clientWidth + 1 || rect(el).right > path.right + 0.6)
  return {
    start: (values[0] - panel.left).toFixed(1),
    size: size?.textContent,
    problems: [
      ...(buttons.length ? [['「階層」離第一行的右緣', path.right - rect(buttons.at(-1)).right, 0]] : []),
      ...buttons.map((button) => ['「父層」「階層」和標題的中線相差', middle(button) - middle(title), 0]),
      ...rows.map((row) => {
        const [label, value] = row.children
        return [`「${label.textContent}」和值的第一行，中線相差`, middle(label.firstElementChild ?? label) - middle(value.firstElementChild ?? value), 0]
      }),
      ...rows.map((row) => [`「${row.firstElementChild.textContent}」和標題的左緣相差`, rect(row.firstElementChild).left - path.left, 0]),
      ...values.map((left) => ['每一列的值，左緣相差', left - values[0], 0]),
      ...(size ? [['尺寸離段落標題的右緣', rect(head).right - rect(size).right, 0]] : []),
    ].filter(([, now, want]) => Math.abs(now - want) > 0.6).map(([what, now, want]) => `${what} ${now.toFixed(1)} px，應該是 ${want} px`)
      .concat(new Set(lines).size > 1 ? [`列和列之間的線和工具列下方的不一樣：${lines.join('、')}`] : [])
      .concat(cut.map((el) => `「${el.textContent}」被截短`))
      .concat(all('.part-list svg + span').filter((name) => name.scrollWidth > name.clientWidth && rect(name).width + 0.6 < Math.min(6 * parseFloat(getComputedStyle(name).fontSize), rect(name.nextElementSibling).width)).map((name) => `小卡「${name.textContent}」只剩 ${rect(name).width.toFixed(1)} px，看不懂；旁邊的「${name.nextElementSibling.textContent}」有 ${rect(name.nextElementSibling).width.toFixed(1)} px`))
      .concat(all('.fact').filter((row) => /^[無—-]?$/.test(row.lastElementChild.textContent.trim())).map((row) => `「${row.firstElementChild.textContent}」沒有值，還佔一列寫「${row.lastElementChild.textContent}」`)),
  }
}, width)
/** 選取框到旁邊的距離，每一列長什麼樣子。量兩個元件時，第一列換成「兩者距離」，只有字不一樣。 */
const spacingRows = (panel) => panel.locator('[data-ds-spacing] > .fact').evaluateAll((rows) => rows.map((row) => [row, row.firstElementChild, row.lastElementChild].map((el, i) => {
  const { color, fontWeight, backgroundColor, borderRadius } = getComputedStyle(el), { left, top, height } = el.getBoundingClientRect()
  return `${['整列', '標籤', '數值'][i]}：左 ${left.toFixed(1)}、上 ${top.toFixed(1)}${i < 2 ? `、高 ${height.toFixed(1)}` : ''}、${color}、粗細 ${fontWeight}、底色 ${backgroundColor}、圓角 ${borderRadius}`
}).join('；')))
async function checkLateNames(origin) {
  const browser = await launchBrowserOrSkip({}, { hint: 'devmode:test 需要 Chromium 才能檢查晚到的名稱。' })
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
    const wrong = [], starts = {}
    let cutNames = 0, font
    for (const { side = 'right', width, story, pick, at, deep, title, rows, next, compare, early } of LATE_NAMES) {
      if (!indexEntries[story]) throw new InstrumentStepError(`story「${story}」不在索引裡`)
      await page.goto(`${origin}/?path=/story/${encodeURIComponent(story)}&panel=${side}`)
      if (width) await page.addStyleTag({ content: `.ds-devmode-root {width:${width}px !important}` })
      const preview = page.frameLocator('#storybook-preview-iframe').locator('#storybook-root'), layer = preview.locator(pick).first()
      await instrumentStep(`「${story}」沒有「${pick}」`, layer.waitFor({ timeout: STEP_TIMEOUT_MS }))
      const box = await layer.evaluate((el) => { const { width, height } = el.getBoundingClientRect(); return [width, height].map((n) => Number(n.toFixed(2))).join(' × ') })
      let release
      const gate = new Promise((resolve) => (release = resolve))
      const files = /\/assets\/.*\.js/
      await page.route(files, (route) => gate.then(() => route.continue()))
      await page.locator(DEVMODE_TOGGLE).click()
      const panel = page.locator('.ds-devmode-root'), heading = panel.locator('.path strong')
      const select = async () => {
        await (title === '圖示' ? layer.dblclick() : layer.click({ position: at, modifiers: deep ? ['ControlOrMeta'] : [] }))
        await instrumentStep(`「${story}」沒有選到「${title}」`, heading.filter({ hasText: new RegExp('^' + title) }).waitFor({ timeout: STEP_TIMEOUT_MS }))
        // 第一次選取時標題先到，下面的內容晚一格才畫。後面量的是內容，所以連內容一起等。
        await addonStep(`「${story}」選到「${title}」後面板沒有內容`, panel.locator('.grid').waitFor({ timeout: STEP_TIMEOUT_MS }))
      }
      await select()
      // 放不放得下、斷不斷行，看的是中文字寬。面板裡的中文不是中文字型畫的，量到的不算數。
      if (!font) {
        font = await probeCjkFont(page, { within: '.ds-devmode-root' })
        if (!font.ok) throw new InstrumentStepError(describeCjkFont(font))
        console.log(`  ${describeCjkFont(font)}`)
      }
      // 每次畫面更新都看一次，移過去又移回來也算。only 是只看選到哪一層的時候。
      await page.evaluate(() => {
        const seen = (window.tops = {})
        const look = () => {
          if (!window.only || document.querySelector('.ds-devmode-root .path strong')?.textContent === window.only) for (const part of ['.parts', '[data-ds-spacing]', '.grid']) {
            const top = document.querySelector(`.ds-devmode-root ${part}`)?.getBoundingClientRect().top.toFixed(1)
            if (top && seen[part]?.at(-1) !== top) (seen[part] ??= []).push(top)
          }
          requestAnimationFrame(look)
        }
        look()
      })
      const place = `面板在${side === 'right' ? '右側' : '下方'}${width ? ` ${width} px` : ''}`, where = `${place}，「${story}」`
      const layout = async (when) => {
        const { problems, start, size } = await readHeader(page, width)
        ;(starts[place] ??= new Set()).add(start)
        for (const problem of new Set(problems)) wrong.push(`${where}${when}${problem}`)
        if (size !== `整個元素的尺寸 ${box} px`) wrong.push(`${where}${when}第一個段落標題右邊是「${size ?? ''}」，應該是「整個元素的尺寸 ${box} px」`)
      }
      const forget = (only) => page.evaluate((only) => { window.only = only; for (const part in window.tops) delete window.tops[part] }, only)
      // gone 是「元件」那一列的高度。那一列收掉時，下面往上移這麼多，只移一次。
      const steady = async (what, gone = 0) => {
        const tops = await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(window.tops)))))
        if (!tops['.grid']) throw new InstrumentStepError(`「${story}」的面板沒有內容可以量`)
        for (const all of Object.values(tops)) {
          if (all.length !== (gone ? 2 : 1) || (gone && Math.abs(all[0] - all[1] - gone) > 0.3)) wrong.push(`${where}${what}，下面的內容移到 ${all.join(' → ')} px${gone ? `，應該只往上移「元件」那一列的 ${gone.toFixed(1)} px` : ''}`)
        }
      }
      const facts = panel.locator('.layers > .fact:not(.parts)')
      const written = async (when) => {
        const said = await facts.evaluateAll((all) => all.map((row) => [...row.children].map((el) => el.textContent)))
        const want = rows.map((text, i) => [title === '圖示' && i === rows.length - 1 ? '圖示來源' : '元件', text])
        if (said.length !== want.length || want.some(([label, text], i) => said[i][0] !== label || !said[i][1].startsWith(text))) wrong.push(`${where}${when}寫「${said.map((row) => row.join(' ')).join('」「')}」，應該是「${want.map((row) => row.join(' ')).join('」「')}」`)
      }
      const note = panel.locator('.layers [role="status"]')
      await addonStep(`「${story}」選到「${title}」後沒有說明名稱還在載入`, note.filter({ hasText: '正在載入設計系統元件名稱…' }).waitFor({ timeout: STEP_TIMEOUT_MS }))
      // 每一列各自計時，字不一定同時出現。值還空著時沒有第一行可以比。
      await addonStep(`「${story}」等名稱時有一列一直空著`, panel.locator('.layers > .fact > :empty').first().waitFor({ state: 'detached', timeout: STEP_TIMEOUT_MS }))
      await layout('等名稱時')
      const unfold = panel.getByRole('button', { name: /^階層/ }), trail = panel.locator('.trail')
      const fold = async (open) => {
        await unfold.press('Enter')
        await addonStep(`「${story}」按 Enter 沒有${open ? '展開' : '收起'}階層`, trail.waitFor({ state: open ? 'visible' : 'detached', timeout: STEP_TIMEOUT_MS }))
      }
      if (early) {
        await fold(true)
        await forget()
      }
      const named = title === '圖示' ? rows.length > 1 : rows.length > 0
      const gone = named ? 0 : await facts.first().evaluate((row) => row.getBoundingClientRect().height)
      release()
      await addonStep(`「${story}」的名稱到齊後仍說明正在載入`, note.waitFor({ state: 'detached', timeout: STEP_TIMEOUT_MS }))
      await written('名稱到齊後')
      await steady(early ? '名稱還沒到就展開階層，名稱到齊時' : '等名稱到齊時', gone)
      if (early) {
        const { problems, cut } = await readTrail(trail, rows[0], !width)
        for (const problem of problems) wrong.push(`${where}階層${problem}`)
        cutNames += cut
        await fold(false)
      }
      await layout('名稱到齊後')
      if (next) {
        const back = await heading.textContent()
        await preview.locator(next).first().click()
        await addonStep(`「${story}」改選「${next}」後沒有寫是哪個元件`, facts.filter({ hasText: '元件' }).waitFor({ timeout: STEP_TIMEOUT_MS }))
        await forget(back)
        await select()
        await written('名稱到齊後選回來')
        await steady('名稱到齊後選回來')
        await forget()
      }
      if (compare) {
        const alone = await spacingRows(panel), distance = panel.getByText('兩者距離', { exact: true })
        await preview.locator(compare).last().hover()
        await addonStep(`「${story}」移到另一個元件後沒有寫出兩者的距離`, distance.waitFor({ timeout: STEP_TIMEOUT_MS }))
        const both = await spacingRows(panel)
        if (both.join('\n') !== alone.join('\n')) wrong.push(`${where}量兩個元件時，距離那幾列和平常長得不一樣。\n平常：\n${alone.join('\n')}\n量距離：\n${both.join('\n')}\n`)
        await layout('和另一個元件比較時')
        await steady('和另一個元件比較時')
        await layer.hover()
        await addonStep(`「${story}」移回來後仍寫著和另一個元件的距離`, distance.waitFor({ state: 'detached', timeout: STEP_TIMEOUT_MS }))
      }
      const drop = () => panel.locator('.parts').evaluate((el) => (el.getBoundingClientRect().top - el.closest('.layers').getBoundingClientRect().top).toFixed(1))
      if (title === '圖示') {
        // 圖示是一個整體。內部線條只在 DOM 模式列出，那裡看的是頁面怎麼組成。
        const lines = panel.locator('.part-list button')
        if (await lines.count()) wrong.push(`${where}列出了圖示裡的線條`)
        await panel.getByRole('button', { name: 'DOM', exact: true }).click()
        await addonStep(`「${story}」切到 DOM 後沒有列出圖示裡的線條`, lines.first().waitFor({ timeout: STEP_TIMEOUT_MS }))
        await layout('切到 DOM 後')
        // 階層從按鈕下方展開。收起、換選再回來，線條清單仍在原處。
        const before = await drop()
        await panel.getByRole('button', { name: /^階層/ }).press('Enter')
        await addonStep(`「${story}」按 Enter 沒有展開階層`, panel.locator('.title-block .trail').waitFor({ timeout: STEP_TIMEOUT_MS }))
        await page.keyboard.press('Escape')
        if (side === 'bottom') {
          for (const [key, wanted] of [['ArrowUp', false], ['ArrowDown', true]]) {
            await page.keyboard.press(key)
            await addonStep(`「${story}」按 ${key} 沒有換到${wanted ? '圖示' : '上層'}`, heading.filter({ [wanted ? 'hasText' : 'hasNotText']: /^<svg>/ }).waitFor({ timeout: STEP_TIMEOUT_MS }))
          }
        }
        const after = await drop()
        if (after !== before) wrong.push(`${where}收起階層、換選再回來，線條清單離面板上緣從 ${before} 變成 ${after} px`)
        // 線條自己的列也要有話說。只填色的線條沒有描邊寬度，那一列就不出現。
        for (let tag; /^<(svg|g)>/.test((tag = await heading.textContent())); ) {
          await lines.first().click()
          await addonStep(`「${story}」點 ${tag} 的子層沒有換過去`, heading.filter({ hasNotText: tag }).waitFor({ timeout: STEP_TIMEOUT_MS }))
        }
        for (const problem of new Set((await readHeader(page, width)).problems)) wrong.push(`${where}選到線條後${problem}`)
      } else if (title === '欄位') {
        // 標題放不下會截短。展開階層看得到全名，鍵盤也到得了。
        await panel.getByRole('button', { name: /^階層/ }).press('Enter')
        const row = panel.locator('.trail [aria-current]')
        await addonStep(`「${story}」按 Enter 沒有展開階層`, row.waitFor({ timeout: STEP_TIMEOUT_MS }))
        const cut = await row.locator(':scope > *').evaluateAll((all) => all.filter((el) => el.clientWidth && el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent))
        if (cut.length) wrong.push(`${where}階層裡的「${cut.join('」「')}」被截短`)
        // Code 沒有盒模型，尺寸仍在同一個位置。
        await panel.getByRole('button', { name: 'Code', exact: true }).click()
        await addonStep(`「${story}」切到 Code 後沒有 CSS`, panel.locator('pre').first().waitFor({ timeout: STEP_TIMEOUT_MS }))
        await layout('切到 Code 後')
        await panel.getByRole('button', { name: 'List', exact: true }).click()
      }
      await page.unroute(files)
    }
    for (const [place, all] of Object.entries(starts)) if (all.size > 1) wrong.push(`${place}換選時，值的左緣會左右移：${[...all].join('、')} px`)
    if (wrong.length) throw new AddonStepError(wrong.join('；'))
    if (!cutNames) throw new InstrumentStepError('階層裡沒有放不下的名稱，量不出每一列是不是一行')
  } finally {
    await closeBrowserBetweenRounds(browser)
  }
}

const results = []
for (const t of tests.filter(({ name }) => inPart(name))) {
  console.log(`\n=== ${t.name}: ${t.desc} ===`)
  try {
    const shots = await runCase(t)
    results.push({ t, ok: true, shots })
  } catch (error) {
    const kind = error instanceof AddonStepError ? 'addon' : 'instrument'
    console.error(`  ✗ ${kind === 'instrument' ? `${INSTRUMENT_FAIL_MARKER} ` : ''}${firstLine(error)}`)
    results.push({ t, ok: false, kind, reason: firstLine(error) })
  }
}

console.log(`\n=== 流程畫布:${FLOW_STORY} ===`)
if (!staticServer) console.log('  未執行:取景要寫進建置副本,外部指定的 Storybook 量不到。請改用靜態建置(--static=<dir>)。')
else {
  try {
    results.push(...await runFlowCases())
  } catch (error) {
    console.error(`  ✗ ${error?.message ?? error}`)
    results.push({ t: { name: '流程取景', storyId: FLOW_STORY }, ok: false, kind: error instanceof AddonStepError ? 'addon' : 'instrument', reason: firstLine(error) })
  }
}

const instrument = results.filter((r) => !r.ok && r.kind === 'instrument')
const addon = results.filter((r) => !r.ok && r.kind === 'addon')
const passed = results.filter((r) => r.ok)
console.log(`\n=== ${passed.length}/${results.length} 個案例通過(${passed.reduce((n, r) => n + r.shots.length, 0)} 張,${OUT_DIR}/)===`)
if (addon.length > 0) {
  console.error(`✗ ${addon.length} 個案例是 DS Devmode addon 自己沒有反應(產品失敗):`)
  for (const r of addon) console.error(`   - ${r.t.name}(${r.t.storyId}):${r.reason}`)
}
if (instrument.length > 0) {
  console.error(`✗ ${INSTRUMENT_FAIL_MARKER}:${instrument.length} 個案例沒有量到(儀器失效,不是 addon 的問題;沒量到不等於通過):`)
  for (const r of instrument) console.error(`   - ${r.t.name}(${r.t.storyId}):${r.reason}`)
}
if (!results.length) console.error(`✗ ${INSTRUMENT_FAIL_MARKER}:沒有任何案例跑過`)
if (staticServer) await staticServer.stop()
process.exit(results.length && passed.length === results.length ? 0 : 1)
