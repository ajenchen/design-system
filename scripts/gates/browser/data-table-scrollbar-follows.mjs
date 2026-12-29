#!/usr/bin/env node
/**
 * 主執行緒忙的時候,捲軸把手與墊底的骨架照樣跟著手走。
 *
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#捲軸把手不等主執行緒 「頁面忙著的時候,把手照樣跟著手走」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#捲軸把手不等主執行緒 「墊底的骨架跟著內容往上移」
 *
 * @gate-contract
 *   保證: 手勢捲 1.2 秒,第 0.3 秒把主執行緒卡住 600ms;卡住期間瀏覽器送出的畫面,看的那一塊跟前一張不一樣至少 MIN_MOVES 次(= 瀏覽器自己帶著走)。
 *         五格:佔版面的直捲軸、橫捲軸、浮動的直捲軸(Mac 預設;無頭瀏覽器不畫它的把手,塗一段色塊代替)、墊底的骨架(把列藏起來只看它)、沒有捲動時間軸的瀏覽器的骨架(拿掉 ScrollTimeline 再開表格)。
 *         卡住是自己造的,數次數不比毫秒,跟機器快慢無關。
 *         另外滾輪、觸控、鍵盤、拖把手、程式捲各捲一次,每一張畫面骨架都要跟內容對齊(差 ≤ MAX_OFF px);沒有捲動時間軸的瀏覽器也一樣。停著不捲、滑鼠移開時,或手指點一下沒有捲、離開後,頁面上不准留著捲動時間軸的動畫(按著時那一列被換掉、程式捲到別處、另一指按在表格外、兩指按在同一格裡外兩層,放開後也一樣);沒有 scrollend 的瀏覽器(Safari 26.0、26.1)也一樣。
 *   紅: 位置由程式寫,主執行緒一忙就停在原地(0.1.0-beta.168 收這顆之前就是:0 次);`--selftest` 讓捲動時間軸不能用、沒有它的那一格藏掉跟著內容捲的那一條,五格都必須量到沒動;把帶著骨架的動畫拿掉,五種捲法都必須量到沒對齊;瀏覽器說有 scrollend 卻收不到時,停下來必須還留著動畫;手指離開改聽捲動盒、、分不出離開的是哪一指、或裡面放開就拿掉外面的監聽,放開後必須還留著。
 *   綠: 五格都至少動 MIN_MOVES 次、五種捲法都對齊。
 *   缺前置: 沒有 Chromium → 略過(launchBrowserOrSkip;CI 一定有)。不需要 storybook 建置。
 *   儀器失效(exit 2): 卡住期間拍到的畫面不到 MIN_SHOTS 張、對照組量到有在動。
 */
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { bundleDsHarness, compileDsCss } from '../../lib/ds-source-harness.mjs'
import { installPendingTimerLedger, launchBrowserOrSkip, untilSettled } from '../../lib/launch-browser.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const MIN_MOVES = 5
const MIN_SHOTS = 10
const HOLD_FROM = 300
const HOLD_MS = 600
/** 骨架跟內容最多差幾 px:位置取到裝置像素,各差半個 */
const MAX_OFF = 1

const HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { DataTable } from '@/design-system/components/DataTable/data-table'
const keys = Array.from({ length: 16 }, (_, i) => 'c' + i)
const data = Array.from({ length: 300 }, (_, i) => ({ id: 'r' + i, ...Object.fromEntries(keys.map((k, j) => [k, '工作項目 ' + i + '-' + j])) }))
const columns: any = keys.map((k, j) => ({ accessorKey: k, header: '欄 ' + j, meta: { type: 'string', width: 300 } }))
function App() {
  const [rows, setRows] = React.useState(data)
  ;(window as any).__dropRows = () => setRows((r) => r.slice(20))
  return <TooltipProvider><div style={{ width: 800 }}><DataTable columns={columns} data={rows} getRowId={(r: any) => r.id} maxHeight={560} /></div></TooltipProvider>
}
createRoot(document.getElementById('root')!).render(<App />)
`
const NO_ROWS = '[data-datatable-rows] [data-row-index],[data-row-shell-cover],[data-row-shell-plate]{visibility:hidden}'
const CELLS = [
  { name: '佔版面的直捲軸', look: '[data-datatable-vscroll-proxy]', axis: 'y' },
  { name: '佔版面的橫捲軸', look: '[data-datatable-hscroll-proxy]', axis: 'x' },
  { name: '浮動的直捲軸', look: '[data-datatable-vscroll-proxy]', axis: 'y', floating: true, css: `${NO_ROWS}[data-row-shell-band]{visibility:hidden}[data-datatable-vscroll-proxy]{background:linear-gradient(#777 40px,transparent 0)}` },
  { name: '墊底的骨架', look: '[data-datatable-hscroll]', axis: 'y', css: NO_ROWS, body: true },
  { name: '沒有捲動時間軸的瀏覽器:骨架', look: '[data-datatable-hscroll]', axis: 'y', css: NO_ROWS, body: true, old: true },
]
const css = await compileDsCss({ root: ROOT, extraSources: [HARNESS] })
const code = await bundleDsHarness({ root: ROOT, harness: HARNESS, harnessName: 'data-table-scrollbar-follows.tsx' })

const measure = async (cell, broken) => {
  const browser = await launchBrowserOrSkip(cell.floating ? {} : { ignoreDefaultArgs: ['--hide-scrollbars'] }, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' })
  try {
    const page = await browser.newPage({ viewport: { width: 1000, height: 700 } })
    await page.setContent('<!doctype html><html data-theme="light"><body style="margin:0;padding:20px"><div id="root"></div></body></html>')
    await installPendingTimerLedger(page, { currentDocument: true })
    await page.addStyleTag({ content: css + (cell.css ?? '') + (broken && cell.old ? '[data-row-shell-band="all"]{visibility:hidden}' : '') })
    // 對照組:捲動時間軸還在、但不能用(名字留著,表格才不會改走沒有它的那條路)。沒有它的那一格:真的拿掉,對照組改成把跟著內容捲的那一條藏起來
    if (cell.old) await page.evaluate(() => { delete window.ScrollTimeline })
    else if (broken) await page.evaluate(() => { window.ScrollTimeline = undefined })
    await page.addScriptTag({ content: code })
    await page.waitForSelector('[data-row-index]', { state: 'attached' })
    await untilSettled(page, '打開表格')
    const at = await page.evaluate((look) => { const r = document.querySelector(look).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } }, cell.look)
    // 整個表身太大:骨架只看中間一條(避開黏頂的表頭)
    const clip = cell.body ? { x: at.x + 100, y: at.y + 60, w: 60, h: at.h - 80 } : at
    const cdp = await page.context().newCDPSession(page), frames = []
    cdp.on('Page.screencastFrame', (f) => { frames.push([f.metadata.timestamp * 1000, f.data]); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}) })
    await page.mouse.move(300, 300)
    await untilSettled(page, '滑鼠進到內容')
    await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 })
    await page.evaluate(([from, hold]) => { setTimeout(() => { const t = Date.now(); window.__held = [t, t + hold]; while (Date.now() - t < hold); }, from) }, [HOLD_FROM, HOLD_MS])
    await cdp.send('Input.synthesizeScrollGesture', { x: 300, y: 300, [cell.axis === 'y' ? 'yDistance' : 'xDistance']: -3600, speed: 3000, preventFling: true, gestureSourceType: 'mouse' })
    await untilSettled(page, '捲完')
    await cdp.send('Page.stopScreencast')
    const [from, to] = await page.evaluate(() => window.__held)
    // 卡住前送進去的那一張可能晚一點才送出:開頭讓 40ms
    const held = frames.filter(([t]) => t > from + 40 && t < to).map(([, data]) => data)
    const moves = await page.evaluate(async ([shots, clip]) => {
      let last = null, moved = 0
      for (const data of shots) {
        const im = new Image(); im.src = `data:image/png;base64,${data}`; await im.decode()
        const c = Object.assign(document.createElement('canvas'), { width: Math.round(clip.w), height: Math.round(clip.h) }), g = c.getContext('2d')
        g.drawImage(im, -clip.x, -clip.y)
        const px = g.getImageData(0, 0, c.width, c.height).data
        if (last && px.some((v, i) => Math.abs(v - last[i]) > 3)) moved++
        last = px
      }
      return moved
    }, [held, clip])
    return { shots: held.length, moves }
  } finally { await browser.close() }
}

/** 五種捲法各從頭捲一次;回骨架離內容最遠幾 px(對一輪花樣取餘數)。`mode`:'' = 照常、'old' = 沒有捲動時間軸(看跟著內容捲的那一條)、'noend' = 沒有 scrollend、'broken' = 把動畫拿掉、'lostend' = 瀏覽器說有 scrollend 但收不到(對照組) */
const WAYS = {
  滑鼠滾輪: async (page, cdp) => cdp.send('Input.synthesizeScrollGesture', { x: 300, y: 300, yDistance: -1530, speed: 3000, preventFling: true, gestureSourceType: 'mouse' }),
  觸控: async (page, cdp) => {
    const touch = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: y ? [{ x: 300, y }] : [] })
    await touch('touchStart', 480); for (let y = 470; y >= 130; y -= 10) await touch('touchMove', y); await touch('touchEnd')
  },
  鍵盤: async (page) => { await page.locator('[data-datatable-scroll-stop]').focus(); for (let i = 0; i < 3; i++) await page.keyboard.press('PageDown') },
  拖把手: async (page) => {
    const bar = await page.locator('[data-datatable-vscroll-proxy]').boundingBox(), x = bar.x + bar.width / 2, y = bar.y + 24
    await page.mouse.move(x, y); await page.mouse.down(); for (let i = 1; i <= 20; i++) await page.mouse.move(x, y + i * 3); await page.mouse.up()
  },
  程式捲: async (page) => page.evaluate(() => { document.querySelector('[data-datatable-hscroll]').scrollTop = 4321 }),
}
const stuck = []
/** 手指點一下、沒有捲,離開後還留著幾支捲動時間軸的動畫。`broken`:手指離開的通知收不到 */
const tap = async (broken) => {
  const browser = await launchBrowserOrSkip({ ignoreDefaultArgs: ['--hide-scrollbars'] }, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' })
  try {
    const page = await browser.newPage({ viewport: { width: 1000, height: 700 }, hasTouch: true })
    await page.setContent('<!doctype html><html data-theme="light"><body style="margin:0;padding:20px"><div id="root"></div></body></html>')
    await installPendingTimerLedger(page, { currentDocument: true })
    await page.addStyleTag({ content: css })
    if (broken) await page.evaluate(() => { const add = EventTarget.prototype.addEventListener; EventTarget.prototype.addEventListener = function (type, ...rest) { if (!/^touch(end|cancel)$/.test(type)) add.call(this, type, ...rest) } })
    await page.addScriptTag({ content: code })
    await page.waitForSelector('[data-row-index]', { state: 'attached' })
    await untilSettled(page, '打開表格')
    const cdp = await page.context().newCDPSession(page), count = () => page.evaluate(() => document.querySelector('[data-row-shell-band="under"] > div:last-child').getAnimations().length)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 300, y: 300 }] }); await untilSettled(page, '手指按著'); const held = await count()
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await untilSettled(page, '手指離開')
    return { held, left: await count() }
  } finally { await browser.close() }
}
/** 手指按在表格上的中途出事,放開後還留著幾支。`gone` = 按到的那一格要真的已經不在頁面上;`breaks` = 弄壞(對照組) */
const onBox = () => { const add = EventTarget.prototype.addEventListener; EventTarget.prototype.addEventListener = function (type, ...rest) { return add.call(/^touch(end|cancel)$/.test(type) ? this.closest?.('[data-datatable-hscroll]') ?? this : this, type, ...rest) } }
const HOLDS = [
  { name: '按著時那一列被換掉', gone: true, broken: '手指離開改聽捲動盒', breaks: onBox, go: async (page, touch) => { await touch('touchStart', [300, 300]); await page.evaluate(() => window.__dropRows()); await untilSettled(page, '換掉列'); await touch('touchEnd') } },
  { name: '按著時程式捲到別處', gone: true, broken: '手指離開改聽捲動盒', breaks: onBox, go: async (page, touch) => { await touch('touchStart', [300, 300]); await page.evaluate(() => { document.querySelector('[data-datatable-hscroll]').scrollTop = 6000 }); await untilSettled(page, '捲到別處'); await touch('touchEnd') } },
  // touchEnd 帶的是「要離開的那一指」
  { name: '另一指按在表格外,表格這一指先放', broken: '分不出離開的是哪一指', breaks: () => Object.defineProperty(TouchEvent.prototype, 'changedTouches', { get() { return this.type === 'touchstart' ? this.touches : [] } }), go: async (page, touch) => { await touch('touchStart', [300, 300]); await touch('touchStart', [300, 300], [900, 300]); await touch('touchEnd', [300, 300]) } },
  { name: '兩指按在同一格的空白處與文字上,文字那一指先放', nested: true, broken: '裡面放開就把外面的監聽拿掉', breaks: () => { const add = EventTarget.prototype.addEventListener; EventTarget.prototype.addEventListener = function (type, fn, ...rest) { const on = this; return add.call(on, type, !/^touch(end|cancel)$/.test(type) ? fn : function early(e) { fn.call(on, e); if (!e.targetTouches.length) on.removeEventListener(type, early) }, ...rest) } }, go: async (page, touch) => {
    const [outer, inner] = await page.evaluate(() => {
      // 文字,與它右邊 80px 的空白處(觸點有半徑,貼著文字會算成按到文字);有沒有真的按在裡外兩層由 nested 認
      const text = [...document.querySelectorAll('[data-row-index="2"] *')].find((el) => !el.children.length && el.textContent.startsWith('工作項目')), t = text.getBoundingClientRect(), y = t.y + t.height / 2
      return [[t.right + 80, y], [t.x + 20, y]]
    })
    await touch('touchStart', outer); await touch('touchStart', outer, inner); await touch('touchEnd', { id: 1, spot: inner }); await touch('touchEnd', outer)
  } },
]
const hold = async ({ name, breaks, go }, broken) => {
  const browser = await launchBrowserOrSkip({ ignoreDefaultArgs: ['--hide-scrollbars'] }, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' })
  try {
    const page = await browser.newPage({ viewport: { width: 1000, height: 700 }, hasTouch: true })
    await page.setContent('<!doctype html><html data-theme="light"><body style="margin:0;padding:20px"><div id="root"></div></body></html>')
    await installPendingTimerLedger(page, { currentDocument: true })
    await page.addStyleTag({ content: css })
    if (broken) await page.evaluate(breaks)
    await page.addScriptTag({ content: code })
    await page.waitForSelector('[data-row-index]', { state: 'attached' })
    await untilSettled(page, '打開表格')
    const film = '[data-row-shell-band="under"] > div:last-child', count = () => page.evaluate((sel) => document.querySelector(sel).getAnimations().length, film)
    await page.evaluate((sel) => document.addEventListener('touchstart', (e) => { window.__nested = window.__touched !== e.target && window.__touched?.contains(e.target); window.__touched ??= e.target; window.__held = document.querySelector(sel).getAnimations().length }), film)
    const cdp = await page.context().newCDPSession(page)
    await go(page, (type, ...points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((p, i) => { const [x, y] = p.spot ?? p; return { x, y, id: p.id ?? i } }) }))
    await untilSettled(page, name)
    return { left: await count(), ...await page.evaluate(() => ({ held: window.__held, gone: !window.__touched.isConnected, nested: Boolean(window.__nested) })) }
  } finally { await browser.close() }
}
const align = async (mode) => {
  const browser = await launchBrowserOrSkip({ ignoreDefaultArgs: ['--hide-scrollbars'] }, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' })
  try {
    const page = await browser.newPage({ viewport: { width: 1000, height: 700 }, hasTouch: true })
    await page.setContent('<!doctype html><html data-theme="light"><body style="margin:0;padding:20px"><div id="root"></div></body></html>')
    await installPendingTimerLedger(page, { currentDocument: true })
    await page.addStyleTag({ content: css })
    if (mode === 'old') await page.evaluate(() => { delete window.ScrollTimeline })
    if (mode.endsWith('end')) await page.evaluate((none) => { if (none && (!delete window.onscrollend || 'onscrollend' in window)) throw new Error('拿不掉 onscrollend'); window.addEventListener('scrollend', (e) => e.stopImmediatePropagation(), true) }, mode === 'noend')
    await page.addScriptTag({ content: code })
    await page.waitForSelector('[data-row-index]', { state: 'attached' })
    await untilSettled(page, '打開表格')
    const cdp = await page.context().newCDPSession(page), out = []
    // 停著時不准留一支永遠不會播完的動畫:剛打開、每一種捲完(滑鼠移開)都看
    const idle = async (name) => { await page.mouse.move(5, 5); await untilSettled(page, name); const left = await page.evaluate(() => document.getAnimations().filter((a) => a.timeline !== document.timeline).length); if (left) stuck.push(`${mode === 'noend' ? '沒有 scrollend 時' : ''}${name} ${left} 支`) }
    await idle('剛打開')
    for (const [name, scroll] of Object.entries(WAYS)) {
      await page.evaluate(() => { document.querySelector('[data-datatable-hscroll]').scrollTop = 0 })
      await untilSettled(page, '回到頂')
      await page.evaluate(([broken, old]) => {
        const box = document.querySelector('[data-datatable-hscroll]'), film = box.querySelector(`[data-row-shell-band="${old ? 'all' : 'under'}"] > div:last-child`), rows = box.querySelector('[data-datatable-rows]')
        if (broken) { film.animate = () => ({ cancel() {} }); for (const a of film.getAnimations()) a.cancel(); Object.defineProperty(film.style, 'translate', { set() {}, configurable: true }); film.style.setProperty('translate', '0 0') }
        const cycle = 7 * box.querySelector('[data-row-index]').getBoundingClientRect().height, w = window.__off = { moving: 0, frames: 0, last: 0 }
        w.read = () => { const d = (film.getBoundingClientRect().top - rows.getBoundingClientRect().top) % cycle; w.last = Math.min(Math.abs(d), cycle - Math.abs(d)); return [w.last, box.scrollTop] }
        let at = box.scrollTop
        const tick = () => { if (window.__off !== w) return; const [d, now] = w.read(); if (now !== at) { at = now; w.frames++; w.moving = Math.max(w.moving, d) } requestAnimationFrame(tick) }
        requestAnimationFrame(tick)
      }, [mode === 'broken', mode === 'old'])
      await scroll(page, cdp)
      await untilSettled(page, name)
      out.push({ name, ...await page.evaluate(() => { const w = window.__off, [rest, top] = w.read(); window.__off = null; return { moving: w.moving, frames: w.frames, rest, top } }) })
      await idle(name)
    }
    return out
  } finally { await browser.close() }
}

const selftest = process.argv.includes('--selftest')
let rc = 0
for (const cell of CELLS) {
  const { shots, moves } = await measure(cell, selftest)
  const follows = moves >= MIN_MOVES
  const seen = shots >= MIN_SHOTS
  if (!seen) rc = 2
  else if (selftest ? follows : !follows) rc ||= selftest ? 2 : 1
  console.log(`${seen && follows !== selftest ? '✓' : '✗'} ${selftest ? '[對照:拿掉帶著它的東西] ' : ''}${cell.name}:主執行緒卡住 ${HOLD_MS}ms 的期間拍到 ${shots} 張,動了 ${moves} 次(${selftest ? '必須少於' : '要至少'} ${MIN_MOVES} 次)${seen ? '' : ` —— 畫面不到 ${MIN_SHOTS} 張,量不到`}`)
}
for (const mode of selftest ? ['broken'] : ['', 'old', 'noend']) {
  for (const { name, moving, frames, rest, top } of await align(mode)) {
    const off = Math.max(moving, rest), seen = top > 100 && frames > 0, on = off <= MAX_OFF
    if (!seen) rc = 2
    else if (selftest ? on : !on) rc ||= selftest ? 2 : 1
    console.log(`${seen && on !== selftest ? '✓' : '✗'} ${{ '': '', old: '[沒有捲動時間軸的瀏覽器] ', noend: '[沒有 scrollend 的瀏覽器] ', broken: '[對照:拿掉帶著它的動畫] ' }[mode]}${name}:捲了 ${Math.round(top)}px,骨架跟內容最多差 ${off.toFixed(2)}px(${selftest ? '必須超過' : '要在'} ${MAX_OFF}px${selftest ? '' : ' 以內'})${seen ? '' : ' —— 沒捲到,量不到'}`)
  }
}
{
  const { held, left } = await tap(selftest), ok = left === 0
  if (!held) rc = 2
  else if (selftest ? ok : !ok) rc ||= selftest ? 2 : 1
  console.log(`${held && ok !== selftest ? '✓' : '✗'} ${selftest ? '[對照:收不到手指離開] ' : ''}手指點一下、沒有捲:按著時骨架的動畫 ${held} 支(要有),離開後剩 ${left} 支(${selftest ? '必須還在' : '要 0'})`)
}
for (const cell of HOLDS) {
  const { held, gone, nested, left } = await hold(cell, selftest), seen = held > 0 && gone === Boolean(cell.gone) && nested === Boolean(cell.nested), ok = left === 0
  if (!seen) rc = 2
  else if (selftest ? ok : !ok) rc ||= selftest ? 2 : 1
  console.log(`${seen && ok !== selftest ? '✓' : '✗'} ${selftest ? `[對照:${cell.broken}] ` : ''}${cell.name}:放開後剩 ${left} 支(${selftest ? '必須還在' : '要 0'})${seen ? '' : ` —— 按著時 ${held} 支、按到的那一格${gone ? '不在' : '還在'}頁面上${nested === Boolean(cell.nested) ? '' : '、兩指沒有按在裡外兩層'},量不到`}`)
}
if (selftest) {
  stuck.length = 0
  await align('lostend')
  // 滑鼠碰過表格的捲法移開就拿掉,跟 scrollend 無關;只有這三種靠它
  const left = ['觸控', '鍵盤', '程式捲'].filter((name) => stuck.some((s) => s.startsWith(name))), ok = left.length === 3
  if (!ok) rc = 2
  console.log(`${ok ? '✓' : '✗'} [對照:收不到 scrollend] 停下來還留著動畫的捲法:${stuck.join('、') || '沒有'}(觸控、鍵盤、程式捲必須都在)`)
} else {
  if (stuck.length) rc ||= 1
  console.log(`${stuck.length ? '✗' : '✓'} 停著不捲時,頁面上沒有留著捲動時間軸的動畫(留著的話,等「動畫都停了」的程式會一直等):${stuck.join('、') || '0 支'}`)
}
console.log(rc === 0 ? '✓ 通過' : rc === 1 ? '✗ 把手或骨架沒有跟著手走' : '✗ 量具不可信')
process.exit(rc)
