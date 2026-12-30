#!/usr/bin/env node
/**
 * @gate-contract
 *   保證: lib/launch-browser.mjs 的 openStory(全部瀏覽器閘共用的「story 真的渲染完成」唯一實作)只在 Storybook 回報這則 story 渲染完成(含 play)、畫面健康、被等的元素出現、版面靜止之後才回傳;任何一項等不到或不成立都丟 StoryRenderInstrumentError,訊息點名 story id、附 Storybook 錯誤原文與 404 路徑,並聲明不是產品裁決 —— 絕不回成功、絕不靜默略過
 *   紅: 不存在的 story id、被擋的 story 檔(伺服器 404 / 請求被中斷)、永遠渲染不完、play 還沒跑完、渲染完是空畫面、頁面例外、等的元素不出現、版面永遠不靜止、卡在 afterEach 卻沒允許、允許 afterEach 時卡在 rendering、管理介面 iframe 裡是錯誤頁 / 404 / 找不到 iframe、iframe 裡完成的是別的 story —— 任一題若被 openStory / waitForStoryRender 判成成功(或錯誤種類 / 點名 / 404 清單不對)即 exit 1;寫錯選項(finishedPhases 給 play 之前的 phase、沒有 story id)必須丟 TypeError。把 helper 的副本逐項弄壞(拿掉 render phase 等待、拿掉錯誤頁判定、拿掉 404 清單、靜止判定不看 DOM 變動、改回固定睡眠、拿掉 render-health、忽略 waitFor、忽略 finishedPhases、previewFrame 不換量測對象、previewFrame 的靜止判定不看外層管理介面、不比對 story id)各自至少讓一題紅
 *   紅(圖片就緒,2026-10-14):圖片連不到 / 元件 onerror 自己拆掉 <img> / 永遠不回應 / CSS 背景圖連不到 → 必須 image-failed / image-timeout 並點名網址;
 *       'network' 取法下示範圖主機連不到 → image-failed 點名網址;同一頁換取法、寫錯 demoImages / images → TypeError;
 *       示範圖主機上**真站沒有的網址**(實測 404:/seed/inspector-16/9/800/600)在兩種取法下都必須是同一個判定 ——
 *       確定性破圖、列進 deterministicFailures(本機取法就地回 404、不替它捏造一張圖;遠端取法真站回 404 也不得判成 image-failed);
 *       互動後「先 new Image() 預載、載完才掛上」與「圖載完才縮放置中」兩種形狀,waitForImages 回傳時必須已經是載完 / 縮放後的畫面
 *       (只判圖不等靜止的對照組量到還沒掛上 / 還是 100%);寫已提交基準圖的程式沒有明寫 demoImages → 紅。
 *       把 lib 的副本逐項弄壞(不等圖、拿掉請求帳本、不看 CSS 背景圖、靜止最後一格不複查、失敗一律當確定性、
 *       不做示範圖代換、替真站沒有的網址捏造圖、waitForImages 不等靜止)各自至少讓一題紅
 *   紅(程式片段就緒,BL-1283):延遲載入的內容還在下載、或片段到了但 React 還壓著沒放上畫面就回傳;片段永遠不回應卻沒丟 code-timeout 點名網址;
 *       片段帶來的壞圖沒被判成 image-failed;點開才下載的片段,settleAfterInteraction / waitForImages 沒等 —— 任一成立即紅(同一題帶 code: false 必須量到還沒出現,證明真的晚到);
 *       一直停在載入畫面的示範(永遠不會好的 Suspense)與 React 一直在更新的畫面必須照常回傳,不得等到逾時
 *   紅(計時器帳本 / 截圖前的確定性,2026-10-14):滑過後 600ms 才掛上的提示、渲染排下 700ms 才出現的提示,帶 pendingTimers 卻在提示出現 / 淡入跑完前回傳;
 *       已取消或超過門檻(2000ms)的計時器擋住靜止;輪詢式短計時器被當成「已經停了」;要求看帳本、文件裡沒有帳本卻沒丟 timer-ledger;
 *       prepareStableScreenshot 之後轉圈(CSS 動畫或 SVG SMIL)相隔 350ms 的兩張不同、清快取後縮小顯示的圖畫成空白;圖片就緒又呼叫 decode() —— 任一成立即紅。
 *       對照組:不帶 pendingTimers 的同一題 5 次內可達「提示還沒出現」、沒先準備的轉圈(CSS / SMIL 各一)兩張不同、把 decode() 放回的副本被靜態查抓到
 *   綠: 正常 story 必須成功;圖晚 2.5 秒到、CSS 背景圖晚 2 秒到、版面長完才掛上的晚到圖、互動後才掛上的圖都必須等到(關掉 images 的對照量到還沒載完);
 *       RFC 保留名稱與同源 404 照拍(列在 deterministicFailures)、視窗外 lazy 圖不等;示範圖主機預設換成同尺寸本機合成圖(321×123);story 檔故意晚 3 秒才到(同一段固定睡 600ms 必然看不到)、play 1.5 秒後才把焦點移走、渲染完成後版面還要長 45 個影格、允許 afterEach 時卡在 afterEach 的 story、管理介面 iframe 裡的 story、preview 靜止但管理介面還要重畫 45 個影格、preview 等待途中自己重新載入一次,都必須等到並成功 —— 全部是本機造的合成 Storybook 頁(startA11yStaticServer 供檔 + page.route 攔截),判定只看訊號本身、與機器快慢無關;有 storybook-static 時另在真實建置上驗同樣三題(真實 story 成功、不存在的 id、被擋的 story 檔)。同檔另驗同一支 lib 的指標落點(2026-10-01):ownSurfacePosition 必須點在觸發欄位自己的表面(不在 Tag / 頭像 / 按鈕 / Radix 觸發點上)、整格被蓋住回 ok:false,parkPointer 必須停在沒有滑過反應的位置 —— 合成頁與真實建置(PeoplePicker「多人 × 欄位內搜尋」第 3 格正中央是頭像)兩面:指標停在正中央、或點完留在原地就開下一則,必須重現「名片卡打開、蓋住下一格」;停在 ownSurfacePosition 給的點一樣久、或先 parkPointer 再開,必須不開、下一格點得到
 *
 * 為什麼有這支(2026-09-25):四支閘各自長出一份「等 story 真的畫完」,收斂成 openStory 之後,
 * 原本散在各閘 selftest 裡驗「等待本身」的對照組(focus-geometry 的不存在 id / 刪 chunk、overflow 的晚到 +N /
 * 永遠渲染不完 / 永遠不靜止)跟著共用實作搬到這裡 —— 一份實作、一份對照組(M17)。
 *
 * Run: `node scripts/tests/test-open-story.mjs [--static-dir <Storybook 建置>] [--require-storybook-build]`
 *   預設另驗 ./storybook-static(存在時);`--require-storybook-build`(CI 用)= 沒有建置就紅,不准只跑合成頁。
 * @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M32 「任何 `page.goto` 之後要抓元素的閘,一律等**那個元素本身**(`waitForSelector`)」
 * @implements packages/design-system/ds-canonical/rules/story-rules.md#Storybook 版本與匯入路徑 「`throwPlayFunctionExceptions` 預設為 `false`，須由 `openStory` 檢查渲染錯誤，畫面出現不能證明互動測試通過。」
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { startA11yStaticServer } from '../lib/a11y-static-server.mjs'
import { managedScriptPathsOnDisk } from '../lib/script-placement.mjs'
import { classifyImageFailure, demoImagePng, demoImageRoute, demoImageSize, describeDeterministicImageFailures, describeUnsettled, installPendingTimerLedger, launchBrowser, openStory, ownSurfacePosition, parkPointer, PENDING_TIMER_HORIZON_MS, prepareStableScreenshot, serveDemoImagesLocally, settleAfterInteraction, StoryRenderInstrumentError, trackImageRequests, untilSettled, waitForDocsRender, waitForFocusStable, waitForImages, waitForStoryRender } from '../lib/launch-browser.mjs'
import { maskComments } from '../lib/source-comments.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const ARGV = process.argv.slice(2)
const staticDirArg = ARGV.find((a) => a.startsWith('--static-dir='))?.slice('--static-dir='.length)
  ?? (ARGV.includes('--static-dir') ? ARGV[ARGV.indexOf('--static-dir') + 1] : null)
const STORYBOOK_BUILD = resolve(ROOT, staticDirArg ?? 'storybook-static')
const REQUIRE_BUILD = ARGV.includes('--require-storybook-build')

// ── 合成的 Storybook 預覽頁 ─────────────────────────────────────────────────
// 照 Storybook 8 的外觀造:`window.__STORYBOOK_PREVIEW__.currentRender = { id, phase }`、body class
// sb-show-preparing-story → sb-show-main / sb-show-errordisplay、#error-message / #error-stack。
// **load 事件之後**才以動態 import 載入 story 檔(真的 Storybook 也是),所以「load + 固定睡眠」必然早於 story 檔。
// 每則 story 是 assets/<id>.js:default(root) 渲染,可選 play(root)、afterEach(root)。phase 照 Storybook 8.6 的順序走(10.x 在 completed 前多一個 completing,一併模擬)
// loading → rendering → playing → played → completed → afterEach → finished(@storybook/core preview-api StoryRender.render),
// 而且跟真的一樣,畫出來就是 sb-show-main(renderToCanvas 呼叫 showMain),不等 finished。
const KNOWN = ['ok', 'late', 'blocked', 'hang', 'slow-play', 'empty', 'boom', 'restless', 'grow', 'chatty', 'stuck-after-each', 'reload-once', 'timer-reveal', 'swallowed-play', 'stuck-completing']
const PREVIEW_HTML = `<!doctype html><html><head><meta charset="utf-8"><title>synthetic preview</title></head>
<body class="sb-show-preparing-story">
<div id="storybook-root"></div>
<div class="sb-errordisplay"><h1 id="error-message"></h1><code id="error-stack"></code></div>
<script type="module">
const KNOWN = ${JSON.stringify(KNOWN)}
const id = new URLSearchParams(location.search).get('id')
const preview = window.__STORYBOOK_PREVIEW__ = { currentRender: null }
// Storybook 10 的 channel(on / emit);StoryRender 每換一個 phase 就 emit storyRenderPhaseChanged { newPhase, renderId, storyId }
const listeners = {}
window.__STORYBOOK_ADDONS_CHANNEL__ = { on: (ev, fn) => { (listeners[ev] ||= []).push(fn) }, emit: (ev, payload) => (listeners[ev] || []).forEach((fn) => fn(payload)) }
const setPhase = (render, phase) => { render.phase = phase; window.__STORYBOOK_ADDONS_CHANNEL__.emit('storyRenderPhaseChanged', { newPhase: phase, renderId: render.renderId, storyId: render.id }) }
const fail = (render, error) => {
  if (render) render.phase = 'errored'
  document.getElementById('error-message').textContent = error.message
  document.getElementById('error-stack').textContent = String(error.stack || '')
  document.body.className = 'sb-show-errordisplay'
}
window.addEventListener('load', async () => {
  if (!KNOWN.includes(id)) return fail(null, new Error("Couldn't find story matching '" + id + "'."))
  const render = preview.currentRender = { id, phase: 'loading', renderId: Date.now() }
  let mod
  try { mod = await import('./assets/' + id + '.js') } catch (error) { return fail(render, error) }
  const root = document.getElementById('storybook-root')
  try {
    render.phase = 'rendering'
    await mod.default(root)
    document.body.className = 'sb-show-main'
    render.phase = 'playing'
    // swallowPlayError:Storybook 10 核心預設 throwPlayFunctionExceptions: false 的形狀 —— play 拋錯只 emit errored /
    // playFunctionThrewException、console.error,phase 照樣走完 completing → completed → afterEach → finished,不顯示錯誤頁
    if (mod.play && mod.swallowPlayError) {
      try { await mod.play(root); render.phase = 'played' } catch (error) {
        setPhase(render, 'errored')
        window.__STORYBOOK_ADDONS_CHANNEL__.emit('playFunctionThrewException', { name: error.name, message: error.message })
        console.error(error)
        setPhase(render, 'completing')
      }
    } else if (mod.play) { await mod.play(root); render.phase = 'played' }
    // Storybook 10:completed 之前的 completing 用計時器等有限動畫(假時鐘暫停下停在這裡);stuckCompleting 模擬那個形狀
    render.phase = 'completing'
    if (mod.stuckCompleting) await new Promise(() => {})
    render.phase = 'completed'
    render.phase = 'afterEach'
    if (mod.afterEach) await mod.afterEach(root)
  } catch (error) { return fail(render, error) }
  render.phase = 'finished'
})
</script></body></html>`

// 合成的管理介面(index.html 的外觀):側欄 + #storybook-preview-iframe,iframe 開 path=/story/<id> 那一則
const MANAGER_HTML = `<!doctype html><html><head><meta charset="utf-8"><title>synthetic manager</title></head>
<body><nav id="sidebar"><p>Sidebar</p></nav>
<iframe id="storybook-preview-iframe" title="preview" style="width:800px;height:600px;border:0"></iframe>
<script>
const path = new URLSearchParams(location.search).get('path') || ''
const match = path.match(/^\\/story\\/(.+)$/)
const frameEl = document.getElementById('storybook-preview-iframe')
const src = 'iframe.html?id=' + encodeURIComponent(match ? match[1] : '') + '&viewMode=story'
// late=1:管理介面的 load 結束後才掛上 iframe,而且馬上取它的 window(真的 Storybook 兩樣都是:load 不等它、傳訊時會取)
if (new URLSearchParams(location.search).get('late') === '1') {
  frameEl.remove()
  addEventListener('load', () => setTimeout(() => { frameEl.src = src; document.body.append(frameEl); void frameEl.contentWindow }))
} else frameEl.src = src
// busy=1:preview 回報 finished 之後,管理介面自己還要再重畫 45 個影格(外掛面板收到結果後更新的形狀)才標 data-manager-ready
if (new URLSearchParams(location.search).get('busy') === '1') {
  const poll = () => {
    if (frameEl.contentWindow?.__STORYBOOK_PREVIEW__?.currentRender?.phase !== 'finished') return requestAnimationFrame(poll)
    let hops = 45
    const hop = () => requestAnimationFrame(() => {
      document.getElementById('sidebar').style.width = (200 + hops) + 'px'
      if (--hops > 0) return hop()
      document.body.setAttribute('data-manager-ready', '')
    })
    hop()
  }
  requestAnimationFrame(poll)
}
</script></body></html>`

const STORIES = {
  ok: `export default (root) => { root.innerHTML = '<button type="button">Save</button>' }`,
  late: `export default (root) => { root.innerHTML = '<p data-late>Quarterly report</p>' }`,
  // blocked:故意不寫檔 → 伺服器 404(模擬「刪掉 story 的 chunk」)
  hang: `export default (root) => { root.innerHTML = '<p>Loading invoices</p>'; return new Promise(() => {}) }`,
  'slow-play': `export default (root) => { root.innerHTML = '<button type="button">Keep</button><button type="button" data-delete>Delete file</button>' }
export const play = (root) => new Promise((resolve) => setTimeout(() => { root.querySelector('[data-delete]').focus(); resolve() }, 1500))`,
  empty: `export default () => {}`,
  // Storybook 10 形狀:play 拋錯被吞(phase 照樣走到 finished、沒有錯誤頁)—— 2026-11-25 升級當天 9 個檔的 play 就是這樣靜默失敗
  'swallowed-play': `export default (root) => { root.innerHTML = '<p>Release checklist</p>' }
export const swallowPlayError = true
export const play = async () => { throw new TypeError("Failed to resolve module specifier '[object Object]'") }`,
  boom: `export default (root) => new Promise((resolve) => {
  root.innerHTML = '<p>Sprint board</p>'
  setTimeout(() => { throw new Error('synthetic render exception') }, 0)
  setTimeout(resolve, 50)
})`,
  restless: `export default (root) => {
  root.innerHTML = '<p data-tick="0">Live cursor</p>'
  let n = 0
  const tick = () => { root.firstChild.setAttribute('data-tick', String(++n)); requestAnimationFrame(tick) }
  requestAnimationFrame(tick)
}`,
  // 渲染完成後仍不停動態載入 script(每 30ms 一個)—— 換頁時這些請求還在路上,會被導覽中斷
  chatty: `export default (root) => {
  root.innerHTML = '<p>Activity feed</p>'
  let n = 0
  setInterval(() => { import('./ok.js?n=' + (++n)).catch(() => {}) }, 30)
}`,
  // 渲染完成後再經 45 個影格「量寬 → 改樣式」才長出「+3」(overflow-indicator 真實發生過的形狀)
  grow: `export default (root) => {
  root.innerHTML = '<div style="display:flex;width:200px;overflow:hidden"><span>Alice</span><span>Bob</span><span data-plus></span></div>'
  let hops = 45
  const hop = () => requestAnimationFrame(() => {
    root.firstChild.style.maxWidth = (200 - hops) + 'px'
    if (--hops > 0) return hop()
    root.querySelector('[data-plus]').textContent = '+3'
  })
  hop()
}`,
  // afterEach 永遠不結束(假時鐘暫停下 a11y addon 的 afterEach 就是這樣:靠計時器推進)
  'stuck-after-each': `export default (root) => { root.innerHTML = '<p data-stuck>Audit log</p>' }
export const afterEach = () => new Promise(() => {})`,
  // completing 永遠不結束(Storybook 10 在 completing 以計時器等動畫;假時鐘暫停下就停在這裡)
  'stuck-completing': `export default (root) => { root.innerHTML = '<p data-stuck>Billing export</p>' }
export const stuckCompleting = true`,
  // 第一次載入時 preview 自己重新載入一次(管理介面離開渲染完整的 docs 頁時 Storybook 會這樣做),第二次才畫完
  'reload-once': `export default (root) => {
  if (!sessionStorage.getItem('open-story-reload-once')) {
    sessionStorage.setItem('open-story-reload-once', '1')
    root.innerHTML = '<p>Reconnecting</p>'
    return new Promise(() => setTimeout(() => location.reload(), 300))
  }
  root.innerHTML = '<p data-reloaded>Inbox synced</p>'
}`,
  // 渲染排下 700ms 的計時器才掛上提示、再淡入 150ms(TooltipProvider delayDuration 的形狀):計時器到點前 DOM 完全不動
  'timer-reveal': `export default (root) => {
  root.innerHTML = '<button type="button">Export CSV</button>'
  window.setTimeout(() => {
    const tip = document.createElement('div')
    tip.setAttribute('role', 'tooltip'); tip.setAttribute('data-reveal', '')
    tip.style.cssText = 'transition: opacity 150ms linear; opacity: 0'
    tip.textContent = 'Exports the 248 filtered rows'
    root.appendChild(tip)
    requestAnimationFrame(() => requestAnimationFrame(() => { tip.style.opacity = '1' }))
  }, 700)
}`,
}

const work = mkdtempSync(join(tmpdir(), 'open-story-meta-'))
const fixture = join(work, 'synthetic-preview')
mkdirSync(join(fixture, 'assets'), { recursive: true })
writeFileSync(join(fixture, 'iframe.html'), PREVIEW_HTML)
writeFileSync(join(fixture, 'manager.html'), MANAGER_HTML)
for (const [id, source] of Object.entries(STORIES)) writeFileSync(join(fixture, 'assets', `${id}.js`), source)

let failures = 0
const results = []
const check = (label, ok, detail = '') => {
  results.push({ label, ok })
  if (!ok) failures++
  console.log(`${ok ? '✓' : '✗'} ${label}${detail ? ` —— ${detail}` : ''}`)
}
/** 跑一次 openStory:成功回 { ok:true, value },丟 StoryRenderInstrumentError 回 { ok:false, error };其他例外照丟(那是測試本身壞了)。 */
const attempt = async (page, url, options) => {
  try { return { ok: true, value: await openStory(page, url, options) } } catch (error) {
    if (error instanceof StoryRenderInstrumentError) return { ok: false, error }
    throw error
  }
}
/** 同 attempt,給 waitForStoryRender(不導覽,只等 target 裡這一則渲染完成) */
const attemptWait = async (target, options) => {
  try { return { ok: true, value: await waitForStoryRender(target, options) } } catch (error) {
    if (error instanceof StoryRenderInstrumentError) return { ok: false, error }
    throw error
  }
}
/** 呼叫端寫錯選項必須當場丟 TypeError(程式錯誤),不得被當成儀器失效、也不得默默退回預設 */
const throwsTypeError = async (fn) => { try { await fn(); return false } catch (error) { return error instanceof TypeError } }
const short = (text) => String(text).replace(/\s+/g, ' ').slice(0, 220)
const isInstrument = (r, kind) => !r.ok && r.error.kind === kind && r.error.message.includes('不是產品裁決')

const browser = await launchBrowser()
const server = await startA11yStaticServer({ rootDirectory: fixture, defaultFile: 'iframe.html', snapshot: false })
const url = (id) => `${server.origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story`
try {
  const page = await browser.newPage()
  console.log('── 合成 Storybook 頁(本機造、與機器快慢無關)──')

  // 1. 正常 story → 成功,而且回傳時畫面就是渲染完成的樣子
  const ok = await attempt(page, url('ok'), { probe: () => document.querySelector('#storybook-root button')?.textContent ?? null, notFound: server.notFound })
  check('正常 story → 成功(phase = finished,probe 量到渲染結果)', ok.ok && ok.value.phase === 'finished' && ok.value.probe === 'Save',
    ok.ok ? `phase=${ok.value.phase} probe=${ok.value.probe}` : short(ok.error.message))

  // 2. 不存在的 story id → 儀器失效,點名該 id,附 Storybook 錯誤原文
  const missing = await attempt(page, url('no-such-story'), { notFound: server.notFound })
  check('不存在的 story id → 儀器失效並點名、附 Storybook 錯誤原文',
    isInstrument(missing, 'storybook-error') && missing.error.message.includes('「no-such-story」') && missing.error.storybookError.includes("Couldn't find story matching"),
    missing.ok ? '被判成成功(錯)' : short(missing.error.message))

  // 3. story 檔 404(伺服器沒有這個檔)→ 儀器失效,列出 404 路徑
  const blocked = await attempt(page, url('blocked'), { notFound: server.notFound })
  check('story 檔 404 → 儀器失效並列出 404 路徑',
    isInstrument(blocked, 'storybook-error') && blocked.error.message.includes('「blocked」') && blocked.error.failedRequests.some((f) => f.startsWith('404 ') && f.endsWith('/assets/blocked.js')),
    blocked.ok ? '被判成成功(錯)' : short(blocked.error.message))

  // 3b. story 檔的請求被中斷(page.route abort,伺服器根本沒看到)→ 同樣儀器失效,列出失敗的請求
  await page.route(/\/assets\/ok\.js(\?.*)?$/, (route) => route.abort())
  const aborted = await attempt(page, url('ok'), { notFound: server.notFound })
  await page.unroute(/\/assets\/ok\.js(\?.*)?$/)
  check('story 檔請求被中斷(page.route)→ 儀器失效並列出失敗請求',
    isInstrument(aborted, 'storybook-error') && aborted.error.failedRequests.some((f) => f.startsWith('/assets/ok.js')),
    aborted.ok ? '被判成成功(錯)' : short(aborted.error.message))

  // 4. story 檔晚 3 秒才到 → 必須等到並成功;同一段「load + 固定睡 600ms」必然看不到(證明延遲有效)
  let held = 0
  const lateRoute = /\/assets\/late\.js(\?.*)?$/
  await page.route(lateRoute, async (route) => { held++; await new Promise((r) => setTimeout(r, 3000)); await route.continue().catch(() => {}) })
  await page.goto(url('late'), { waitUntil: 'load' })
  await page.waitForTimeout(600) // 固定等待:對照組:被淘汰的「載入後睡 600ms」
  const bySleep = await page.evaluate(() => Boolean(document.querySelector('[data-late]')))
  const late = await attempt(page, url('late'), { waitFor: '[data-late]', notFound: server.notFound })
  await page.unroute(lateRoute)
  check('story 檔晚 3 秒到 → openStory 等到並成功;固定睡 600ms 的寫法看不到',
    held >= 2 && !bySleep && late.ok && late.value.phase === 'finished',
    `攔到 ${held} 次;固定睡眠看到=${bySleep};openStory=${late.ok ? `成功(${late.value.ms}ms)` : short(late.error.message)}`)

  // 5. 渲染永遠走不完 → 儀器失效(不是逾時後當成功),訊息說得出停在哪個 phase
  const hang = await attempt(page, url('hang'), { timeoutMs: 1500, notFound: server.notFound })
  check('渲染永遠走不完 → 儀器失效(render-timeout),指出停在哪個 phase',
    isInstrument(hang, 'render-timeout') && hang.error.message.includes('「hang」') && hang.error.reason.includes('hang / rendering'),
    hang.ok ? '被判成成功(錯)' : short(hang.error.message))

  // 6. play 1.5 秒後才把焦點移到刪除鈕(FileItem 真實形狀)→ 回傳當下焦點必須已在刪除鈕(根節點早就有內容,只等「有內容」會提早回)
  const slow = await attempt(page, url('slow-play'), { probe: () => document.activeElement?.hasAttribute('data-delete') ?? false, notFound: server.notFound })
  check('play 還在跑時不回傳 → 回傳當下 play 已完成(焦點已在刪除鈕)',
    slow.ok && slow.value.probe === true,
    slow.ok ? `probe(焦點在刪除鈕)=${slow.value.probe}` : short(slow.error.message))

  // 7. 渲染完成但畫面是空的 → 儀器失效(render-health),不是「沒有東西可量 = 通過」
  const empty = await attempt(page, url('empty'), { notFound: server.notFound })
  check('渲染完成但根節點是空的 → 儀器失效(render-health)',
    isInstrument(empty, 'render-health') && empty.error.reason.includes('empty story root'),
    empty.ok ? '被判成成功(錯)' : short(empty.error.message))

  // 7b. play 拋錯但 phase 照樣走到 finished、沒有錯誤頁(Storybook 10 核心預設 throwPlayFunctionExceptions: false)
  //     → 儀器失效 render-errored,訊息帶 play 的錯誤原文;同一頁上「phase === finished 且沒有錯誤頁」這個 8.6 時代的代理會說「完成」(兩面)
  const swallowed = await attempt(page, url('swallowed-play'), { notFound: server.notFound })
  const proxySaysDone = await page.evaluate(() => window.__STORYBOOK_PREVIEW__?.currentRender?.phase === 'finished' && !document.body.classList.contains('sb-show-errordisplay'))
  check('play 拋錯被吞、phase 仍走到 finished → 儀器失效(render-errored)並附 play 原文;只看 phase 的代理會判成完成',
    isInstrument(swallowed, 'render-errored') && swallowed.error.storybookError.includes('play 拋錯') && proxySaysDone,
    `openStory=${swallowed.ok ? '成功(錯)' : short(swallowed.error.message)};phase 代理判完成=${proxySaysDone}`)

  // 8. 渲染期間拋出頁面例外 → 儀器失效
  const boom = await attempt(page, url('boom'), { notFound: server.notFound })
  check('渲染期間有頁面例外 → 儀器失效(render-health)',
    isInstrument(boom, 'render-health') && boom.error.reason.includes('synthetic render exception'),
    boom.ok ? '被判成成功(錯)' : short(boom.error.message))

  // 9. 等的元素永遠不出現 → 儀器失效(wait-for-timeout);等得到時照常成功(兩面)
  //    (2026-09-25:gotoStory 薄包裝已退役,原本這一題順帶驗它的相容回傳值,改驗 openStory 自己的兩面)
  const never = await attempt(page, url('ok'), { waitFor: '[data-never]', timeoutMs: 1000, notFound: server.notFound })
  const present = await attempt(page, url('ok'), { waitFor: '#storybook-root button', timeoutMs: 5000, notFound: server.notFound })
  check('waitFor 等不到 → 儀器失效(wait-for-timeout);等得到 → 成功',
    isInstrument(never, 'wait-for-timeout') && present.ok,
    `${never.ok ? 'openStory 被判成成功(錯)' : never.error.kind};等得到=${present.ok ? '成功' : present.error.kind}`)

  // 10. 版面永遠不靜止(每個影格都在改 DOM)→ 要求 settleFrames 時儀器失效;不要求時照常成功(兩面:紅的是靜止判定本身)
  const restless = await attempt(page, url('restless'), { settleFrames: 10, settleTimeoutMs: 1500, notFound: server.notFound })
  const restlessNoSettle = await attempt(page, url('restless'), { notFound: server.notFound })
  check('每個影格都在改 DOM → settleFrames 時儀器失效(dom-not-settled);不要求靜止時照常成功',
    isInstrument(restless, 'dom-not-settled') && restlessNoSettle.ok,
    `${restless.ok ? 'settleFrames 被判成成功(錯)' : short(restless.error.reason)};不要求靜止=${restlessNoSettle.ok ? '成功' : restlessNoSettle.error.kind}`)

  // 11. 渲染完成後版面還要長 45 個影格才出現「+3」→ settleFrames 必須等到(且看得到它等過:lateChanges > 0)
  const countPlus = () => [...document.querySelectorAll('#storybook-root *')].filter((e) => !e.children.length && /^\+\s*\d+$/.test((e.textContent || '').trim())).length
  const grown = await attempt(page, url('grow'), { settleFrames: 10, probe: countPlus, notFound: server.notFound })
  const phaseOnly = await attempt(page, url('grow'), { probe: countPlus, notFound: server.notFound })
  check('渲染完成後還在長的版面 → settleFrames 等到長完才量(抓到「+3」,且記到完成後的變動)',
    grown.ok && grown.value.probe === 1 && grown.value.settle.lateChanges > 0,
    `${grown.ok ? `抓到 ${grown.value.probe} 個,完成後變動 ${grown.value.settle.lateChanges} 次、等了 ${grown.value.settle.framesWaited} 格` : short(grown.error.message)};`
    + `只等渲染完成抓到 ${phaseOnly.ok ? phaseOnly.value.probe : phaseOnly.error.kind} 個(僅供對照)`)

  // 12. 上一則 story 在換頁途中還在發 script 請求(被導覽中斷 → net::ERR_ABORTED)→ 不得算成下一則的關鍵資源失敗
  //     (field-view 對照組 B 在真實建置上踩到:舊文件在「監聽掛上 → 新文件 commit」之間發的請求被記到新的一則頭上)。
  //     確定性:舊文件的請求一律卡住不回(page.route 不放行),新文件的導覽請求延後 500ms 才放行 —— 這 500ms 裡舊文件必然還在發請求。
  const heldImports = /\/assets\/ok\.js\?n=\d+$/
  let chattyHeld = 0
  await page.route(heldImports, () => { chattyHeld++ })
  // code: false:這一則只負責留下還在路上的請求;被卡住不回的片段本來就等不到,不是這一題要量的
  const chatty = await attempt(page, url('chatty'), { code: false, notFound: server.notFound })
  const navHold = /iframe\.html\?id=ok&viewMode=story&after=chatty$/
  await page.route(navHold, async (route) => { await new Promise((r) => setTimeout(r, 500)); await route.continue().catch(() => {}) })
  const heldBefore = chattyHeld
  const afterChatty = await attempt(page, `${url('ok')}&after=chatty`, { notFound: server.notFound })
  await page.unroute(navHold)
  await page.unroute(heldImports)
  check('上一則 story 換頁途中還在發 script 請求 → 被中斷的請求不算到下一則頭上',
    chatty.ok && chattyHeld - heldBefore > 0 && afterChatty.ok,
    `換頁期間舊文件發出 ${chattyHeld - heldBefore} 個請求;下一則=${afterChatty.ok ? '成功' : short(afterChatty.error.message)}`)

  // 13. finishedPhases(給「afterEach 靠計時器推進、假時鐘暫停下走不到 finished」的閘,例 menu-message-row):
  //     預設只認 finished → 卡在 afterEach 必須儀器失效;允許 afterEach 才成功並回報停在 afterEach。
  //     允許 afterEach 也**不得提早接受 play 之前的 phase**:卡在 rendering 照樣儀器失效、play 1.5 秒照樣等完;
  //     寫成更早的 phase(或空陣列)→ 呼叫當下 TypeError(程式錯誤,不是儀器失效)。
  const lateFocus = () => document.activeElement?.hasAttribute('data-delete') ?? false
  const stuckDefault = await attempt(page, url('stuck-after-each'), { timeoutMs: 1500, notFound: server.notFound })
  const stuckAllowed = await attempt(page, url('stuck-after-each'), { finishedPhases: ['afterEach', 'finished'], notFound: server.notFound })
  const hangAllowed = await attempt(page, url('hang'), { finishedPhases: ['afterEach', 'finished'], timeoutMs: 1500, notFound: server.notFound })
  const slowAllowed = await attempt(page, url('slow-play'), { finishedPhases: ['afterEach', 'finished'], probe: lateFocus, notFound: server.notFound })
  const earlyPhase = await throwsTypeError(() => openStory(page, url('ok'), { finishedPhases: ['playing'] }))
  const noPhase = await throwsTypeError(() => openStory(page, url('ok'), { finishedPhases: [] }))
  check('finishedPhases:卡在 afterEach → 預設儀器失效、允許 afterEach 才成功;允許了也不提早接受 play 之前的 phase;寫成更早的 phase → TypeError',
    isInstrument(stuckDefault, 'render-timeout') && stuckDefault.error.reason.includes('stuck-after-each / afterEach')
      && stuckAllowed.ok && stuckAllowed.value.phase === 'afterEach'
      && isInstrument(hangAllowed, 'render-timeout') && hangAllowed.error.reason.includes('hang / rendering')
      && slowAllowed.ok && slowAllowed.value.probe === true
      && earlyPhase && noPhase,
    `預設=${stuckDefault.ok ? '成功(錯)' : stuckDefault.error.kind};允許 afterEach=${stuckAllowed.ok ? stuckAllowed.value.phase : short(stuckAllowed.error.message)};`
    + `卡在 rendering=${hangAllowed.ok ? '成功(錯)' : hangAllowed.error.kind};play 未完=${slowAllowed.ok ? `焦點已移 ${slowAllowed.value.probe}` : slowAllowed.error.kind};['playing'] / [] 丟 TypeError=${earlyPhase}/${noPhase}`)

  // 13b. Storybook 10 的 completing(play 跑完之後):卡在 completing → 預設與只允許 afterEach 都儀器失效;允許 completing 才成功
  const compDefault = await attempt(page, url('stuck-completing'), { timeoutMs: 1500, notFound: server.notFound })
  const compAfterEachOnly = await attempt(page, url('stuck-completing'), { finishedPhases: ['afterEach', 'finished'], timeoutMs: 1500, notFound: server.notFound })
  const compAllowed = await attempt(page, url('stuck-completing'), { finishedPhases: ['completing', 'completed', 'afterEach', 'finished'], notFound: server.notFound })
  const hangCompAllowed = await attempt(page, url('hang'), { finishedPhases: ['completing', 'finished'], timeoutMs: 1500, notFound: server.notFound })
  check('finishedPhases:卡在 completing(10.x)→ 預設與只允許 afterEach 都儀器失效;允許 completing 才成功;允許了也不提早接受 rendering',
    isInstrument(compDefault, 'render-timeout') && compDefault.error.reason.includes('stuck-completing / completing')
      && isInstrument(compAfterEachOnly, 'render-timeout')
      && compAllowed.ok && compAllowed.value.phase === 'completing'
      && isInstrument(hangCompAllowed, 'render-timeout') && hangCompAllowed.error.reason.includes('hang / rendering'),
    `預設=${compDefault.ok ? '成功(錯)' : compDefault.error.kind};只允許 afterEach=${compAfterEachOnly.ok ? '成功(錯)' : compAfterEachOnly.error.kind};`
    + `允許 completing=${compAllowed.ok ? compAllowed.value.phase : short(compAllowed.error.message)};卡在 rendering=${hangCompAllowed.ok ? '成功(錯)' : hangCompAllowed.error.kind}`)

  // 14. previewFrame(管理介面):導覽 manager.html,3–9 步在 #storybook-preview-iframe 的內容框架裡做
  const mgr = (id) => `${server.origin}/manager.html?path=${encodeURIComponent(`/story/${id}`)}`
  const PREVIEW = '#storybook-preview-iframe'
  const framed = await attempt(page, mgr('ok'), {
    previewFrame: PREVIEW, waitFor: '#storybook-root button', settleFrames: 5,
    probe: () => document.querySelector('#storybook-root button')?.textContent ?? null, notFound: server.notFound,
  })
  check('previewFrame:管理介面裡的 story → 在 preview iframe 裡等到渲染完成,waitFor / 靜止 / probe 都在 iframe 裡做,回傳的 frame 就是那個 iframe',
    framed.ok && framed.value.phase === 'finished' && framed.value.storyId === 'ok' && framed.value.probe === 'Save'
      && framed.value.frame !== page.mainFrame() && framed.value.frame.parentFrame() === page.mainFrame(),
    framed.ok ? `phase=${framed.value.phase} storyId=${framed.value.storyId} probe=${framed.value.probe}` : short(framed.error.message))
  // 14b. preview 已 finished 且自己靜止,但**管理介面**還要重畫 45 個影格 → 靜止判定必須連外層一起等(probe 看得到外層的 data-manager-ready,且記到變動)
  const managerReady = () => window.parent.document.body.hasAttribute('data-manager-ready')
  const busyManager = await attempt(page, `${mgr('ok')}&busy=1`, { previewFrame: PREVIEW, settleFrames: 10, probe: managerReady, notFound: server.notFound })
  check('previewFrame:preview 靜止但管理介面還在重畫 → 靜止判定等到兩份文件都停(抓到 data-manager-ready,且記到外層的變動)',
    busyManager.ok && busyManager.value.probe === true && busyManager.value.settle.lateChanges > 0,
    busyManager.ok ? `外層就緒=${busyManager.value.probe},等待期間變動 ${busyManager.value.settle.lateChanges} 次、等了 ${busyManager.value.settle.framesWaited} 格` : short(busyManager.error.message))

  // 14c. iframe 那一頁晚 0.7 秒才回:管理介面的 load 不等它,拿到 iframe 時裡面還是空白文件。等待要掛在換進來的那一頁上(0.1.0-beta.168:
  //      CI 的主題切換檢查等滿 30 秒才說沒渲染完,最後看到的卻是 finished)。三個入口都要過;弄壞的那一份(不等換頁)必須等到上限
  const LATE_PREVIEW = /\/iframe\.html/
  const onBlank = async (run, html = '') => {
    await page.goto(`${server.origin}/manager.html?path=`, { waitUntil: 'load' })
    await page.route(LATE_PREVIEW, async (route) => { await new Promise((r) => setTimeout(r, 700)); await (html ? route.fulfill({ contentType: 'text/html', body: html }) : route.continue()).catch(() => {}) })
    try { return await run() } finally { await page.unroute(LATE_PREVIEW) }
  }
  /** 拿掉再掛一個新的 iframe,趁裡面還是空白文件就交出去 */
  const blankFrame = async (id) => {
    await page.evaluate((src) => { const old = document.querySelector('iframe'), el = old.cloneNode(); el.src = src; old.replaceWith(el); void el.contentWindow }, `iframe.html?id=${id}&viewMode=story`)
    return (await page.waitForSelector(PREVIEW, { state: 'attached' })).contentFrame()
  }
  const DOCS_HTML = `<!doctype html><body class="sb-show-main"><div id="storybook-docs"></div><script>setTimeout(() => { document.getElementById('storybook-docs').innerHTML = '<p>Docs</p>'; window.__STORYBOOK_PREVIEW__ = { currentRender: { id: 'ok--docs', type: 'docs' } } }, 300)</script></body>`
  const lateOpen = await onBlank(() => attempt(page, `${mgr('ok')}&late=1`, { previewFrame: PREVIEW, timeoutMs: 5000, notFound: server.notFound }))
  const lateStory = await onBlank(async () => attemptWait(await blankFrame('ok'), { storyId: 'ok', timeoutMs: 5000, notFound: server.notFound }))
  const lateDocs = await onBlank(async () => waitForDocsRender(await blankFrame('ok--docs'), { docsId: 'ok--docs', timeoutMs: 5000 }).then((v) => v.docsId, (e) => e), DOCS_HTML)
  const stillHung = await onBlank(async () => attemptWait(await blankFrame('hang'), { storyId: 'hang', timeoutMs: 2500, notFound: server.notFound }))
  await page.route(LATE_PREVIEW, () => {})
  const neverLeft = await attempt(page, `${mgr('ok')}&late=1`, { previewFrame: PREVIEW, timeoutMs: 1500, notFound: server.notFound })
  await page.unroute(LATE_PREVIEW)
  check('previewFrame:iframe 的頁面晚 0.7 秒才回,openStory / waitForStoryRender / waitForDocsRender 都等得到;真的沒渲染完照樣 render-timeout、一直沒換頁 → preview-frame',
    lateOpen.ok && lateOpen.value.phase === 'finished' && lateStory.ok && lateDocs === 'ok--docs'
      && isInstrument(stillHung, 'render-timeout') && stillHung.error.reason.includes('hang / rendering')
      && isInstrument(neverLeft, 'preview-frame') && neverLeft.error.reason.includes('空白文件'),
    `openStory=${lateOpen.ok ? lateOpen.value.phase : short(lateOpen.error.message)};story=${lateStory.ok ? lateStory.value.phase : short(lateStory.error.message)};docs=${typeof lateDocs === 'string' ? lateDocs : short(lateDocs.message)};`
      + `沒渲染完=${stillHung.ok ? '成功(錯)' : stillHung.error.kind};沒換頁=${neverLeft.ok ? '成功(錯)' : neverLeft.error.kind}`)

  // 15. previewFrame 的失敗面:iframe 裡是錯誤頁 → storybook-error(逾時給 60 秒:kind 是錯誤頁而不是 render-timeout / wait-for-timeout,
  //     就證明它沒有等到逾時 —— 與機器快慢無關);story 檔 404 → 列出 404;iframe 本身不存在 → preview-frame;不知道等哪一則 → TypeError
  const framedMissing = await attempt(page, mgr('no-such-story'), { previewFrame: PREVIEW, waitFor: '#storybook-root button', timeoutMs: 60_000, notFound: server.notFound })
  const framedBlocked = await attempt(page, mgr('blocked'), { previewFrame: PREVIEW, timeoutMs: 60_000, notFound: server.notFound })
  const noFrame = await attempt(page, url('ok'), { previewFrame: '#no-such-iframe', timeoutMs: 1000, notFound: server.notFound })
  const noStoryId = await throwsTypeError(() => openStory(page, `${server.origin}/manager.html`, { previewFrame: PREVIEW }))
  check('previewFrame:錯誤頁不等到逾時(storybook-error)、404 列出路徑、找不到 iframe → preview-frame、不知道等哪一則 → TypeError',
    isInstrument(framedMissing, 'storybook-error') && framedMissing.error.storybookError.includes("Couldn't find story matching 'no-such-story'")
      && isInstrument(framedBlocked, 'storybook-error') && framedBlocked.error.failedRequests.some((f) => f.startsWith('404 ') && f.endsWith('/assets/blocked.js'))
      && isInstrument(noFrame, 'preview-frame') && noStoryId,
    `不存在的 id=${framedMissing.ok ? '成功(錯)' : framedMissing.error.kind};404=${framedBlocked.ok ? '成功(錯)' : framedBlocked.error.failedRequests.join(',') || framedBlocked.error.kind};`
    + `沒有 iframe=${noFrame.ok ? '成功(錯)' : noFrame.error.kind};沒有 story id 丟 TypeError=${noStoryId}`)

  // 16. waitForStoryRender:**不是導覽觸發的**切換(管理介面點側欄;storybook-docs-race 用)—— 與 openStory 第 3 步同一份判定
  //   a. preview 在等待中自己重新載入一次(離開渲染完整的 docs 頁時 Storybook 會這樣做)→ 仍在新的執行環境裡等到
  //   b. iframe 裡渲染完成的是**別的** story → 儀器失效並說出最後看到哪一則(「有某一則渲染完成」≠「這一則」)
  //   c. 切到 404 的 story 檔 / 不存在的 id → storybook-error,404 取自伺服器帳本(切換前記下的長度起算)
  //   d. 沒給 storyId / target 不是 Page 或 Frame → TypeError
  const base = await attempt(page, mgr('ok'), { previewFrame: PREVIEW, notFound: server.notFound })
  if (!base.ok) {
    check('waitForStoryRender 的前置:管理介面開得起來', false, short(base.error.message))
  } else {
    const frame = base.value.frame
    // 等 iframe 真的換頁才回來:前一則停在錯誤頁時,慢機器上還沒換頁就開始等,讀到的是前一則的錯誤(2026-12-23 CI 紅一次)
    const switchTo = async (id) => {
      const moved = page.waitForEvent('framenavigated', { predicate: (f) => f === frame })
      await frame.evaluate((target) => { location.href = target }, `iframe.html?id=${encodeURIComponent(id)}&viewMode=story`).catch(() => {})
      await moved
    }
    let frameNavigations = 0
    const countNavigations = (f) => { if (f === frame) frameNavigations++ }
    page.on('framenavigated', countNavigations)
    await switchTo('reload-once')
    const reloaded = await attemptWait(frame, { storyId: 'reload-once', notFound: server.notFound })
    page.off('framenavigated', countNavigations)
    const reloadedShown = await frame.evaluate(() => Boolean(document.querySelector('[data-reloaded]'))).catch(() => false)
    const wrong = await attemptWait(frame, { storyId: 'grow', timeoutMs: 1000, notFound: server.notFound })
    const ledger = server.notFound.length
    await switchTo('blocked')
    const blockedWait = await attemptWait(frame, { storyId: 'blocked', notFound: server.notFound, notFoundFrom: ledger })
    await switchTo('no-such-story')
    const missingWait = await attemptWait(frame, { storyId: 'no-such-story', notFound: server.notFound })
    const noId = await throwsTypeError(() => waitForStoryRender(frame, {}))
    const noTarget = await throwsTypeError(() => waitForStoryRender(null, { storyId: 'ok' }))
    check('waitForStoryRender:preview 途中重新載入仍等到、別的 story 完成不算、404 / 不存在的 id → storybook-error、寫錯參數 → TypeError',
      reloaded.ok && reloaded.value.phase === 'finished' && frameNavigations >= 2 && reloadedShown
        && isInstrument(wrong, 'render-timeout') && wrong.error.message.includes('「grow」') && wrong.error.reason.includes('reload-once / finished')
        && isInstrument(blockedWait, 'storybook-error') && blockedWait.error.failedRequests.includes('404 /assets/blocked.js')
        && isInstrument(missingWait, 'storybook-error') && missingWait.error.storybookError.includes("Couldn't find story matching 'no-such-story'")
        && noId && noTarget,
      `重新載入=${reloaded.ok ? `成功(frame 導覽 ${frameNavigations} 次,畫面${reloadedShown ? '是' : '不是'}第二次載入)` : short(reloaded.error.message)};`
      + `別的 story=${wrong.ok ? '成功(錯)' : wrong.error.kind};404=${blockedWait.ok ? '成功(錯)' : blockedWait.error.failedRequests.join(',') || blockedWait.error.kind};`
      + `不存在的 id=${missingWait.ok ? '成功(錯)' : `${missingWait.error.kind}(${short(missingWait.error.storybookError)})`};TypeError=${noId}/${noTarget}`)
  }

  // ── settleAfterInteraction:互動之後等靜止(2026-09-25,待辦總帳 C5)──────────────────────────────
  // 取代「點開浮層後固定睡 N 毫秒」。兩面都要成立才算這支 helper 有用(M32:對照組要打在真的判準上):
  //   (a) 點了之後浮層要**好幾個影格**才出現(每格都在改 DOM,模擬慢機器上一格一格推進的更新):固定睡 260ms 看不到浮層
  //       —— 這正是 overlay-footer-gutter / dialog-height 把「還沒開」讀成「不適用」的形狀;helper 等得到。
  //   (b) 浮層出現後跑 400ms 開啟過渡:固定睡 260ms 量到過渡中途的值;helper 等到過渡跑完。
  //   (c) 點了什麼都沒發生:helper 很快回來、ok,頁面上沒有浮層(「這一下沒開出東西」是可靠結論)。
  //   (d) 版面永遠不靜止:helper 回 ok:false(呼叫端當儀器失效),不得回 ok。
  //   (e) 寫錯參數 → TypeError。
  {
    // 沿用同一個分頁(--single-process 下不開第二個 context / 分頁,見 lib/launch-browser.mjs);setContent 不走網路
    const interactionPage = page
    const INTERACTION_HTML = `<!doctype html><html><head><style>
      #ov { transition: opacity 400ms linear; opacity: 0 } #ov.on { opacity: 1 }
    </style></head><body>
      <button id="late">慢慢開</button><button id="fade">淡入</button><button id="noop">沒反應</button><button id="busy">一直變</button>
      <div id="progress"></div>
      <script>
      // IIFE:setContent 以 document.write 換內容、全域物件沿用,頂層 const 第二次宣告會讓整段腳本拋錯(按鈕全沒反應)
      (() => {
        const mount = () => { const d = document.createElement('div'); d.id = 'ov'; d.textContent = 'overlay'; document.body.appendChild(d); requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add('on'))) }
        document.getElementById('late').onclick = () => { let n = 0; const step = () => { document.getElementById('progress').textContent = String(++n); if (n < 45) requestAnimationFrame(step); else mount() }; requestAnimationFrame(step) }
        document.getElementById('fade').onclick = mount
        document.getElementById('busy').onclick = () => { const tick = () => { document.body.dataset.t = String(performance.now()); requestAnimationFrame(tick) }; tick() }
      })()
      </script></body></html>`
    const reset = () => interactionPage.setContent(INTERACTION_HTML)
    const overlayState = () => interactionPage.evaluate(() => { const d = document.getElementById('ov'); return d ? Number(getComputedStyle(d).opacity) : null })
    // (a)
    await reset(); await interactionPage.click('#late'); await interactionPage.waitForTimeout(260) // 固定等待:對照組:被淘汰的「互動後睡 260ms」
    const lateBySleep = await overlayState()
    await reset(); await interactionPage.click('#late')
    const lateSettle = await settleAfterInteraction(interactionPage, { frames: 10, capMs: 10_000 })
    const lateByHelper = await overlayState()
    // (b)
    await reset(); await interactionPage.click('#fade'); await interactionPage.waitForTimeout(260) // 固定等待:對照組:被淘汰的「互動後睡 260ms」
    const fadeBySleep = await overlayState()
    await reset(); await interactionPage.click('#fade')
    const fadeSettle = await settleAfterInteraction(interactionPage, { frames: 10, capMs: 10_000 })
    const fadeByHelper = await overlayState()
    // (c)
    await reset(); await interactionPage.click('#noop')
    const noopSettle = await settleAfterInteraction(interactionPage, { frames: 10, capMs: 10_000 })
    const noopState = await overlayState()
    // (d)
    // 等不到時說得出是誰一直在變;動畫另說(判定不看這些,只寫進訊息)
    await reset()
    await interactionPage.evaluate(() => { const again = () => { document.getElementById('progress').animate([{ opacity: 0 }, { opacity: 1 }], 300); setTimeout(again, 100) }; again() })
    const animatingSettle = await settleAfterInteraction(interactionPage, { frames: 10, capMs: 1500 })
    await interactionPage.goto('about:blank') // 收掉重跑動畫的迴圈
    await reset(); await interactionPage.click('#busy')
    const busySettle = await settleAfterInteraction(interactionPage, { frames: 10, capMs: 1500 })
    // (e)
    const badTarget = await throwsTypeError(() => settleAfterInteraction(null))
    const badFrames = await throwsTypeError(() => settleAfterInteraction(interactionPage, { frames: 0 }))
    await interactionPage.goto('about:blank') // 收掉「一直變」的 rAF 迴圈,不留給後面的題目
    check('settleAfterInteraction:慢慢開的浮層固定睡 260ms 看不到、helper 等得到;淡入過渡固定睡量到中途、helper 等到跑完;沒反應 → ok 且沒有浮層;永遠在變 → ok:false 並說出是哪個節點、哪個動畫;寫錯參數 → TypeError',
      lateBySleep === null && lateSettle.ok && lateByHelper === 1
        && fadeBySleep !== null && fadeBySleep < 1 && fadeSettle.ok && fadeByHelper === 1
        && noopSettle.ok && noopState === null
        && busySettle.ok === false && describeUnsettled(busySettle).includes('最近在變:body data-t')
        && animatingSettle.ok === false && describeUnsettled(animatingSettle).includes('動畫') && describeUnsettled(animatingSettle).includes('div[id=progress]')
        && badTarget && badFrames,
      `慢慢開:睡=${lateBySleep} helper=${lateByHelper}(${lateSettle.ok ? `ok,等 ${lateSettle.framesWaited} 格` : 'ok:false'});`
      + `淡入:睡=${fadeBySleep} helper=${fadeByHelper};沒反應:${noopSettle.ok ? 'ok' : 'ok:false'} 浮層=${noopState};`
      + `一直變:${busySettle.ok ? 'ok(錯)' : `ok:false(${describeUnsettled(busySettle)})`};一直跑動畫:${animatingSettle.ok ? 'ok(錯)' : `ok:false(${describeUnsettled(animatingSettle)})`};TypeError=${badTarget}/${badFrames}`)
  }

  // ── 計時器帳本:排隊中的短計時器也算「還沒停」(2026-10-14,visual-audit 滑過後固定睡 250ms / 開完固定睡 1200ms 的替代)──────
  // 靠計時器延後的反應(Tooltip 500ms 延遲開啟)在到點前 DOM 完全不動,只看影格的靜止判定看不到它。兩面都要成立(M32 第四題:與機器快慢無關):
  //   (a) 真實指標滑過 → 600ms 計時器才掛上提示、再淡入 150ms:不帶 pendingTimers 的 settle 回來時還沒有提示(5 次內可達);
  //       帶 pendingTimers 的 waitForImages 每次回來時提示都已在、淡入跑完(opacity 1),而且看得到它等過計時器(timerFrames > 0)
  //   (b) 已取消的計時器(clearTimeout,含用 clearInterval 清 setTimeout 的 id)不擋;(c) 延遲超過門檻的計時器不擋、也不被提早觸發
  //   (d) 輪詢式短計時器永遠在排隊 → settleAfterInteraction ok:false 並說出延遲;waitForImages 丟 dom-not-settled、點名 label 與延遲
  //   (e) 要求看帳本、文件裡卻沒有帳本 → 不得當成「沒有計時器」:ok:false timerLedgerMissing / kind 'timer-ledger'
  //   (f) openStory({ pendingTimers: true }):渲染排下的 700ms 延遲顯示等得到(關掉的同一則 5 次內可達「還沒出現」)
  //   (g) 帳本不改計時器行為:回傳 id、額外參數照傳、clearTimeout 照樣取消;寫錯參數 → TypeError
  {
    const TIMER_HTML = `<!doctype html><html><head><style>
      #tip { transition: opacity 150ms linear; opacity: 0 } #tip.on { opacity: 1 }
    </style></head><body>
      <button id="export" style="margin:80px">Export CSV</button><div id="out"></div>
      <script>(() => {
        let pendingTip = 0
        const btn = document.getElementById('export')
        btn.addEventListener('mouseenter', () => { pendingTip = setTimeout(() => {
          const d = document.createElement('div'); d.id = 'tip'; d.setAttribute('role', 'tooltip'); d.textContent = 'Exports the 248 filtered rows'
          document.body.appendChild(d); requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add('on')))
        }, 600) })
        btn.addEventListener('mouseleave', () => { clearTimeout(pendingTip); document.getElementById('tip')?.remove() })
      })()</script></body></html>`
    const tipState = () => page.evaluate(() => { const d = document.getElementById('tip'); return d ? Number(getComputedStyle(d).opacity) : null })
    const freshTimerPage = async ({ ledger }) => {
      await page.mouse.move(1, 1)
      await page.goto('about:blank')
      await page.setContent(TIMER_HTML)
      if (ledger) await installPendingTimerLedger(page, { currentDocument: true })
    }
    // (e) 先做:installPendingTimerLedger 會在這個分頁掛 init script(之後每份文件都有帳本),沒有帳本的文件只能在那之前造
    await freshTimerPage({ ledger: false })
    const missingSettle = await settleAfterInteraction(page, { frames: 10, pendingTimers: true })
    const untilMissing = await untilSettled(page, '滑過匯出鈕').then(() => null, (error) => error)
    let missingError = null
    try { await waitForImages(page, { pendingTimers: true, label: 'no-ledger' }) } catch (error) { missingError = error }
    // (a) 對照組:不帶 pendingTimers(= 修正前的判定),5 次內有一次回來時還沒有提示就算可達
    let bare = null
    for (let i = 0; i < 5; i++) {
      await freshTimerPage({ ledger: true })
      await page.hover('#export')
      const settled = await settleAfterInteraction(page, { frames: 10 })
      bare = { settled, tip: await tipState() }
      if (bare.tip === null) break
    }
    const withTimers = []
    for (let i = 0; i < 2; i++) {
      await freshTimerPage({ ledger: true })
      await page.hover('#export')
      const verdict = await waitForImages(page, { pendingTimers: true, label: 'export-tooltip' })
      withTimers.push({ tip: await tipState(), timerFrames: verdict.settle?.timerFrames ?? 0 })
    }
    // (h) untilSettled(BL-821,互動之後固定睡 N 毫秒的替代)= 同一份判定、等不到直接丟:沒有帳本 → timer-ledger;提示 600ms 後才掛上 → 回來時已在、淡入跑完
    await freshTimerPage({ ledger: true })
    await page.hover('#export')
    const untilTip = await untilSettled(page, '滑過匯出鈕').then(async (v) => ({ timerFrames: v.timerFrames ?? 0, tip: await tipState() }), (error) => ({ error }))
    // (b)(c)(g)
    await freshTimerPage({ ledger: true })
    const transparency = await page.evaluate(() => new Promise((resolve) => {
      const id = setTimeout((a, b) => { window.__sum = a + b }, 10, 2, 3)
      const cancelled = setTimeout(() => { window.__cancelled = true }, 800); clearTimeout(cancelled)
      const viaInterval = setTimeout(() => { window.__viaInterval = true }, 800); clearInterval(viaInterval)
      setTimeout(() => { window.__long = true }, 5000)
      resolve({ idOk: Number.isInteger(id) && id > 0 })
    }))
    const shortWait = await settleAfterInteraction(page, { frames: 10, pendingTimers: true })
    const afterShort = await page.evaluate(() => ({ sum: window.__sum ?? null, cancelled: window.__cancelled ?? false, viaInterval: window.__viaInterval ?? false, long: window.__long ?? false }))
    // (d)
    await freshTimerPage({ ledger: true })
    await page.evaluate(() => { const poll = () => setTimeout(poll, 100); poll() })
    const pollingSettle = await settleAfterInteraction(page, { frames: 10, capMs: 1500, pendingTimers: true })
    const untilPolling = await untilSettled(page, '按下重新整理', { capMs: 1500 }).then(() => null, (error) => error)
    let pollingError = null
    try { await waitForImages(page, { pendingTimers: true, settleTimeoutMs: 1500, label: 'polling-feed' }) } catch (error) { pollingError = error }
    await page.goto('about:blank') // 收掉輪詢迴圈
    // (f)
    const revealOpacity = () => { const d = document.querySelector('[data-reveal]'); return d ? getComputedStyle(d).opacity : null }
    let revealBare = null
    for (let i = 0; i < 5; i++) {
      revealBare = await attempt(page, url('timer-reveal'), { settleFrames: 10, probe: revealOpacity, notFound: server.notFound })
      if (!revealBare.ok || revealBare.value.probe === null) break
    }
    const revealRuns = [
      await attempt(page, url('timer-reveal'), { settleFrames: 10, pendingTimers: true, probe: revealOpacity, notFound: server.notFound }),
      await attempt(page, url('timer-reveal'), { settleFrames: 10, pendingTimers: true, probe: revealOpacity, notFound: server.notFound }),
    ]
    // (g) 寫錯參數
    const badOpen = await throwsTypeError(() => openStory(page, url('ok'), { settleFrames: 10, pendingTimers: 'yes' }))
    const badOpenFrames = await throwsTypeError(() => openStory(page, url('ok'), { pendingTimers: true }))
    const badWait = await throwsTypeError(() => waitForImages(page, { pendingTimers: true, settleFrames: 0 }))
    const badSettle = await throwsTypeError(() => settleAfterInteraction(page, { pendingTimers: 1 }))
    const badInstall = await throwsTypeError(() => installPendingTimerLedger(null))
    check('untilSettled:600ms 後才掛上的提示等得到(淡入跑完);永遠有計時器在排隊 → 丟 dom-not-settled、說出剛做了什麼與延遲;沒有帳本 → 丟 timer-ledger(都不當成「停了」)',
      untilTip.tip === 1 && untilTip.timerFrames > 0
        && untilPolling instanceof StoryRenderInstrumentError && untilPolling.kind === 'dom-not-settled' && untilPolling.message.includes('按下重新整理之後') && untilPolling.message.includes('100ms')
        && untilMissing instanceof StoryRenderInstrumentError && untilMissing.kind === 'timer-ledger',
      `提示=${untilTip.error ? short(untilTip.error.message) : `${untilTip.tip}(等計時器 ${untilTip.timerFrames} 格)`};輪詢=${untilPolling ? short(untilPolling.message) : '沒丟(錯)'};沒有帳本=${untilMissing ? untilMissing.kind : '沒丟(錯)'}`)
    check(`計時器帳本(門檻 ${PENDING_TIMER_HORIZON_MS}ms):滑過後 600ms 才掛上的提示 —— 只看影格的 settle 回來時還沒有(5 次內可達),帶 pendingTimers 的 waitForImages 兩次都等到提示在、淡入跑完`,
      bare?.settled.ok && bare.tip === null && withTimers.every((r) => r.tip === 1 && r.timerFrames > 0),
      `只看影格=${bare?.tip};帶計時器=${withTimers.map((r) => `${r.tip}(等計時器 ${r.timerFrames} 格)`).join(' / ')}`)
    check('計時器帳本:已取消的計時器(clearTimeout / clearInterval 清 setTimeout 的 id)與超過門檻的 5 秒計時器都不擋;帳本不改計時器行為(id、額外參數、取消照舊)',
      transparency.idOk && shortWait.ok && shortWait.framesWaited < 60 && afterShort.sum === 5 && !afterShort.cancelled && !afterShort.viaInterval && !afterShort.long,
      `ok=${shortWait.ok} 等了 ${shortWait.framesWaited} 格;參數=${afterShort.sum} 取消=${afterShort.cancelled}/${afterShort.viaInterval} 5 秒那個=${afterShort.long}`)
    check('計時器帳本:輪詢式 100ms 計時器永遠在排隊 → settleAfterInteraction ok:false 並說出 100ms;waitForImages 丟 dom-not-settled、點名 label 與延遲(儀器失效,不是「已經停了」)',
      pollingSettle.ok === false && (pollingSettle.pendingTimers ?? []).includes(100)
        && pollingError instanceof StoryRenderInstrumentError && pollingError.kind === 'dom-not-settled' && pollingError.message.includes('polling-feed') && pollingError.message.includes('100ms'),
      `settle=${pollingSettle.ok ? 'ok(錯)' : `ok:false 排隊 ${JSON.stringify(pollingSettle.pendingTimers)}`};waitForImages=${pollingError ? `${pollingError.kind ?? ''} ${short(pollingError.message)}` : '成功(錯)'}`)
    check("計時器帳本:要求看帳本、文件裡卻沒有 → ok:false timerLedgerMissing / waitForImages 丟 kind 'timer-ledger'(不當成沒有計時器)",
      missingSettle.ok === false && missingSettle.timerLedgerMissing === true && missingError instanceof StoryRenderInstrumentError && missingError.kind === 'timer-ledger',
      `settle=${JSON.stringify({ ok: missingSettle.ok, missing: missingSettle.timerLedgerMissing })};waitForImages=${missingError ? missingError.kind : '成功(錯)'}`)
    check('openStory({ pendingTimers: true }):渲染排下 700ms 才掛上、再淡入的提示 —— 兩次都等到(opacity 1);不帶的同一則回來時還沒出現(5 次內可達);寫錯參數 → TypeError',
      revealBare?.ok && revealBare.value.probe === null && revealRuns.every((r) => r.ok && r.value.probe === '1' && r.value.settle.timerFrames > 0)
        && badOpen && badOpenFrames && badWait && badSettle && badInstall,
      `不帶=${revealBare?.ok ? revealBare.value.probe : short(revealBare?.error.message)};帶=${revealRuns.map((r) => (r.ok ? `${r.value.probe}(等計時器 ${r.value.settle.timerFrames} 格)` : short(r.error.message))).join(' / ')};`
        + `TypeError=${badOpen}/${badOpenFrames}/${badWait}/${badSettle}/${badInstall}`)
  }

  // ── 截圖前的確定性(2026-10-14):同一個最終畫面拍兩次逐位元組相同 ──────────────────────────────────────────
  //   (a) 無限動畫(載入轉圈):相隔 350ms 各拍一次,沒先 prepareStableScreenshot 的兩張不同(轉到不同角度,5 次內可達);
  //       每次拍前先 prepareStableScreenshot 的兩張逐位元組相同(停在第 0 毫秒),frozenAnimations ≥ 1
  //   (b) 清快取之後圖不會變成空白:縮小顯示的圖,prepareStableScreenshot 之後截圖,圖的中心仍是圖的顏色(不是底色)
  //   (c) 圖片就緒不再呼叫 decode()(它鎖住的原尺寸解碼讓光柵結果取決於時序,清快取也清不掉 —— 本機實測,見 lib 區塊):
  //       靜態查 awaitFrameImages 的原始碼;把 decode() 放回的副本必須被抓到(對照組)
  //   (d) 寫錯參數 → TypeError
  {
    const { createHash } = await import('node:crypto')
    const digest = (buffer) => createHash('sha256').update(buffer).digest('hex')
    const SPIN_HTML = `<!doctype html><html><head><style>
      @keyframes spin { to { transform: rotate(360deg) } }
      #spinner { width: 40px; height: 40px; margin: 40px; border: 6px solid #ddd; border-top-color: #0b5cff; border-radius: 50%; animation: spin 900ms linear infinite }
    </style></head><body><div id="spinner" role="progressbar" aria-label="Syncing invoices"></div></body></html>`
    // 元素截圖會等元素「穩定」(邊框盒不變),旋轉中的元素永遠不穩 → 改用頁面截圖裁出轉圈那一塊(轉圈本身不移動、只轉)
    const spinnerShot = () => page.screenshot({ clip: { x: 30, y: 30, width: 90, height: 90 } })
    let bareDiffer = false
    for (let i = 0; i < 5 && !bareDiffer; i++) {
      await page.goto('about:blank'); await page.setContent(SPIN_HTML)
      const first = digest(await spinnerShot()); await page.waitForTimeout(350) // 固定等待:讓動畫走到別的相位(被驗的條件)
      bareDiffer = first !== digest(await spinnerShot())
    }
    await page.goto('about:blank'); await page.setContent(SPIN_HTML)
    const prepA = await prepareStableScreenshot(page, { label: 'spinner' })
    const stableA = digest(await spinnerShot())
    await page.goto('about:blank'); await page.setContent(SPIN_HTML)
    await page.waitForTimeout(350) // 固定等待:讓動畫走到別的相位(被驗的條件)
    const prepB = await prepareStableScreenshot(page, { label: 'spinner' })
    const stableB = digest(await spinnerShot())
    check('prepareStableScreenshot:轉圈相隔 350ms 各拍一次 —— 沒先準備的兩張不同(5 次內可達);先準備的兩張逐位元組相同(停在第 0 毫秒)',
      bareDiffer && stableA === stableB && prepA.frozenAnimations >= 1 && prepB.frozenAnimations >= 1,
      `沒準備:${bareDiffer ? '不同' : '相同(對照組失效)'};準備後:${stableA === stableB ? '相同' : '不同'}(停住 ${prepA.frozenAnimations} / ${prepB.frozenAnimations} 個無限動畫)`)
    // (a'') 跟著捲動位置走的動畫(表格的捲軸把手)跟轉圈同頁:照樣拍得到,轉圈照停在第 0 毫秒,捲動那一個不碰(它的時間是百分比,寫 0 毫秒會丟錯)
    await page.goto('about:blank'); await page.setContent(SPIN_HTML.replace('</body>', '<div id="rows" style="height:80px;overflow:auto"><div style="height:400px">Invoices</div></div><div id="thumb">Scroll position</div></body>'))
    await page.evaluate(() => {
      const source = document.getElementById('rows')
      document.getElementById('thumb').animate({ opacity: [0, 1] }, { timeline: new window.ScrollTimeline({ source, axis: 'y' }), fill: 'both' })
      source.scrollTop = 160 // 捲到一半
    })
    await page.waitForFunction(() => getComputedStyle(document.getElementById('thumb')).opacity === '0.5')
    const scrollPrep = await prepareStableScreenshot(page, { label: 'scroll-linked' }).catch((error) => ({ error: short(error.message) }))
    const linked = await page.evaluate(() => ({ state: document.getElementById('thumb').getAnimations()[0].playState, opacity: getComputedStyle(document.getElementById('thumb')).opacity,
      spinner: document.getElementById('spinner').getAnimations().map((a) => `${a.playState} ${a.currentTime}`).join() }))
    check('prepareStableScreenshot:頁上有跟著捲動位置走的動畫 → 照樣準備好,那個動畫不停、留在捲到的位置;同頁的轉圈停在第 0 毫秒',
      scrollPrep.frozenAnimations === 1 && linked.state === 'running' && linked.opacity === '0.5' && linked.spinner === 'paused 0', JSON.stringify({ ...scrollPrep, ...linked }))
    // (a') SVG 的 SMIL 動畫(<animate>,不在 document.getAnimations() 裡;AgentPanel 標誌類 story 就是這種,MASTER-TODO 3k / SH-x4):
    //      沒先準備的兩張相隔 350ms 不同(5 次內可達);先準備的兩張逐位元組相同(停在第 0 秒),frozenSvgTimelines ≥ 1
    const SMIL_HTML = `<!doctype html><html><body style="margin:0;background:#fff"><svg width="120" height="120" viewBox="0 0 120 120" role="img" aria-label="Assistant is thinking">
      <circle cx="60" cy="60" r="20" fill="#0b5cff"><animate attributeName="r" values="12;48;12" dur="900ms" repeatCount="indefinite"/></circle></svg></body></html>`
    const smilShot = () => page.screenshot({ clip: { x: 0, y: 0, width: 120, height: 120 } })
    let smilBareDiffer = false
    for (let i = 0; i < 5 && !smilBareDiffer; i++) {
      await page.goto('about:blank'); await page.setContent(SMIL_HTML)
      const first = digest(await smilShot()); await page.waitForTimeout(350) // 固定等待:讓動畫走到別的相位(被驗的條件)
      smilBareDiffer = first !== digest(await smilShot())
    }
    await page.goto('about:blank'); await page.setContent(SMIL_HTML)
    const smilPrepA = await prepareStableScreenshot(page, { label: 'smil' })
    const smilStableA = digest(await smilShot())
    await page.goto('about:blank'); await page.setContent(SMIL_HTML)
    await page.waitForTimeout(350) // 固定等待:讓動畫走到別的相位(被驗的條件)
    const smilPrepB = await prepareStableScreenshot(page, { label: 'smil' })
    const smilStableB = digest(await smilShot())
    check('prepareStableScreenshot:SVG SMIL 動畫相隔 350ms 各拍一次 —— 沒先準備的兩張不同(5 次內可達);先準備的兩張逐位元組相同(停在第 0 秒)',
      smilBareDiffer && smilStableA === smilStableB && smilPrepA.frozenSvgTimelines >= 1 && smilPrepB.frozenSvgTimelines >= 1,
      `沒準備:${smilBareDiffer ? '不同' : '相同(對照組失效)'};準備後:${smilStableA === smilStableB ? '相同' : '不同'}(停住 ${smilPrepA.frozenSvgTimelines} / ${smilPrepB.frozenSvgTimelines} 份 SVG 時間軸)`)
    // (b) 縮小顯示的圖(1600×1000 → 320×200),清快取後截圖中心仍是圖(合成圖的棋盤格不是純白底)
    const IMG = 'https://images.synthetic-cdn.dev/stable/1600/1000.png'
    const imgRoute = (route) => route.fulfill({ status: 200, contentType: 'image/png', body: demoImagePng(IMG, { width: 1600, height: 1000 }) })
    await page.route(IMG, imgRoute)
    await page.goto('about:blank')
    await page.setContent(`<body style="margin:0;background:#fff"><img id="hero" src="${IMG}" style="width:320px;height:200px" alt="Quarterly revenue chart"></body>`)
    await page.waitForFunction(() => document.getElementById('hero').complete)
    const beforePurge = digest(await page.locator('#hero').screenshot())
    await prepareStableScreenshot(page, { label: 'hero' })
    const afterPurge = await page.locator('#hero').screenshot()
    const { PNG } = await import('pngjs')
    const png = PNG.sync.read(afterPurge)
    let nonWhite = 0
    for (let i = 0; i < png.data.length; i += 4) if (png.data[i] < 250 || png.data[i + 1] < 250 || png.data[i + 2] < 250) nonWhite++
    await page.unroute(IMG, imgRoute)
    check('prepareStableScreenshot:清圖片快取後截圖,縮小顯示的圖照樣畫出來(不是空白底)',
      nonWhite > png.width * png.height * 0.2,
      `非白像素 ${nonWhite}/${png.width * png.height};與清之前${digest(afterPurge) === beforePurge ? '相同' : '不同'}(只供參考)`)
    // (c)
    const libSource = readFileSync(join(ROOT, 'scripts/lib/launch-browser.mjs'), 'utf8')
    const frameImagesBody = (text) => { const start = text.indexOf('function awaitFrameImages('); return text.slice(start, text.indexOf('\nfunction ', start + 10)) }
    const callsDecode = (text) => /\.decode\(\)/.test(frameImagesBody(maskComments(text, { kind: 'ts' })))
    const mutant = libSource.replace("return { url, state: 'loaded' }\n  }\n  const settleBackground", "await img.decode()\n    return { url, state: 'loaded' }\n  }\n  const settleBackground")
    check('圖片就緒不呼叫 decode()(靜態查 awaitFrameImages);把 decode() 放回的副本被抓到(對照組)',
      frameImagesBody(libSource).length > 200 && !callsDecode(libSource) && mutant !== libSource && callsDecode(mutant)
        // 註解記號在字串裡、違規在後面(BL-817 同族)→ 照抓;只在註解裡提到 → 不算
        && callsDecode("function awaitFrameImages() {\n  const glob = 'image/*'\n  img.decode()\n  /* 說明 */\n}\nfunction next() {}") && !callsDecode('function awaitFrameImages() {\n  // img.decode()\n}\nfunction next() {}'),
      `目前呼叫 decode()=${callsDecode(libSource)};放回的副本被抓到=${mutant !== libSource && callsDecode(mutant)}`)
    // (d)
    const badPage = await throwsTypeError(() => prepareStableScreenshot(null))
    const badFrames = await throwsTypeError(() => prepareStableScreenshot(page, { frames: 0 }))
    check('prepareStableScreenshot:寫錯參數 → TypeError', badPage && badFrames, `${badPage}/${badFrames}`)
    await page.goto('about:blank')
  }

  // ── waitForFocusStable:負向主張「焦點沒被搶回」的觀測窗(2026-09-27,M37)──────────────────────────────
  // 焦點搬家不改 DOM,settleAfterInteraction 看不到它;固定睡 N 毫秒又是「搶焦點那一步已經跑完」的代理。兩面都要成立:
  //   (a) 點了之後**8 個影格後**才把焦點搶回按鈕(模擬 Radix FocusScope 卸載後的 setTimeout 0 在慢機器上晚到):
  //       固定睡 30ms 讀到「焦點還在輸入框」(假綠);helper 等到焦點穩定後讀到「在按鈕上」,而且 changes ≥ 1 說得出搶焦點發生過。
  //   (b) 點了什麼都沒發生:helper 很快回來、changes 0、焦點仍在原處。
  //   (c) 焦點永遠在跳:helper 回 ok:false(呼叫端當儀器失效)。(d) 寫錯參數 → TypeError。
  {
    const focusPage = page
    const FOCUS_HTML = `<!doctype html><html><body>
      <input id="field"><button id="late">晚到的搶焦點</button><button id="noop">沒反應</button><button id="busy">一直跳</button><button id="other">別的</button>
      <script>
      (() => {
        const field = document.getElementById('field')
        const late = document.getElementById('late')
        late.onmousedown = (e) => e.preventDefault() // 點按鈕不讓瀏覽器自己把焦點移過去,搶焦點只由下面的排程做
        late.onclick = () => { let n = 0; const step = () => { if (++n < 8) requestAnimationFrame(step); else setTimeout(() => late.focus(), 0) }; requestAnimationFrame(step) }
        document.getElementById('noop').onmousedown = (e) => e.preventDefault()
        const busy = document.getElementById('busy'); busy.onmousedown = (e) => e.preventDefault()
        busy.onclick = () => { const tick = () => { (document.activeElement === field ? busy : field).focus(); requestAnimationFrame(tick) }; tick() }
      })()
      </script></body></html>`
    const reset = async () => { await focusPage.setContent(FOCUS_HTML); await focusPage.focus('#field') }
    const activeId = () => focusPage.evaluate(() => document.activeElement?.id ?? null)
    await reset(); await focusPage.click('#late'); await focusPage.waitForTimeout(30) // 固定等待:對照組:被淘汰的「睡 30ms」
    const lateBySleep = await activeId()
    await reset(); await focusPage.click('#late')
    const lateStable = await waitForFocusStable(focusPage, { frames: 10, capMs: 10_000 })
    const lateByHelper = await activeId()
    await reset(); await focusPage.click('#noop')
    const noopStable = await waitForFocusStable(focusPage, { frames: 10, capMs: 10_000 })
    const noopActive = await activeId()
    await reset(); await focusPage.click('#busy')
    const busyStable = await waitForFocusStable(focusPage, { frames: 10, capMs: 1500 })
    const badTarget = await throwsTypeError(() => waitForFocusStable(null))
    const badFrames = await throwsTypeError(() => waitForFocusStable(focusPage, { frames: 0 }))
    await focusPage.goto('about:blank') // 收掉「一直跳」的 rAF 迴圈
    check('waitForFocusStable:8 格後才搶回焦點 → 固定睡 30ms 假綠(還在輸入框)、helper 讀到被搶且 changes ≥ 1;沒反應 → ok、changes 0、焦點不動;一直跳 → ok:false;寫錯參數 → TypeError',
      lateBySleep === 'field' && lateStable.ok && lateStable.changes >= 1 && lateByHelper === 'late'
        && noopStable.ok && noopStable.changes === 0 && noopActive === 'field'
        && busyStable.ok === false
        && badTarget && badFrames,
      `晚到:睡=${lateBySleep} helper=${lateByHelper}(${lateStable.ok ? `ok,換 ${lateStable.changes} 次,等 ${lateStable.framesWaited} 格` : 'ok:false'});`
      + `沒反應:${noopStable.ok ? 'ok' : 'ok:false'} 換 ${noopStable.changes} 次 焦點=${noopActive};一直跳:${busyStable.ok ? 'ok(錯)' : 'ok:false'};TypeError=${badTarget}/${badFrames}`)
  }

  // ── ownSurfacePosition + parkPointer:點觸發欄位自己的表面、開關後指標停到中性位置(2026-10-01)──────────────
  // 取代全掃閘「點正中央、點完指標留在原地」的代理(M37)。合成頁照真的形狀造:第一格觸發欄位的正中央是一顆 Tag 頭像,
  // 指標停在頭像上就開一張卡(同名片卡,只差這裡不等開啟延遲;滑鼠點下去的焦點不開),卡片蓋住第二格。兩面都要成立:
  //   (a) 舊寫法(handle.click() 點正中央、指標留在原地)→ 指標停在頭像上、卡片打開,第二格的 trial click 失敗(= overlay-footer-gutter 在「多人 × 欄位內搜尋」紅的形狀);
  //   (b) helper:ownSurfacePosition 找到的點不在 Tag / 頭像 / 按鈕 / Radix 觸發點上,按下去開的是欄位自己的選單、卡片沒開;
  //       parkPointer 停的位置沒有滑過反應;之後第二格點得到。
  //   (c) 整格被遮罩蓋住 → ok:false(呼叫端當「被蓋住」計數,不得退回正中央);(d) 右下角有會滑過反應的東西 → parkPointer 換下一個候選;
  //   (e) 寫錯參數 → TypeError。
  {
    const pointerPage = page
    const POINTER_HTML = `<!doctype html><html><body style="margin:0;font:14px sans-serif">
      <div id="t1" role="combobox" tabindex="0" style="position:absolute;left:40px;top:40px;width:320px;height:32px;box-sizing:border-box;border:1px solid #888">
        <span data-tag-root data-state="closed" style="position:absolute;left:110px;top:3px;display:inline-flex;align-items:center;gap:4px;background:#eee;padding:0 4px;height:24px">
          <span id="avatar" data-avatar-size="16" data-state="closed" tabindex="0" style="display:inline-block;width:80px;height:20px;background:#fa0"></span>Eric<button type="button" data-collection-remove>×</button>
        </span>
      </div>
      <div id="t2" role="combobox" tabindex="0" style="position:absolute;left:40px;top:120px;width:320px;height:32px;box-sizing:border-box;border:1px solid #888"></div>
      <div id="t3" role="combobox" tabindex="0" style="position:absolute;left:40px;top:200px;width:320px;height:32px;box-sizing:border-box;border:1px solid #888"></div>
      <div id="modal" style="position:absolute;left:0;top:190px;width:600px;height:60px;background:rgba(0,0,0,.3)"></div>
      <script>
      (() => {
        document.addEventListener('mousemove', (e) => { window.__lastPointer = [e.clientX, e.clientY] }, true)
        const avatar = document.getElementById('avatar')
        const openCard = () => { if (document.getElementById('card')) return; const c = document.createElement('div'); c.id = 'card'; c.style.cssText = 'position:absolute;left:30px;top:80px;width:340px;height:100px;background:#333'; document.body.appendChild(c) }
        avatar.addEventListener('pointerenter', openCard)
        for (const id of ['t1', 't2']) document.getElementById(id).addEventListener('click', (e) => { if (e.target.closest('#avatar, button')) return; document.getElementById(id).dataset.opened = String(Number(document.getElementById(id).dataset.opened || 0) + 1) })
      })()
      </script></body></html>`
    const reset = () => pointerPage.setContent(POINTER_HTML)
    const cardOpen = () => pointerPage.evaluate(() => !!document.getElementById('card'))
    // (a) 舊寫法
    await reset()
    const t1a = await pointerPage.$('#t1')
    const centerHitsAvatar = await pointerPage.evaluate(() => { const r = document.getElementById('t1').getBoundingClientRect(); return !!document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('#avatar') })
    await t1a.click()
    await settleAfterInteraction(pointerPage, { frames: 5 })
    const oldCard = await cardOpen()
    const oldT1Opened = await pointerPage.evaluate(() => document.getElementById('t1').dataset.opened ?? null)
    const oldT2Covered = await (await pointerPage.$('#t2')).click({ trial: true, timeout: 1_000 }).then(() => false, () => true)
    // (b) helper(換內容不會移動指標:先把 (a) 停在頭像上的指標移開,兩面同一個起點)
    await pointerPage.mouse.move(1, 1)
    await reset()
    const t1b = await pointerPage.$('#t1')
    const at = await ownSurfacePosition(t1b)
    const atHit = at.ok ? await pointerPage.evaluate(({ x, y }) => { const h = document.elementFromPoint(x, y); return h ? (h.closest('[data-tag-root], [data-avatar-size], button') ? 'tag/avatar/button' : h.id || h.tagName) : null }, at) : null
    if (at.ok) await t1b.click({ position: at.position })
    const parked = await parkPointer(pointerPage)
    await settleAfterInteraction(pointerPage, { frames: 5 })
    const parkedHit = await pointerPage.evaluate(({ x, y }) => { const h = document.elementFromPoint(x, y); return h === document.documentElement || h === document.body ? 'page' : h?.id || h?.tagName }, parked)
    // 指標真的移過去了(不是只回報一個位置):頁面最後收到的 mousemove 就在那一點
    const pointerAtPark = await pointerPage.evaluate(({ x, y }) => { const p = window.__lastPointer; return !!p && Math.abs(p[0] - x) <= 1 && Math.abs(p[1] - y) <= 1 }, parked)
    const newCard = await cardOpen()
    const newT1Opened = await pointerPage.evaluate(() => document.getElementById('t1').dataset.opened ?? null)
    const newT2Covered = await (await pointerPage.$('#t2')).click({ trial: true, timeout: 1_000 }).then(() => false, () => true)
    // (c) 被遮罩整格蓋住
    const t3 = await ownSurfacePosition(await pointerPage.$('#t3'))
    // (d) 右下角有會滑過反應的按鈕 → 換候選
    await pointerPage.evaluate(() => { const b = document.createElement('button'); b.id = 'fab'; b.style.cssText = 'position:fixed;right:0;bottom:0;width:60px;height:60px'; document.body.appendChild(b) })
    const parked2 = await parkPointer(pointerPage)
    const parked2Hit = await pointerPage.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.id || 'page', parked2)
    // (e)
    const badHandle = await throwsTypeError(() => ownSurfacePosition(null))
    const badPrefer = await throwsTypeError(() => ownSurfacePosition(t1b, { prefer: 'middle' }))
    const badPage = await throwsTypeError(() => parkPointer(null))
    await pointerPage.goto('about:blank')
    check('ownSurfacePosition + parkPointer:正中央是頭像時舊寫法開了卡片、蓋住下一格;helper 點在欄位自己的表面(不開卡片、欄位真的收到 click)、指標停在中性位置、下一格點得到;整格被蓋住 → ok:false;右下角有按鈕 → 換位置;寫錯參數 → TypeError',
      centerHitsAvatar && oldCard && oldT2Covered
        && at.ok && atHit !== 'tag/avatar/button' && !newCard && newT1Opened === '1' && parked.neutral && parkedHit === 'page' && pointerAtPark && !newT2Covered
        && t3.ok === false
        && parked2.neutral && parked2Hit !== 'fab'
        && badHandle && badPrefer && badPage,
      `舊:正中央是頭像=${centerHitsAvatar} 卡片=${oldCard} 欄位收到=${oldT1Opened} 下一格被蓋=${oldT2Covered};`
      + `helper:${at.ok ? `點在 ${atHit}` : `ok:false(${at.why})`} 卡片=${newCard} 欄位收到=${newT1Opened} 停在 ${parkedHit}(neutral=${parked.neutral},指標真的在那=${pointerAtPark}) 下一格被蓋=${newT2Covered};`
      + `遮罩下:${t3.ok ? 'ok(錯)' : 'ok:false'};有按鈕的角落:停在 ${parked2Hit};TypeError=${badHandle}/${badPrefer}/${badPage}`)
  }

  // ── waitForDocsRender:docs 頁真的渲染出來(2026-09-25,待辦總帳 C5;取代兩份私有判定)──────────────────
  // 合成頁照 Storybook 8.6 的 docs 外觀造:currentRender = { type: 'docs', id, isPreparing() },#storybook-docs 之後才有內容。
  //   (a) 600ms 後才有內容 → 等得到、回傳那一則的 id;(b) 容器被藏起來(殭屍 docs)有內容也不算 → 逾時;
  //   (c) 錯誤頁 → storybook-error;(d) currentRender 是別一則 docs → 逾時;(e) 寫錯參數 → TypeError。
  {
    const docsPage = page
    const DOCS_HTML = (mode) => `<!doctype html><html><body class="sb-show-preparing-docs"><div id="storybook-docs"${mode === 'hidden' ? ' hidden' : ''}></div>
      <div class="sb-errordisplay"><h1 id="error-message"></h1></div>
      <script>(() => {
        const mode = ${JSON.stringify(mode)}
        let preparing = true
        window.__STORYBOOK_PREVIEW__ = { currentRender: { type: 'docs', id: mode === 'other' ? 'other--docs' : 'button--docs', isPreparing: () => preparing } }
        setTimeout(() => {
          preparing = false
          if (mode === 'error') { document.getElementById('error-message').textContent = 'synthetic docs failure'; document.body.className = 'sb-show-errordisplay'; return }
          document.body.className = 'sb-show-main'
          document.getElementById('storybook-docs').innerHTML = '<div class="sbdocs">Button docs</div>'
        }, 600)
      })()</script></body></html>`
    const attemptDocs = async (mode, options) => {
      // 先換到新的空白文件:setContent 沿用同一個 window,上一段「一直變」留下的 rAF 迴圈會繼續改 DOM(新文件的 body)
      await docsPage.goto('about:blank')
      await docsPage.setContent(DOCS_HTML(mode))
      try { return { ok: true, value: await waitForDocsRender(docsPage, options) } } catch (error) {
        if (error instanceof StoryRenderInstrumentError) return { ok: false, error }
        throw error
      }
    }
    const rendered = await attemptDocs('ok', { docsId: 'button--docs', timeoutMs: 5000, settleFrames: 5 })
    const zombie = await attemptDocs('hidden', { docsId: 'button--docs', timeoutMs: 1500 })
    const errored = await attemptDocs('error', { docsId: 'button--docs', timeoutMs: 5000 })
    const other = await attemptDocs('other', { docsId: 'button--docs', timeoutMs: 1500 })
    const badTarget = await throwsTypeError(() => waitForDocsRender(null))
    check('waitForDocsRender:晚到的 docs 等得到且點名那一則;藏起來的殭屍 docs 不算;錯誤頁 → storybook-error;別一則 docs 不算;寫錯參數 → TypeError',
      rendered.ok && rendered.value.docsId === 'button--docs'
        && isInstrument(zombie, 'render-timeout') && zombie.error.reason.includes('hidden')
        && isInstrument(errored, 'storybook-error') && errored.error.storybookError.includes('synthetic docs failure')
        && isInstrument(other, 'render-timeout') && other.error.reason.includes('other--docs')
        && badTarget,
      `晚到=${rendered.ok ? `成功(${rendered.value.docsId},${rendered.value.ms}ms)` : short(rendered.error.message)};`
      + `殭屍=${zombie.ok ? '成功(錯)' : zombie.error.kind};錯誤頁=${errored.ok ? '成功(錯)' : errored.error.kind};`
      + `別一則=${other.ok ? '成功(錯)' : other.error.kind};TypeError=${badTarget}`)
  }

  // ── 程式片段就緒(BL-1283)──────────────────────────────────────────────────────────────────────────────
  // 起因:延遲載入的內容(React.lazy / 動態 import)下載中畫面完全不動、也還沒有 <img>,「渲染完成 + 圖 + 連續靜止」全部成立,量到的是空的。
  // 片段一律用 page.route 造(晚到 / 永不回應),與機器快慢無關;每一題都帶 code: false 的同一則當對照(量到還沒出現 = 真的晚到)。
  {
    const load = (part) => `import('./${part}.js').then((m) => m.default(root))`
    const codeStory = (id, body) => writeFileSync(join(fixture, 'assets', `${id}.js`), `export default (root) => { ${body} }`)
    const part = (id, body) => writeFileSync(join(fixture, 'assets', `${id}.js`), `export default (root) => { ${body} }`)
    const mount = `root.insertAdjacentHTML('beforeend', '<figure data-part>Quarterly chart</figure>')`
    part('part-late', mount)
    part('part-hang', mount)
    // 一片到了才開始要下一片(延遲載入的內容自己又有延遲載入)
    part('part-outer', load('part-late'))
    part('part-broken', `${mount}; const img = new Image(); img.alt = '附件預覽'; img.src = 'https://code.images.synthetic-cdn.dev/broken.png'; root.appendChild(img)`)
    // React 19 的形狀:片段馬上就到,但 React 把那一次更新壓住 300 毫秒才放上畫面,這段時間沒有請求、畫面也不動;根上的 timeoutHandle 記著它
    part('part-held', `const react = root['__reactContainer$open-story'].stateNode; react.timeoutHandle = setTimeout(() => { react.timeoutHandle = -1; ${mount} }, 300)`)
    part('part-held-broken', `const react = root['__reactContainer$open-story'].stateNode; react.timeoutHandle = setTimeout(() => { react.timeoutHandle = -1; ${mount}; const img = new Image(); img.alt = '附件預覽'; img.src = 'https://code.images.synthetic-cdn.dev/held.png'; root.appendChild(img) }, 300)`)
    // 內容很重時 React 分段畫:同一份工作(callbackNode)跨好幾格,畫完才放上去,中間畫面不動
    part('part-slices', `const react = root['__reactContainer$open-story'].stateNode; react.callbackNode = {}; let hops = 25; const hop = () => requestAnimationFrame(() => { if (--hops > 0) return hop(); react.callbackNode = null; ${mount} }); hop()`)
    const reactRoot = `root['__reactContainer$open-story'] = { stateNode: { timeoutHandle: -1, callbackNode: null } }`
    codeStory('code-late', `root.innerHTML = '<h1>Report</h1>'; ${load('part-late')}`)
    codeStory('code-nested', `root.innerHTML = '<h1>Report</h1>'; ${load('part-outer')}`)
    codeStory('code-hang', `root.innerHTML = '<h1>Report</h1>'; ${load('part-hang')}`)
    // 版面還在長、圖已經判過一次之後才開始要片段:它帶來的圖要重新判
    codeStory('code-broken', `root.innerHTML = '<h1>Report</h1>'; let hops = 20; const hop = () => requestAnimationFrame(() => { root.firstChild.style.paddingLeft = hops + 'px'; if (--hops > 0) hop(); else ${load('part-broken')} }); hop()`)
    codeStory('code-held', `root.innerHTML = '<h1>Report</h1><p>Loading</p>'; ${reactRoot}; ${load('part-held')}`)
    codeStory('code-held-broken', `root.innerHTML = '<h1>Report</h1><p>Loading</p>'; ${reactRoot}; ${load('part-held-broken')}`)
    codeStory('code-slices', `root.innerHTML = '<h1>Report</h1><p>Loading</p>'; ${reactRoot}; ${load('part-slices')}`)
    // 每一格都排一份新的更新(即時時鐘的形狀),畫面沒有東西要等
    codeStory('code-churn', `root.innerHTML = '<h1>Report</h1>'; ${reactRoot}; const react = root['__reactContainer$open-story'].stateNode; const tick = () => { react.callbackNode = {}; requestAnimationFrame(tick) }; tick()`)
    codeStory('code-forever', `root.innerHTML = '<h1>Report</h1><p>Loading</p>'; ${reactRoot}`)
    codeStory('code-click', `root.innerHTML = '<button type="button" data-open>開啟報表</button>'; root.querySelector('button').onclick = () => { ${load('part-late')} }`)
    // 點下去過 4 格才開始要片段:開始等的時候還沒有請求,靜止的那一段中途才有
    codeStory('code-click-later', `root.innerHTML = '<button type="button" data-open>開啟報表</button>'; root.querySelector('button').onclick = () => { let hops = 4; const hop = () => requestAnimationFrame(() => { if (--hops > 0) hop(); else ${load('part-late')} }); hop() }`)
    KNOWN.push('code-late', 'code-nested', 'code-hang', 'code-broken', 'code-held', 'code-held-broken', 'code-slices', 'code-churn', 'code-forever', 'code-click', 'code-click-later')
    writeFileSync(join(fixture, 'iframe.html'), PREVIEW_HTML.replace(/const KNOWN = \[[^\]]*\]/, `const KNOWN = ${JSON.stringify(KNOWN)}`))
    const LATE = /\/assets\/part-(late|outer)\.js$/
    const HANG = /\/assets\/part-hang\.js$/
    const BROKEN = 'https://code.images.synthetic-cdn.dev/**'
    await page.route(LATE, async (route) => { await new Promise((resolve) => setTimeout(resolve, 1000)); await route.continue().catch(() => {}) })
    await page.route(HANG, () => {})
    await page.route(BROKEN, (route) => route.abort('namenotresolved'))
    const parts = () => document.querySelectorAll('[data-part]').length
    const seen = async (id, options) => {
      const r = await attempt(page, url(id), { notFound: server.notFound, ...options })
      return r.ok ? { n: await page.evaluate(parts), ms: r.value.ms, probe: r.value.probe } : { kind: r.error.kind, reason: r.error.reason }
    }
    const show = (r) => (r.kind ? r.kind : `${r.n} 塊(${r.ms}ms)`)

    const late = await seen('code-late', {})
    const lateOff = await seen('code-late', { code: false })
    const lateSettled = await seen('code-late', { settleFrames: 5, probe: parts })
    const lateSettledOff = await seen('code-late', { code: false, settleFrames: 5, probe: parts })
    const lateNoImages = await seen('code-late', { images: false, settleFrames: 5 })
    check('延遲載入的內容晚 1 秒才下載完 → 不論有沒有要等靜止、有沒有要看圖,都等到它出現才回傳;關掉 code 的同一則量到還沒出現(延遲有效)',
      late.n === 1 && lateOff.n === 0 && lateSettled.probe === 1 && lateSettledOff.probe === 0 && lateNoImages.n === 1,
      `預設=${show(late)}、關=${show(lateOff)};等靜止=${show(lateSettled)}、關=${show(lateSettledOff)};不看圖=${show(lateNoImages)}`)
    const nested = await seen('code-nested', { settleFrames: 5 })
    const nestedOff = await seen('code-nested', { code: false, settleFrames: 5 })
    check('片段到了才開始要下一片 → 兩片都到、內容出現才回傳', nested.n === 1 && nested.ms >= 2000 && nestedOff.n === 0, `開=${show(nested)};關=${show(nestedOff)}`)
    const hang = await seen('code-hang', { timeoutMs: 1500 })
    check('片段永遠不回應 → code-timeout 點名網址(不是當成畫好了)', hang.kind === 'code-timeout' && hang.reason.includes('/assets/part-hang.js'), hang.reason ? short(hang.reason) : show(hang))
    const broken = await seen('code-broken', { settleFrames: 5 })
    check('等靜止的途中才開始要的片段、內容自己帶了連不到的圖 → 重新判圖,照樣 image-failed 點名網址', broken.kind === 'image-failed' && broken.reason.includes('code.images.synthetic-cdn.dev/broken.png'), broken.reason ? short(broken.reason) : show(broken))
    const held = await seen('code-held', {})
    const heldSettled = await seen('code-held', { settleFrames: 5 })
    const heldOff = await seen('code-held', { code: false, settleFrames: 5 })
    const heldBroken = await seen('code-held-broken', { settleFrames: 5 })
    const slices = await seen('code-slices', {})
    const slicesSettled = await seen('code-slices', { settleFrames: 5 })
    const slicesOff = await seen('code-slices', { code: false, settleFrames: 5 })
    const churn = await seen('code-churn', {})
    const churnSettled = await seen('code-churn', { settleFrames: 5 })
    const forever = await seen('code-forever', { settleFrames: 5, timeoutMs: 5000 })
    check('片段到了、React 還壓著 300 毫秒沒放上畫面(React 19 的形狀)→ 等到放上去;它帶來的壞圖也判得到',
      held.n === 1 && heldSettled.n === 1 && heldOff.n === 0 && heldBroken.kind === 'image-failed' && heldBroken.reason.includes('/held.png'),
      `預設=${show(held)};等靜止=${show(heldSettled)};關=${show(heldOff)};壞圖=${show(heldBroken)}`)
    check('片段到了、React 分 25 格才畫完(內容很重)→ 等到畫完放上去才回傳', slices.n === 1 && slicesSettled.n === 1 && slicesOff.n === 0,
      `預設=${show(slices)};等靜止=${show(slicesSettled)};關=${show(slicesOff)}`)
    check('照常的寫法不多等:一直停在載入畫面(React 沒有東西要畫)、React 每一格都排新的更新 → 都照常回傳,不等到逾時',
      forever.n === 0 && forever.ms < 2500 && churn.ms < 2500 && churnSettled.ms < 2500,
      `一直載入=${show(forever)};一直更新=${show(churn)} / ${show(churnSettled)}`)
    const click = async (wait, id = 'code-click') => {
      await openStory(page, url(id), { notFound: server.notFound })
      await page.click('[data-open]')
      const r = await wait()
      return { ok: r?.ok ?? true, n: await page.evaluate(parts) }
    }
    const clicked = await click(() => settleAfterInteraction(page, { frames: 5 }))
    const clickedOff = await click(() => settleAfterInteraction(page, { frames: 5, code: false }))
    const clickedLater = await click(() => settleAfterInteraction(page, { frames: 10 }), 'code-click-later')
    const clickedLaterOff = await click(() => settleAfterInteraction(page, { frames: 10, code: false }), 'code-click-later')
    const clickedImages = await click(() => waitForImages(page, { settleFrames: 5 }))
    const clickedShort = await click(() => settleAfterInteraction(page, { frames: 5, capMs: 300 }))
    const named = await click(() => untilSettled(page, '點開報表', { frames: 5, capMs: 300, pendingTimers: false }).then(() => ({ ok: true }), (e) => ({ ok: e.kind === 'dom-not-settled' && e.reason.includes('/assets/part-late.js') ? 'named' : e.reason })))
    check('點開才下載的片段 → settleAfterInteraction / waitForImages 等到內容出現(關掉 code 的同一下量到還沒出現);上限內等不到 → ok:false,untilSettled 點名網址',
      clicked.ok && clicked.n === 1 && clickedOff.ok && clickedOff.n === 0 && clickedLater.n === 1 && clickedLaterOff.n === 0 && clickedImages.n === 1 && clickedShort.ok === false && named.ok === 'named',
      `等=${clicked.n}、關=${clickedOff.n}、過 4 格才開始要=${clickedLater.n}(關=${clickedLaterOff.n})、waitForImages=${clickedImages.n};上限 300 毫秒=${clickedShort.ok ? 'ok(錯)' : 'ok:false'};${named.ok}`)
    const badCode = await throwsTypeError(() => openStory(page, url('ok'), { code: 'yes' }))
    const badClick = await throwsTypeError(() => settleAfterInteraction(page, { code: 1 }))
    check('寫錯 code 選項 → TypeError', badCode && badClick, `${badCode}/${badClick}`)
    for (const one of [LATE, HANG, BROKEN]) await page.unroute(one)
    await page.goto('about:blank')
  }

  // ── 圖片就緒(2026-10-14,待辦總帳 R1e / R3)────────────────────────────────────────────────────────────
  // 起因:PR 分支重拍 run 38502930713 的穩定性複拍,fileviewer-open-snapshot.png 差 68.7% —— 第二張拍到灰底舞台(picsum 的圖還沒到)。
  // openStory 原本的「渲染完成 + DOM 連續靜止」看不到圖片下載(不改 DOM)。判定見 lib「圖片就緒」區塊。遠端圖一律用 page.route 造
  // (延遲 / 中斷 / 永不回應),與這台機器連不連得到外網無關;兩面都要成立:
  //   (a) 圖晚 2.5 秒才到 → openStory 等到(complete + naturalWidth;10-14 起不 decode());關掉 images 的同一則量到 naturalWidth 0(對照:延遲有效)
  //   (b) 連不到的遠端圖 → image-failed,點名網址;(c) 元件 onerror 自己把 <img> 拆掉(Avatar 退回縮寫的形狀)→ 只有請求帳本看得到,
  //       照樣 image-failed;同一頁只看 DOM(waitForImages 不給帳本)會放行 —— 證明帳本是必要的那一半
  //   (d) 永遠不回應 → image-timeout,點名網址;(e) RFC 保留名稱 + 同源 404 = 確定性失敗 → 照拍、列在 deterministicFailures
  //   (f) CSS 背景圖晚到 → 等到;背景圖連不到 → image-failed;(g) 視窗外 loading="lazy" 的圖永遠不回應 → 不在畫面範圍,不等、不紅
  //   (h) 渲染完成後版面還要長 30 個影格、最後一格才掛上、再晚 1.5 秒到的圖 → 靜止判定最後一格看到它還在路上,回頭再等,probe 量到已載完
  //       (靠計時器延後才掛上的圖不在保證裡 —— 同 settleAfterInteraction 的限制:計時器到點前 DOM 不動,那種要等元素本身)
  //   (i) 示範圖主機(picsum)預設就地換成同尺寸的本機合成圖:自然尺寸 = 網址的 321×123、沒有任何請求離開這台機器;
  //       demoImages='network'(另一個瀏覽器)連不到 → image-failed 點名 picsum 網址;同一頁換取法 / 寫錯值 → TypeError
  //   (j) 互動之後才掛上的圖:waitForImages + trackImageRequests 等到;不等的話量到還沒載完
  {
    const CDN = 'https://images.synthetic-cdn.dev'
    const imgStory = (id, html, extra = '') => writeFileSync(join(fixture, 'assets', `${id}.js`), `export default (root) => { root.innerHTML = ${JSON.stringify(html)}; ${extra} }`)
    imgStory('img-late', `<img data-img src="${CDN}/late/320/200.png" alt="第三季營收圖">`)
    imgStory('img-down', `<p>Invoice</p><img src="${CDN}/down/64/64.png" alt="客戶標誌">`)
    imgStory('img-swap', `<span data-avatar><img src="${CDN}/down/40/40.png" alt="Alice Wang" onerror="this.replaceWith(Object.assign(document.createElement('b'), { textContent: 'AW' }))"></span>`)
    imgStory('img-hang', `<img src="${CDN}/hang/48/48.png" alt="團隊頭像">`)
    imgStory('img-reserved', `<p>Fallback</p><img src="https://avatar.invalid/x.jpg" alt="Bob"><img src="/assets/__open-story-missing__.png" alt="Carol">`)
    imgStory('img-bg-late', `<div data-bg style="width:200px;height:120px;background-image:url('${CDN}/bg-late/200/120.png')">封面</div>`)
    imgStory('img-bg-down', `<div style="width:200px;height:120px;background-image:url('${CDN}/down/200/120.png')">封面</div>`)
    imgStory('img-lazy', `<p>Release notes</p><div style="height:8000px"></div><img loading="lazy" src="${CDN}/hang/10/10.png" alt="頁尾插圖">`)
    // 渲染完成後版面還要長 30 個影格(每格改 DOM),最後一格才掛上圖 —— 8b 第一次看時圖還不存在,靜止判定的最後一格它還在路上
    imgStory('img-late-mount', '<p data-grow>Activity</p>', `let hops = 30; const hop = () => requestAnimationFrame(() => { root.querySelector('[data-grow]').style.paddingLeft = hops + 'px'; if (--hops > 0) return hop(); const img = document.createElement('img'); img.setAttribute('data-img', ''); img.alt = '附件預覽'; img.src = '${CDN}/mount/90/60.png'; root.appendChild(img) }); hop()`)
    imgStory('img-demo', `<img data-img src="https://picsum.photos/seed/open-story/321/123" alt="封面照片">`)
    imgStory('img-click', `<button type="button" data-open>預覽附件</button>`, `root.querySelector('[data-open]').onclick = () => { const img = document.createElement('img'); img.setAttribute('data-img', ''); img.alt = '附件預覽'; img.src = '${CDN}/click/120/80.png'; root.appendChild(img) }`)
    // 示範圖主機上真站沒有的網址(來源:aspect-ratio.anatomy inspector 曾把比例標籤「16/9」接進 seed,2026-10-14 curl 實測 404;
    // 該 story 已同日改成路徑安全的 seed,這個網址形狀仍是真站 404 的實例,留作合成頁的對照)
    imgStory('img-demo-missing', `<img data-img src="https://picsum.photos/seed/inspector-16/9/800/600" alt="比例示意">`)
    // 互動後「先 new Image() 預載、載完才掛上」:預載完再過 6 個影格才掛上 <img>(影格計數,不靠計時器 —— 與機器快慢無關)
    imgStory('img-preload', `<button type="button" data-open>顯示審核者</button><span data-slot>AW</span>`, `root.querySelector('[data-open]').onclick = () => { const pre = new Image(); pre.onload = () => { let hops = 6; const hop = () => requestAnimationFrame(() => { if (--hops > 0) return hop(); const img = document.createElement('img'); img.setAttribute('data-img', ''); img.alt = '審核者頭像'; img.src = pre.src; root.querySelector('[data-slot]').replaceChildren(img) }); hop() }; pre.src = '${CDN}/preload/48/48.png?run=' + Date.now() }`)
    // 互動後「圖載完才縮放置中」(FileViewer 形狀):onload 之後再過 6 個影格才寫入縮放比例與 transform
    imgStory('img-fit', `<button type="button" data-open>開啟附件</button><div data-stage style="width:400px;height:300px;overflow:hidden;background:#555"></div><span data-zoom>100%</span>`, `root.querySelector('[data-open]').onclick = () => { const img = document.createElement('img'); img.setAttribute('data-img', ''); img.alt = '合約掃描'; img.onload = () => { let hops = 6; const hop = () => requestAnimationFrame(() => { if (--hops > 0) return hop(); const scale = Math.min(400 / img.naturalWidth, 300 / img.naturalHeight); img.style.transformOrigin = '0 0'; img.style.transform = 'scale(' + scale + ')'; root.querySelector('[data-zoom]').textContent = Math.round(scale * 100) + '%' }); hop() }; img.src = '${CDN}/fit/1440/900.png?run=' + Date.now(); root.querySelector('[data-stage]').replaceChildren(img) }`)
    for (const id of ['img-late', 'img-down', 'img-swap', 'img-hang', 'img-reserved', 'img-bg-late', 'img-bg-down', 'img-lazy', 'img-late-mount', 'img-demo', 'img-click', 'img-demo-missing', 'img-preload', 'img-fit']) KNOWN.push(id)
    writeFileSync(join(fixture, 'iframe.html'), PREVIEW_HTML.replace(/const KNOWN = \[[^\]]*\]/, `const KNOWN = ${JSON.stringify(KNOWN)}`))
    const delays = { late: 2500, 'bg-late': 2000, mount: 1500, click: 1200, preload: 1200, fit: 1200 }
    const cdnRoute = async (route) => {
      const path = new URL(route.request().url()).pathname
      const [, kind, w, h] = path.match(/^\/([a-z-]+)\/(\d+)\/(\d+)\.png$/) ?? []
      if (kind === 'down') return route.abort('namenotresolved')
      if (kind === 'hang') return // 永不回應(請求一直掛著)
      if (delays[kind]) await new Promise((resolve) => setTimeout(resolve, delays[kind]))
      await route.fulfill({ status: 200, contentType: 'image/png', body: demoImagePng(route.request().url(), { width: Number(w), height: Number(h) }) }).catch(() => {})
    }
    await page.route(`${CDN}/**`, cdnRoute)
    const naturalWidth = () => { const img = document.querySelector('[data-img]'); return img ? (img.complete ? img.naturalWidth : -1) : null }
    const named = (r, kind, needle) => isInstrument(r, kind) && r.error.message.includes(needle)

    // (a)
    const late = await attempt(page, url('img-late'), { settleFrames: 5, probe: naturalWidth, notFound: server.notFound })
    const lateOff = await attempt(page, url('img-late'), { images: false, settleFrames: 5, probe: naturalWidth, notFound: server.notFound })
    // (b)(c)(d)
    const down = await attempt(page, url('img-down'), { notFound: server.notFound })
    const swap = await attempt(page, url('img-swap'), { notFound: server.notFound })
    const swapDomOnly = await attempt(page, url('img-swap'), { images: false, notFound: server.notFound })
    const swapDomVerdict = swapDomOnly.ok ? await waitForImages(page, { timeoutMs: 2000 }).then(() => 'pass', (e) => e.kind) : 'not-run'
    const hang = await attempt(page, url('img-hang'), { imagesTimeoutMs: 1500, notFound: server.notFound })
    // (e)
    const reserved = await attempt(page, url('img-reserved'), { notFound: server.notFound })
    const deterministic = reserved.ok ? (reserved.value.images?.deterministicFailures ?? []).map((f) => f.url).join(' ') : ''
    // (f)
    const bgLate = await attempt(page, url('img-bg-late'), { notFound: server.notFound })
    const bgLateOff = await attempt(page, url('img-bg-late'), { images: false, notFound: server.notFound })
    const bgDown = await attempt(page, url('img-bg-down'), { notFound: server.notFound })
    // (g)
    const lazy = await attempt(page, url('img-lazy'), { imagesTimeoutMs: 3000, notFound: server.notFound })
    // (h)
    const lateMount = await attempt(page, url('img-late-mount'), { settleFrames: 5, probe: naturalWidth, notFound: server.notFound })
    const lateMountOff = await attempt(page, url('img-late-mount'), { images: false, settleFrames: 5, probe: naturalWidth, notFound: server.notFound })
    // (i)
    const demo = await attempt(page, url('img-demo'), { settleFrames: 5, probe: naturalWidth, notFound: server.notFound })
    const servedLocally = (await serveDemoImagesLocally(page)).served().some((u) => u.startsWith('https://picsum.photos/seed/open-story/321/123'))
    // (k) 示範圖主機上真站沒有的網址:本機取法就地回 404(不捏造、不放行到網路)→ 確定性破圖,照拍
    const INSPECTOR = 'https://picsum.photos/seed/inspector-16/9/800/600'
    const demoMissing = await attempt(page, url('img-demo-missing'), { settleFrames: 5, probe: naturalWidth, notFound: server.notFound })
    const localDemo = await serveDemoImagesLocally(page)
    const answered404Locally = localDemo.missing().includes(INSPECTOR) && !localDemo.served().includes(INSPECTOR)
    const localDeterministic = demoMissing.ok ? (demoMissing.value.images?.deterministicFailures ?? []).map((f) => f.url) : []
    const switchMode = await throwsTypeError(() => openStory(page, url('img-demo'), { demoImages: 'network' }))
    const badMode = await throwsTypeError(() => openStory(page, url('ok'), { demoImages: 'offline' }))
    const badImages = await throwsTypeError(() => openStory(page, url('ok'), { images: 'yes' }))
    let networkDown = { ok: true }
    let networkMissing = { ok: false, error: new Error('沒跑') }
    const other = await launchBrowser()
    try {
      const networkPage = await other.newPage()
      // 真站行為(2026-10-14 curl 實測):inspector 那種網址回 404 text/plain;其餘這裡模擬「連不到」
      await networkPage.route('https://picsum.photos/**', (route) => (route.request().url() === INSPECTOR
        ? route.fulfill({ status: 404, contentType: 'text/plain; charset=utf-8', body: 'Not Found' })
        : route.abort('namenotresolved')))
      networkDown = await attempt(networkPage, url('img-demo'), { demoImages: 'network', notFound: server.notFound })
      networkMissing = await attempt(networkPage, url('img-demo-missing'), { demoImages: 'network', settleFrames: 5, probe: naturalWidth, notFound: server.notFound })
    } finally { await other.close() }
    // (j)
    await openStory(page, url('img-click'), { notFound: server.notFound })
    await page.click('[data-open]')
    await settleAfterInteraction(page, { frames: 5 })
    const clickNoWait = await page.evaluate(naturalWidth)
    await openStory(page, url('img-click'), { notFound: server.notFound })
    const ledger = trackImageRequests(page)
    await page.click('[data-open]')
    let clickVerdict
    try { clickVerdict = await waitForImages(page, { ledger, timeoutMs: 10_000 }) } catch (error) { clickVerdict = error } finally { ledger.dispose() }
    const clickWaited = await page.evaluate(naturalWidth)
    // (j2) 互動後兩種「圖到了版面才變」的形狀:settleFrames 0 = 只判圖不等靜止(修正前 waitForImages 的行為,對照組)
    const afterClick = async (id, settleFrames, read) => {
      await openStory(page, url(id), { notFound: server.notFound })
      const tracked = trackImageRequests(page)
      await page.click('[data-open]')
      try {
        const verdict = await waitForImages(page, { ledger: tracked, timeoutMs: 10_000, ...(settleFrames === undefined ? {} : { settleFrames }) })
        return { ok: true, read: await page.evaluate(read), verdict }
      } catch (error) { return { ok: false, error } } finally { tracked.dispose() }
    }
    const zoomLabel = () => document.querySelector('[data-zoom]')?.textContent ?? null
    // 對照組(只判圖不等靜止)量的是競態:回傳到讀值之間只隔一次 evaluate,版面變化在載完後第 6 格 —— 機器慢時偶爾讀到變化後。
    // 它要證明的是「舊做法**會**提早回傳」(可達),所以最多試 5 次、有一次讀到變化前就成立(CPU ×4 降速實測單次可達 8/10);預設做法要證明的是「**每次**都等到」,
    // 所以跑 2 次、兩次都要讀到變化後(與機器快慢無關:變化落在靜止觀測窗內,見 settleImagesAndFrames)
    const reachable = async (id, read, early) => { let last; for (let i = 0; i < 5; i++) { last = await afterClick(id, 0, read); if (!last.ok || last.read === early) break } return last }
    const everyTime = async (id, read) => { const runs = [await afterClick(id, undefined, read), await afterClick(id, undefined, read)]; return runs.find((r) => !r.ok || r.read !== runs[0].read) ?? runs[0] }
    const preloadBare = await reachable('img-preload', naturalWidth, null)
    const preloadWaited = await everyTime('img-preload', naturalWidth)
    const fitBare = await reachable('img-fit', zoomLabel, '100%')
    const fitWaited = await everyTime('img-fit', zoomLabel)
    await page.unroute(`${CDN}/**`, cdnRoute)

    check('圖片晚 2.5 秒到 → openStory 等到(complete + naturalWidth;10-14 起不 decode())才量;關掉 images 的同一則量到還沒載完(延遲有效)',
      late.ok && late.value.probe === 320 && late.value.images?.loaded === 1 && lateOff.ok && lateOff.value.probe === -1,
      `images 開=${late.ok ? `naturalWidth ${late.value.probe}(${late.value.ms}ms)` : short(late.error.message)};關=${lateOff.ok ? lateOff.value.probe : lateOff.error.kind}`)
    check('連不到的遠端圖 → image-failed 點名網址;onerror 自己拆掉 <img> 的元件(Avatar 形狀)也紅 —— 只看 DOM 會放行(帳本是必要的那一半)',
      named(down, 'image-failed', `${CDN}/down/64/64.png`) && named(swap, 'image-failed', `${CDN}/down/40/40.png`) && swapDomVerdict === 'pass',
      `連不到=${down.ok ? '成功(錯)' : short(down.error.reason)};拆掉=${swap.ok ? '成功(錯)' : swap.error.kind};只看 DOM=${swapDomVerdict}`)
    check('圖片永遠不回應 → image-timeout 點名網址(上限只是天花板)',
      named(hang, 'image-timeout', `${CDN}/hang/48/48.png`), hang.ok ? '成功(錯)' : short(hang.error.reason))
    check('RFC 保留名稱(.invalid)與同源 404 = 確定性失敗 → 照拍,列在 images.deterministicFailures',
      reserved.ok && deterministic.includes('https://avatar.invalid/x.jpg') && deterministic.includes('/assets/__open-story-missing__.png'),
      reserved.ok ? deterministic : short(reserved.error.message))
    check('CSS 背景圖晚 2 秒到 → 等到(關掉 images 的同一則 2 秒內就回來);背景圖連不到 → image-failed 點名網址',
      bgLate.ok && bgLate.value.ms >= 2000 && bgLate.value.images?.loaded === 1 && bgLateOff.ok && bgLateOff.value.ms < 2000 && named(bgDown, 'image-failed', `${CDN}/down/200/120.png`),
      `晚到=${bgLate.ok ? `${bgLate.value.ms}ms` : short(bgLate.error.message)};關=${bgLateOff.ok ? `${bgLateOff.value.ms}ms` : bgLateOff.error.kind};連不到=${bgDown.ok ? '成功(錯)' : bgDown.error.kind}`)
    check('視窗外 loading="lazy" 的圖永遠不回應 → 不在畫面範圍,不等、不紅', lazy.ok && lazy.value.images?.checked === 0,
      lazy.ok ? `檢查 ${lazy.value.images?.checked} 張(${lazy.value.ms}ms)` : short(lazy.error.message))
    check('渲染完成後版面長完才掛上、晚到的圖 → 靜止判定最後一格看到它還在路上,回頭再等;probe 量到已載完(關掉 images 的同一則量到還沒載完)',
      lateMount.ok && lateMount.value.probe === 90 && lateMountOff.ok && lateMountOff.value.probe === -1,
      `${lateMount.ok ? `naturalWidth ${lateMount.value.probe}(${lateMount.value.ms}ms)` : short(lateMount.error.message)};關=${lateMountOff.ok ? lateMountOff.value.probe : lateMountOff.error.kind}`)
    check("示範圖主機預設就地換成同尺寸本機合成圖(321×123、沒有離開這台機器);'network' 連不到 → image-failed 點名 picsum;同一頁換取法 / 寫錯值 → TypeError",
      demo.ok && demo.value.probe === 321 && servedLocally && named(networkDown, 'image-failed', 'https://picsum.photos/seed/open-story/321/123') && switchMode && badMode && badImages,
      `本機=${demo.ok ? `naturalWidth ${demo.value.probe},代換紀錄有它=${servedLocally}` : short(demo.error.message)};network=${networkDown.ok ? '成功(錯)' : networkDown.error.kind};TypeError=${switchMode}/${badMode}/${badImages}`)
    // 網址 → 真站行為(純函式)。每一題的期望值都是 2026-10-14 對真站 curl 的實測結果(image = 真站回這個尺寸的圖;
    // missing = 真站回 404 / 400 / 不是圖;null = 不在模型裡,照常走網路):
    const routeCases = [
      ['https://picsum.photos/seed/jira-login-err/1440/900', '1440x900'], ['https://picsum.photos/seed/fixed-size/160', '160x160'],
      ['https://picsum.photos/320/200', '320x200'], ['https://picsum.photos/seed/x/320/200.JPG', '320x200'], ['https://picsum.photos/seed/x/320.webp', '320x320'],
      ['https://picsum.photos/g/200/300', '200x300'], ['https://picsum.photos/seed/x/200/300/', '200x300'], ['https://picsum.photos/seed/x/0200/300', '200x300'],
      ['https://picsum.photos/seed/inspector-16/9/800/600', 'missing'], ['https://picsum.photos/seed/inspector-21/9/800/600', 'missing'],
      ['https://picsum.photos/seed/no-size', 'missing'], ['https://picsum.photos/seed/a/b/200', 'missing'], ['https://picsum.photos/id/abc/200', 'missing'],
      ['https://picsum.photos/seed/x/320/200.png', 'missing'], ['https://picsum.photos/seed/x/320/200.jpeg', 'missing'], ['https://picsum.photos/seed/x/5001/100', 'missing'],
      ['https://picsum.photos/SEED/x/200/300', 'missing'], ['https://picsum.photos/v2/list', 'missing'],
      ['https://picsum.photos/id/237/480', 'null'], ['https://picsum.photos/seed/x/0/100', 'null'], ['https://picsum.photos/seed/x/4500/100', 'null'],
      ['https://fastly.picsum.photos/id/237/480/480.jpg?hmac=x', 'null'],
      ['https://i.pravatar.cc/128?u=alice', '128x128'], ['https://i.pravatar.cc/48?img=12', '48x48'], ['https://i.pravatar.cc/2000', '1000x1000'], ['https://i.pravatar.cc/0', '1000x1000'],
      ['https://i.pravatar.cc/abc', 'null'], ['https://images.unsplash.com/photo-1/320/200', 'null'],
    ]
    const routeOf = (u) => { const r = demoImageRoute(u); return r ? (r.kind === 'image' ? `${r.width}x${r.height}` : r.kind) : 'null' }
    const routeMisses = routeCases.filter(([u, want]) => routeOf(u) !== want)
    // demoImageSize 只給 image;missing 與 null 都沒有尺寸;missing 不論哪種失敗方式都是確定性,image 的失敗是環境性
    const sizeAgrees = routeCases.every(([u, want]) => { const got = demoImageSize(u); return /^\d+x\d+$/.test(want) ? got && `${got.width}x${got.height}` === want : got === null })
    const classMisses = routeCases.flatMap(([u, want]) => ['http', 'network', 'broken'].filter((how) => (classifyImageFailure(u, { how }) === 'deterministic') !== (want === 'missing')).map((how) => `${u}(${how})`))
    check('示範圖網址 → 真站行為(全部是 2026-10-14 curl 實測):picsum 只認真站有的路由,其餘 missing;/id/<n>、尺寸 0、超過本機合成上限 → null;fastly 不代換;pravatar 超過 1000 收成 1000;missing 不論失敗方式都是確定性',
      routeMisses.length === 0 && sizeAgrees && classMisses.length === 0,
      [routeMisses.map(([u, want]) => `${u} 應為 ${want}、得 ${routeOf(u)}`).join(';'), sizeAgrees ? '' : 'demoImageSize 與模型不一致', classMisses.length ? `分類錯:${classMisses.join(', ')}` : ''].filter(Boolean).join(';') || `${routeCases.length} 題全對`)
    check('示範圖主機上真站沒有的網址(inspector 16/9,實測 404):兩種取法同一個判定 —— 本機就地回 404、不捏造(naturalWidth 0)、遠端 404 也不是 image-failed,兩邊都列進 deterministicFailures,並印得出點名網址的一行',
      demoMissing.ok && demoMissing.value.probe === 0 && answered404Locally && localDeterministic.includes(INSPECTOR)
        && networkMissing.ok && networkMissing.value.probe === 0 && (networkMissing.value.images?.deterministicFailures ?? []).some((f) => f.url === INSPECTOR)
        && (describeDeterministicImageFailures(demoMissing.ok ? demoMissing.value.images.deterministicFailures : []) ?? '').includes(INSPECTOR),
      `本機=${demoMissing.ok ? `naturalWidth ${demoMissing.value.probe},就地 404=${answered404Locally},確定性=${localDeterministic.join(' ') || '(無)'}` : short(demoMissing.error.message)};`
        + `遠端=${networkMissing.ok ? `naturalWidth ${networkMissing.value.probe},確定性=${(networkMissing.value.images?.deterministicFailures ?? []).map((f) => f.url).join(' ') || '(無)'}` : `${networkMissing.error.kind ?? ''} ${short(networkMissing.error.message)}`}`)
    check('互動之後才掛上的圖:waitForImages + trackImageRequests 等到才量;只等版面靜止量到還沒載完',
      clickNoWait === -1 && !(clickVerdict instanceof Error) && clickWaited === 120,
      `只等靜止=${clickNoWait};waitForImages=${clickVerdict instanceof Error ? short(clickVerdict.message) : `檢查 ${clickVerdict.checked} 張`} → ${clickWaited}`)
    const shown = (r) => (r.ok ? String(r.read) : `${r.error.kind ?? ''} ${short(r.error.message)}`)
    check('互動後「先 new Image() 預載、載完才掛上」:waitForImages 兩次回傳時 <img> 都已掛上且載完;只判圖不等靜止(settleFrames 0)回傳時還沒掛上(5 次內可達)',
      preloadBare.ok && preloadBare.read === null && preloadWaited.ok && preloadWaited.read === 48,
      `不等靜止=${shown(preloadBare)};預設=${shown(preloadWaited)}`)
    check('互動後「圖載完才縮放置中」(FileViewer 形狀):waitForImages 兩次回傳時都已是縮放後(28%);只判圖不等靜止回傳時還是 100%(5 次內可達)',
      fitBare.ok && fitBare.read === '100%' && fitWaited.ok && fitWaited.read === '28%',
      `不等靜止=${shown(fitBare)};預設=${shown(fitWaited)}`)
  }

  // ── 寫已提交基準圖的程式一律明寫示範圖取法(2026-10-14)──────────────────────────────────────────────────
  // openStory 預設 demoImages='local'(棋盤格合成圖)只給不寫、不比基準的閘;寫基準的程式用預設 = 把棋盤格寫進已提交基準
  // (peoplepicker-baseline 曾經如此)。靜態查:呼叫 prepareVisualBaselineFile 的程式,它的每個 openStory( 呼叫都要明寫 demoImages。
  {
    // scripts/ 第一層與分類子資料夾的每支程式(scripts/lib/script-placement.mjs);測試不算
    const writers = managedScriptPathsOnDisk(ROOT).filter((rel) => rel.endsWith('.mjs') && !basename(rel).startsWith('test-'))
      .map((rel) => [basename(rel), readFileSync(join(ROOT, rel), 'utf8')])
      .filter(([, text]) => /prepareVisualBaselineFile\(/.test(text) && /\bopenStory\(/.test(text))
    // 一個呼叫 = 從 `await openStory(` 到第一個「行尾的 })」(單行與多行選項物件都適用)
    const callOptions = (text) => [...text.matchAll(/\bawait openStory\(/g)].map((match) => text.slice(match.index).split(/\}\)[ \t]*(?:\n|$)/)[0])
    const implicit = writers.filter(([, text]) => callOptions(text).some((call) => !/demoImages\s*:/.test(call))).map(([name]) => name)
    // 對照組:同一條規則套在拿掉 demoImages 的副本上必須紅(證明這條查得到)
    const stripped = writers.map(([name, text]) => [name, text.replace(/demoImages\s*:\s*[^,}\n]+,?\s*/g, '')])
    const controlCaught = stripped.every(([, text]) => callOptions(text).some((call) => !/demoImages\s*:/.test(call)))
    check('寫已提交基準圖的程式(呼叫 prepareVisualBaselineFile)每個 openStory 都明寫 demoImages;拿掉之後的副本會被抓到(對照組)',
      // 查法沒壞的下限 = 查得到現役寫基準的那一支;另一支 peoplepicker-baseline 與它那組截圖 0.1.0-beta.168 一起退場,PeoplePicker 改由 visual-audit 的 curated 兩張守
      writers.some(([name]) => name === 'visual-audit.mjs') && implicit.length === 0 && controlCaught,
      `寫基準的程式:${writers.map(([name]) => name).join(', ') || '(無 —— 查法壞了)'};沒明寫:${implicit.join(', ') || '無'};對照組抓到=${controlCaught}`)
  }

  // ── 真實 Storybook 建置:openStory 依賴的訊號(currentRender.phase / sb-show-errordisplay / #error-message)真的存在 ──
  const hasBuild = existsSync(join(STORYBOOK_BUILD, 'index.json')) && existsSync(join(STORYBOOK_BUILD, 'iframe.html'))
  console.log(`\n── 真實 Storybook 建置(${STORYBOOK_BUILD})──`)
  if (!hasBuild) {
    const message = `沒有 Storybook 建置(${STORYBOOK_BUILD}/index.json)—— 真實建置那三題這次沒跑`
    if (REQUIRE_BUILD) check('真實建置存在(--require-storybook-build)', false, `${message};這是儀器失效,不是通過`)
    else console.log(`  · ${message}(合成頁仍已全驗;CI 以 --require-storybook-build 強制)`)
  } else {
    const real = await startA11yStaticServer({ rootDirectory: STORYBOOK_BUILD, defaultFile: 'iframe.html' })
    try {
      const index = JSON.parse(readFileSync(join(real.snapshot?.dir ?? STORYBOOK_BUILD, 'index.json'), 'utf8'))
      const stories = Object.values(index.entries).filter((e) => e.type === 'story' && e.importPath)
      const entry = index.entries['design-system-components-button-展示--default'] ?? stories.find((e) => /\/components\//.test(e.importPath))
      if (!entry) {
        check('真實建置裡找得到可用的 story', false, 'index.json 裡沒有任何元件 story')
      } else {
        const realUrl = (id) => `${real.origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story`
        const good = await attempt(page, realUrl(entry.id), { notFound: real.notFound })
        check(`真實 story ${entry.id} → 成功`, good.ok && good.value.phase === 'finished',
          good.ok ? `phase=${good.value.phase}(${good.value.ms}ms)` : short(good.error.message))
        const missingId = 'open-story-meta--story-that-does-not-exist'
        const realMissing = await attempt(page, realUrl(missingId), { notFound: real.notFound })
        check('真實建置:不存在的 story id → 儀器失效並點名、附 Storybook 錯誤原文',
          isInstrument(realMissing, 'storybook-error') && realMissing.error.message.includes(`「${missingId}」`) && realMissing.error.storybookError.includes(missingId),
          realMissing.ok ? '被判成成功(錯)' : short(realMissing.error.message))
        // Vite 的 chunk 檔名 = 模組檔名(去副檔名)+ '-' + 雜湊 + '.js'
        const base = basename(entry.importPath).replace(/\.[cm]?[jt]sx?$|\.mdx$/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        const chunk = new RegExp(`/assets/${base}-[A-Za-z0-9_-]+\\.js(\\?.*)?$`)
        let hits = 0
        await page.route(chunk, (route) => { hits++; return route.abort() })
        const realBlocked = await attempt(page, realUrl(entry.id), { notFound: real.notFound })
        await page.unroute(chunk)
        check('真實建置:story 檔被擋 → 儀器失效並列出失敗請求',
          hits > 0 && isInstrument(realBlocked, 'storybook-error') && realBlocked.error.failedRequests.some((f) => new RegExp(`/assets/${base}-`).test(f)),
          `攔到 ${hits} 次;${realBlocked.ok ? '被判成成功(錯)' : short(realBlocked.error.message)}`)
        // Storybook 10 整合 highlight(lib「量測頁不開 Storybook 10 的整合 highlight」):openStory 預設讓 preview 文件的
        // FEATURES.highlight = false、highlight 模組不啟動(它會在 #storybook-root 掛 MutationObserver、每批 DOM 變動重跑整頁 getComputedStyle);
        // storybookHighlight: true 的同一則必須照 Storybook 原樣啟動 —— 兩面:關的那面綠而開的那面也綠,才證明觀察值真的反映 runtime 有沒有啟動它
        // (Storybook 改了開關或旗標名稱,開的那面會紅,不會默默變成兩面都「沒啟動」)。同一分頁換模式 → TypeError。
        const highlightState = (p) => p.evaluate(() => ({
          feature: window.FEATURES?.highlight ?? null,
          booted: globalThis.__STORYBOOK_HIGHLIGHT_INITIALIZED === true,
        }))
        const hlOff = await attempt(page, realUrl(entry.id), { notFound: real.notFound })
        const offState = hlOff.ok ? await highlightState(page) : null
        // 另開一個瀏覽器:launchBrowser 是 --single-process,同一個瀏覽器開第二個分頁會整個掛掉(SIGTRAP)
        const hlBrowser = await launchBrowser()
        let onState = null
        let switchRejected = false
        try {
          const hlPage = await hlBrowser.newPage()
          const hlOn = await attempt(hlPage, realUrl(entry.id), { notFound: real.notFound, storybookHighlight: true })
          onState = hlOn.ok ? await highlightState(hlPage) : { error: short(hlOn.error.message) }
          switchRejected = await throwsTypeError(() => openStory(hlPage, realUrl(entry.id), { notFound: real.notFound }))
        } finally { await hlBrowser.close().catch(() => {}) }
        check('真實建置:openStory 預設不啟動 Storybook 整合 highlight(FEATURES.highlight = false、模組沒初始化);storybookHighlight: true 照原樣啟動;同一分頁換模式 → TypeError',
          offState?.feature === false && offState.booted === false && onState?.feature === true && onState.booted === true && switchRejected,
          `預設=${JSON.stringify(offState)};storybookHighlight:true=${JSON.stringify(onState)};換模式 TypeError=${switchRejected}`)
      }
      // ownSurfacePosition + parkPointer 的真實對照(2026-10-01;重現法 2026-12-23 換過):PeoplePicker「多人 × 欄位內搜尋」第 3 格的正中央是
      // 「Eric Tsai」Tag 的頭像 —— 全掃閘(overlay-footer-gutter / select-all-footer)點正中央的寫法在這一則紅過。當時滑鼠點下去就開名片卡;
      // 現在點下去的焦點不開(hover-card.spec.md「Keyboard 行為」),會開的是**指標停在頭像上**超過開啟延遲。兩組對照,每組兩面只差一件事:
      //   停:指標停在正中央 → 卡片打開、蓋住第 4 格;停在 ownSurfacePosition 給的點 → 一樣久也不開、第 4 格點得到。
      //   留:點完正中央、按 Esc、接著開下一則(全掃閘就是同一個分頁一則接一則;這裡重開同一則)→ 頭像剛好在指標底下,卡片自己打開、
      //       蓋住第 4 格;開下一則之前先 parkPointer → 一樣久也不開、第 4 格點得到。
      // 另外照全掃閘的完整走法走一遍:點自己的表面開的是選單,關掉、停到中性位置之後,第 4 格點得到也開得起來。
      // 前提(正中央真的落在頭像上)不成立 = 這兩組對照失去牙齒,照樣紅 —— 換一則正中央落在頭像上的觸發欄位,不准默默放行。
      {
        const id = 'design-system-components-peoplepicker-展示--multi-inline-search'
        // 開啟延遲讀它唯一的住處;「不開」要看滿三倍,免得慢機器上晚開的卡被讀成沒開
        const cardDelay = Number(/export const MOTION_DELAY_RICH_MS = (\d+)/u.exec(readFileSync(join(ROOT, 'packages/design-system/src/tokens/motion/motion.ts'), 'utf8'))?.[1])
        const covered = (h) => h.click({ trial: true, timeout: 2_000 }).then(() => false, () => true)
        const hoverCardShown = (timeout = 5_000) => page.waitForFunction(() => [...document.querySelectorAll('[data-radix-popper-content-wrapper]')]
          .some((w) => !w.querySelector('[cmdk-root]') && w.getBoundingClientRect().height > 60), null, { timeout, polling: 'raf' }).then(() => true, () => false)
        // 開這一則、不碰指標:導覽不會移動指標,上一次停在哪,新載入的頁面上就還在哪
        const openNext = async () => {
          await openStory(page, `${real.origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story`, { settleFrames: 10, notFound: real.notFound })
          const handles = await page.locator('[role="combobox"]:visible').elementHandles()
          return { third: handles[2], fourth: handles[3] }
        }
        // 每一面的起點相同:先把上一面留下的指標移到中性位置
        const openAndGrab = async () => {
          await page.mouse.move(1, 1)
          const fields = await openNext()
          await parkPointer(page)
          await settleAfterInteraction(page, { frames: 10 })
          return fields
        }
        const clickCenterThenEscape = async (field) => {
          await field.click({ timeout: 10_000 })
          await settleAfterInteraction(page, { frames: 10 })
          await page.keyboard.press('Escape')
          await settleAfterInteraction(page, { frames: 10 })
        }
        if (!index.entries[id]) {
          check(`真實建置:指標落點對照組的 story ${id} 存在`, false, 'index.json 裡找不到 —— 這組對照失效,要換一則正中央落在頭像上的觸發欄位')
        } else {
          // 停在正中央
          const rest = await openAndGrab()
          const centerOnAvatar = await rest.third.evaluate((el) => { el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return !!document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('[data-avatar-size]') })
          await rest.third.hover({ timeout: 10_000 })
          const restCard = await hoverCardShown()
          const restCovered = await covered(rest.fourth)
          // 停在自己的表面,一樣久
          const own = await openAndGrab()
          const at = await ownSurfacePosition(own.third)
          if (at.ok) await own.third.hover({ position: at.position, timeout: 10_000 })
          const ownCard = await hoverCardShown(cardDelay * 3)
          const ownCovered = await covered(own.fourth)
          // 留在原地就開下一則
          await clickCenterThenEscape((await openAndGrab()).third)
          const left = await openNext()
          const leftCard = await hoverCardShown()
          const leftCovered = await covered(left.fourth)
          // 先停到中性位置再開下一則
          await clickCenterThenEscape((await openAndGrab()).third)
          await parkPointer(page)
          const parked = await openNext()
          const parkedCard = await hoverCardShown(cardDelay * 3)
          const parkedCovered = await covered(parked.fourth)
          // 全掃閘的完整走法
          const neu = await openAndGrab()
          if (at.ok) await neu.third.click({ position: at.position, timeout: 10_000 })
          await settleAfterInteraction(page, { frames: 10 })
          const thirdOpened = await neu.third.getAttribute('aria-expanded')
          await parkPointer(page)
          await page.keyboard.press('Escape')
          await settleAfterInteraction(page, { frames: 10 })
          await parkPointer(page)
          await settleAfterInteraction(page, { frames: 10 })
          const newCovered = await covered(neu.fourth)
          const at4 = await ownSurfacePosition(neu.fourth)
          if (at4.ok && !newCovered) await neu.fourth.click({ position: at4.position, timeout: 10_000 })
          await settleAfterInteraction(page, { frames: 10 })
          const fourthOpened = await neu.fourth.getAttribute('aria-expanded')
          await page.keyboard.press('Escape')
          check('真實建置:正中央落在 Tag 頭像的觸發欄位 —— 指標停在正中央、或點完留在原地就開下一則,名片卡打開、蓋住下一格;ownSurfacePosition 給的點停一樣久、或先 parkPointer 再開,都不開、下一格點得到;照完整走法開的是選單、下一格開得起來',
            cardDelay > 0 && centerOnAvatar && restCard && restCovered && leftCard && leftCovered
              && at.ok && !ownCard && !ownCovered && !parkedCard && !parkedCovered
              && thirdOpened === 'true' && !newCovered && at4.ok && fourthOpened === 'true',
            `前提(正中央是頭像)=${centerOnAvatar}、開啟延遲=${cardDelay}ms;停在正中央:名片卡=${restCard} 第 4 格被蓋=${restCovered};留在原地:名片卡=${leftCard} 被蓋=${leftCovered};`
            + `停在${at.ok ? `自己的表面(${at.hit})` : `—— ok:false(${at.why})`}:名片卡=${ownCard} 被蓋=${ownCovered};先 parkPointer:名片卡=${parkedCard} 被蓋=${parkedCovered};`
            + `完整走法:第 3 格開了=${thirdOpened} 第 4 格被蓋=${newCovered} 開了=${fourthOpened}`)
        }
      }
    } finally { await real.stop() }
  }
} finally {
  await browser.close()
  await server.stop()
  rmSync(work, { recursive: true, force: true })
}

console.log(`\n${failures ? '✗' : '✓'} openStory 對照組 ${results.length - failures}/${results.length} 成立${failures ? ' —— openStory 的判定此刻不可信,依賴它的閘綠燈不算證據' : ''}`)
process.exit(failures ? 1 : 0)
