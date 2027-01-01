/**
 * 表格操作延遲的量法:送出輸入 → 頁面收到 → 畫面上那一塊真的變了(state-compare.mjs --timing 用;判定與操作清單在 timing-table.mjs)。
 *
 * 一次量兩個數字,都是同一下輸入:
 *   進頁面 = 瀏覽器收到輸入 → 頁面的處理開始跑(事件自己帶的時刻 → 處理當下)。認得出是哪一次輸入,捲動中也量得到。
 *   畫出來 = 送出輸入 → 合成器送出的畫面上,那一塊像素第一次變(或第一次跟最後停下的樣子相同)。捲動中表身一直在變,分不出是哪次輸入造成的 → 沒量到。
 * 另有:最長停頓與收尾(連續動作)、卡住(停下之後主執行緒最長的一段工作)。
 *
 * 踩過的坑,都在這裡處理掉:
 *   · 座標在輸入之前就算好、用 CDP 直接送、送之前不等頁面回應。先問頁面「鈕在哪」再按,頁面卡住時那一問也在等,輸入就躲到卡完才送,哪一版看起來都一樣快。
 *   · 示範頁自己的無障礙檢查與重點標示外掛關掉(產品裡沒有它們);文字游標設成透明(一直閃,會被當成畫面變了);滑鼠不停在頭像上(停住會自己開名片)。
 *   · 瀏覽器用一般的多行程開法,不帶 `--single-process`:那一種把畫圖跟頁面程式擠在同一個行程,量到的不是使用者那一種(data-table-scroll-performance.spec.md「標竿與目標」最後一條)。
 *   · 送出的間隔每一下錯開不到一格畫面:固定間隔會跟畫面更新對齊,慢了半格永遠看不到。
 *   · 等的是「那一塊變了」,最多等 SEE_MS,不是等固定時間就看:頁面卡住時固定時間內什麼都還沒發生,會把「慢」看成「沒有變」。
 *     捲動中按 ⌄,選單那一塊在打開之前是一直在捲的表身,要等到它自己停住(= 選單蓋上去了);等不到就是沒看到,不拿最後一次捲動當數字。
 *   · 捲動中按標題排序,滑鼠先移上去、等 ⌄ 出現而且標頭停住再按:不等的話,看到的「變了」是滑鼠移上去造成的。
 *   · 頁面沒收到這一下(兩次滑鼠移動被併成一次)時,後面的畫面變化不是它造成的 → 兩個數字都不記。
 */
import { inflateSync } from 'node:zlib'
import { chromium } from 'playwright'
import { capBrowserClose, disableStorybookHighlight, openStory, serveDemoImagesLocally, SYSTEM_BROWSER_ARGS } from './launch-browser.mjs'
import { launchProvisionedChromium } from './playwright-runtime.mjs'
import { collectFrames } from './held-scroll.mjs'
import { findMark, startTrace, summarizeTrace } from './cdp-trace-summary.mjs'

const VIEW = { width: 1400, height: 900 }
/** 量的是哪一則範例(印在表的第一行與收據) */
export const STORY = 'design-system-components-datatable-展示--roadmap-all-in-one&args=idColumnWidth:160&globals=a11y.manual:!true'
const KEYS = { ArrowDown: 40, PageDown: 34, End: 35, Escape: 27 }
const NEUTRAL = [700, 8]
/** 那一塊至少幾個像素變了才算變(單一色版差 > 2 階;PNG 無失真,1 階是顏色換算的進位) */
// @value-source: governance/planning/2027-01-01-work-process-evidence-v39.md 「畫面上那一塊至少 12 個像素變了(單一色版差超過 2 階)才算它動了」
const MIN_PX = 12
/** 送出之後最多等多久才說「沒看到」 */
// @value-source: governance/planning/2027-01-01-work-process-evidence-v39.md 「送出之後最多等 3000 毫秒,那一塊還沒變就寫「3 秒內沒看到」」
const SEE_MS = 3000
const NOT_SEEN = `${SEE_MS / 1000} 秒內沒看到`
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))
const wall = () => performance.timeOrigin + performance.now()
const inset = (r, n = 0) => ({ x: r.x + n, y: r.y + n, w: r.w - 2 * n, h: r.h - 2 * n })
const center = (r) => [r.x + r.w / 2, r.y + r.h / 2]
const need = (v, what) => { if (!v) throw new Error(`找不到${what}`); return v }
/** 第 i 下多等幾毫秒:0–16 之間散開,哪一版都用同一串 */
const phase = (i) => (i * 6.18) % 16.7

/**
 * 合成器送來的畫面(PNG,8 位元、不交錯)解到 (x1, y1) 為止:一格畫面整張解要 40 毫秒,一趟幾百張,時間多半花在看不到的地方。
 * 每一列要靠上一列與左邊那一點還原,所以從左上角解到那一塊的右下角就夠。
 */
function decode(f, x1, y1) {
  if (f.px && f.px.x1 >= x1 && f.px.y1 >= y1) return f.px
  const b = f.bytes ??= Buffer.from(f.data, 'base64'), width = b.readUInt32BE(16), height = b.readUInt32BE(20), bpp = { 2: 3, 6: 4 }[b[25]]
  if (b[24] !== 8 || !bpp || b[28]) throw new Error(`畫面的 PNG 不是預期的格式(深度 ${b[24]}、色彩 ${b[25]}、交錯 ${b[28]})`)
  const parts = []
  for (let at = 8; at < b.length;) { const size = b.readUInt32BE(at); if (b.toString('latin1', at + 4, at + 8) === 'IDAT') parts.push(b.subarray(at + 8, at + 8 + size)); at += size + 12 }
  const raw = f.raw ??= inflateSync(parts.length > 1 ? Buffer.concat(parts) : parts[0]), line = width * bpp + 1, cols = Math.min(width, x1), rows = Math.min(height, y1), stride = cols * bpp, out = new Uint8Array(stride * rows)
  for (let y = 0; y < rows; y++) {
    const filter = raw[y * line], from = y * line + 1, to = y * stride
    for (let i = 0; i < stride; i++) {
      const left = i >= bpp ? out[to + i - bpp] : 0, up = y ? out[to + i - stride] : 0
      let add = 0
      if (filter === 1) add = left
      else if (filter === 2) add = up
      else if (filter === 3) add = (left + up) >> 1
      else if (filter === 4) { const corner = y && i >= bpp ? out[to + i - stride - bpp] : 0, p = left + up - corner, pa = Math.abs(p - left), pb = Math.abs(p - up), pc = Math.abs(p - corner); add = pa <= pb && pa <= pc ? left : pb <= pc ? up : corner }
      out[to + i] = raw[from + i] + add
    }
  }
  return f.px = { data: out, stride, bpp, x1: cols, y1: rows }
}
/** 那一塊有幾個像素不同;數到 MIN_PX 就停 */
function changed(a, b, r) {
  if (a.data === b.data) return false
  const x0 = Math.max(0, Math.round(r.x)), y0 = Math.max(0, Math.round(r.y)), x1 = Math.min(VIEW.width, Math.round(r.x + r.w)), y1 = Math.min(VIEW.height, Math.round(r.y + r.h)), A = decode(a, x1, y1), B = decode(b, x1, y1)
  for (let y = y0, n = 0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = y * A.stride + x * A.bpp, j = y * B.stride + x * B.bpp
    if ((Math.abs(A.data[i] - B.data[j]) > 2 || Math.abs(A.data[i + 1] - B.data[j + 1]) > 2 || Math.abs(A.data[i + 2] - B.data[j + 2]) > 2) && ++n >= MIN_PX) return true
  }
  return false
}

/** 頁面裡只做兩件事:記每一筆真的輸入等了多久才開始處理、把文字游標設成透明 */
function probeInPage() {
  const log = (window.__timingInputs = [])
  const keep = (e) => e.isTrusted && log.push({ type: e.type, x: e.clientX, y: e.clientY, key: e.key, wait: performance.now() - e.timeStamp, at: performance.timeOrigin + performance.now() })
  for (const type of ['pointermove', 'pointerdown', 'keydown']) addEventListener(type, keep, { capture: true, passive: true })
  document.addEventListener('DOMContentLoaded', () => { const style = document.createElement('style'); style.textContent = '*{caret-color:transparent!important}'; document.head.append(style) })
}

const rectOf = (page, selector, n = 0) => page.evaluate(([selector, n]) => {
  const r = [...document.querySelectorAll(selector)].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0)[n]
  return r && { x: r.x, y: r.y, w: r.width, h: r.height }
}, [selector, n])

/** 座標:一份建置先開一頁靜止的量一次。列高固定,捲的距離是列高的倍數,所以停下後同一個高度仍是一整列 */
async function measureGeometry(page) {
  const g = await page.evaluate(() => {
    const q = (e) => { const r = e?.getBoundingClientRect(); return r && { x: r.x, y: r.y, w: r.width, h: r.height } }
    const box = document.querySelector('[data-datatable-hscroll]')
    const cell = (row, col) => q([...document.querySelectorAll(`[data-row-index="${row}"] [data-cell-id$=":${col}"]`)][0])
    const rows = [3, 4, 5, 6, 7, 8]
    return {
      box: q(box), all: box.scrollHeight, view: box.clientHeight, rowHeight: q(document.querySelector('[data-row-index="3"]')).h,
      cells: Object.fromEntries(['id', 'title', 'status', 'priority'].map((col) => [col, rows.map((row) => cell(row, col))])),
      checks: rows.map((row) => q([...document.querySelectorAll(`[data-row-index="${row}"] [role=checkbox]`)][0])),
      head: q(document.querySelector('[role=columnheader][data-column-id="priority"]')), bar: q(document.querySelector('[data-datatable-vscroll-proxy]')),
    }
  })
  for (const [what, v] of [['捲動區', g.box], ['標題格', g.cells.title[0]], ['狀態格', g.cells.status[0]], ['編號格', g.cells.id[0]], ['勾選框', g.checks[0]], ['標頭', g.head]]) need(v, what)
  const top = g.head.y + g.head.h + 1, bottom = g.box.y + g.box.h
  g.body = { x: g.cells.title[0].x, y: top + 60, w: 560, h: bottom - top - 120 }
  g.mid = [g.cells.priority[0].x + 50, top + (bottom - top) / 2]
  g.bar ??= { x: g.box.x + g.box.w - 15, y: top, w: 15, h: bottom - top }
  // ⌄ 選單:打開一次才知道鈕與選單在哪
  const [hx, hy] = [g.head.x + 30, g.head.y + g.head.h / 2]
  await page.mouse.move(hx, hy); await sleep(300)
  const button = need(await page.evaluate(([x, y]) => { const r = [...document.querySelectorAll('[data-col-menu] button')].map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.left >= x && r.top >= y - 40)[0]; return r && [r.x + r.width / 2, r.y + r.height / 2] }, [g.head.x, g.head.y]), '⌄ 鈕')
  await page.mouse.click(...button); await sleep(700)
  g.menu = { hover: [hx, hy], button, panel: inset(need(await rectOf(page, '[role="menu"]'), '選單'), 2) }
  await page.keyboard.press('Escape'); await sleep(300)
  return g
}

/** 每一種操作怎麼做(操作清單與名字在 timing-table.mjs,兩邊的 id 要對得上)。c.tap 送一下並記一筆;c.run 送一段連續動作 */
const pair = (c, n) => [c.g.cells.title[n], c.g.cells.status[n]]
/** 點標題格進編輯再按 Esc:焦點留在那一格,方向鍵與翻頁鍵就捲那張表。哪一版都照同一個做法,不靠元件自己的停點(0.1.0-beta.167 還沒有) */
const focusTable = async (c) => { const r = c.g.cells.title[2]; c.click(r.x + 60, r.y + r.h / 2); await sleep(120); c.key('Escape'); await sleep(60) }
const clickEdit = async (c, n) => {
  const r = c.g.cells.title[n], at = [r.x + 60, r.y + r.h / 2]
  await c.tap(r, () => c.click(...at), { last: true, type: 'pointerdown', at }); c.key('Escape'); await c.quiet()
}
const HOW = {
  // 同一列裡從這一格到隔壁格:列的底色已經是滑過的,看那一格自己的外框
  hovercell: async (c) => {
    const cells = pair(c, 2)
    c.move(cells[0].x + 90, cells[0].y + cells[0].h / 2); await c.quiet()
    for (let i = 0; i < c.times(10, 4); i++) { const r = cells[(i + 1) % 2], at = [Math.round(r.x + 60 + i), Math.round(r.y + r.h / 2)]; await c.tap(r, () => c.move(...at), { type: 'pointermove', at }) }
  },
  // 兩列之間來回,滑鼠在優先級欄、看標題格的底色
  hoverrow: async (c) => {
    const rows = [1, 4].map((n) => [c.g.cells.priority[n], c.g.cells.title[n]])
    for (let i = 0; i < c.times(10, 4); i++) { const [at0, r] = rows[i % 2], at = [Math.round(at0.x + 30 + i), Math.round(at0.y + at0.h / 2)]; await c.tap(inset(r, 3), () => c.move(...at), { type: 'pointermove', at }) }
  },
  edit: async (c) => { for (const n of c.times([1, 3], [3])) await clickEdit(c, n) },
  check: async (c) => {
    for (const n of c.times([1, 3], [3])) for (let i = 0; i < 2; i++) { const at = center(c.g.checks[n]).map((v) => Math.round(v) + i); await c.tap(inset(c.g.checks[n], 1), () => c.click(...at), { last: true, type: 'pointerdown', at }) }
  },
  sort: async (c) => {
    const at = [c.g.head.x + 30, c.g.head.y + c.g.head.h / 2]; c.move(...at)
    if (c.state === 'scrolling') { await c.settle(inset(c.g.head, 2), 300); await sleep(100) } else await sleep(80)
    // 升冪 → 降冪 → 取消。捲動中表身一直在變,看標頭那一格(箭頭)
    for (let i = 0; i < c.times(3, 1); i++) { const to = [at[0] + i, at[1]]; await c.tap(c.state === 'scrolling' ? inset(c.g.head, 2) : c.g.body, () => c.click(...to), { last: c.state !== 'scrolling', type: 'pointerdown', at: to }) }
  },
  menu: async (c) => {
    const { hover, button, panel } = c.g.menu
    for (let i = 0; i < c.times(2, 1); i++) {
      c.move(...hover); await sleep(60); c.move(...button); await sleep(60)
      await c.tap(panel, () => c.click(...button), { last: true, type: 'pointerdown', at: button }); c.key('Escape'); await c.quiet()
    }
  },
  arrow: async (c) => { for (let i = 0; i < c.times(5, 3); i++) await c.tap(c.g.body, () => c.key('ArrowDown'), { type: 'keydown', key: 'ArrowDown' }) },
  pagedown: async (c) => { for (let i = 0; i < c.times(3, 2); i++) await c.tap(c.g.body, () => c.key('PageDown'), { type: 'keydown', key: 'PageDown' }) },
  end: async (c) => { await c.tap(c.g.body, () => c.key('End'), { last: true, type: 'keydown', key: 'End' }) },
  notch: async (c) => { c.move(...c.g.mid); await sleep(60); for (let i = 0; i < c.times(6, 3); i++) await c.tap(c.g.body, () => c.wheel(100)) },
  fling: async (c) => { c.move(...c.g.mid); for (const way of c.times([1, -1], [1])) await c.run(c.g.body, async () => { for (let i = 0; i < 60; i++) { c.wheel(200 * way); await sleep(8) } }) },
  bar: async (c) => {
    // 把手在哪用算的:兩端按鈕各 18,把手最短 17(DataTable/lib/scrollbar-film.tsx 的同一套算法)
    const { bar, all, view } = c.g, track = bar.h - 36, thumb = Math.max(17, track * view / all), x = bar.x + bar.w / 2, y = bar.y + 18 + c.top / (all - view) * (track - thumb) + thumb / 2
    c.move(x, y); await sleep(60); c.mouse('mousePressed', x, y); await sleep(40)
    await c.run(c.g.body, async () => { for (let i = 1; i <= 50; i++) { c.mouse('mouseMoved', x, y + i * 6); await sleep(16) } })
    c.mouse('mouseReleased', x, y + 300); await c.quiet()
  },
}
const FOCUS_FIRST = new Set(['arrow', 'pagedown', 'end'])
/** 排序與勾選會留下狀態,放最後 */
const LAST = ['menu', 'edit', 'check', 'sort']
const SCROLL_TO = 6000 // 30 格 × 200;列高 40 的倍數

/** 一頁、一種時候、幾種操作 → 每種操作一筆 { op, values: { 進頁面 / 畫出來 / 最長停頓 / 收尾 / 卡住: [毫秒…] }, why } */
async function runPage({ page, cdp, browser, build, state, ops, round, cpu, url, g }) {
  const slow = cpu > 1 ? 2 : 1, frames = collectFrames(cdp)
  if (cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu })
  await page.addInitScript(probeInPage)
  await disableStorybookHighlight(page)
  const cast = () => cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 })
  if (state === 'open') {
    await serveDemoImagesLocally(page); await cast()
    page.goto(url, { waitUntil: 'commit', timeout: 60_000 }).catch(() => {})
    const until = Date.now() + 60_000
    while (!frames.some((f) => f.data.length > g.drawn)) { if (Date.now() > until) throw new Error('60 秒內沒有看到表格畫出來'); await sleep(4) }
  } else {
    await openStory(page, url, { waitFor: '[data-row-index]', settleFrames: 10, navigationTimeoutMs: 60_000, timeoutMs: 60_000, notFound: build.server.notFound })
    if (!ops.includes('firststop')) await cast()
  }
  let held = false, stream = null
  const send = (method, params) => { cdp.send(method, params).catch(() => {}) }
  const c = {
    g, state, top: 0, samples: [],
    mouse(type, x, y) { if (type === 'mousePressed') held = true; if (type === 'mouseReleased') held = false; send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' && !held ? 'none' : 'left', buttons: held ? 1 : 0, clickCount: type === 'mouseMoved' ? 0 : 1 }) },
    move: (x, y) => c.mouse('mouseMoved', x, y),
    click(x, y) { c.move(x, y); c.mouse('mousePressed', x, y); c.mouse('mouseReleased', x, y) },
    wheel: (dy) => send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: g.mid[0], y: g.mid[1], deltaX: 0, deltaY: dy }),
    key(key) { const o = { key, code: key, windowsVirtualKeyCode: KEYS[key] }; send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...o }); send('Input.dispatchKeyEvent', { type: 'keyUp', ...o }) },
    /** 靜止時做 many 次;其他時候只做 few 次(再多就不是「剛打開 / 剛停下」了) */
    times: (many, few) => (state === 'idle' ? many : few),
    /** 等畫面停:最後一張畫面已經是 still 毫秒以前(最多等 cap)。捲動中不會停,等固定時間 */
    async quiet(still = 90, cap = 2500) {
      if (state === 'scrolling') return sleep(130 * slow)
      const from = wall(); await sleep(60 * slow)
      while (wall() - from < cap * slow && wall() - (frames.at(-1)?.at ?? 0) < still * slow) await sleep(8)
    },
    /** 請頁面做完手上的事、再畫兩張。只用在已經送出之後,不影響送出那一刻 */
    alive: () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))).catch(() => {}),
    /** 機器忙時「畫面停了」可能只是這一下還沒輪到:等頁面做完,再等一次停 */
    async done(still) { await c.quiet(still); await c.alive(); if (state !== 'scrolling') await c.quiet(60) },
    /** 等到那一塊跟 before 不一樣(最多 SEE_MS);seen = 送出那一刻已經收到幾張 */
    async appear(region, before, seen) {
      for (const from = wall(); wall() - from < SEE_MS * slow; await sleep(8)) for (; seen < frames.length; seen++) if (!before || changed(before, frames[seen], region)) return
    },
    /** 捲動中等那一塊自己停住:至少 least 毫秒,最後一次變是 180 毫秒以前,而且頁面還在動(再畫兩張仍然沒變)。等不到 → false */
    async settle(region, least = 0) {
      const from = wall(); let last = frames.at(-1), seen = frames.length, since = from
      const look = () => { for (; seen < frames.length; last = frames[seen++]) if (last && changed(last, frames[seen], region)) since = wall() }
      while (wall() - from < SEE_MS * slow) {
        await sleep(8); look()
        if (wall() - from < least * slow || wall() - since < 180 * slow) continue
        const before = since
        await c.alive(); await sleep(60); look()
        if (since === before) return true
      }
      return false
    },
    async tap(region, act, { last = false, type, at, key } = {}) {
      await sleep(phase(c.samples.length + round * 3))
      const s = { kind: last ? 'last' : 'first', region, type, at, key, t: wall() }; c.samples.push(s)
      const before = frames.at(-1), seen = frames.length
      act()
      if (state !== 'scrolling') { await c.appear(region, before, seen); await (last ? c.done(180) : state === 'stopped' ? c.done(90) : c.quiet(90)) }
      else if (!SEEN_WHILE_SCROLLING.has(c.op)) { await c.quiet(); await c.alive(); await sleep(90) } // 等這一下被處理掉,下一下才不會跟它併成一次
      else if (last) s.late = !(await c.settle(region))
      else { await c.appear(region, before, seen); await sleep(200 * slow) }
      s.end = wall()
    },
    async run(region, act) { const s = { kind: 'gap', region, t: wall() }, before = frames.at(-1), seen = frames.length; c.samples.push(s); await act(); s.sent = wall(); await c.appear(region, before, seen); await sleep(150); await c.done(200); s.end = wall() },
  }
  const out = []
  const begin = (op) => { c.op = op; c.samples = []; frames.splice(0, Math.max(0, frames.length - 1)); return { build: build.label, state, op, round, values: {}, asked: {}, why: {} } }
  const firstStop = async () => {
    const row = begin('firststop'); c.move(...g.mid); await sleep(300)
    const trace = await startTrace(browser, { categories: ['toplevel', 'devtools.timeline'] })
    for (let i = 0; i < 12; i++) { c.wheel(100); await sleep(30) }
    await page.evaluate(() => console.timeStamp('timing-stop')); await sleep(700 * slow); await page.evaluate(() => console.timeStamp('timing-end'))
    const events = await trace.stop(), tasks = summarizeTrace(events, findMark(events, 'timing-stop'), findMark(events, 'timing-end')).mainTasks
    row.asked.block = 1
    if (tasks.length) row.values.block = [Math.max(...tasks.map((t) => t.dur)) / 1000]; else row.why.block = '追蹤裡沒有主執行緒的工作'
    out.push(row)
  }
  if (ops.includes('firststop')) { await firstStop(); return out }
  const order = [...ops].sort((a, b) => LAST.indexOf(a) - LAST.indexOf(b))
  const fling = async (way = 1) => { for (let i = 0; i < 30; i++) { c.wheel(200 * way); await sleep(8) } }
  // 這一頁的第一次停下會多補一批列(自己一列量),其他操作都量之後的停下
  if (state === 'stopped') { c.move(...g.mid); await sleep(100); await fling(); await sleep(600 * slow) }
  for (const op of order) {
    if (state !== 'open') {
      await page.evaluate(() => { document.activeElement?.blur?.(); document.querySelector('[data-datatable-hscroll]').scrollTop = 0 }); await page.mouse.move(...NEUTRAL); await sleep(250 * slow)
    }
    const row = begin(op)
    if (state === 'open') await sleep([10, 120, 350][round % 3])
    if (FOCUS_FIRST.has(op)) { await focusTable(c); if (state !== 'open') await c.quiet() }
    if (state === 'stopped') { c.move(...g.mid); await sleep(120); await fling(); c.top = SCROLL_TO; await c.quiet(50); await sleep([20, 110, 260][round % 3]) }
    if (state === 'scrolling') {
      c.move(...g.mid); await sleep(120); stream = { on: true }
      stream.done = (async () => { for (let n = 0; stream.on; n++) { c.wheel(n % 200 < 100 ? 60 : -60); await sleep(16) } })(); await sleep(250)
    }
    let error = null
    try { await HOW[op](c) } catch (e) { error = String(e.message).split('\n')[0] }
    if (stream) { stream.on = false; await stream.done; stream = null; await sleep(300 * slow) }
    await sleep(60)
    const inputs = await page.evaluate(() => window.__timingInputs.splice(0)).catch(() => [])
    judgeSamples({ row, samples: c.samples, frames: [...frames].sort((a, b) => a.at - b.at), inputs, state, op })
    if (error) for (const k of ['enter', 'paint', 'gap', 'tail']) row.why[k] ??= error
    out.push(row)
    c.key('Escape'); c.top = 0
  }
  return out
}

/** 捲動中看得出是哪一次輸入造成的只有這兩種:標頭不會跟著捲,選單打開後蓋在上面不動 */
const SEEN_WHILE_SCROLLING = new Set(['sort', 'menu'])
function judgeSamples({ row, samples, frames, inputs, state, op }) {
  const add = (metric, v) => (row.values[metric] ??= []).push(+v.toFixed(1))
  const miss = (metric, why) => { row.why[metric] = why }
  const asked = (...metrics) => { for (const metric of metrics) row.asked[metric] = (row.asked[metric] ?? 0) + 1 }
  let from = 0
  for (const s of samples) {
    // 從哪一刻起的變化才可能是這一下造成的:頁面開始處理它的時刻(沒有頁面處理的滾輪 = 送出的時刻)。剛停下時上一段捲動的收尾還在畫,早於這一刻的都是它的
    let handled = s.t
    asked(...(s.kind === 'gap' ? ['gap', 'tail'] : ['paint']), ...(s.type ? ['enter'] : []))
    if (s.type) {
      const i = inputs.findIndex((e, k) => k >= from && e.type === s.type && e.at > s.t - 1 && (s.key ? e.key === s.key : Math.abs(e.x - s.at[0]) < 1 && Math.abs(e.y - s.at[1]) < 1))
      if (i < 0) { miss('enter', '頁面沒有收到這一下'); miss('paint', '頁面沒有收到這一下'); continue }
      add('enter', inputs[i].wait); handled = Math.max(handled, inputs[i].at); from = i + 1
    }
    if (state === 'scrolling' && !SEEN_WHILE_SCROLLING.has(op)) { miss('paint', '捲動中那一塊本來就一直在變,分不出是哪一次輸入造成的'); continue }
    const before = frames.filter((f) => f.at <= handled).at(-1), after = frames.filter((f) => f.at > handled && f.at <= s.end), metric = s.kind === 'gap' ? 'gap' : 'paint'
    if (!before) { miss(metric, '送出前沒有畫面'); continue }
    if (!after.length || s.late) { miss(metric, NOT_SEEN); if (s.kind === 'gap') miss('tail', NOT_SEEN); continue }
    if (s.kind === 'first') { const hit = after.find((f) => changed(before, f, s.region)); if (hit) add('paint', hit.at - s.t); else miss('paint', NOT_SEEN) }
    if (s.kind === 'last') {
      const end = after.at(-1); let i = after.length - 1
      if (!changed(before, end, s.region)) { miss('paint', NOT_SEEN); continue }
      while (i > 0 && !changed(after[i - 1], end, s.region)) i--
      add('paint', after[i].at - s.t)
    }
    if (s.kind === 'gap') {
      const moved = []; let prev = before
      for (const f of after) { if (changed(prev, f, s.region)) moved.push(f.at); prev = f }
      if (!moved.length) { miss('gap', NOT_SEEN); miss('tail', NOT_SEEN); continue }
      add('gap', Math.max(...moved.map((t, i) => t - (moved[i - 1] ?? s.t))))
      // 最後一次輸入之後就沒再動 = 當場跟上
      add('tail', Math.max(0, moved.at(-1) - s.sent))
    }
  }
}

const urlOf = (build) => `${build.server.origin}/iframe.html?id=${STORY}&viewMode=story`
async function withPage(run) {
  const browser = capBrowserClose(await launchProvisionedChromium(chromium, { headless: true, args: [...SYSTEM_BROWSER_ARGS], ignoreDefaultArgs: ['--hide-scrollbars'] }, {}))
  try { const page = await browser.newPage({ viewport: VIEW }); return await run({ browser, page, cdp: await page.context().newCDPSession(page) }) } finally { await browser.close() }
}

/** 一份建置開一頁靜止的,把座標量好;`drawn` = 表格畫出來的那一張畫面至少多大(剛打開時用來認「看得到表格了」) */
export const prepareBuild = (build) => withPage(async ({ page }) => {
  await page.addInitScript(probeInPage)
  await openStory(page, urlOf(build), { waitFor: '[data-row-index]', settleFrames: 10, navigationTimeoutMs: 60_000, timeoutMs: 60_000, notFound: build.server.notFound })
  const drawn = (await page.screenshot({ type: 'png' })).length * 4 / 3 * 0.6
  const g = await measureGeometry(page)
  if (SCROLL_TO % g.rowHeight) throw new Error(`列高 ${g.rowHeight} 除不盡 ${SCROLL_TO},停下後同一個高度不是一整列`)
  return { ...g, drawn }
})

/** 一份建置、一種時候、幾種操作量一次。剛打開與第一次停下每種操作各開一頁(一頁只有一次),其他共用一頁 */
export const measureOnce = ({ build, state, ops, round, cpu = 1 }) => withPage((p) => runPage({ ...p, build, state, ops, round, cpu, url: urlOf(build), g: build.geometry }))
