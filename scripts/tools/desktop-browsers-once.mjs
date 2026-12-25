#!/usr/bin/env node
/**
 * 只跑一次的量測:在 Windows、macOS(對照 Linux)的真 Chrome 上,開視窗、用作業系統層級的滑鼠滾輪操作已經建好的 Storybook。
 * 平常的檢查全部在 Linux 上跑,這支補「別的系統上能不能正常用」那一次讀數;它不是閘,不進必過檢查。
 *
 *   node scripts/tools/desktop-browsers-once.mjs --build=<storybook-static> --out=<資料夾> [--channel=chrome] [--only=B 只量捲軸] [--chrome-arg=<多給瀏覽器的一個參數>]
 *
 * 量四件:
 *   A 流程畫布上 Ctrl + 滾輪:放大的是畫布,不是整個網頁。直接開、放在 Storybook 外殼裡、放在別的網站的內嵌頁裡(兩層)各量一輪。
 *   B 捲軸:表格直橫兩條、多行輸入框三種底,淺色深色各一次,跟同一頁上的普通捲動區比。
 *   C 表格用真的滾輪捲:停在釘選欄與中間欄,捲到底之後不動滑鼠就往回捲。
 *   D 對話框與選單的鍵盤進出。
 * 量具先自己證明會紅:一張沒有攔滾輪的空白頁,Ctrl + 滾輪要真的把整頁放大(devicePixelRatio 變大),A 才算數。
 * 結束碼:0 = 量到而且都照預期;1 = 有不照預期的;2 = 量具不成立(那一項沒量到,不是通過)。
 */
import { createServer } from 'node:http'
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { execFile, spawn } from 'node:child_process'
import { extname, join, resolve, sep } from 'node:path'
import { release, tmpdir } from 'node:os'
import { chromium } from 'playwright'

const arg = (name, fallback) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback
const BUILD = resolve(arg('build', 'storybook-static')), OUT = resolve(arg('out', 'desktop-browsers')), CHANNEL = arg('channel', 'chrome')
const OS = { win32: 'Windows', darwin: 'macOS', linux: 'Linux' }[process.platform]
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
await mkdir(OUT, { recursive: true })

const FLOW = 'design-system-internal-uiflow-展示--manage-orders'
const TABLE = 'design-system-components-datatable-展示--virtual-scroll'
const AREA = 'design-system-components-textarea-設計規格--mode-matrix'
const story = (id, theme) => `/iframe.html?id=${encodeURIComponent(id)}&viewMode=story${theme ? `&globals=${encodeURIComponent(`theme:${theme}`)}` : ''}`

// ---------- 靜態伺服器:localhost 與 127.0.0.1 是兩個來源,整頁縮放也各記各的 ----------
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' }
let port = 0
const frame = (src) => `<!doctype html><meta charset="utf-8"><title>shell</title><style>html,body{margin:0;height:100%}iframe{border:0;width:100%;height:100%;display:block}</style><iframe src="${src.replaceAll('&', '&amp;')}"></iframe>`
const PAGES = {
  '/__blank': () => '<!doctype html><meta charset="utf-8"><title>blank</title><body style="margin:0;height:3000px">沒有攔滾輪的空白頁</body>',
  '/__inner': () => frame(`http://127.0.0.1:${port}${story(FLOW)}`),
  '/__shell': () => frame(`http://127.0.0.1:${port}/__inner`),
  '/__plain': () => `<!doctype html><meta charset="utf-8"><title>plain</title><style>:root{color-scheme:light dark}html[data-t=light]{color-scheme:light}html[data-t=dark]{color-scheme:dark}body{margin:0;background:canvas}
    .s{width:240px;height:160px;margin:16px;overflow:auto}.s>p{height:900px;width:900px;margin:0}</style><div class="s" id="plain"><p></p></div><div class="s" id="tinted" style="background-color:rgb(255 255 255 / .08)"><p></p></div>`,
}
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  if (PAGES[path]) { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(PAGES[path]()); return }
  const file = resolve(join(BUILD, path === '/' ? 'index.html' : path))
  if (!file.startsWith(BUILD + sep)) { res.writeHead(403); res.end(); return }
  try { const body = await readFile(file); res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }); res.end(body) } catch { res.writeHead(404); res.end() }
})
await new Promise((r) => server.listen(0, '0.0.0.0', r)); port = server.address().port
const site = `http://127.0.0.1:${port}`, other = `http://localhost:${port}`

// ---------- 作業系統層級的滑鼠 ----------
const run = (cmd, args) => new Promise((ok, no) => execFile(cmd, args, { timeout: 15000 }, (e, out, err) => (e ? no(new Error(`${cmd} ${args.slice(0, 3).join(' ')}:${String(err || e.message).slice(0, 200)}`)) : ok(out))))
async function mouse() {
  if (process.platform === 'linux') return {
    move: (x, y) => run('xdotool', ['mousemove', String(Math.round(x)), String(Math.round(y))]),
    wheel: (n) => run('xdotool', ['click', '--repeat', String(Math.abs(n)), '--delay', '60', n > 0 ? '4' : '5']),
    ctrl: (down) => run('xdotool', [down ? 'keydown' : 'keyup', 'ctrl']), close() {},
  }
  if (process.platform === 'win32') {
    const file = join(await mkdtemp(join(tmpdir(), 'desk-')), 'mouse.ps1')
    await writeFile(file, `Add-Type @"
using System; using System.Runtime.InteropServices;
public static class U {
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, int dx, int dy, int d, UIntPtr e);
  [DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, uint f, UIntPtr e);
}
"@
[U]::SetProcessDPIAware() | Out-Null
[Console]::Out.WriteLine('ready')
while (($line = [Console]::In.ReadLine()) -ne $null) {
  $p = $line.Split(' ')
  if ($p[0] -eq 'move') { [U]::SetCursorPos([int]$p[1], [int]$p[2]) | Out-Null; [U]::mouse_event(1, 1, 0, 0, [UIntPtr]::Zero); [U]::mouse_event(1, -1, 0, 0, [UIntPtr]::Zero) }
  if ($p[0] -eq 'wheel') { $n = [int]$p[1]; $s = [Math]::Sign($n); for ($i = 0; $i -lt [Math]::Abs($n); $i++) { [U]::mouse_event(0x0800, 0, 0, 120 * $s, [UIntPtr]::Zero); Start-Sleep -Milliseconds 60 } }
  if ($p[0] -eq 'ctrl') { if ($p[1] -eq 'down') { [U]::keybd_event(0x11, 0x1D, 0, [UIntPtr]::Zero) } else { [U]::keybd_event(0x11, 0x1D, 2, [UIntPtr]::Zero) } }
  [Console]::Out.WriteLine('ok')
}
`)
    const child = spawn('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', file], { stdio: ['pipe', 'pipe', 'inherit'] })
    const lines = []; let wake = () => {}
    child.stdout.on('data', (d) => { lines.push(...String(d).split(/\r?\n/).filter(Boolean)); wake() })
    const next = async () => { const until = Date.now() + 30000; while (!lines.length) { if (Date.now() > until) throw new Error('PowerShell 沒有回應'); await Promise.race([new Promise((r) => { wake = r }), sleep(200)]) } return lines.shift() }
    await next()
    const send = async (text) => { child.stdin.write(`${text}\n`); await next() }
    return { move: (x, y) => send(`move ${Math.round(x)} ${Math.round(y)}`), wheel: (n) => send(`wheel ${n}`), ctrl: (down) => send(`ctrl ${down ? 'down' : 'up'}`), close: () => child.stdin.end() }
  }
  const js = (body) => run('osascript', ['-l', 'JavaScript', '-e', `ObjC.import('CoreGraphics');${body}`])
  let held = 0
  return {
    move: (x, y) => js(`$.CGEventPost(0,$.CGEventCreateMouseEvent($(),5,{x:${x},y:${y}},0))`),
    wheel: async (n) => { for (let i = 0; i < Math.abs(n); i++) await js(`var e=$.CGEventCreateScrollWheelEvent2($(),1,1,${3 * Math.sign(n)},0,0);${held ? '$.CGEventSetFlags(e,0x40000);' : ''}$.CGEventPost(0,e)`) },
    ctrl: async (down) => { held = down ? 1 : 0 }, close() {},
  }
}

// ---------- 結果 ----------
const rows = []
const add = (id, what, ok, seen) => { rows.push({ id, what, ok, seen }); console.log(`${ok === null ? '– 沒量到' : ok ? '✓' : '✗'} ${id} ${what}:${typeof seen === 'string' ? seen : JSON.stringify(seen)}`) }
let broken = 0
const section = async (id, name, fn) => { try { await fn() } catch (error) { broken++; add(id, `${name}(量具出錯)`, null, String(error?.message ?? error).split('\n')[0].slice(0, 300)) } }

// ---------- 開真的 Chrome(視窗放得進執行機的 1024×768,游標才到得了每一格) ----------
const open = async () => {
  const dir = await mkdtemp(join(tmpdir(), 'desk-profile-'))
  const context = await chromium.launchPersistentContext(dir, { channel: CHANNEL || undefined, headless: false, viewport: null, ...(process.getuid?.() === 0 ? { chromiumSandbox: false } : {}),
    args: ['--window-position=0,0', '--window-size=1000,700', '--no-first-run', '--no-default-browser-check', '--disable-search-engine-choice-screen', ...(arg('chrome-arg') ? [arg('chrome-arg')] : [])] })
  context.setDefaultTimeout(15000); context.setDefaultNavigationTimeout(60000)
  return { context, page: context.pages()[0] ?? await context.newPage() }
}
const osMouse = await mouse()
/** 視窗裡的點 → 螢幕上的點:把真的游標移進去,讀它送來的事件 */
async function calibrate(page) {
  await page.bringToFront()
  await page.evaluate(() => { window.__at = null; addEventListener('mousemove', (e) => { window.__at = [e.screenX - e.clientX, e.screenY - e.clientY] }, true) })
  const box = await page.evaluate(() => [screenX, screenY, outerWidth, outerHeight, innerWidth, innerHeight])
  for (const step of [0, 9, -9, 17, 30]) {
    await osMouse.move(box[0] + box[2] / 2 + step, box[1] + box[3] - box[5] / 2 + step)
    for (let i = 0; i < 10; i++) { await sleep(80); const at = await page.evaluate(() => window.__at); if (at) return { dx: at[0], dy: at[1], box } }
  }
  throw new Error(`作業系統的游標進不了視窗(視窗 ${box.join('/')})`)
}
const dpr = (page) => page.evaluate(() => Math.round(devicePixelRatio * 1000) / 1000)
const ready = async (target) => { await target.waitForSelector('.uf-frame', { timeout: 60000 }); await target.waitForFunction(() => /\d+%/.test(document.querySelector('.uf-pct span')?.textContent ?? ''), null, { timeout: 30000 }); await sleep(1500) }

/** A:在畫布的一格一格點上按著 Ctrl 滾一下上、一下下 */
async function overCanvas(page, target, origin, label, cols, lines) {
  const pct = () => target.evaluate(() => Number(document.querySelector('.uf-pct span').textContent.replace('%', '')))
  // 顯示的百分比是整數:1.1% → 1.4% 看起來都是 1%。判斷用第一格畫面實際畫出來的寬度
  const size = () => target.evaluate(() => document.querySelector('.uf-frame').getBoundingClientRect().width)
  const area = await target.evaluate(() => { const r = document.querySelector('.uf-scroll').getBoundingClientRect(); return [r.left, r.top, r.width, r.height] })
  const base = await dpr(page), points = []
  for (let r = 0; r < lines; r++) for (let c = 0; c < cols; c++) {
    const x = origin.x + area[0] + (area[2] * (c + 0.5)) / cols, y = origin.y + area[1] + (area[3] * (r + 0.5)) / lines
    const before = await pct(), wide = await size(); await osMouse.move(x, y); await sleep(60)
    await osMouse.ctrl(true); await osMouse.wheel(1); await sleep(450); const up = await pct(), wider = await size(), zoomed = await dpr(page)
    await osMouse.wheel(-1); await sleep(450); const down = await pct(); await osMouse.ctrl(false); const after = await dpr(page)
    points.push({ at: `${c + 1}-${r + 1}`, before, up, down, wide, wider, page: Math.max(Math.abs(zoomed - base), Math.abs(after - base)) })
  }
  const pageMoved = points.filter((p) => p.page > 0.001), still = points.filter((p) => !(p.wider > p.wide * 1.02))
  add('A', `${label}:Ctrl + 滾輪不會放大整個網頁`, pageMoved.length === 0, `${points.length} 個點,整頁有變的 ${pageMoved.length} 個`)
  add('A', `${label}:放大的是畫布`, still.length === 0, `${points.length} 個點,畫布沒動的 ${still.length} 個;第一點顯示 ${points[0].before}% → ${points[0].up}% → ${points[0].down}%,第一格畫面寬 ${points[0].wide.toFixed(1)} → ${points[0].wider.toFixed(1)}px`)
  // 一口氣轉六格再轉回來
  await osMouse.move(origin.x + area[0] + area[2] / 2, origin.y + area[1] + area[3] / 2)
  const start = await pct(); await osMouse.ctrl(true); await osMouse.wheel(4); await sleep(700); const high = await pct(); const zoomed = await dpr(page); await osMouse.wheel(-4); await sleep(700); await osMouse.ctrl(false)
  add('A', `${label}:連轉四格再轉回來`, Math.abs(zoomed - base) < 0.001 && Math.abs((await dpr(page)) - base) < 0.001 && high > start, `畫布 ${start}% → ${high}% → ${await pct()}%,整頁倍率 ${base} → ${zoomed} → ${await dpr(page)}`)
  return points
}
const detail = {}

const first = await open()
const version = first.context.browser()?.version() ?? await first.page.evaluate(() => navigator.userAgent.match(/Chrome\/([\d.]+)/)?.[1])
console.log(`${OS} ${release()} · Chrome ${version}`)
let zoomGauge = false
if (arg('only') !== 'B') {
await section('A0', '量具對照', async () => {
  const { page } = first
  await page.goto(`${other}/__blank`); const at = await calibrate(page)
  const before = await dpr(page)
  await osMouse.move(at.dx + 300, at.dy + 300); await osMouse.wheel(-2); await sleep(400)
  const scrolled = await page.evaluate(() => scrollY)
  add('A0', '真的滾輪送得進網頁', scrolled > 0, `捲了 ${scrolled}px`)
  await osMouse.ctrl(true); await osMouse.wheel(1); await sleep(700); const up = await dpr(page); await osMouse.wheel(-1); await sleep(700); await osMouse.ctrl(false)
  zoomGauge = up > before + 0.01
  add('A0', '沒有攔滾輪的空白頁,Ctrl + 滾輪會放大整頁(量具會紅)', OS === 'macOS' ? null : zoomGauge, `整頁倍率 ${before} → ${up} → ${await dpr(page)}${OS === 'macOS' ? ';macOS 的 Chrome 本來就不用 Ctrl + 滾輪縮放整頁' : ''}`)
})
await section('A1', '畫布直接開', async () => {
  const { page } = first
  await page.goto(`${site}${story(FLOW)}`); await ready(page); const at = await calibrate(page)
  detail.alone = await overCanvas(page, page, { x: at.dx, y: at.dy }, '直接開', 5, 3)
  await page.screenshot({ path: join(OUT, 'canvas.png') })
})
await section('A2', '放在 Storybook 外殼裡', async () => {
  const { page } = first
  await page.goto(`${site}/?path=/story/${encodeURIComponent(FLOW)}`)
  const inner = await (await page.waitForSelector('#storybook-preview-iframe', { timeout: 60000 })).contentFrame()
  await ready(inner)
  // 面板預設收著時,視窗中央落在內嵌頁裡,外殼收不到事件;從裡面那一頁量位置
  const outer = await page.evaluate(() => { const r = document.querySelector('#storybook-preview-iframe').getBoundingClientRect(); return [screenX, screenY, outerWidth, outerHeight, innerWidth, innerHeight, r.left, r.top, r.width, r.height] })
  await inner.evaluate(() => { window.__at = null; addEventListener('mousemove', (e) => { window.__at = [e.screenX - e.clientX, e.screenY - e.clientY] }, true) })
  let at = null
  for (const step of [0, 9, -9, 17]) { await osMouse.move(outer[0] + outer[6] + outer[8] / 2 + step, outer[1] + outer[3] - outer[5] + outer[7] + outer[9] / 2 + step); for (let i = 0; i < 10 && !at; i++) { await sleep(80); at = await inner.evaluate(() => window.__at) } if (at) break }
  if (!at) throw new Error('游標進不了內嵌頁')
  detail.storybook = await overCanvas(page, inner, { x: at[0], y: at[1] }, 'Storybook 外殼裡', 3, 2)
  await page.screenshot({ path: join(OUT, 'canvas-storybook.png') })
})
await section('A3', '放在別的網站的內嵌頁裡', async () => {
  const { page } = first
  await page.goto(`${other}/__shell`)
  let inner = null
  for (let i = 0; i < 200 && !inner; i++) { inner = page.frames().find((f) => f.url().includes('/iframe.html')); if (!inner) await sleep(100) }
  if (!inner) throw new Error('內嵌頁沒有載入')
  await ready(inner)
  const outer = await page.evaluate(() => [screenX, screenY, outerWidth, outerHeight, innerWidth, innerHeight])
  // 外殼整頁都是內嵌頁,事件不會送到最外層;從裡面那一頁量位置
  await inner.evaluate(() => { window.__at = null; addEventListener('mousemove', (e) => { window.__at = [e.screenX - e.clientX, e.screenY - e.clientY] }, true) })
  let at = null
  for (const step of [0, 11, -11, 23]) { await osMouse.move(outer[0] + outer[2] / 2 + step, outer[1] + outer[3] - outer[5] / 2 + step); for (let i = 0; i < 10 && !at; i++) { await sleep(80); at = await inner.evaluate(() => window.__at) } if (at) break }
  if (!at) throw new Error('游標進不了內嵌頁')
  detail.embedded = await overCanvas(page, inner, { x: at[0], y: at[1] }, '別的網站的內嵌頁裡(兩層)', 3, 2)
  await page.screenshot({ path: join(OUT, 'canvas-embedded.png') })
})
await section('A4', '還在載入就滾', async () => {
  const { page } = first, before = await dpr(page)
  await page.goto(`${site}${story(FLOW)}`, { waitUntil: 'commit' })
  await osMouse.ctrl(true); let worst = before
  for (let i = 0; i < 12; i++) { await osMouse.wheel(1); worst = Math.max(worst, await dpr(page).catch(() => worst)); await sleep(60) }
  await osMouse.wheel(-12); await osMouse.ctrl(false); await sleep(500)
  add('A4', '畫布還在載入時按著 Ctrl 滾 12 格(只記錄:程式還沒到,任何網頁都攔不住)', true, `整頁倍率 ${before} → 最大 ${worst} → ${await dpr(page)}`)
  await page.goto(`${other}/__blank`)
})

// ---------- C:真的滾輪捲表格 ----------
await section('C', '表格真的滾輪', async () => {
  const { page } = first
  await page.goto(`${site}${story(TABLE)}`); await page.waitForSelector('[data-datatable-vscroll-proxy]', { state: 'attached', timeout: 60000 }); await sleep(1200)
  const at = await calibrate(page)
  const info = () => page.evaluate(() => { const all = [...document.querySelectorAll('*')].filter((e) => e.scrollHeight > e.clientHeight + 200 && /(auto|scroll)/.test(getComputedStyle(e).overflowY) && !e.matches('[data-datatable-vscroll-proxy]')); const e = all.sort((a, b) => b.scrollHeight - a.scrollHeight)[0]; const r = e.getBoundingClientRect(); return { top: e.scrollTop, max: e.scrollHeight - e.clientHeight, r: [r.left, r.top, r.width, r.height], w: innerWidth, h: innerHeight } })
  const box = await info()
  for (const [name, fx] of [['最左欄', 0.04], ['中間欄', 0.5], ['最右欄', 0.95]]) {
    await page.evaluate(() => { for (const e of document.querySelectorAll('*')) if (e.scrollTop) e.scrollTop = 0 }); await sleep(300)
    const x = at.dx + box.r[0] + Math.min(box.r[2], box.w - box.r[0]) * fx, y = at.dy + box.r[1] + Math.min(box.r[3], box.h - box.r[1]) * 0.6
    await osMouse.move(x, y); await sleep(200); await osMouse.wheel(-5); await sleep(700); const down = (await info()).top
    await page.evaluate(() => { const all = [...document.querySelectorAll('*')].filter((e) => e.scrollHeight > e.clientHeight + 200 && /(auto|scroll)/.test(getComputedStyle(e).overflowY)); for (const e of all) if (!e.matches('html,body')) e.scrollTop = e.scrollHeight - e.clientHeight - 60 }); await sleep(400)
    await osMouse.wheel(-6); await sleep(900); const bottom = await info(); await osMouse.wheel(3); await sleep(900); const back = (await info()).top
    add('C', `游標停在${name}:捲得動`, down > 0, `滾 5 格捲了 ${Math.round(down)}px`)
    add('C', `游標停在${name}:捲到底後不動滑鼠就往回滾`, back < bottom.top - 1, `底 ${Math.round(bottom.top)} / ${Math.round(bottom.max)} → ${Math.round(back)}`)
  }
})

// ---------- D:鍵盤 ----------
await section('D', '鍵盤進出', async () => {
  const { page } = first
  for (const [name, id, role] of [['對話框', 'design-system-components-dialog-展示--default', 'dialog'], ['選單', 'design-system-components-dropdownmenu-展示--default', 'menu']]) {
    await page.goto(`${site}${story(id)}`); await page.waitForSelector('#storybook-root button', { timeout: 60000 }); await sleep(800)
    await page.focus('#storybook-root button'); await page.keyboard.press('Enter')
    await page.waitForSelector(`[role="${role}"]`, { timeout: 10000 }); await sleep(500)
    const inside = () => page.evaluate((r) => Boolean(document.activeElement?.closest(`[role="${r}"]`)), role)
    const opened = await inside(); let kept = true
    for (let i = 0; i < 8; i++) { await page.keyboard.press(role === 'menu' ? 'ArrowDown' : 'Tab'); await sleep(60); kept &&= await inside() }
    // 停在帶提示的按鈕上時,第一下 Esc 先收提示,第二下才關這一層
    const tip = await page.evaluate(() => Boolean(document.querySelector('[role="tooltip"]'))); let escapes = 0
    const state = () => page.evaluate((r) => ({ gone: !document.querySelector(`[role="${r}"]`), back: document.activeElement === document.querySelector('#storybook-root button') }), role)
    do { await page.keyboard.press('Escape'); escapes++; await sleep(600) } while (!(await state()).gone && escapes < 3)
    const closed = await state()
    add('D', `${name}:開了焦點進去、不跑出來、Esc 關掉回到按鈕`, opened && kept && closed.gone && closed.back && escapes <= (tip ? 2 : 1), { opened, kept, ...closed, escapes, tip })
  }
})
// 用了哪個字型
await section('F', '字型', async () => {
  const { page, context } = first
  await page.goto(`${site}${story(TABLE)}`); await page.waitForSelector('[data-datatable-vscroll-proxy]', { state: 'attached', timeout: 60000 }); await sleep(1500)
  const cdp = await context.newCDPSession(page); await cdp.send('DOM.enable'); await cdp.send('CSS.enable')
  const { root } = await cdp.send('DOM.getDocument'); const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#storybook-root' })
  const { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId, selector: 'span, a, button, [role]' }); const seen = {}
  for (const n of nodeIds.slice(0, 120)) for (const f of (await cdp.send('CSS.getPlatformFontsForNode', { nodeId: n })).fonts) seen[f.familyName] = (seen[f.familyName] ?? 0) + f.glyphCount
  add('F', '表格實際用的字型(只記錄)', true, seen)
})
}
await first.context.close()

// ---------- B:捲軸的顏色 ----------
// 一條截圖裡找滑塊:逐行拿最靠內容那一點當底
const reader = async (context) => { const page = await context.newPage(); await page.goto('about:blank'); return (png, axis) => page.evaluate(async ([b64, along]) => {
  const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob()), c = new OffscreenCanvas(bitmap.width, bitmap.height), g = c.getContext('2d'); g.drawImage(bitmap, 0, 0)
  const { data } = g.getImageData(0, 0, c.width, c.height), lum = (x, y) => { const i = (y * c.width + x) * 4; return Math.round(0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) }
  const lines = along === 'y' ? c.height : c.width, deep = along === 'y' ? c.width : c.height, at = (line, d) => (along === 'y' ? lum(d, line) : lum(line, d))
  // 底 = 整條裡最多的那個顏色(不拿最靠邊那一點:有的捲軸旁邊有一條框線)
  const count = new Map(); for (let line = 0; line < lines; line++) for (let d = 0; d < deep; d++) { const v = at(line, d); count.set(v, (count.get(v) ?? 0) + 1) }
  const base = [...count].sort((a, b) => b[1] - a[1])[0][0]
  // 滑塊 = 至少 3 點寬、連續 12 行同一個顏色、跟底差 3 階以上的幾段裡離底最遠的一段;框線只有 1、2 點寬,字的筆畫不到 3 點寬,都不算
  let best = null
  for (let d = 1; d + 2 < deep; d++) for (let line = 0, from = -1, prev = null; line <= lines; line++) {
    const v = line < lines ? at(line, d) : null
    const solid = v !== null && Math.abs(v - base) >= 3 && Math.abs(at(line, d + 1) - v) <= 2 && Math.abs(at(line, d + 2) - v) <= 2 && (prev === null || Math.abs(v - prev) <= 2)
    if (solid) { if (from < 0) from = line; prev = v; continue }
    if (from >= 0 && line - from >= 12) { const thumb = at((from + line) >> 1, d); if (!best || Math.abs(thumb - base) > Math.abs(best.thumb - base)) best = { length: line - from, thumb, base } }
    from = -1; prev = null
  }
  return best ?? { base, thumb: null, length: 0 }
}, [png.toString('base64'), axis]) }
async function bars(label, passes, floating) {
  const { context, page } = await open(); const read = await reader(context); await page.bringToFront()
  await page.goto(`${site}/__plain`)
  const width = await page.evaluate(() => { const e = document.querySelector('#plain'); return e.offsetWidth - e.clientWidth })
  add('B', `${label}:普通捲動區的捲軸寬`, true, width ? `${width}px,一直看得到` : '浮在內容上,捲的時候才出現')
  if (floating !== undefined && floating !== !width) { add('B', `${label}:設定沒有生效,這一輪不算`, null, `普通捲動區的捲軸寬 ${width}px`); await context.close(); return }
  for (const theme of ['light', 'dark']) {
    const strip = async (selector, axis, name, shot) => {
      const el = page.locator(selector).first(); await el.scrollIntoViewIfNeeded().catch(() => {})
      const r = await el.boundingBox(); if (!r) throw new Error(`${name} 沒畫出來`)
      const thick = width || 14, clip = axis === 'y' ? { x: r.x + r.width - thick, y: r.y + 2, width: thick, height: Math.min(r.height - 4, 600) } : { x: r.x + 2, y: r.y + r.height - thick, width: Math.min(r.width - 4, 900), height: thick }
      await el.evaluate((e, a) => { if (a === 'y') e.scrollTop = (e.scrollHeight - e.clientHeight) / 2; else e.scrollLeft = (e.scrollWidth - e.clientWidth) / 2 }, axis)
      let best = null
      for (let i = 0; i < 8; i++) {
        await el.evaluate((e, a) => { if (a === 'y') e.scrollTop += e.scrollTop + e.clientHeight >= e.scrollHeight - 30 ? -20 : 12; else e.scrollLeft += e.scrollLeft + e.clientWidth >= e.scrollWidth - 30 ? -20 : 12 }, axis)
        await page.mouse.move(r.x + r.width / 2 + i, r.y + r.height / 2); await page.mouse.wheel(axis === 'x' ? 12 : 0, axis === 'y' ? 12 : 0); await sleep(90)
        const png = await page.screenshot({ clip }); const seen = await read(png, axis)
        if (seen.thumb !== null && (!best || Math.abs(seen.thumb - seen.base) > Math.abs(best.thumb - best.base))) { best = seen; await writeFile(join(OUT, `${shot}-${theme}.png`), png) }
      }
      return best ?? { base: null, thumb: null }
    }
    await page.goto(`${site}/__plain`); await page.evaluate((t) => { document.documentElement.dataset.t = t }, theme)
    const native = await strip('#plain', 'y', '普通捲動區', `${passes}-plain`)
    add('B', `${label} ${theme}:普通捲動區(對照)`, native.thumb !== null, native)
    if (!width && theme === 'dark') { const own = await strip('#tinted', 'y', '自己塗底色的捲動區', `${passes}-tinted`); add('B', `${label} dark:自己塗了底色的捲動區(對照:滑塊應該是黑的,量具看得到黑的)`, own.thumb !== null && own.thumb < own.base, own) }
    const judge = async (name, measure) => { let seen; try { seen = await measure } catch (error) { broken++; add('B', `${label} ${theme}:${name}(量具出錯)`, null, String(error?.message ?? error).split('\n')[0].slice(0, 200)); return } add('B', `${label} ${theme}:${name}`, seen.thumb === null || native.thumb === null ? null : (seen.thumb > seen.base) === (native.thumb > native.base) && (theme !== 'dark' || seen.base < 128), `底 ${seen.base}、滑塊 ${seen.thumb}(普通捲動區 底 ${native.base}、滑塊 ${native.thumb})`) }
    await page.goto(`${site}${story(TABLE, theme)}`); await page.waitForSelector('[data-datatable-vscroll-proxy]', { state: 'attached', timeout: 60000 }); await sleep(1500)
    await judge('表格直的那一條', strip('[data-datatable-vscroll-proxy]', 'y', '表格直捲軸', `${passes}-table-y`))
    // 視窗夠寬時沒有橫的那一條:把範例收窄到一定會出現
    await page.evaluate(() => { document.querySelector('#storybook-root').style.maxWidth = '560px' }); await sleep(1200)
    if (await page.locator('[data-datatable-hscroll-proxy]').count()) await judge('表格橫的那一條', strip('[data-datatable-hscroll-proxy]', 'x', '表格橫捲軸', `${passes}-table-x`))
    else add('B', `${label} ${theme}:表格橫的那一條`, null, '這一頁沒有出現橫捲軸')
    await page.screenshot({ path: join(OUT, `${passes}-table-${theme}.png`) })
    await page.goto(`${site}${story(AREA, theme)}`); await page.waitForSelector('textarea[data-field-mode="edit"]', { timeout: 60000 }); await sleep(1000)
    await page.evaluate(() => { for (const e of document.querySelectorAll('textarea')) e.value = Array.from({ length: 30 }, (_, i) => `第 ${i + 1} 行`).join('\n') })
    for (const [mode, name] of [['edit', '編輯'], ['readonly', '唯讀'], ['disabled', '停用']]) await judge(`多行輸入框 ${name}`, strip(`textarea[data-field-mode="${mode}"]`, 'y', name, `${passes}-textarea-${mode}`))
    await page.screenshot({ path: join(OUT, `${passes}-textarea-${theme}.png`) })
  }
  await context.close()
}
// macOS 的捲軸有兩種:捲的時候才出現(接觸控板的預設)、一直顯示(接滑鼠的預設;執行機就是這一種)。兩種都自己寫進系統設定再各開一個新的 Chrome 量
if (OS === 'macOS') {
  add('B', '這台機器原本的捲軸設定(只記錄)', true, (await run('defaults', ['read', '-g', 'AppleShowScrollBars']).catch(() => '沒有設定(看接的是滑鼠還是觸控板)')).trim())
  for (const [value, label, passes, floating] of [['WhenScrolling', '捲的時候才出現', 'hide', true], ['Always', '一直顯示', 'always', false]])
    await section('B', `捲軸顏色(${label})`, async () => { await run('defaults', ['write', '-g', 'AppleShowScrollBars', '-string', value]); await sleep(1500); await bars(label, passes, floating) })
} else await section('B', '捲軸顏色', () => bars('系統預設', 'default'))

osMouse.close(); server.close()
const bad = rows.filter((r) => r.ok === false), missing = rows.filter((r) => r.ok === null)
await writeFile(join(OUT, 'result.json'), JSON.stringify({ os: OS, release: release(), chrome: version, rows, detail }, null, 1))
console.log(`\n${OS}:${rows.length} 列,照預期 ${rows.length - bad.length - missing.length}、不照預期 ${bad.length}、沒量到 ${missing.length}`)
process.exit(bad.length ? 1 : broken ? 2 : 0)
