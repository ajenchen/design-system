#!/usr/bin/env node
// @font-independent: 同一頁、同一台機器的兩張截圖互比,字型換哪一套兩張一起換,不拿字寬當判準
/**
 * 重現條件:範例外面套一層捲得動的左右捲動容器,視窗寬 640。
 * Safari 引擎下,表格墊底的骨架(捲得比畫面快時露出的灰條)不得從內容後面透出來(BL-1076;Chromium 上看不到)。
 *
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#六之三、Runtime perf budget canonical(2026-05-14 codex+Layer A) 「已掛載的那一段由一塊不透明的底蓋住」
 *
 * @gate-contract
 *   保證: 三則範例(短表 + 直捲、虛擬捲動、左右釘選)× 淺深色,捲下去再捲回頂、停下之後,「照原樣」與「把骨架藏起來」兩張截圖的內容區差異像素 = 0;
 *         短表的骨架帶(`data-row-shell-short`)照原樣不顯示(BL-1530)。
 *   紅: `--selftest` 用合成的圖驗裁切與判定(灰條紅、只有捲軸區不同綠、對照組看不出差 = 儀器失效);差異像素 > 0,或短表的骨架帶照原樣顯示著 → exit 1。對照組(每次都跑):把蓋住骨架的那塊底拿掉,每個主題至少一則要看得出差異;骨架提到最上層,每一格都要看得出差異。
 *   不穩不當產品紅:每個主題量之前先開一頁暖機、丟掉;要判像素紅時「照原樣」重開一次再拍,兩張不一樣 = 儀器失效(`--selftest` 用假的驅動逐項驗)。
 *   模擬器卡住(截圖寫不出來、開頁失敗、60 秒沒回報):重開那一台、暖機、整格從頭重量(不把重開前後的圖混著比);一次執行最多重開 2 次,用完之後沒回報的只重開 Safari 再量一次、拍不到的直接判;第二次還是一樣 = 儀器失效,並印出那一頁最後走到哪一步與頁面錯誤。
 *   綠: 六格的內容區差異像素全部是 0。不是抽籤:每格先把同一個樣子拍兩次,兩張完全一樣才拿來比(不一樣 = 儀器失效);捲軸會淡出,拍之前一律藏起來;同一份建置連跑 5 趟結果相同。
 *   缺前置(exit 2): 不是 Mac(iOS / macOS 兩個目標都要 Mac)→ SKIPPED-ENV;Mac 上沒有 Storybook 建置 / 起不了 Safari → INSTRUMENT-FAIL。
 *   儀器失效(exit 2): 頁面沒回報、沒有列 / 骨架 / 底、同一頁拍兩次不一樣、對照組看不出差異。一律紅,不當成過。
 *
 * 在哪裡跑:PR 上只跑 `--selftest`(Linux)。量 Safari **沒有排進每天的雲端檢查**,要在 Mac 上手動跑下面兩個目標。
 *
 * --target=ios        iPhone 模擬器的 Safari(自己挑最新一版 iOS 的 iPhone 開機;環境變數 UDID 可指定已開好的那一台;截圖 = 螢幕合成結果)
 * --target=macos      macOS 桌面 Safari(safaridriver;呼叫端先 `sudo safaridriver --enable`)
 * --target=webkitgtk  Linux 上驗這支腳本本身用(WebKitWebDriver + xvfb-run);不是 Safari,不拿來下產品判定
 * --static=<dir>      Storybook 建置(預設 storybook-static)   --out=<dir>  截圖放哪(預設 tmp/safari-row-shell)
 */
import http from 'node:http'
import { execFile, execFileSync, spawn } from 'node:child_process'
import { promisify } from 'node:util'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { extname, join, resolve, sep } from 'node:path'
import { PNG } from 'pngjs'
// 自己開的是 Safari / WebKit(不經 playwright);仍從共用啟動檔取標記:它同時讓接管線時的輸出寫完才結束
import { INSTRUMENT_FAIL_MARKER, SKIPPED_ENV_MARKER } from '../../lib/launch-browser.mjs'

const arg = (name, fallback) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback
const TARGET = arg('target', 'ios')
const STATIC = resolve(arg('static', 'storybook-static'))
const OUT = resolve(arg('out', 'tmp/safari-row-shell'))
const STORIES = arg('stories', 'selection-keyboard-and-shift,virtual-scroll,roadmap-all-in-one').split(',')
const PREFIX = 'design-system-components-datatable-展示--'
const VARIANTS = {
  base: '',
  hide: '[data-row-shell-band]{visibility:hidden!important}',
  again: '[data-row-shell-band]{visibility:hidden!important}',
  nocover: '[data-row-shell-cover],[data-row-shell-plate]{display:none!important}',
  lifted: '[data-row-shell-band]{display:block!important;z-index:99!important}[data-row-shell-cover],[data-row-shell-plate]{display:none!important}',
}
/** 重現條件:表格外面有一層捲得動的左右捲動容器(內容比它寬 8px)。沒有這一層,WebKit 的合成順序不會出錯、這支永遠綠 */
const WRAP = '#storybook-root{overflow-x:auto}#storybook-root>*{min-width:calc(100% + 8px)}'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
class Instrument extends Error {}
/** 模擬器卡住的兩種樣子:重開救得回來,所以整格重量一次 */
class Stuck extends Instrument {}
class ShotFailure extends Stuck {}
class NoReport extends Stuck {}

/** 表格自己的捲軸(兩條原生代理、交會方塊、捲動中的把手底片)五個樣式一律藏起來:它們捲完會慢慢淡出,淡到一半被拍到,同一頁兩張就不一樣(BL-1530 複查) */
const NO_BARS = '[data-datatable-hscroll-proxy],[data-datatable-vscroll-proxy],[data-datatable-scroll-corner],.dtBarFilm{visibility:hidden!important}'
/** 頁面裡跑:等表格出來 → 套這一格的樣式 → 捲下去再捲回頂 → 停一下 → 回報 */
const inject = `<script>(async()=>{const q=new URLSearchParams(location.search),tag=q.get('tag');if(!tag)return;const css=${JSON.stringify(VARIANTS)}[q.get('v')];
const st=m=>fetch('/__step?tag='+tag+'&s='+encodeURIComponent(String(m).slice(0,160))).catch(()=>{});st('探針開始');
addEventListener('error',e=>st('錯誤 '+(e.message||(e.target&&(e.target.src||e.target.href))||'?')),true);addEventListener('unhandledrejection',e=>st('錯誤 '+e.reason));const ce=console.error;console.error=(...a)=>{st('console.error '+a.join(' '));ce.apply(console,a)};
const w=ms=>new Promise(r=>setTimeout(r,ms));/* 固定等待:先每 0.25 秒看表格出來沒;捲完再停 2 秒,讓捲軸淡出、合成器排完層 */for(let i=0;i<120&&!document.querySelector('[data-datatable-rows] [data-row-index]');i++)await w(250);st('表格列 '+document.querySelectorAll('[data-datatable-rows] [data-row-index]').length);await w(1000);
const s=document.createElement('style');s.textContent=${JSON.stringify(WRAP + NO_BARS)}+css;document.head.append(s);
const boxes=[...document.querySelectorAll('[data-datatable-hscroll]')];for(const b of boxes)b.scrollTop=200;await w(500);for(const b of boxes)b.scrollTop=0;st('捲回頂');await w(2000);st('送回報');
const t=document.querySelector('[data-data-table-outer]'),r=t&&t.getBoundingClientRect(),n=sel=>document.querySelectorAll(sel).length;
await fetch('/__report?tag='+tag,{method:'POST',body:JSON.stringify({rows:n('[data-datatable-rows] [data-row-index]'),bands:n('[data-row-shell-band]'),short:n('[data-row-shell-short]'),shortShown:[...document.querySelectorAll('[data-row-shell-short]')].filter(e=>e.getClientRects().length).length,covers:n('[data-row-shell-cover],[data-row-shell-plate]'),dpr:devicePixelRatio,rect:r&&[r.x,r.y,r.width,r.height]})})})()</script>`

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' }
const reports = new Map()
const trail = new Map()
const step = (tag, what) => { const list = trail.get(tag) ?? []; if (list.length < 12) trail.set(tag, [...list, what]) }
const cacheControl = (file) => (file.endsWith('.html') ? 'no-store' : 'max-age=3600')
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x')
  if (url.pathname === '/__report') {
    let body = ''
    for await (const chunk of req) body += chunk
    reports.set(url.searchParams.get('tag'), JSON.parse(body))
    return res.end('ok')
  }
  if (url.pathname === '/__step') { step(url.searchParams.get('tag'), url.searchParams.get('s')); return res.end('ok') }
  if (url.searchParams.has('tag')) step(url.searchParams.get('tag'), '伺服器送出頁面')
  const file = resolve(STATIC, `.${decodeURIComponent(url.pathname)}`)
  if (!file.startsWith(STATIC + sep) || !existsSync(file)) { res.writeHead(404); return res.end() }
  try {
    let body = readFileSync(file)
    if (file.endsWith('iframe.html')) body = body.toString().replace('</body>', () => `${inject}</body>`)
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': cacheControl(file) })
    res.end(body)
  } catch { res.writeHead(404); res.end() }
})

/** simctl 清單 → 最新一版 iOS 裡的第一台 iPhone;沒有就是 null */
function latestIphone(devices) {
  const version = (runtime) => (/\.iOS-(\d+)-(\d+)/.exec(runtime) ?? []).slice(1).map(Number)
  const runtimes = Object.keys(devices).filter((k) => version(k).length).sort((a, b) => version(b)[0] - version(a)[0] || version(b)[1] - version(a)[1])
  for (const runtime of runtimes) {
    const phone = devices[runtime].find((d) => d.isAvailable !== false && d.name.startsWith('iPhone'))
    if (phone) return { udid: phone.udid, name: phone.name, runtime }
  }
  return null
}

function bootLatestIphone() {
  const xcrun = (...args) => execFileSync('xcrun', ['simctl', ...args], { encoding: 'utf8', timeout: 300_000 })
  let phone
  try {
    phone = latestIphone(JSON.parse(xcrun('list', 'devices', 'available', '-j')).devices)
    if (!phone) throw new Error('這台機器沒有 iPhone 模擬器')
    xcrun('boot', phone.udid)
    xcrun('bootstatus', phone.udid, '-b')
  } catch (error) { throw new Instrument(`iPhone 模擬器開不起來:${String(error.stderr || error.message).slice(0, 200)}`) }
  console.log(`iPhone 模擬器:${phone.name}(${phone.runtime.split('.').at(-1)})`)
  return phone.udid
}

/** iPhone 模擬器:openurl 開頁、simctl 拍整個螢幕。剛開機常逾時,試滿才算壞 */
async function iosDriver() {
  const udid = process.env.UDID || bootLatestIphone()
  const exec = promisify(execFile)
  const simTries = async (tries, timeout, ...args) => {
    for (let i = 1; ; i++) {
      try { return await exec('xcrun', ['simctl', ...args], { timeout }) } catch (error) {
        const why = String(error.stderr || error.message).replace(/\s+/g, ' ').slice(0, 200)
        if (i >= tries) throw new Instrument(`simctl ${args[0]}:${why}`)
        await sleep(8000) // 固定等待:模擬器剛開機時 simctl 會短暫回錯,隔 8 秒再試
      }
    }
  }
  const sim = (...args) => simTries(9, 60_000, ...args)
  let appearance = null
  const launch = async () => {
    await sim('launch', udid, 'com.apple.mobilesafari')
    await sleep(8000) // 固定等待:Safari 啟動沒有可等的訊號;還沒好的話頁面不會回報,重開一次再判
  }
  await launch()
  return {
    restart: async () => {
      // 本來就沒在跑時 terminate 會回錯,不算失敗;launch 起不來才算
      try { execFileSync('xcrun', ['simctl', 'terminate', udid, 'com.apple.mobilesafari'], { stdio: 'ignore', timeout: 60_000 }) } catch {}
      await launch()
    },
    theme: (name) => { appearance = name; return sim('ui', udid, 'appearance', name) },
    // 截圖服務卡住時只有重開整台救得回來;外觀重開後再設一次
    reboot: async () => {
      try { execFileSync('xcrun', ['simctl', 'shutdown', udid], { stdio: 'ignore', timeout: 120_000 }) } catch {}
      try { execFileSync('xcrun', ['simctl', 'boot', udid], { stdio: 'ignore', timeout: 300_000 }) } catch {}
      await sim('bootstatus', udid, '-b')
      if (appearance) await sim('ui', udid, 'appearance', appearance)
      await launch()
    },
    // 開頁平常幾秒就回;卡住時試滿 9 次要十分鐘,重開那一台比較快
    open: (url) => simTries(2, 30_000, 'openurl', udid, url),
    shot: async (path) => { await simTries(3, 60_000, 'io', udid, 'screenshot', path); return readFileSync(path) },
    // 狀態列(上 10%)、網址列與工具列(下 14%)、右緣的捲軸(5%)不比
    crop: ({ width, height }) => [0, Math.round(height * 0.10), Math.round(width * 0.95), Math.round(height * 0.86)],
    close: async () => {},
  }
}

/** 桌面:WebDriver(safaridriver / WebKitWebDriver)開頁與拍可視區。restart = 整個收掉再開一個 */
async function webDriver(command, args, capabilities) {
  let current = await webSession(command, args, capabilities)
  return {
    theme: async () => {},
    open: (url) => current.open(url),
    shot: (path) => current.shot(path),
    crop: tableArea,
    restart: async () => { await current.close(); current = await webSession(command, args, capabilities) },
    reboot: async () => { await current.close(); current = await webSession(command, args, capabilities) },
    close: () => current.close(),
  }
}

async function webSession(command, args, capabilities) {
  const port = Number(process.env.WD_PORT || 4499) // 同一台同時跑多份時各給一個埠
  const child = spawn(command, [...args, ...(command === 'safaridriver' ? ['-p', String(port)] : [`--port=${port}`])], { stdio: 'ignore' })
  let failed = null
  child.on('error', (error) => { failed = error })
  const call = async (method, path, body) => {
    const response = await fetch(`http://127.0.0.1:${port}${path}`, { method, body: body && JSON.stringify(body), headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(60_000) })
    const json = await response.json()
    if (!response.ok) throw new Instrument(`WebDriver ${method} ${path}:${JSON.stringify(json.value).slice(0, 200)}`)
    return json.value
  }
  try {
    for (let i = 0; ; i++) {
      if (failed) throw new Instrument(`起不了 ${command}:${failed.message}`)
      try { await call('GET', '/status'); break } catch (error) { if (i > 40) throw new Instrument(`${command} 沒有回應:${error.message}`); await sleep(250) } // 固定等待:驅動程式開好沒有事件可等,每 0.25 秒問一次狀態
    }
    const { sessionId } = await call('POST', '/session', { capabilities: { alwaysMatch: capabilities } })
    const base = `/session/${sessionId}`
    await call('POST', `${base}/window/rect`, { width: 640, height: 900 })
    return {
      open: (url) => call('POST', `${base}/url`, { url }),
      shot: async (path) => { const png = Buffer.from(await call('GET', `${base}/screenshot`), 'base64'); writeFileSync(path, png); return png },
      close: async () => {
        await call('DELETE', base).catch(() => {})
        // 等舊的真的走了再回:重開用同一個埠,早一步會問到快死的那一個
        const gone = child.exitCode === null && child.signalCode === null ? new Promise((r) => child.once('exit', r)) : null
        child.kill()
        await gone
      },
    }
  } catch (error) { child.kill(); throw error }
}

const DRIVERS = {
  ios: iosDriver,
  macos: () => webDriver('safaridriver', [], { browserName: 'safari' }),
  webkitgtk: () => webDriver('WebKitWebDriver', [], { browserName: 'MiniBrowser', 'webkitgtk:browserOptions': { binary: process.env.MINIBROWSER, args: ['--automation'] } }),
}

/** 只比表格在視窗裡的那一塊;右緣與下緣各 20px 不比(表格與外層容器的捲軸在那裡淡出,拍到一半兩張就不一樣)。先夾進視窗再扣:表格比視窗寬 */
function tableArea({ width, height }, { rect, dpr }) {
  const [x0, y0, x1, y1] = [rect[0], rect[1], rect[0] + rect[2], rect[1] + rect[3]].map((v, i) => Math.max(0, Math.min(Math.round(v * dpr), i % 2 ? height : width)))
  return [x0, y0, x1 - Math.round(20 * dpr), y1 - Math.round(20 * dpr)]
}

/** 一格的判定:五張截圖 + 短表骨架帶顯示幾塊。red = 產品紅;blind = 對照組看不出差異,這一格的 0 不算數 */
function judgeCell(shots, area, shortShown) {
  const noise = differing(shots.hide, shots.again, area)
  if (noise) throw new Instrument(`同一頁拍兩次差 ${noise} 像素`)
  const through = differing(shots.base, shots.hide, area)
  const control = differing(shots.nocover, shots.hide, area), seen = differing(shots.lifted, shots.hide, area)
  return { through, control, seen, shortShown, red: Boolean(through || shortShown), blind: !seen }
}

const cellLine = (name, v) => `${v.red ? '✗' : '✓'} ${name}:骨架透出 ${v.through} 像素(要 0)、短表骨架帶顯示 ${v.shortShown} 塊(要 0);對照:拿掉底 ${v.control}、骨架提到最上層 ${v.seen} 像素`

/** 兩張截圖在裁切區裡不一樣的像素數(任一色版差超過 4) */
function differing(a, b, [x0, y0, x1, y1]) {
  if (a.width !== b.width || a.height !== b.height) throw new Instrument(`兩張截圖大小不同 ${a.width}×${a.height} / ${b.width}×${b.height}`)
  if (!(x1 - x0 > 100 && y1 - y0 > 100)) throw new Instrument(`要比的區域太小 ${x1 - x0}×${y1 - y0}`)
  let count = 0
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = (y * a.width + x) * 4
    if (Math.abs(a.data[i] - b.data[i]) > 4 || Math.abs(a.data[i + 1] - b.data[i + 1]) > 4 || Math.abs(a.data[i + 2] - b.data[i + 2]) > 4) count++
  }
  return count
}

/** 開一頁、等它回報。開頁失敗或沒回報 → NoReport(整格重量由 withReboot 決定),訊息帶那一頁走到哪 */
async function openReported(driver, url, tag, { inbox = reports, seen = trail, polls = 120, pollMs = 500 } = {}) {
  inbox.delete(tag) // 整格重量會用同一個標記:不清掉,會讀到上一輪的回報、頁面還沒開好就拍
  seen.delete(tag)
  let why = '頁面沒有回報(沒開起來或沒有表格)'
  try {
    await driver.open(`${url}&tag=${tag}`)
    // 上限 60 秒:綠的格子五頁加起來開頁到回報 41–73 秒(2026-12-30 Mac),單頁約 15 秒
    for (let i = 0; i < polls && !inbox.has(tag); i++) await sleep(pollMs) // 固定等待:輪詢頁面回報了沒,每次 0.5 秒
    if (inbox.has(tag)) return { info: inbox.get(tag), tag }
  } catch (error) {
    if (!(error instanceof Instrument)) throw error
    why = error.message
  }
  throw new NoReport(`${tag}:${why};最後走到:${seen.get(tag)?.join(' → ') ?? '伺服器沒收到這一頁的請求'}`)
}

/** 量一格。load(variant) → { info, png };要判像素紅之前「照原樣」重開一次,兩張一樣才算數 */
async function measureCell(load, crop) {
  const shots = {}
  let info = null
  let shortShown = 0
  let short = 0
  for (const variant of Object.keys(VARIANTS)) {
    const page = await load(variant)
    info = page.info
    if (!info.rows || !info.bands || !info.covers || !info.rect) throw new Instrument(`${variant}:列 ${info.rows}、骨架 ${info.bands}、底 ${info.covers} —— 沒有東西可量`)
    if (variant === 'base') { shortShown = info.shortShown; short = info.short }
    shots[variant] = page.png
  }
  const area = crop(shots.base, info)
  const verdict = judgeCell(shots, area, shortShown)
  if (verdict.through) {
    const noise = differing(shots.base, (await load('base', 'recheck')).png, area)
    if (noise && !shortShown) throw new Instrument(`「照原樣」拍兩次差 ${noise} 像素(第一張比藏起骨架差 ${verdict.through})—— 畫面不穩,不判產品紅`)
  }
  return { ...verdict, short }
}

/** 拍一張;拍不到標成 ShotFailure(Stuck 的一種:withReboot 重開那一台,沒回報的 NoReport 也是) */
async function shootPage(driver, path) {
  try { return PNG.sync.read(await driver.shot(path)) } catch (error) {
    if (error instanceof Instrument) throw new ShotFailure(error.message)
    throw error
  }
}

/** 量一格;模擬器卡住 → 重開那一台、整格從頭重量一次。budget = 這次執行還能重開幾台;用完之後沒回報的只重開 Safari */
async function withReboot(measure, driver, budget, rewarm = async () => {}) {
  try { return await measure() } catch (error) {
    if (!(error instanceof Stuck)) throw error
    if (budget.left > 0) {
      budget.left--
      console.log(`${error.message} —— 重開那一台、整格重量`)
      await driver.reboot()
      await rewarm()
    } else if (error instanceof NoReport) {
      console.log(`${error.message} —— 重開次數用完,重開 Safari、整格重量`)
      await driver.restart()
    } else throw error
    return measure()
  }
}

/** --selftest:用合成的圖驗裁切與判定(不開瀏覽器,Linux 上跑得完) */
async function selftest() {
  const image = (...bars) => {
    const png = new PNG({ width: 640, height: 400 })
    png.data.fill(255)
    for (const [x0, y0, x1, y1] of bars) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) png.data.fill(200, (y * 640 + x) * 4, (y * 640 + x) * 4 + 3)
    return png
  }
  // 表格比視窗寬 8px(外層容器造成的),高 300
  const info = { rect: [0, 0, 648, 300], dpr: 1 }, clean = image(), band = image([0, 0, 640, 400])
  const cell = (base, lifted = band) => judgeCell({ base, hide: clean, again: clean, nocover: band, lifted }, tableArea(clean, info), 0)
  const bar = cell(image([40, 60, 200, 72]))
  const cases = [
    ['列字後面有灰條 → 紅,並指名那一格', bar.red && cellLine('selection dark', bar).startsWith('✗ selection dark:')],
    ['只有右緣 / 下緣 20px 內不同 → 綠', !cell(image([620, 0, 640, 300], [0, 280, 640, 300])).red],
    ['最右欄字後面(20px 外)有灰條 → 紅', cell(image([560, 60, 610, 72])).red],
    ['最下面一列(20px 外)有灰條 → 紅', cell(image([40, 265, 200, 277])).red],
    ['兩張一樣 → 綠', !cell(clean).red && !cell(clean).blind],
    ['短表骨架帶還顯示著 → 紅', judgeCell({ base: clean, hide: clean, again: clean, nocover: band, lifted: band }, tableArea(clean, info), 2).red],
    ['對照組看不出差異 → 儀器失效', cell(clean, clean).blind],
    ['模擬器挑最新一版 iOS 的 iPhone(9 不算比 18 新、iPad 不算)', latestIphone({
      'com.apple.CoreSimulator.SimRuntime.iOS-9-3': [{ name: 'iPhone 6', udid: 'old' }],
      'com.apple.CoreSimulator.SimRuntime.iOS-18-5': [{ name: 'iPad Air', udid: 'pad' }, { name: 'iPhone 16', udid: 'new' }],
      'com.apple.CoreSimulator.SimRuntime.tvOS-26-0': [{ name: 'Apple TV', udid: 'tv' }],
    })?.udid === 'new'],
    ['沒有 iPhone 模擬器 → 挑不到', latestIphone({ 'com.apple.CoreSimulator.SimRuntime.iOS-18-5': [] }) === null],
  ]
  let unstable = false
  try { judgeCell({ base: clean, hide: clean, again: image([40, 60, 200, 72]), nocover: band, lifted: band }, tableArea(clean, info), 0) } catch (error) { unstable = error instanceof Instrument }
  cases.push(['兩張 hide 不一樣 → 儀器失效', unstable])

  // 量法(假的驅動,不開瀏覽器)
  const bars = image([40, 60, 200, 72])
  const measure = async (...basePngs) => measureShown(0, ...basePngs)
  const measureShown = async (shortShown, ...basePngs) => {
    const loads = []
    const load = async (variant) => {
      loads.push(variant)
      const png = variant === 'base' ? basePngs.shift() : variant === 'hide' || variant === 'again' ? clean : band
      return { info: { rows: 1, bands: 1, covers: 1, short: 1, shortShown, ...info }, png }
    }
    try { return { verdict: await measureCell(load, tableArea), loads } } catch (error) { return { error, loads } }
  }
  const flaky = await measure(bars, clean), steady = await measure(bars, bars), quiet = await measure(clean)
  cases.push(['「照原樣」兩張不一樣 → 儀器失效,不判紅', flaky.error instanceof Instrument && !flaky.verdict])
  cases.push(['「照原樣」兩張一樣且透出 → 紅', steady.verdict?.red === true])
  cases.push(['短表骨架帶還顯示著:畫面不穩也照紅', (await measureShown(2, bars, clean)).verdict?.red === true])
  cases.push(['沒透出 → 不多拍', quiet.verdict?.red === false && quiet.loads.length === Object.keys(VARIANTS).length])
  const fake = (silentOpens, throwing = false) => {
    const calls = [], inbox = new Map(), seen = new Map()
    let opens = 0
    const driver = { calls, inbox, seen, restart: async () => { calls.push('restart') }, reboot: async () => { calls.push('reboot') }, open: async (url) => {
      const query = new URL(url).searchParams
      calls.push('open')
      if (opens++ >= silentOpens) inbox.set(query.get('tag'), { rows: 1, bands: 1, covers: 1, short: 1, shortShown: 0, ...info, v: query.get('v') })
      else if (throwing) throw new Instrument('simctl openurl:逾時')
    } }
    return driver
  }
  const attempt = async (driver) => { try { return await openReported(driver, 'http://x/?v=base', 't', { inbox: driver.inbox, seen: driver.seen, polls: 2, pollMs: 1 }) } catch (error) { return { error } } }
  const cellThrough = async (driver, left = 2) => {
    const load = async (variant) => {
      const page = await openReported(driver, `http://x/?v=${variant}`, variant, { inbox: driver.inbox, seen: driver.seen, polls: 2, pollMs: 1 })
      return { info: page.info, png: variant === 'nocover' || variant === 'lifted' ? band : clean }
    }
    try { return { verdict: await withReboot(() => measureCell(load, tableArea), driver, { left }) } } catch (error) { return { error } }
  }
  const recoveries = (driver) => driver.calls.filter((c) => c !== 'open').join()
  for (const [label, throwing] of [['沒回報', false], ['開頁失敗', true]]) {
    const once = fake(1, throwing), always = fake(Infinity, throwing), spentOnce = fake(1, throwing)
    const a = await cellThrough(once), b = await cellThrough(always), c = await cellThrough(spentOnce, 0)
    cases.push([`${label}一次 → 重開那一台、整格重量 → 綠`, a.verdict?.red === false && recoveries(once) === 'reboot'])
    cases.push([`${label}兩次 → 儀器失效,不試第三次`, b.error instanceof Instrument && always.calls.join() === 'open,reboot,open'])
    cases.push([`${label}而重開次數用完 → 只重開 Safari 再量一次`, c.verdict?.red === false && recoveries(spentOnce) === 'restart'])
  }
  const lost = fake(Infinity)
  cases.push(['沒回報的訊息講得出停在哪:沒收到請求', /伺服器沒收到這一頁的請求/.test((await attempt(lost)).error?.message)])
  const half = fake(Infinity)
  half.open = async () => { half.seen.set('t', ['伺服器送出頁面', '錯誤 boom']) }
  cases.push(['沒回報的訊息講得出停在哪:走到一半與頁面錯誤', /伺服器送出頁面 → 錯誤 boom/.test((await attempt(half)).error?.message)])
  const shoot = async (failures, left = 2) => {
    let shots = 0, reboots = 0
    const driver = { shot: async () => { if (shots++ < failures) throw new Instrument('simctl io:Error creating the image'); return PNG.sync.write(clean) }, reboot: async () => { reboots++ }, restart: async () => {} }
    const load = async (variant) => ({ info: { rows: 1, bands: 1, covers: 1, short: 1, shortShown: 0, ...info }, png: await shootPage(driver, 'x').then((png) => (variant === 'nocover' || variant === 'lifted' ? band : png)) })
    try { return { verdict: await withReboot(() => measureCell(load, tableArea), driver, { left }), reboots, shots } } catch (error) { return { error, reboots, shots } }
  }
  const once = await shoot(1), always = await shoot(Infinity), spent = await shoot(Infinity, 0)
  cases.push(['截圖寫檔失敗一次 → 重開那一台、整格重量 → 綠', once.verdict?.red === false && !once.verdict.blind && once.reboots === 1 && once.shots === 1 + Object.keys(VARIANTS).length])
  cases.push(['一直拍不到 → 重開一次後照樣儀器失效', always.error instanceof Instrument && always.reboots === 1 && always.shots === 2])
  cases.push(['重開次數用完 → 不再重開,儀器失效', spent.error instanceof Instrument && spent.reboots === 0])
  cases.push(['建置裡的檔讓瀏覽器留著、注了探針的頁不留', cacheControl('/a/assets/x.js') !== 'no-store' && cacheControl('/a/iframe.html') === 'no-store'])
  const again = fake(Infinity)
  again.inbox.set('t', { stale: true })
  cases.push(['同一個標記再量一次 → 不吃上一輪的回報', (await attempt(again)).error instanceof Instrument])
  const order = []
  await measureTheme({ theme: async (name) => order.push(`theme:${name}`) }, 'dark', ['s'], async (story, theme, variant) => { order.push(variant) ; return null })
  cases.push(['每個主題第一頁是暖機、量之前就開完', order[0] === 'theme:dark' && order[1] === 'warmup' && order[2] === 'cell'])
  for (const [name, ok] of cases) console.log(`${ok ? '✓' : '✗'} selftest:${name}`)
  return cases.every(([, ok]) => ok)
}
/** 一個主題:換外觀 → 暖機一頁(剛開機、剛換外觀的第一個畫面不穩,丟掉)→ 逐則量 */
async function measureTheme(driver, theme, stories, run) {
  await driver.theme(theme)
  await run(stories[0], theme, 'warmup')
  for (const story of stories) await run(story, theme, 'cell')
}

if (process.argv.includes('--selftest')) process.exit((await selftest()) ? 0 : 1)

// Safari 只有 Mac 有:夜間與 PR 的 Linux 機器跑到這支時照「環境起不來」講,不說成儀器失效(2026-12-30,CI 163509171387)
if (TARGET !== 'webkitgtk' && process.platform !== 'darwin') {
  console.error(`⚠️  ${SKIPPED_ENV_MARKER}:--target=${TARGET} 要 Mac 上的 Safari,這台是 ${process.platform}(沒有驗到東西;量 Safari 沒有排進每天的雲端檢查,要在 Mac 上手動跑)`)
  process.exit(2)
}

const started = Date.now()
let driver = null
let red = 0
let unmeasured = 0
const exposed = new Set()
let shortSeen = 0
try {
  if (!DRIVERS[TARGET]) throw new Instrument(`--target=${TARGET} 不認得(${Object.keys(DRIVERS).join(' / ')})`)
  if (!existsSync(join(STATIC, 'iframe.html'))) throw new Instrument(`沒有 Storybook 建置:${STATIC}`)
  mkdirSync(OUT, { recursive: true })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  const origin = `http://127.0.0.1:${server.address().port}`
  driver = await DRIVERS[TARGET]()
  const budget = { left: 2 }
  let spent = { open: 0, shot: 0 }
  const loader = (story, theme) => async (variant, suffix) => {
    const url = `${origin}/iframe.html?viewMode=story&id=${encodeURIComponent(PREFIX + story)}&globals=theme:${theme}&v=${variant}`
    let at = Date.now()
    const { info, tag } = await openReported(driver, url, [story, theme, variant, suffix].filter(Boolean).join('__'))
    spent.open += Date.now() - at
    await sleep(1000) // 固定等待:拍的是螢幕合成結果,回報後留 1 秒給合成;拍太早,同一頁兩張不一樣,判成儀器失效
    at = Date.now()
    const png = await shootPage(driver, join(OUT, `${tag}.png`))
    spent.shot += Date.now() - at
    return { info, png }
  }
  const run = async (story, theme, kind) => {
    const name = `${story} ${theme}`
    try {
      if (kind === 'warmup') return await loader(story, theme)('base', 'warmup')
      spent = { open: 0, shot: 0 }
      const began = Date.now()
      // 剛開機的第一頁照樣丟掉
      const rewarm = () => loader(story, theme)('base', 'rewarm').catch((error) => { if (!(error instanceof Instrument)) throw error })
      const verdict = await withReboot(() => measureCell(loader(story, theme), driver.crop), driver, budget, rewarm)
      console.log(`${name} 耗時 ${Math.round((Date.now() - began) / 1000)} 秒(開頁到回報 ${Math.round(spent.open / 1000)}、截圖 ${Math.round(spent.shot / 1000)})`)
      shortSeen += verdict.short
      if (verdict.control) exposed.add(theme)
      if (verdict.red) red++
      console.log(cellLine(name, verdict))
      if (verdict.blind) throw new Instrument('對照組:骨架提到最上層,畫面沒有差 —— 這一格看不到骨架,0 不算數')
    } catch (error) {
      if (!(error instanceof Instrument)) throw error
      // 暖機失敗不算一格:重開 Safari 後照樣量,量不到會在那一格自己講
      if (kind === 'warmup') { console.log(`暖機 ${error.message},重開 Safari`); return await driver.restart() }
      unmeasured++
      console.log(`✗ ${INSTRUMENT_FAIL_MARKER}:${name}:${error.message}`)
    }
  }
  for (const theme of ['dark', 'light']) {
    await measureTheme(driver, theme, STORIES, run)
    // 至少一則要在「只拿掉底」時透出來:三則都看不出差 = 弄壞不會紅
    if (!exposed.has(theme)) { unmeasured++; console.log(`✗ ${INSTRUMENT_FAIL_MARKER}:${theme}:拿掉蓋住骨架的底,三則畫面都沒有差`) }
  }
  if (!shortSeen) throw new Instrument('沒有任何一則量到短表的骨架帶 —— 短表那一條沒量到')
} catch (error) {
  unmeasured++
  console.log(`✗ ${INSTRUMENT_FAIL_MARKER}:${error instanceof Instrument ? error.message : error.stack}`)
} finally {
  await driver?.close()
  server.close()
}
// 只有沒量到時,總結這行也帶標記:少了它,讀輸出的工具會當成產品紅,不在另一台重量
console.log(`${red ? '✗' : unmeasured ? `✗ ${INSTRUMENT_FAIL_MARKER}:` : '✓'} safari-row-shell(${TARGET}):透出 ${red} 格、量不到 ${unmeasured} 格,耗時 ${Math.round((Date.now() - started) / 1000)} 秒`)
process.exit(red ? 1 : unmeasured ? 2 : 0)
