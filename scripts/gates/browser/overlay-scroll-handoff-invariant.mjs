#!/usr/bin/env node
/**
 * @implements packages/design-system/src/tokens/elevation/elevation.spec.md#在浮層上捲動 「指標停在浮層上捲動、浮層自己沒得捲時,捲的是錨點所在的捲動區」
 * @gate-contract
 *   保證: 指標(滑鼠滾輪 / 手指)停在錨定浮層上捲動時(elevation.spec.md「在浮層上捲動」):
 *         F  選取後跟著文字走的小浮層:指標停在編輯區不動、一直捲,浮層移到指標底下之後照樣捲得下去(對話框裡);
 *            浮層自己有清單可捲時也一樣:從編輯區開始的那次捲動,浮層不中途搶走;
 *         W  Popover / DropdownMenu / HoverCard / Tooltip → 錨點所在的捲動區跟著捲,對話框內與頁面內部的捲動區各一格;浮層裡再開的浮層(對話框內);
 *            浮層有清單、指標停在底列上 → 同上;
 *         E  浮層自己有清單可捲 → 先捲清單,到底了接著捲錨點所在的捲動區;
 *         B  指標停在小浮層的邊緣:四個圓角裡面(打到定位框)、四邊外側 1px 內(瀏覽器兩套判定不一致的地方)→ 每一點都捲得動;
 *            外層浮層的清單裡再開的浮層也一樣;同一次手勢從底列移到清單的捲軸上 → 只捲原本那一個,不兩邊一起動;
 *         R  浮層關掉 → 文件上非 passive 的滾輪監聽跟著拿掉;
 *         T  手指在浮層上滑 → 同上(Popover 對話框內、DropdownMenu 頁面內);
 *         N  不該捲的不捲:清單還沒到底(停在清單或它的捲軸上,只捲清單)、清單宣告不外流、模態浮層的背景、右鍵選單、手指落在 touch-action: none 的零件、按著 Shift(橫捲)。
 *         沒量:捲動的是整頁(文件本身)時照瀏覽器原本的接續,DS 不管。
 *   紅: 任一格的捲動區位移方向不符 → 指名那一格並 exit 1。修法前 F 停在浮層蓋上指標的那一刻,W / T 全部 0。
 *       `--selftest` 把原始碼弄壞再打包,各自必須讓指定的格紅、其他格照綠:
 *       (a) handoff 不接手(修前)  → F / W / E / T / B 紅   (b) own 不看浮層自己有沒有得捲 → B-nested、N-own、N-own-scrollbar、N-contain 紅
 *       (f) edge 清單到底也不往外接(第一版)→ E 紅   (g) steal 浮層中途搶走捲動(第一版)→ F-own 紅   (h) contain 不理會 overscroll-behavior → N-contain 紅
 *       (i) corner 只聽內容根 → B-corner 紅   (j) ring 邊緣外側交給瀏覽器 → B-ring、B-nested 紅   (k) scrollbar 不認 ScrollArea 的捲軸 → N-own-scrollbar 紅   (l) shift 不看 Shift → N-shift 紅
 *       (m) stacked 不看內層的邊緣 → B-nested 紅   (n) both 不擋 Radix 的捲軸滾輪 → B-hop 紅   (o) leak 關掉不放監聽 → R-release 紅
 *       (c) blocked 不看背景是否被擋 → N-modal 紅   (d) off 不理會 data-scroll-handoff → N-context-menu 紅   (e) touch 不看 touch-action → N-touch-none 紅
 *   綠: 全部格相符。每一格都先確認前提:指標底下真的是那個浮層、捲動區真的捲得動;不成立 = INSTRUMENT-FAIL,不是通過。
 *       沒有 storybook 建置(樣式取它的 preview CSS)= MISSING-BUILD(exit 2)。
 *   量法: 夾具 scripts/test-fixtures/overlay-scroll-handoff/fixture.tsx 每次從原始碼重新打包;真滑鼠滾輪與 CDP 觸控事件,讀 scrollTop。
 *
 *   node scripts/gates/browser/overlay-scroll-handoff-invariant.mjs [--build=<storybook 建置目錄>] [--selftest]
 */
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { INSTRUMENT_FAIL_MARKER, launchBrowserOrSkip, openStory, requireStorybookBuild, StoryRenderInstrumentError } from '../../lib/launch-browser.mjs'
import { FixtureInstrumentError, startStorybookCssFixture } from '../../lib/storybook-css-fixture.mjs'
import { printSelftestLine } from '../../lib/gate-selftest-meta.mjs'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const SELFTEST = process.argv.includes('--selftest')
const buildArg = process.argv.find((a) => a.startsWith('--build='))?.slice('--build='.length)
const STATIC = buildArg ? resolve(buildArg) : join(REPO, 'storybook-static')
const SOURCE = 'scripts/test-fixtures/overlay-scroll-handoff/fixture.tsx'
const LIB = 'lib/overlay-scroll-handoff.ts'
/** 一格滾輪 / 一次手指移動的量(px)與次數 */
// @value-role: fixture — 每次捲多少、捲幾次,是造情境的輸入,不是判準
const STEP_PX = 30
const STEPS = 6
/** 自檢同時跑幾種破法 */
const SELFTEST_LANES = 3

/** moves:捲動區應該動(true)還是不動(false);own:浮層自己的捲動區應該動 */
const CASES = [
  { id: 'F-follow', q: 'dialog:popover', input: 'follow', moves: true, what: '指標停在編輯區一直捲,小浮層移到指標底下之後照樣捲得下去' },
  { id: 'F-own', q: 'dialog:own-scroll', input: 'follow', moves: true, what: '同上,小浮層自己有清單可捲 → 仍捲原本的捲動區,浮層不中途搶走' },
  { id: 'E-wheel', q: 'dialog:own-scroll', own: 'end', moves: true, what: '浮層自己的清單捲到底 → 接著捲錨點所在的捲動區' },
  { id: 'E-touch', q: 'dialog:own-scroll', own: 'end', input: 'touch', moves: true, what: '清單已到底、手指再滑 → 捲錨點所在的捲動區' },
  { id: 'B-corner', q: 'dialog:popover', input: 'points', moves: true, what: '指標停在小浮層的圓角上' },
  { id: 'B-ring', q: 'dialog:popover', input: 'points', moves: true, what: '指標停在小浮層邊緣外側 1px 內' },
  { id: 'B-nested', q: 'page:nested-list', input: 'points', watch: 'own', moves: true, what: '外層浮層的清單裡再開一個浮層、指標停在內層上緣外側 1px 內 → 捲外層的清單' },
  { id: 'B-hop', q: 'page:own-parts', input: 'hop', moves: true, what: '停在底列開始捲、途中移到清單的捲軸上 → 仍捲原本的捲動區,清單不跟著動' },
  { id: 'R-release', q: 'page:popover', input: 'release', moves: true, what: '浮層關掉 → 文件上非 passive 的滾輪監聽一起拿掉' },
  { id: 'W-dialog-popover', q: 'dialog:popover', moves: true, what: '對話框裡、指標停在 Popover 上' },
  { id: 'W-dialog-nested', q: 'dialog:nested', moves: true, what: '對話框裡、指標停在 Popover 裡再開的 Popover 上' },
  { id: 'W-dialog-dropdown', q: 'dialog:dropdown', moves: true, what: '對話框裡、指標停在 DropdownMenu 上' },
  { id: 'W-dialog-hover-card', q: 'dialog:hover-card', moves: true, what: '對話框裡、指標停在 HoverCard 上' },
  { id: 'W-dialog-tooltip', q: 'dialog:tooltip', moves: true, what: '對話框裡、指標停在 Tooltip 上' },
  { id: 'W-page-popover', q: 'page:popover', moves: true, what: '頁面內部的捲動區、指標停在 Popover 上' },
  { id: 'W-page-dropdown', q: 'page:dropdown', moves: true, what: '頁面內部的捲動區、指標停在 DropdownMenu 上' },
  { id: 'W-page-hover-card', q: 'page:hover-card', moves: true, what: '頁面內部的捲動區、指標停在 HoverCard 上' },
  { id: 'W-page-tooltip', q: 'page:tooltip', moves: true, what: '頁面內部的捲動區、指標停在 Tooltip 上' },
  { id: 'W-own-footer', q: 'page:own-parts', at: '#footer', moves: true, what: '浮層裡有清單可捲、指標停在底列上 → 捲錨點所在的捲動區' },
  { id: 'T-dialog-popover', q: 'dialog:popover', input: 'touch', moves: true, what: '對話框裡、手指在 Popover 上滑' },
  { id: 'T-page-dropdown', q: 'page:dropdown', input: 'touch', moves: true, what: '頁面內部的捲動區、手指在 DropdownMenu 上滑' },
  { id: 'N-own', q: 'dialog:own-scroll', moves: false, own: 'start', what: '浮層自己的清單還沒到底 → 只捲清單' },
  { id: 'N-contain', q: 'dialog:own-contain', moves: false, own: 'end', what: '清單宣告 overscroll-behavior: contain → 到底也不帶著背景跑' },
  { id: 'N-own-scrollbar', q: 'page:own-parts', at: '#layer [data-orientation="vertical"]', moves: false, own: 'start', what: '指標停在清單的捲軸上 → 只捲清單' },
  { id: 'N-shift', q: 'dialog:popover', input: 'shift', moves: false, what: '按著 Shift 滾 = 橫捲 → 不直捲背景' },
  { id: 'N-modal', q: 'page:popover-modal', moves: false, what: '模態 Popover → 背景不捲' },
  { id: 'N-context-menu', q: 'page:context-menu', open: 'contextmenu', moves: false, what: '右鍵選單 → 背景不捲' },
  { id: 'N-touch-none', q: 'dialog:touch-none', input: 'touch', at: '#drag', moves: false, what: '手指落在自己管手勢的零件 → 背景不捲' },
]
const POSITIVE = CASES.filter((c) => c.moves).map((c) => c.id)

/** 原始碼突變(lib/storybook-css-fixture.mjs mutate):每一種正好改一處 */
const MUTATIONS = [
  { name: 'handoff', what: '不接手(修前)', from: 'if (known) return', to: 'return', mustFail: POSITIVE.filter((id) => !['B-ring', 'B-nested', 'R-release'].includes(id)) },
  { name: 'own', what: '不看浮層自己有沒有得捲', from: 'if (overflows(el, axis) && (canScroll(el, axis, delta) || containsOverscroll(el, axis))) return true', to: '', mustFail: ['B-nested', 'N-own', 'N-own-scrollbar', 'N-contain'] },
  { name: 'scrollbar', what: '不認 ScrollArea 的捲軸', from: 'const el = scrollerAt(node)', to: 'const el = node', mustFail: ['N-own-scrollbar'] },
  { name: 'shift', what: '不看 Shift', from: 'event.shiftKey && !event.deltaX', to: 'false', mustFail: ['N-shift'] },
  { name: 'edge', what: '清單到底也不往外接', from: '&& (canScroll(el, axis, delta) || containsOverscroll(el, axis))', to: '', mustFail: ['E-wheel', 'E-touch'] },
  { name: 'steal', what: '浮層中途搶走捲動', from: '!startedOutside && ', to: '', mustFail: ['F-own'] },
  { name: 'contain', what: '不理會 overscroll-behavior', from: '|| containsOverscroll(el, axis)))', to: '))', mustFail: ['N-contain'] },
  { name: 'corner', what: '只聽內容根,不含定位框', from: "parent?.hasAttribute('data-radix-popper-content-wrapper') ? parent : root", to: 'root', mustFail: ['B-corner'] },
  { name: 'ring', what: '邊緣外側交給瀏覽器', from: 'if (!near) return', to: 'return', mustFail: ['B-ring', 'B-nested'] },
  { name: 'stacked', what: '指標在外層浮層裡就不看內層的邊緣', from: 'if (open.contains(target) || ', to: 'if (open.contains(target)) return\n      if (', mustFail: ['B-nested'] },
  { name: 'both', what: '接手時不擋 Radix 的捲軸滾輪', from: 'if (onScrollbar(event.target)) event.stopPropagation()', to: '', mustFail: ['B-hop'] },
  { name: 'leak', what: '關掉的浮層不放掉監聽', from: 'if (!opened.boxes.size) opened.stop()', to: '', mustFail: ['R-release'] },
  { name: 'blocked', what: '不看背景是否被擋住', from: "if (el.closest('[inert]') || getComputedStyle(el).pointerEvents === 'none') return null", to: '', mustFail: ['N-modal'] },
  { name: 'off', what: '不理會 data-scroll-handoff="off"', from: "=== 'off'", to: "=== 'never'", mustFail: ['N-context-menu'] },
  { name: 'touch', what: '不看 touch-action', from: "if (getComputedStyle(el).touchAction === 'none' || el.matches('input[type=\"range\"]')) return true", to: '', mustFail: ['N-touch-none'] },
]

function mutatorOf({ name, from, to }) {
  let hits = 0
  const mutate = (file, src) => {
    if (!file.endsWith(LIB)) return src
    hits += src.split(from).length - 1
    return src.replace(from, to)
  }
  mutate.assertApplied = () => { if (hits !== 1) throw new Error(`突變 ${name} 應正好改 1 處,實得 ${hits}`) }
  return mutate
}

requireStorybookBuild(join(STATIC, 'index.json'))
// 一路一個瀏覽器、一個分頁:沙箱參數帶 --single-process,關掉一個分頁整個瀏覽器就結束
const browsers = []
async function openPage() {
  const browser = await launchBrowserOrSkip({}, {})
  browsers.push(browser)
  const page = await browser.newPage({ viewport: { width: 1000, height: 700 }, reducedMotion: 'reduce', hasTouch: true })
  return { page, cdp: await page.context().newCDPSession(page) }
}

const STATE = () => ({
  pane: document.getElementById('pane').scrollTop,
  own: document.getElementById('own')?.scrollTop ?? null,
  scrollable: document.getElementById('pane').scrollHeight > document.getElementById('pane').clientHeight + 1,
})
const HIT = ([x, y]) => !!document.elementFromPoint(x, y)?.closest('#layer')
const centreOf = async (page, selector) => {
  const box = await page.locator(selector).boundingBox()
  return [box.x + box.width / 2, box.y + box.height / 2]
}
/** 連續兩個影格 scrollTop 不變才讀 */
const settle = (page) => page.evaluate(() => new Promise((done) => {
  const read = () => `${document.getElementById('pane').scrollTop}/${document.getElementById('own')?.scrollTop}`
  let last = read(); let still = 0
  const tick = () => { const now = read(); still = now === last ? still + 1 : 0; last = now; if (still >= 3) done(); else requestAnimationFrame(tick) }
  requestAnimationFrame(tick)
}))

async function runCase({ page, cdp }, fx, c) {
  const centre = (selector) => centreOf(page, selector)
  const settled = () => settle(page)
  const fail = (reason) => new StoryRenderInstrumentError({ storyId: `夾具 ${c.id}`, url: c.q, kind: 'precondition', reason, failedRequests: [] })
  await page.mouse.move(2, 2)
  await openStory(page, `${fx.url}?case=${encodeURIComponent(c.q)}`, { waitFor: c.open ? '#anchor' : '#layer', settleFrames: 5, notFound: fx.notFound, label: `夾具 ${c.id}` })
  if (c.open) { await page.locator('#anchor').click({ button: 'right' }); await page.locator('#layer').waitFor() }
  await settled()
  const before = await page.evaluate(STATE)
  if (!before.scrollable) throw fail('捲動區捲不動')

  if (c.input === 'points') {
    // 每一點各自從頭捲一下:少一點不動,使用者停在那一點就永遠捲不動
    const box = await page.locator('#layer').boundingBox()
    const [l, t, rr, b] = [box.x, box.y, box.x + box.width, box.y + box.height]
    const mid = [l + box.width / 2, t + box.height / 2]
    const points = c.id === 'B-corner'
      ? [0.25, 0.75].flatMap((d) => [[l + d, t + d], [rr - d, t + d], [l + d, b - d], [rr - d, b - d]])
      : c.id === 'B-nested' ? [0.1, 0.4, 0.7, 1].map((d) => [mid[0], t - d])
      : [0.1, 0.4, 0.7, 1].flatMap((d) => [[l - d, mid[1]], [rr + d, mid[1]], [mid[0], t - d], [mid[0], b + d]])
    const watch = c.watch ?? 'pane'
    if (c.watch && !(await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('#own'), [mid[0], t - 2]))) throw fail('內層上緣外側不是外層的清單')
    const stuck = []
    for (const [x, y] of points) {
      await page.evaluate(([id, top]) => { document.getElementById(id).scrollTop = top }, [watch, before[watch]])
      await settled()
      await page.mouse.move(x, y)
      await page.mouse.wheel(0, STEP_PX)
      await settled()
      if ((await page.evaluate(STATE))[watch] - before[watch] !== STEP_PX) stuck.push(`(${(x - l).toFixed(1)}, ${(y - t).toFixed(1)})`)
    }
    return { ok: !stuck.length, detail: `${points.length} 點,捲不動或捲錯量的 ${stuck.length} 點${stuck.length ? `:${stuck.join(' ')}` : ''}` }
  }

  if (c.input === 'hop') {
    // 同一次手勢:事件一口氣送完,不受機器快慢影響(兩邊都是程式捲的,合成事件就夠)
    await page.evaluate(([footer, bar, step]) => {
      const send = (selector) => {
        const el = document.querySelector(selector); const box = el.getBoundingClientRect()
        el.dispatchEvent(new WheelEvent('wheel', { deltaY: step, bubbles: true, cancelable: true, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 }))
      }
      for (const selector of [footer, footer, bar, bar, bar, bar]) send(selector)
    }, ['#footer', '#layer [data-orientation="vertical"]', STEP_PX])
    await settled()
    const after = await page.evaluate(STATE)
    return { ok: after.pane - before.pane === STEP_PX * STEPS && after.own === before.own, detail: `捲動區 ${before.pane} → ${after.pane}、清單 ${before.own} → ${after.own}` }
  }

  if (c.input === 'release') {
    // 文件上非 passive 的 wheel 監聽數(CDP 讀真的註冊,不靠程式自己記的)
    const count = async () => {
      const { result } = await cdp.send('Runtime.evaluate', { expression: 'document' })
      return (await cdp.send('DOMDebugger.getEventListeners', { objectId: result.objectId })).listeners.filter((l) => l.type === 'wheel' && !l.passive).length
    }
    const opened = await count()
    if (!opened) throw fail('浮層開著時文件上沒有滾輪監聽 —— 量不到有沒有拿掉')
    await page.evaluate(() => window.unmountFixture())
    const closed = await count()
    return { ok: closed === 0, detail: `文件上非 passive 的滾輪監聽 ${opened} → ${closed}` }
  }

  if (c.input === 'follow') {
    // 指標停在小浮層上緣再往上半格的地方:捲一格浮層就移上來蓋住它,之後的滾輪都落在它身上
    const box = await page.locator('#layer').boundingBox()
    const at = [box.x + box.width / 2, box.y - STEP_PX / 2]
    await page.mouse.move(...at)
    if (await page.evaluate(HIT, at)) throw fail('起點不該在浮層上')
    let covered = 0
    for (let i = 0; i < STEPS; i++) {
      if (await page.evaluate(HIT, at)) covered++
      await page.mouse.wheel(0, STEP_PX)
      await settled()
    }
    if (!covered) throw fail('捲的過程中浮層沒有移到指標底下')
    const after = await page.evaluate(STATE)
    const want = STEP_PX * STEPS
    return { ok: Math.abs(after.pane - before.pane - want) <= 1, detail: `捲動區 ${before.pane} → ${after.pane}(滾了 ${want};${covered} 格落在浮層上)` }
  }

  const at = await centre(c.at ?? '#layer')
  if (!(await page.evaluate(HIT, at))) throw fail('指標底下不是浮層')
  // own: 'end' 先把清單放到底,再捲;'start' 從頭捲,量到的總量短於清單可捲的長度
  if (c.own === 'end') {
    await page.evaluate(() => { const own = document.getElementById('own'); own.scrollTop = own.scrollHeight })
    await settled()
  }
  const own = await page.evaluate(() => { const el = document.getElementById('own'); return el && { top: el.scrollTop, room: el.scrollHeight - el.clientHeight } })
  if (c.own && (own.room < STEP_PX * STEPS * 2 || (c.own === 'end' && own.top < own.room - 1))) throw fail('清單長度或位置不對')
  if (c.input === 'touch') {
    const send = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: y == null ? [] : [{ x: at[0], y }] })
    await send('touchStart', at[1])
    for (let i = 1; i <= STEPS; i++) await send('touchMove', at[1] - i * STEP_PX / 2)
    await send('touchEnd')
  } else {
    await page.mouse.move(...at)
    if (c.input === 'shift') await page.keyboard.down('Shift')
    for (let i = 0; i < STEPS; i++) await page.mouse.wheel(0, STEP_PX)
    if (c.input === 'shift') await page.keyboard.up('Shift')
  }
  await settled()
  const after = await page.evaluate(STATE)
  const moved = after.pane - before.pane
  const problems = []
  if (c.moves ? moved < STEP_PX : moved !== 0) problems.push(c.moves ? '捲動區沒有跟著捲' : '捲動區不該動')
  if (c.own === 'start' && !(after.own > before.own)) problems.push('浮層自己的清單沒有捲')
  return { ok: !problems.length, detail: `${problems.join('、')}${problems.length ? ':' : ''}捲動區 ${before.pane} → ${after.pane}${c.own ? `、清單 ${before.own} → ${after.own}` : ''}` }
}

async function runAll(tab, mutation) {
  const fx = await startStorybookCssFixture(STATIC, { source: SOURCE, label: '浮層捲動夾具', title: '浮層捲動夾具', ...(mutation ? { mutate: mutatorOf(mutation) } : {}) })
  try {
    const rows = []
    for (const c of CASES) rows.push({ ...c, ...(await runCase(tab, fx, c)) })
    return rows
  } finally { await fx.stop() }
}

let exitCode = 0
try {
  if (!SELFTEST) {
    const rows = await runAll(await openPage())
    for (const r of rows) console.log(`${r.ok ? '✓' : '✗'} ${r.id} ${r.what} | ${r.detail}`)
    const bad = rows.filter((r) => !r.ok).length
    console.log(bad ? `\n✗ overlay-scroll-handoff-invariant:${bad} / ${rows.length} 格不符(規格:packages/design-system/src/tokens/elevation/elevation.spec.md「在浮層上捲動」)` : `\n✅ overlay-scroll-handoff-invariant:${rows.length} 格全過`)
    exitCode = bad ? 1 : 0
  } else {
    let broken = 0
    // 每種破法各自一份夾具,分幾路同時跑
    const reds = new Map()
    const queue = [...MUTATIONS]
    await Promise.all(Array.from({ length: SELFTEST_LANES }, async () => {
      const tab = await openPage()
      for (let m = queue.shift(); m; m = queue.shift()) reds.set(m, (await runAll(tab, m)).filter((row) => !row.ok).map((row) => row.id))
    }))
    for (const mutation of MUTATIONS) {
      const red = reds.get(mutation)
      const ok = red.length === mutation.mustFail.length && mutation.mustFail.every((id) => red.includes(id))
      if (!ok) broken++
      console.log(`${ok ? '✓' : '✗'} 破法 ${mutation.name}(${mutation.what}):紅 [${red.join(', ')}]${ok ? '' : `;應紅 [${mutation.mustFail.join(', ')}]`}`)
    }
    if (broken) { console.error(`\n✗ overlay-scroll-handoff-invariant --selftest:${broken} 種破法的紅格不符`); exitCode = 1 }
    else printSelftestLine(`\n✓ overlay-scroll-handoff-invariant --selftest:${MUTATIONS.length} 種破法各自只讓指定的格紅`)
  }
} catch (error) {
  if (error instanceof FixtureInstrumentError) console.error(`✗ ${INSTRUMENT_FAIL_MARKER} ${error.message}(${SOURCE})`)
  else if (error instanceof StoryRenderInstrumentError) console.error(`✗ ${error.message}`)
  else throw error
  exitCode = 1
} finally {
  await Promise.all(browsers.map((browser) => browser.close()))
}
process.exit(exitCode)
