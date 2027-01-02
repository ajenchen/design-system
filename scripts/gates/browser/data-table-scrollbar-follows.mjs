#!/usr/bin/env node
/**
 * 主執行緒忙的時候,捲軸把手與墊底的骨架照樣跟著手走。
 *
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#捲軸把手不等主執行緒 「頁面忙著的時候,把手照樣跟著手走」
 * @implements packages/design-system/src/components/DataTable/data-table-scroll-performance.spec.md#捲軸把手不等主執行緒 「墊底的骨架跟著內容往上移」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#捲軸 「頁面忙的時候,滑鼠超過捲軸的一端才放開」
 *
 * @gate-contract
 *   保證: 手勢捲 1.2 秒,真的捲起來之後 0.3 秒把主執行緒卡住 600ms;卡住期間瀏覽器送出的畫面,看的那一塊跟前一張不一樣至少 MIN_MOVES 次(= 瀏覽器自己帶著走)。
 *         五格:佔版面的直捲軸、橫捲軸、浮動的直捲軸(Mac 預設;無頭瀏覽器不畫它的把手,塗一段色塊代替)、墊底的骨架(把列藏起來只看它)、沒有捲動時間軸的瀏覽器的骨架(拿掉 ScrollTimeline 再開表格)。
 *         卡住是自己造的,數次數不比毫秒,跟機器快慢無關。怎麼卡、怎麼拍、看不到時怎麼重量:lib/held-scroll.mjs。
 *         Mac 上佔版面的兩條捲軸不保證跟著走(同一節「已知限制」③:照舊抄位置),那兩格改看:不掛底片、停下來代理的位置等於內容的位置(差 ≤ MAX_OFF);印「沒有保證」與實際動了幾次。
 *         另外滾輪、觸控、鍵盤、拖把手、程式捲各捲一次,每一張畫面骨架都要跟內容對齊(差 ≤ MAX_OFF px);沒有捲動時間軸的瀏覽器也一樣。停著不捲、滑鼠移開時,或手指點一下沒有捲、離開後,頁面上不准留著捲動時間軸的動畫(按著時那一列被換掉、程式捲到別處、另一指按在表格外、兩指按在同一格裡外兩層,放開後也一樣);沒有 scrollend 的瀏覽器(Safari 26.0、26.1)也一樣。
 *         拖直捲軸過軌道盡頭 60px 就放開(固定每 8ms 送一下滑鼠、不等頁面,跟真的手一樣),原速與放慢 4 倍、往下往上各 5 次,每次都要停在那一端;停在中間放開,不准被帶到兩端。
 *         橫捲軸同一套(BL-1598):放慢 4 倍再加上每一張畫面占住 BUSY_MS(它的一張畫面比直的便宜,只放慢重現不出來),往右往左各 5 次到底、中間放開不准被帶走,按箭頭、按軌道、右鍵也不准跳。
 *         按在捲軸最上面的箭頭上、按在把手正下方的軌道上再拖過盡頭放開,各 5 次,都不准跳到那一端(那是捲一點、翻頁,不是拖;Mac 的捲軸沒有箭頭,箭頭那兩格不量);右鍵按把手、按著時載入更多列、產品用 `::-webkit-scrollbar` 自訂的窄捲軸(沒有箭頭)按把手下方也一樣。
 *         放開時怎麼判(lib/bar-release.ts)另外逐項問一次,含把手的兩頭差幾 px、往旁邊拉遠、按住沒動、縮放、捲軸浮在上面、沒有箭頭的 Mac 與 ChromeOS。
 *   紅: 位置由程式寫,主執行緒一忙就停在原地(0.1.0-beta.168 收這顆之前就是:0 次);`--selftest` 讓捲動時間軸不能用、沒有它的那一格藏掉跟著內容捲的那一條,五格都必須量到沒動;把帶著骨架的動畫拿掉,五種捲法都必須量到沒對齊;瀏覽器說有 scrollend 卻收不到時,停下來必須還留著動畫;手指離開改聽捲動盒、、分不出離開的是哪一指、或裡面放開就拿掉外面的監聽,放開後必須還留著;放開時收不到滑鼠在哪(= 修前),放慢 4 倍往下、往上都必須有停在半路的;放開時以為滑鼠在很遠的地方,停在中間那兩格必須量到被帶走;按下時以為按在把手上,按箭頭、按軌道那兩格必須量到跳到底;把「只補左鍵」「列數變了不補」「自訂捲軸沒有箭頭」三個條件拿掉,那三格必須量到跳到底。
 *   綠: 五格都至少動 MIN_MOVES 次、五種捲法都對齊。
 *         Mac 那兩格的對照:代理的位置寫不進去,必須紅(`--selftest` 在別的平台把 navigator.platform 換成 Mac 量同一件事)。
 *   缺前置: 沒有 Chromium → 略過(launchBrowserOrSkip;CI 一定有)。不需要 storybook 建置。
 *   儀器失效(exit 2): 量了 TRIES 次都看不到(卡住期間拍到的畫面不到 MIN_SHOTS 張、沒捲到、按著時沒有動畫)、對照組量到有在動、
 *         重量的規則不成立(`--selftest`:前兩次卡在捲動之前,第三次要量得到;一樣的情況加上真的不動,仍要量到沒動;「收到」回得很慢時一次就要拍得到)。
 */
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { bundleDsHarness, compileDsCss, mutantFor, replaceOnce } from '../../lib/ds-source-harness.mjs'
import { MIN_SHOTS, TRIES, blockOnceScrolling, collectFrames, framesWithin, untilSeen } from '../../lib/held-scroll.mjs'
import { installPendingTimerLedger, launchBrowserOrSkip, untilSettled } from '../../lib/launch-browser.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const MIN_MOVES = 5
const HOLD_FROM = 300
const HOLD_MS = 600
/** 骨架跟內容最多差幾 px:位置取到裝置像素,各差半個 */
const MAX_OFF = 1

const HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { DataTable } from '@/design-system/components/DataTable/data-table'
import { snapBarEnd } from '@/design-system/components/DataTable/lib/bar-release'
;(window as any).__snapBarEnd = snapBarEnd
const keys = Array.from({ length: 16 }, (_, i) => 'c' + i)
const data = Array.from({ length: 300 }, (_, i) => ({ id: 'r' + i, ...Object.fromEntries(keys.map((k, j) => [k, '工作項目 ' + i + '-' + j])) }))
const columns: any = keys.map((k, j) => ({ accessorKey: k, header: '欄 ' + j, meta: { type: 'string', width: 300 } }))
function App() {
  const [rows, setRows] = React.useState(data)
  ;(window as any).__dropRows = () => setRows((r) => r.slice(20))
  ;(window as any).__addRows = () => setRows((r) => [...r, ...data.slice(0, 50).map((d, i) => ({ ...d, id: 'r' + (r.length + i) }))])
  return <TooltipProvider><div style={{ width: 800 }}><DataTable columns={columns} data={rows} getRowId={(r: any) => r.id} maxHeight={560} /></div></TooltipProvider>
}
createRoot(document.getElementById('root')!).render(<App />)
`
const NO_ROWS = '[data-datatable-rows] [data-row-index],[data-row-shell-cover],[data-row-shell-plate]{visibility:hidden}'
const CELLS = [
  { name: '佔版面的直捲軸', look: '[data-datatable-vscroll-proxy]', axis: 'y', classic: true },
  { name: '佔版面的橫捲軸', look: '[data-datatable-hscroll-proxy]', axis: 'x', classic: true },
  { name: '浮動的直捲軸', look: '[data-datatable-vscroll-proxy]', axis: 'y', floating: true, css: `${NO_ROWS}[data-row-shell-band]{visibility:hidden}[data-datatable-vscroll-proxy]{background:linear-gradient(#777 40px,transparent 0)}` },
  { name: '墊底的骨架', look: '[data-datatable-hscroll]', axis: 'y', css: NO_ROWS, body: true },
  { name: '沒有捲動時間軸的瀏覽器:骨架', look: '[data-datatable-hscroll]', axis: 'y', css: NO_ROWS, body: true, old: true },
]
const css = await compileDsCss({ root: ROOT, extraSources: [HARNESS] })
const code = await bundleDsHarness({ root: ROOT, harness: HARNESS, harnessName: 'data-table-scrollbar-follows.tsx' })

/** 佔版面捲軸此刻的狀態:是不是 Mac、捲軸多厚、疊著幾支底片動畫、內容捲了多遠、代理離內容多遠 */
const barState = (page, cell) => page.evaluate(([look, axis]) => {
  const bar = document.querySelector(look), film = bar.nextElementSibling, at = axis === 'y' ? 'scrollTop' : 'scrollLeft', box = document.querySelector('[data-datatable-hscroll]')
  return { mac: /Mac/.test(navigator.platform), thick: axis === 'y' ? bar.offsetWidth - bar.clientWidth : bar.offsetHeight - bar.clientHeight, film: film.getAnimations({ subtree: true }).length, scrolled: box[at], off: Math.abs(bar[at] - box[at]) }
}, [cell.look, cell.axis])

/** 對照組才用:`fakeMac` = 表格以為自己在 Mac 上、`early` = 手勢還沒送就卡住(一定拍不到)、`lateAck` = 每張畫面晚幾毫秒才回「收到」 */
const measure = async (cell, broken, { early = false, lateAck = 0, fakeMac = false } = {}) => {
  const browser = await launchBrowserOrSkip(cell.floating ? {} : { ignoreDefaultArgs: ['--hide-scrollbars'] }, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' })
  try {
    const page = await browser.newPage({ viewport: { width: 1000, height: 700 } })
    await page.setContent('<!doctype html><html data-theme="light"><body style="margin:0;padding:20px"><div id="root"></div></body></html>')
    await installPendingTimerLedger(page, { currentDocument: true })
    if (fakeMac) await page.evaluate(() => Object.defineProperty(Navigator.prototype, 'platform', { get: () => 'MacIntel', configurable: true }))
    await page.addStyleTag({ content: css + (cell.css ?? '') + (broken && cell.old ? '[data-row-shell-band="all"]{visibility:hidden}' : '') })
    // 對照組:捲動時間軸還在、但不能用(名字留著,表格才不會改走沒有它的那條路)。沒有它的那一格:真的拿掉,對照組改成把跟著內容捲的那一條藏起來
    if (cell.old) await page.evaluate(() => { delete window.ScrollTimeline })
    else if (broken) await page.evaluate(() => { window.ScrollTimeline = undefined })
    await page.addScriptTag({ content: code })
    await page.waitForSelector('[data-row-index]', { state: 'attached' })
    await untilSettled(page, '打開表格')
    // Mac 那兩格的對照組:代理收不到抄來的位置(那裡本來就沒有底片可以拿掉)
    const before = cell.classic ? await barState(page, cell) : null
    if (broken && before?.mac && before.thick) await page.evaluate(([look, axis]) => {
      const bar = document.querySelector(look), at = axis === 'y' ? 'scrollTop' : 'scrollLeft', own = Object.getOwnPropertyDescriptor(Element.prototype, at)
      Object.defineProperty(bar, at, { get: () => own.get.call(bar), set() {}, configurable: true })
    }, [cell.look, cell.axis])
    const at = await page.evaluate((look) => { const r = document.querySelector(look).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } }, cell.look)
    // 整個表身太大:骨架只看中間一條(避開黏頂的表頭)
    const clip = cell.body ? { x: at.x + 100, y: at.y + 60, w: 60, h: at.h - 80 } : at
    const cdp = await page.context().newCDPSession(page), frames = collectFrames(cdp, { lateAck })
    await page.mouse.move(300, 300)
    await untilSettled(page, '滑鼠進到內容')
    await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 })
    await blockOnceScrolling(page, { after: HOLD_FROM, hold: HOLD_MS, early })
    await cdp.send('Input.synthesizeScrollGesture', { x: 300, y: 300, [cell.axis === 'y' ? 'yDistance' : 'xDistance']: -3600, speed: 3000, preventFling: true, gestureSourceType: 'mouse' })
    await untilSettled(page, '捲完')
    await cdp.send('Page.stopScreencast')
    const [from, to] = await page.evaluate(() => window.__held ?? [0, 0])
    // 卡住前送進去的那一張可能晚一點才送出:開頭讓 40ms
    const held = framesWithin(frames, from + 40, to).map((f) => f.data)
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
    return { shots: held.length, moves, ...(cell.classic ? await barState(page, cell) : {}) }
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
/** 拖捲軸幾次才算數。修前會不會停在半路要看瀏覽器那幾下丟掉幾步,機器閒時 5 次都到得了 → 對照組不靠它,看放開那一刻有沒有補(`snaps`) */
const DRAGS = 5
const PAST = 60
/** 滑鼠多久送一下、一下走幾 px:125 Hz、每秒 1500px */
const SEND_MS = 8
const SEND_PX = 12
/** 這台的捲軸一端的箭頭多長:Mac 的沒有箭頭,把手從 0 開始(lib/bar-release.ts 同一組數字)。按的位置都從它往後算,不然在 Mac 上會按到把手外面 */
const ARROW = process.platform === 'darwin' ? 0 : 18
const GRAB = ARROW + 6
/** 拖橫捲軸那幾格:每一張畫面占住主執行緒幾毫秒(固定忙等,跟機器快慢無關) */
const BUSY_MS = 120
/**
 * 拖捲軸(`x` = 橫的)DRAGS 次,回每次放開、停下來之後在哪(0 = 最頂、1 = 最底),與表格自己把捲動位置寫到最底幾次(`wrote`:放開那一刻起算;`add` 從多載之前起算)、處理「放開」時把捲軸寫到任一端幾次(`snaps`)。`to`:'過頭' = 過軌道盡頭 PAST px、'中間' = 走一半。
 * 每一下都不等頁面處理完就送下一下:等的話,同一張畫面永遠只有一下,瀏覽器沒有東西可以丟,這個錯就重現不了。
 * `press`:按在離起點那一端幾 px(預設 GRAB = 過了箭頭、落在把手上)。`button`:按哪一鍵。`add`:拖過頭還按著時多載 50 列。`custom`:另加的樣式。`busy`:每一張畫面占住幾毫秒。
 * `lie`(對照組):頁面看到的滑鼠位置 —— 'lost' = 放開時停在按下的地方(修前等於這樣)、'far' = 放開時在很遠的地方、'grab' = 按下時在把手上、'unguarded' = 頁面照常,表格的三個不補的條件都拿掉、'pinned' = 頁面照常,按著時多了列也照樣貼回最底。
 */
const drag = async ({ slow, up = false, to, press = GRAB, button = 'left', add = false, custom = '', x: across = false, busy = 0 }, lie) => {
  const browser = await launchBrowserOrSkip({ ignoreDefaultArgs: ['--hide-scrollbars'] }, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' })
  try {
    const page = await browser.newPage({ viewport: { width: 1000, height: 700 } })
    await page.setContent('<!doctype html><html data-theme="light"><body style="margin:0;padding:20px"><div id="root"></div></body></html>')
    await installPendingTimerLedger(page, { currentDocument: true })
    await page.addStyleTag({ content: css + custom })
    if (lie && !BROKEN[lie]) await page.evaluate(([lie, shift, client]) => {
      const own = Object.getOwnPropertyDescriptor(MouseEvent.prototype, client).get
      let down = 0
      window.addEventListener('pointerdown', (e) => { down = own.call(e) }, true)
      Object.defineProperty(MouseEvent.prototype, client, { get() { return lie === 'grab' ? own.call(this) + (this.type === 'pointerdown' ? shift : 0) : this.type !== 'pointerup' ? own.call(this) : lie === 'lost' ? down : own.call(this) + 1e5 }, configurable: true })
    }, [lie, GRAB - press, across ? 'clientX' : 'clientY'])
    await page.addScriptTag({ content: BROKEN[lie] ? await BROKEN[lie]() : code })
    await page.waitForSelector('[data-row-index]', { state: 'attached' })
    await untilSettled(page, '打開表格')
    const look = across ? '[data-datatable-hscroll-proxy]' : '[data-datatable-vscroll-proxy]', box = await page.locator(look).boundingBox(), ends = [], wrote = [], snaps = []
    // 沿著捲軸走的那一邊叫 at / size,另一邊停在捲軸正中間
    const bar = across ? { at: box.x, size: box.width } : { at: box.y, size: box.height }, mid = across ? box.y + box.height / 2 : box.x + box.width / 2
    const move = (to) => across ? page.mouse.move(to, mid) : page.mouse.move(mid, to)
    let unseen = 0
    // 表格要「到最底」時寫的是整份內容的高:放開時的補位(lib/bar-release.ts)寫在捲軸上,按著時長高的貼回寫在表身上;其他地方寫的都是捲得到的位置
    await page.evaluate(([look, pos, all]) => {
      const own = Object.getOwnPropertyDescriptor(Element.prototype, pos)
      window.__toEnd = window.__snaps = 0
      for (const q of [look, '[data-datatable-hscroll]']) Object.defineProperty(document.querySelector(q), pos, { get() { return own.get.call(this) }, set(y) { if (y === this[all]) window.__toEnd++; if (q === look && window.event?.type === 'pointerup' && (y === 0 || y === this[all])) window.__snaps++; own.set.call(this, y) }, configurable: true })
    }, [look, ...(across ? ['scrollLeft', 'scrollWidth'] : ['scrollTop', 'scrollHeight'])])
    await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: slow })
    const hold = (ms) => page.evaluate((ms) => { cancelAnimationFrame(window.__busy); if (!ms) return; const spin = () => { const t = performance.now(); while (performance.now() - t < ms); window.__busy = requestAnimationFrame(spin) }; window.__busy = requestAnimationFrame(spin) }, ms)
    for (let i = 0; i < DRAGS; i++) {
      await page.evaluate(([up, across]) => { const box = document.querySelector('[data-datatable-hscroll]'); if (across) box.scrollLeft = up ? box.scrollWidth : 0; else box.scrollTop = up ? box.scrollHeight : 0 }, [up, across])
      await untilSettled(page, '回到起點')
      const dir = up ? -1 : 1, edge = up ? bar.at + bar.size : bar.at
      const from = edge + dir * press, goal = to === '中間' ? edge + dir * bar.size / 2 : (up ? bar.at - PAST : bar.at + bar.size + PAST)
      await hold(busy); await move(from); await page.mouse.down({ button })
      const steps = Math.ceil(Math.abs(goal - from) / SEND_PX), sent = []
      for (let step = 1; step <= steps; step++) {
        sent.push(move(from + (goal - from) * step / steps))
        if (step < steps) await new Promise((done) => setTimeout(done, SEND_MS)) // 固定等待:照真的滑鼠的間隔送,不等頁面忙完 —— 要驗的就是頁面忙的時候
      }
      let before
      if (add) {
        await Promise.all(sent)
        // 真的到底了才多載:這一格驗的是「按在最底時多了列」,瀏覽器丟掉最後幾下、停在半路的那一次驗不到
        const atEnd = () => page.evaluate(() => { const box = document.querySelector('[data-datatable-hscroll]'); return box.scrollHeight - box.clientHeight - box.scrollTop < 1 })
        await untilSettled(page, '拖過最底')
        for (let more = 1; more <= 20 && !(await atEnd()); more++) { await move(goal + more % 2); await untilSettled(page, '拖過最底') }
        if (!(await atEnd())) unseen++
        before = await page.evaluate(() => window.__toEnd)
        await page.evaluate(() => window.__addRows())
        await untilSettled(page, '多載 50 列')
      }
      before ??= await page.evaluate(() => window.__toEnd)
      sent.push(page.mouse.up({ button }))
      await Promise.all(sent)
      await hold(0)
      await untilSettled(page, '放開')
      wrote.push(await page.evaluate((n) => window.__toEnd - n, before)); snaps.push(await page.evaluate(() => { const n = window.__snaps; window.__snaps = 0; return n }))
      ends.push(await page.evaluate((across) => { const box = document.querySelector('[data-datatable-hscroll]'); return across ? box.scrollLeft / (box.scrollWidth - box.clientWidth) : box.scrollTop / (box.scrollHeight - box.clientHeight) }, across))
    }
    return Object.assign(ends, { wrote, snaps, unseen })
  } finally { await browser.close() }
}
const DRAG_CELLS = [1, 4].flatMap((slow) => [{ slow, to: '過頭' }, { slow, to: '過頭', up: true }, { slow, to: '中間' }])
  .concat([{ to: '過頭' }, { to: '過頭', up: true }, { to: '中間' }].map((cell) => ({ ...cell, slow: 4, x: true, busy: BUSY_MS })))
/** 對照組:三個「不補」的條件都拿掉 */
let unguardedCode
const unguarded = () => {
  const table = mutantFor(ROOT, 'components/DataTable/data-table.tsx', (src) => replaceOnce(src, / && !down\.button && \(x \|\| vBarRef\.current\?\.rows === rowsRef\.current\.length\)\) snapBarEnd/, ') snapBarEnd'))
  const bar = mutantFor(ROOT, 'components/DataTable/lib/bar-release.ts', (src) => replaceOnce(src, /\/Mac\|CrOS\|px\//, '/Mac|CrOS/'))
  return unguardedCode ??= bundleDsHarness({ root: ROOT, harness: HARNESS, harnessName: 'data-table-scrollbar-follows-unguarded.tsx', mutate: (path, src) => bar(path, table(path, src)) })
}
/** 對照組:按著時列數變了(載入更多)也照樣貼回最底(放開了照常不貼) */
let pinnedCode
const pinned = () => pinnedCode ??= bundleDsHarness({ root: ROOT, harness: HARNESS, harnessName: 'data-table-scrollbar-follows-pinned.tsx', mutate: mutantFor(ROOT, 'components/DataTable/data-table.tsx', (src) => replaceOnce(src, /bar && \(bar\.rows !== rowsRef\.current\.length \|\| /, 'bar && (bar.rows < 0 || ')) })
// 只打包、不量:先在 Linux 打包好給 Mac 與 Windows 用(ds-source-harness.mjs DS_HARNESS_PAGES)
if (process.argv.includes('--bundle-only')) { await unguarded(); await pinned(); process.exit(0) }
const BROKEN = { unguarded, pinned }
/**
 * 拖過盡頭放開,也不准跳到那一端的:按在把手以外、右鍵、按著時多了列。兩件都量:停在哪、表格自己寫到最底幾次。
 * 多載的那一格只看「表格寫到最底幾次」,不看停在哪:機器忙的時候,瀏覽器會把還沒處理完的拖曳補上,多載之後、放開之前就自己捲到底(BL-1503;
 * 每張畫面占住 60ms,各 24 次:0.1.0-beta.169 有 1 次、拿掉我們那段有 2 次停在最底,放開前後都沒有再動)。
 * 300 列時把手從箭頭後面開始、長 23–25px(自訂的窄捲軸沒有箭頭,在 0–26px)。沒有箭頭的 Mac 不量按箭頭那兩格;
 * 「自訂的捲軸沒有箭頭」那一條在 Mac 上拿掉也看不出來(本來就沒有),那一格的對照改用「以為按在把手上」 */
const PRESS_CELLS = [{ slow: 1, to: '過頭', press: 9, on: '最上面的箭頭', arrow: true }, { slow: 1, to: '過頭', press: ARROW + 27, on: '把手正下方的軌道' },
  { slow: 1, to: '過頭', button: 'right', on: '把手(右鍵)', unguarded: true }, { slow: 1, to: '過頭', add: true, on: '把手、還按著時多載 50 列', unguarded: true },
  { slow: 1, to: '過頭', press: 29, custom: '::-webkit-scrollbar{width:8px;height:8px}::-webkit-scrollbar-thumb{background:#888}', on: '自訂 8px 捲軸的把手正下方', unguarded: ARROW > 0 },
  // 橫的:16 欄各 300px,把手從箭頭後面開始、長約 127px
  ...[{ press: 9, on: '橫捲軸最左邊的箭頭', arrow: true }, { press: ARROW + 182, on: '橫捲軸把手右邊的軌道' }, { button: 'right', on: '橫捲軸的把手(右鍵)', unguarded: true }].map((cell) => ({ ...cell, slow: 1, to: '過頭', x: true }))].filter((cell) => ARROW || !cell.arrow)
/** 放開時怎麼判,逐項直接問:捲軸在 y 100–660、寬 15、箭頭 18、內容 12000,把手 24.5 高(在最頂時 18–42.5)。回「放開後被寫到哪」,null = 沒有動它 */
const askRelease = async () => {
  const browser = await launchBrowserOrSkip({}, { hint: '這支閘不需要 storybook 建置,只需要 Chromium' })
  try {
    const page = await browser.newPage()
    await page.setContent('<!doctype html><html data-theme="light"><body><div id="root"></div></body></html>')
    await page.addScriptTag({ content: code })
    return await page.evaluate(() => {
      const all = 12000, max = all - 560
      const flip = { offsetWidth: 'offsetHeight', clientWidth: 'clientHeight', clientHeight: 'clientWidth', scrollHeight: 'scrollWidth', scrollTop: 'scrollLeft', top: 'left', bottom: 'right', height: 'width' }
      const turn = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [flip[k] ?? k, v]))
      return ['直', '橫'].flatMap((way) => {
      const across = way === '橫'
      const ask = (from, y, to, dx = 0, over = {}) => {
        const bar = { offsetWidth: 15, clientWidth: 0, clientHeight: 560, scrollHeight: all, scrollTop: null, getBoundingClientRect: () => ({ top: 100, bottom: 660, height: 560 }), ...over }
        Object.defineProperty(navigator, 'userAgent', { get: () => over.ua ?? 'Windows NT 10.0', configurable: true })
        window.getComputedStyle = () => ({ width: over.custom ?? 'auto' })
        if (!across) { window.__snapBarEnd(bar, from, { clientX: 500, clientY: 100 + y }, { clientX: 500 + dx, clientY: 100 + to }); return bar.scrollTop }
        const lying = { ...turn(bar), getBoundingClientRect: () => turn(bar.getBoundingClientRect()) }
        window.__snapBarEnd(lying, from, { clientY: 500, clientX: 100 + y }, { clientY: 500 + dx, clientX: 100 + to }, true)
        return lying.scrollLeft
      }
      const half = { offsetWidth: 30, clientHeight: 1120, scrollHeight: 2 * all, getBoundingClientRect: () => ({ top: 100, bottom: 1220, height: 1120 }) }
      return [
        ['從最頂拖過最底', ask(0, 30, 620), all], ['只超過 1px', ask(0, 30, 561), all], ['從最底拖過最頂', ask(max, 530, -60), 0], ['從中間拖過最底', ask(max / 2, 280, 620), all], ['從中間拖過最頂', ask(max / 2, 280, -1), 0],
        ['拖到一半', ask(0, 30, 300), null], ['還在捲軸範圍裡', ask(0, 30, 559), null], ['按住把手沒動(中途用滾輪捲走也一樣)', ask(0, 30, 30), null], ['在最底按住沒動', ask(max, 540, 540), null],
        ['按在軌道上再往外拉', ask(0, 300, 900), null], ['按在把手下面一點的軌道上再往外拉', ask(0, 44, 620), null], ['按在把手上面一點的軌道上再往外拉', ask(max, 516, -60), null],
        ['按在把手的上緣', ask(0, 20, 620), all], ['按在把手的下緣', ask(0, 41, 620), all], ['按在最上面的箭頭再往外拉', ask(0, 16, 620), null], ['按在最下面的箭頭再往外拉', ask(max, 544, -60), null], ['往旁邊拉遠', ask(0, 30, 620, 100), null], ['往旁邊一點', ask(0, 30, 620, 40), all],
        ['表格被縮成一半大', ask(0, 15, 340, 0, { getBoundingClientRect: () => ({ top: 100, bottom: 380, height: 280 }) }), all],
        ['縮放一半時按在把手上', ask(0, 60, 1200, 0, half), 2 * all], ['縮放一半時按在箭頭上', ask(0, 30, 1200, 0, half), null], ['捲軸浮在上面', ask(0, 30, 620, 0, { offsetWidth: 0 }), all], ['捲軸浮在上面,按在箭頭上', ask(0, 9, 620, 0, { offsetWidth: 0 }), null],
        ['自訂 8px 捲軸:最上面就是把手', ask(0, 5, 620, 0, { offsetWidth: 8, custom: '8px' }), all], ['自訂 8px 捲軸:把手正下方', ask(0, 29, 620, 0, { offsetWidth: 8, custom: '8px' }), null],
        ...['Macintosh', 'X11; CrOS'].flatMap((ua) => [[`${ua}:最上面就是把手`, ask(0, 5, 620, 0, { ua }), all], [`${ua}:把手正下方`, ask(0, 30, 620, 0, { ua }), null]]),
      ].filter(([, got, want]) => got !== want).map(([name, got, want]) => `${way} ${name}:${got}(要 ${want})`)
      })
    })
  } finally { await browser.close() }
}

/** `only`:只量這幾種捲法(看不到的那幾種重量時用) */
const align = async (mode, only) => {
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
    const idle = async (name) => { await page.mouse.move(5, 5); await untilSettled(page, name); const left = await page.evaluate(() => document.getAnimations().filter((a) => a.timeline !== document.timeline).length); if (left) stuck.push(`${mode === 'noend' ? '沒有 scrollend 時' : ''}${name} ${left} 支`); return left }
    if (!only) await idle('剛打開')
    for (const [name, scroll] of Object.entries(WAYS)) {
      if (only && !only.includes(name)) continue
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
      out.at(-1).stays = await idle(name)
    }
    return out
  } finally { await browser.close() }
}

/** 五種捲法都看得到為止;看到的那幾種留第一次的結果,只重量看不到的 */
const scrolled = ({ top, frames }) => top > 100 && frames > 0
const alignSeen = async (mode) => {
  const kept = new Map()
  await untilSeen(`${mode || '照常'} 的捲法`, async (n) => {
    const again = n === 1 ? undefined : [...kept.values()].filter((w) => !scrolled(w)).map((w) => w.name)
    for (const way of await align(mode, again)) kept.set(way.name, way)
    return [...kept.values()].filter((w) => !scrolled(w))
  }, (blind) => !blind.length)
  return [...kept.values()]
}
const enough = ({ shots }) => shots >= MIN_SHOTS
/** Mac 上佔版面的捲軸:規格不保證跟著手走(data-table-scroll-performance.spec.md「捲軸把手不等主執行緒」已知限制 ③) */
const unguaranteed = (r) => Boolean(r.mac && r.thick)
const copied = (r) => r.film === 0 && r.off <= MAX_OFF
/** 回 rc:0 = 合乎預期、1 = 不合、2 = 量不到 */
const judgeUnguaranteed = (name, r, broken) => {
  const seen = enough(r) && r.scrolled > 100, ok = copied(r)
  console.log(`${!seen || ok === broken ? '✗' : '–'} ${broken ? '[對照:代理抄不到位置] ' : ''}${name}:沒有保證(Mac 佔版面的捲軸照舊抄位置;卡住期間拍到 ${r.shots} 張、動了 ${r.moves} 次);底片 ${r.film} 支(要 0)、停下來代理差 ${r.off}px(${broken ? '必須超過' : '要在'} ${MAX_OFF}px${broken ? '' : ' 以內'})${seen ? '' : ' —— 量不到'}`)
  return !seen ? 2 : ok !== broken ? 0 : broken ? 2 : 1
}

const selftest = process.argv.includes('--selftest')
let rc = 0
for (const cell of CELLS) {
  const [result] = await untilSeen(cell.name, () => measure(cell, selftest), enough), { shots, moves } = result
  if (unguaranteed(result)) {
    const code = judgeUnguaranteed(cell.name, result, selftest)
    rc = code === 2 ? 2 : rc || code
    continue
  }
  const follows = moves >= MIN_MOVES
  const seen = enough({ shots })
  if (!seen) rc = 2
  else if (selftest ? follows : !follows) rc ||= selftest ? 2 : 1
  console.log(`${seen && follows !== selftest ? '✓' : '✗'} ${selftest ? '[對照:拿掉帶著它的東西] ' : ''}${cell.name}:主執行緒卡住 ${HOLD_MS}ms 的期間拍到 ${shots} 張,動了 ${moves} 次(${selftest ? '必須少於' : '要至少'} ${MIN_MOVES} 次)${seen ? '' : ` —— 畫面不到 ${MIN_SHOTS} 張,量不到`}`)
}
for (const mode of selftest ? ['broken'] : ['', 'old', 'noend']) {
  for (const { name, moving, frames, rest, top } of await alignSeen(mode)) {
    const off = Math.max(moving, rest), seen = scrolled({ top, frames }), on = off <= MAX_OFF
    if (!seen) rc = 2
    else if (selftest ? on : !on) rc ||= selftest ? 2 : 1
    console.log(`${seen && on !== selftest ? '✓' : '✗'} ${{ '': '', old: '[沒有捲動時間軸的瀏覽器] ', noend: '[沒有 scrollend 的瀏覽器] ', broken: '[對照:拿掉帶著它的動畫] ' }[mode]}${name}:捲了 ${Math.round(top)}px,骨架跟內容最多差 ${off.toFixed(2)}px(${selftest ? '必須超過' : '要在'} ${MAX_OFF}px${selftest ? '' : ' 以內'})${seen ? '' : ' —— 沒捲到,量不到'}`)
  }
}
{
  const [{ held, left }] = await untilSeen('手指點一下、沒有捲', () => tap(selftest), (r) => r.held > 0), ok = left === 0
  if (!held) rc = 2
  else if (selftest ? ok : !ok) rc ||= selftest ? 2 : 1
  console.log(`${held && ok !== selftest ? '✓' : '✗'} ${selftest ? '[對照:收不到手指離開] ' : ''}手指點一下、沒有捲:按著時骨架的動畫 ${held} 支(要有),離開後剩 ${left} 支(${selftest ? '必須還在' : '要 0'})`)
}
for (const cell of HOLDS) {
  const pressed = (r) => r.held > 0 && r.gone === Boolean(cell.gone) && r.nested === Boolean(cell.nested)
  const [{ held, gone, nested, left }] = await untilSeen(cell.name, () => hold(cell, selftest), pressed), seen = pressed({ held, gone, nested }), ok = left === 0
  if (!seen) rc = 2
  else if (selftest ? ok : !ok) rc ||= selftest ? 2 : 1
  console.log(`${seen && ok !== selftest ? '✓' : '✗'} ${selftest ? `[對照:${cell.broken}] ` : ''}${cell.name}:放開後剩 ${left} 支(${selftest ? '必須還在' : '要 0'})${seen ? '' : ` —— 按著時 ${held} 支、按到的那一格${gone ? '不在' : '還在'}頁面上${nested === Boolean(cell.nested) ? '' : '、兩指沒有按在裡外兩層'},量不到`}`)
}
for (const cell of DRAG_CELLS) {
  // 對照組:過頭的看「修前」放開時有沒有補(一次都不會);中間的看「亂貼」會不會被帶走
  if (selftest && cell.to === '過頭' && cell.slow === 1) continue
  const ends = await drag(cell, selftest ? (cell.to === '過頭' ? 'lost' : 'far') : undefined), reached = ends.filter((at) => (cell.up ? at < 0.001 : at > 0.999)).length
  const ok = cell.to === '過頭' ? reached === DRAGS && ends.snaps.every((n) => n > 0) : reached === 0 && ends.every((at) => at > 0)
  if (selftest ? ok : !ok) rc ||= selftest ? 2 : 1
  console.log(`${ok !== selftest ? '✓' : '✗'} ${selftest ? `[對照:${cell.to === '過頭' ? '放開時不看滑鼠在哪' : '放開時以為滑鼠在很遠的地方'}] ` : ''}${cell.slow === 1 ? '原速' : `放慢 ${cell.slow} 倍`}${cell.x ? `、每張畫面占住 ${cell.busy}ms,${cell.up ? '往左' : '往右'}拖橫捲軸` : `${cell.up ? '往上' : '往下'}拖直捲軸`},${{ 過頭: `過盡頭 ${PAST}px 放開`, 中間: '停在中間放開' }[cell.to]}:${DRAGS} 次有 ${reached} 次到那一端(${ends.map((at) => `${Math.round(at * 100)}%`).join('、')}),放開時補了 ${ends.snaps.filter(Boolean).length} 次(${selftest ? '必須不合' : cell.to === '過頭' ? `要 ${DRAGS}` : '要 0'})`)
}
const LIES = { unguarded: '不補的條件拿掉', pinned: '按著時多了列也照樣貼回最底', grab: '按下時以為按在把手上' }
for (const cell of PRESS_CELLS) for (const lie of selftest ? [cell.unguarded ? 'unguarded' : 'grab', ...(cell.add ? ['pinned'] : [])] : [undefined]) {
  const ends = await drag(cell, lie), reached = ends.filter((at, i) => ends.wrote[i] > 0 || (!cell.add && at > 0.999)).length, ok = reached === (selftest ? DRAGS : 0)
  if (ends.unseen) { rc ||= 2; console.log(`✗ 儀器失效:按在${cell.on}那一格,${ends.unseen} 次拖不到最底,多載的那一刻驗不到`) }
  if (!ok) rc ||= selftest ? 2 : 1
  console.log(`${ok ? '✓' : '✗'} ${lie ? `[對照:${LIES[lie]}] ` : ''}按在${cell.on},拖過盡頭 ${PAST}px 放開:${DRAGS} 次有 ${reached} 次${cell.add ? '由表格寫到最底' : '到最底'}(停在 ${ends.map((at) => `${Math.round(at * 100)}%`).join('、')};要 ${selftest ? DRAGS : 0})`)
}
if (!selftest) {
  const wrong = await askRelease()
  if (wrong.length) rc ||= 1
  console.log(`${wrong.length ? '✗' : '✓'} 放開時怎麼判,逐項問:${wrong.join('、') || '都對'}`)
}
if (selftest) {
  const ways = await alignSeen('lostend')
  // 滑鼠碰過表格的捲法移開就拿掉,跟 scrollend 無關;只有這三種靠它
  const ok = ways.filter((w) => ['觸控', '鍵盤', '程式捲'].includes(w.name) && scrolled(w) && w.stays).length === 3
  if (!ok) rc = 2
  console.log(`${ok ? '✓' : '✗'} [對照:收不到 scrollend] 停下來還留著動畫的捲法:${ways.filter((w) => w.stays).map((w) => `${w.name} ${w.stays} 支`).join('、') || '沒有'}(觸控、鍵盤、程式捲必須都在)`)
  // Mac 那一條路在哪個平台都跑一次:照常要抄得到、抄不到要紅
  for (const cell of CELLS.filter((c) => c.classic)) for (const broken of [false, true]) {
    const [r] = await untilSeen(`[對照:當成 Mac] ${cell.name}`, () => measure(cell, broken, { fakeMac: true }), enough)
    if (!unguaranteed(r) || judgeUnguaranteed(`[對照:當成 Mac] ${cell.name}`, r, broken)) rc = 2
  }
  // 重量的規則:前兩次卡在捲動之前(一定拍不到),第三次照常。照常的要量得到、有跟著走;真的不動的要量到沒動,不會被重量救回來
  const floating = CELLS.find((cell) => cell.floating)
  for (const still of [false, true]) {
    const [r, n] = await untilSeen(`[對照:前兩次卡在捲動之前${still ? ',而且真的不動' : ''}] ${floating.name}`, (n) => measure(floating, still, { early: n < TRIES }), enough)
    const good = n === TRIES && enough(r) && (r.moves >= MIN_MOVES) !== still
    if (!good) rc = 2
    console.log(`${good ? '✓' : '✗'} [對照:前兩次卡在捲動之前${still ? ',而且真的不動' : ''}] ${floating.name}:第 ${n} 次拍到 ${r.shots} 張,動了 ${r.moves} 次(必須第 ${TRIES} 次才看得到,${still ? '而且少於' : '至少'} ${MIN_MOVES} 次)`)
  }
  // 「收到」回得很慢,一次就要拍得到(不靠重量)
  const slow = await measure(floating, false, { lateAck: HOLD_MS + 100 }), slowOk = enough(slow) && slow.moves >= MIN_MOVES
  if (!slowOk) rc = 2
  console.log(`${slowOk ? '✓' : '✗'} [對照:每張畫面晚 ${HOLD_MS + 100}ms 才回收到] ${floating.name}:拍到 ${slow.shots} 張,動了 ${slow.moves} 次(要至少 ${MIN_SHOTS} 張、${MIN_MOVES} 次)`)
  // 看到了就不准重量;一直看不到也只到 TRIES 次
  const count = async (shots) => (await untilSeen('', (n) => ({ shots: shots[n - 1], n }), enough, () => {})).flatMap((x) => x.n ?? x).join()
  const tries = [await count([MIN_SHOTS, 99]), await count([0, MIN_SHOTS, 99]), await count([0, 0, 0, 99])].join(' / '), exact = tries === `1,1 / 2,2 / ${TRIES},${TRIES}`
  if (!exact) rc = 2
  console.log(`${exact ? '✓' : '✗'} [對照:重量幾次] 第一次就看到、第二次才看到、一直看不到:${tries}(必須 1,1 / 2,2 / ${TRIES},${TRIES})`)
} else {
  if (stuck.length) rc ||= 1
  console.log(`${stuck.length ? '✗' : '✓'} 停著不捲時,頁面上沒有留著捲動時間軸的動畫(留著的話,等「動畫都停了」的程式會一直等):${stuck.join('、') || '0 支'}`)
}
console.log(rc === 0 ? '✓ 通過' : rc === 1 ? '✗ 把手或骨架沒有跟著手走,或拖捲軸沒到底' : '✗ 量具不可信')
process.exit(rc)
