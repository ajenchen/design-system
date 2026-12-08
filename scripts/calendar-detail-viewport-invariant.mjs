#!/usr/bin/env node
// @implements packages/design-system/src/components/Popover/popover.spec.md#定位 「**左右兩側都放不下**」 sha:50429175a6b7
// @implements packages/design-system/src/components/Calendar/calendar.spec.md#事件詳情浮層 「左右兩側都放不下」 sha:b11a27014813
/**
 * @gate-contract
 *   保證: Calendar 事件詳情浮層(`PopoverContent side="right" align="start"`)在各種視窗大小都整塊留在視窗內、開在有空間的那一側
 *         (popover.spec.md「左右兩側都放不下」;calendar.spec.md「事件詳情浮層」位置;BL-351)。
 *         月 / 週 / 日三個檢視(展示「共用行事曆(只能看)」「團隊行事曆:週檢視」「團隊行事曆:日檢視」)× 視窗 390×844、768×1024、1024×600、
 *         1280×600、1366×768、1440×700,每格點開最靠近四角與中間(正中、右緣中間)的事件,外加 user 點名的那一筆
 *         (週檢視「v2.0 發布週」整週長條,user 2026-12-08「點擊 v2.0發佈週,結果popover就溢出畫面了」)。每一筆量:
 *         V  詳情四邊都在視窗內、離邊 ≥ 8(Viewport 邊距 canonical,popover.spec.md:34)。
 *         P  開在哪一側照規格的順序,由本檔用量到的錨點(被點的那一段)、詳情寬、詳情自然高(內文全部攤開的高)與視窗現算:
 *            右側放得下 → 右側、隔 8;否則左側放得下 → 左側、隔 8;否則下方放得下 → 下方、隔 8;否則上方放得下 → 上方、隔 8;
 *            四側都放不下 → 空間最大的那一側(貼著那一側、被推回視窗內,V 量離邊)。「放得下」= 那一側從錨點(加間隔 8)到視窗邊(扣 8)的距離 ≥ 詳情那一軸的長度。
 *         S  詳情比可用高還高時內文會捲(內文區 scrollHeight > clientHeight 且 overflow-y 是 auto / scroll);上面六種視窗都放得下整個詳情,
 *            另加一個矮視窗 1280×420(協調者 2026-12-08 實測「420 高時內文會捲」)讓這一列一定量得到 —— 一筆都沒量到 = 儀器失效。
 *         N  user 點名的那一筆(「v2.0 發布週」)每個視窗都有量到,而且只要有一側放得下就不蓋在長條上(詳情與長條的矩形不相交)。
 *         期望值由本檔照規格算,間隔 / 邊距 8 照規格回寫的數字逐字寫(popover.spec.md「觸發距離 canonical」「Viewport 邊距 canonical」),
 *         詳情寬讀畫面上量到的寬,不寫死(寬是 calendar-geometry.ts CALENDAR_EVENT_DETAIL_WIDTH_PX,改寬不必改本閘)。
 *   紅: 任一筆 V / P / S / N 不符 → 逐筆點名(檢視、視窗、事件標題、量到的矩形)exit 1。
 *       兩面對照(2026-12-08,BL-351):修前(pkg/b162 8586b337 的 Storybook)本閘點名日檢視「v2.0 發布週」各尺寸、週檢視 1440×700「v2.0 發布週」、
 *       月檢視 768×1024 / 390×844 等溢出的那幾筆(V 紅、P 紅);修後全綠。
 *   綠: 每一格都開得到 story、每一筆都開得到詳情且量到。story 開不起來 / 詳情等不到 / 某一格挑不到任何事件 = 儀器失效(INSTRUMENT-FAIL,exit 1),不得讀成通過。
 *   開 story 走 lib/launch-browser.mjs openStory(等 Storybook 回報渲染完成與格陣出現);點開後等詳情出現、再等版面靜止(settleAfterInteraction),不睡固定時間。
 *
 * 用法:
 *   node scripts/calendar-detail-viewport-invariant.mjs                              判定(storybook-static;要先 npm run build-storybook)
 *   node scripts/calendar-detail-viewport-invariant.mjs --origin=http://localhost:6006   量一個已在跑的 Storybook(例:修前那一版的建置,兩面對照用)
 *   node scripts/calendar-detail-viewport-invariant.mjs --static=<目錄>                 量另一份 Storybook 建置(例:修前那一版建到別的目錄;不檢查新舊)
 *   node scripts/calendar-detail-viewport-invariant.mjs --json=<檔>                  另把每一筆量到的值寫成 JSON(修前修後逐筆比對用)
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { startA11yStaticServer } from './lib/a11y-static-server.mjs'
import { INSTRUMENT_FAIL_MARKER, launchBrowserOrSkip, openStory, requireFreshStorybookBuild, settleAfterInteraction, StoryRenderInstrumentError } from './lib/launch-browser.mjs'

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? null
const ORIGIN = arg('origin')
const STATIC = arg('static')
const JSON_OUT = arg('json')

// popover.spec.md「觸發距離 canonical」sideOffset = 8、「Viewport 邊距 canonical」collisionPadding = 8(逐字照規格,不 import overlay-geometry.ts)
const SPEC = { gap: 8, edge: 8 }
const TOL = 1
const VIEWPORTS = [[390, 844], [768, 1024], [1024, 600], [1280, 600], [1366, 768], [1440, 700]]
// S 列專用:上面六種視窗都放得下整個詳情(內文不必捲),另加一個矮視窗讓詳情比可用高還高(協調者 2026-12-08 實測 420 高時內文會捲)
const SCROLL_VIEWPORTS = [[1280, 420]]
const VIEWS = [
  { view: 'month', story: 'design-system-components-calendar-展示--shared-view-only-events' },
  { view: 'week', story: 'design-system-components-calendar-展示--team-week-view' },
  { view: 'day', story: 'design-system-components-calendar-展示--team-day-view' },
]
// user 點名(2026-12-08):團隊行事曆週檢視「v2.0 發布週」
const NAMED = { view: 'week', title: 'v2.0 發布週' }
const DETAIL = '[data-calendar-event-detail]'

const CAL = 'packages/design-system/src/components/Calendar'
let server = null
let origin = ORIGIN
if (!origin) {
  const root = STATIC ? path.resolve(STATIC) : path.join(REPO, 'storybook-static')
  if (!STATIC) requireFreshStorybookBuild(root, [
    'packages/design-system/src/components/Popover/popover.tsx',
    'packages/design-system/src/tokens/elevation/overlay-geometry.ts',
    `${CAL}/calendar-event-detail.tsx`, `${CAL}/calendar-geometry.ts`, `${CAL}/calendar.tsx`, `${CAL}/calendar.stories.tsx`, `${CAL}/_calendar-demo.tsx`,
  ])
  server = await startA11yStaticServer({ rootDirectory: root })
  origin = server.origin
}

const browser = await launchBrowserOrSkip({}, { cleanup: () => server?.stop?.(), hint: 'calendar-detail-viewport-invariant 要 Chromium' })
const page = await browser.newPage({ deviceScaleFactor: 1 })

const results = []
const fails = []
const instrumentFails = []
const check = (cell, ok, detail) => { results.push({ cell, ok, detail }); if (!ok) fails.push({ cell, detail }) }
const px = (n) => (Math.round(n * 10) / 10).toString()
const rectText = (r) => `[左 ${px(r.left)} 上 ${px(r.top)} 右 ${px(r.right)} 下 ${px(r.bottom)}]`

/** 頁面裡:列出看得見的事件方塊(格陣裡可點的那一段;排除「+N」) */
function listTiles() {
  const vw = document.documentElement.clientWidth
  const vh = document.documentElement.clientHeight
  return [...document.querySelectorAll('[role="grid"] [role="button"]')].map((el, i) => {
    const r = el.getBoundingClientRect()
    return { i, left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height, title: (el.textContent ?? '').trim() }
  }).filter((t) => t.width > 4 && t.height > 4 && t.top >= 0 && t.bottom <= vh && t.left >= 0 && t.right <= vw && !/^\+\d/.test(t.title))
}

/** 頁面裡:量開著的詳情(外殼矩形、自然高、內文捲不捲、Radix 擺到哪一側) */
function measureDetail(selector) {
  const nodes = [...document.querySelectorAll(selector)].filter((n) => n.getAttribute('data-state') === 'open')
  const d = nodes.at(-1)
  if (!d) return null
  const r = d.getBoundingClientRect()
  const body = d.querySelector('[data-popover-body]')
  const hidden = body ? Math.max(0, body.scrollHeight - body.clientHeight) : 0
  const oy = body ? getComputedStyle(body).overflowY : ''
  return {
    left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: d.offsetWidth, height: d.offsetHeight,
    natural: d.offsetHeight + hidden, hidden, bodyScrolls: !!body && hidden > 0 && /(auto|scroll)/.test(oy),
    side: d.getAttribute('data-side'), vw: document.documentElement.clientWidth, vh: document.documentElement.clientHeight,
  }
}

/** 規格的擺法(本檔自己算):回期望的一側與「放得下」與否 */
function expectedPlacement(tile, d) {
  const space = {
    right: d.vw - SPEC.edge - (tile.right + SPEC.gap),
    left: tile.left - SPEC.gap - SPEC.edge,
    bottom: d.vh - SPEC.edge - (tile.bottom + SPEC.gap),
    top: tile.top - SPEC.gap - SPEC.edge,
  }
  const need = { right: d.width, left: d.width, bottom: d.natural, top: d.natural }
  for (const s of ['right', 'left', 'bottom', 'top']) if (space[s] >= need[s]) return { side: s, fits: true, space }
  const best = ['right', 'left', 'bottom', 'top'].reduce((a, s) => (space[s] > space[a] ? s : a), 'right')
  return { side: best, fits: false, space }
}

/** 期望的一側與量到的位置是否一致(放得下:隔 8 貼著錨點那一側;推回:在那一側、V 另量離邊) */
function placementOk(exp, tile, d) {
  if (d.side !== exp.side) return false
  if (!exp.fits) return true
  if (exp.side === 'right') return Math.abs(d.left - tile.right - SPEC.gap) <= TOL
  if (exp.side === 'left') return Math.abs(tile.left - d.right - SPEC.gap) <= TOL
  if (exp.side === 'bottom') return Math.abs(d.top - tile.bottom - SPEC.gap) <= TOL
  return Math.abs(tile.top - d.bottom - SPEC.gap) <= TOL
}

const intersects = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5
const records = []
let namedSeen = 0

try {
  for (const [vw, vh] of [...VIEWPORTS, ...SCROLL_VIEWPORTS]) {
    for (const { view, story } of VIEWS) {
      const tag = `${view}@${vw}x${vh}`
      await page.setViewportSize({ width: vw, height: vh })
      const url = `${origin}/iframe.html?id=${encodeURIComponent(story)}&viewMode=story`
      try {
        await openStory(page, url, { waitFor: '[role="grid"] [role="button"]', settleFrames: 5, label: tag })
      } catch (e) {
        if (e instanceof StoryRenderInstrumentError) { instrumentFails.push({ cell: tag, detail: e.message }); continue }
        throw e
      }
      const tiles = await page.evaluate(listTiles)
      if (!tiles.length) { instrumentFails.push({ cell: tag, detail: '挑不到任何看得見的事件方塊' }); continue }
      const pick = new Map()
      for (const [cx, cy] of [[0, 0], [vw, 0], [0, vh], [vw, vh], [vw / 2, vh / 2], [vw, vh / 2]]) {
        const t = tiles.reduce((a, c) => (Math.hypot(c.left - cx, (c.top + c.bottom) / 2 - cy) < Math.hypot(a.left - cx, (a.top + a.bottom) / 2 - cy) ? c : a))
        pick.set(t.i, t)
      }
      if (view === NAMED.view && VIEWPORTS.some(([w, h]) => w === vw && h === vh)) {
        const named = tiles.find((t) => t.title.includes(NAMED.title))
        if (!named) instrumentFails.push({ cell: `N-${tag}`, detail: `找不到「${NAMED.title}」` })
        else pick.set(named.i, { ...named, named: true })
      }
      for (const t of pick.values()) {
        const cell = `${tag} 「${t.title.slice(0, 16)}」`
        // 點在那一段裡面(左緣往內 10 或正中,取小;同協調者 2026-12-08 實測的點法)
        await page.mouse.click(t.left + Math.min(10, t.width / 2), (t.top + t.bottom) / 2)
        try {
          await page.waitForFunction((sel) => [...document.querySelectorAll(sel)].some((n) => n.getAttribute('data-state') === 'open'), DETAIL, { timeout: 10_000 })
        } catch {
          instrumentFails.push({ cell, detail: '點了等不到詳情打開' })
          await page.keyboard.press('Escape')
          continue
        }
        const settled = await settleAfterInteraction(page, { frames: 10 })
        if (settled && settled.ok === false) { instrumentFails.push({ cell, detail: '詳情打開後版面等不到靜止' }); continue }
        const d = await page.evaluate(measureDetail, DETAIL)
        if (!d) { instrumentFails.push({ cell, detail: '量不到開著的詳情' }); continue }
        const exp = expectedPlacement(t, d)
        records.push({ view, vw, vh, title: t.title, tile: t, detail: d, expected: exp })
        const inside = d.left >= SPEC.edge - 0.5 && d.top >= SPEC.edge - 0.5 && d.right <= d.vw - SPEC.edge + 0.5 && d.bottom <= d.vh - SPEC.edge + 0.5
        check(`V ${cell}`, inside, `詳情 ${rectText(d)} 視窗 ${d.vw}×${d.vh}(四邊離邊要 ≥ ${SPEC.edge})`)
        check(`P ${cell}`, placementOk(exp, t, d),
          `期望 ${exp.side}${exp.fits ? '(放得下,隔 8)' : '(四側都放不下,空間最大的一側、推回)'} 實際 ${d.side};錨點 ${rectText(t)} 詳情 ${rectText(d)} 寬 ${d.width} 自然高 ${d.natural};各側空間 ${JSON.stringify(Object.fromEntries(Object.entries(exp.space).map(([k, v]) => [k, Math.round(v)])))}`)
        if (d.hidden > 0) check(`S ${cell}`, d.bodyScrolls, `內文藏了 ${px(d.hidden)}px,內文區要能捲(overflow-y auto / scroll)`)
        if (t.named) {
          namedSeen++
          check(`N ${cell}`, inside && (!exp.fits || !intersects(d, t)), `user 點名那一筆:${exp.fits ? `有一側放得下(${exp.side}),詳情不得蓋在長條上` : '四側都放不下,至少要在視窗內'};長條 ${rectText(t)} 詳情 ${rectText(d)}`)
        }
        for (let i = 0; i < 3; i++) {
          if (!(await page.evaluate((sel) => [...document.querySelectorAll(sel)].some((n) => n.getAttribute('data-state') === 'open'), DETAIL))) break
          await page.keyboard.press('Escape')
          await settleAfterInteraction(page, { frames: 3 })
        }
      }
    }
  }
  if (!results.some((r) => r.cell.startsWith('S '))) instrumentFails.push({ cell: 'S', detail: '沒有任何一筆詳情比可用高還高(S 列一筆都沒量到,矮視窗的情境沒成立)' })
  if (namedSeen !== VIEWPORTS.length) instrumentFails.push({ cell: 'N', detail: `「${NAMED.title}」只量到 ${namedSeen} / ${VIEWPORTS.length} 個視窗` })
} finally {
  await browser.close()
  await server?.stop?.()
}

if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify(records, null, 1))
const ok = results.filter((r) => r.ok).length
console.log(`calendar-detail-viewport-invariant:${results.length} 列,${ok} 綠、${fails.length} 紅;${records.length} 筆詳情(${VIEWPORTS.length + SCROLL_VIEWPORTS.length} 視窗 × ${VIEWS.length} 檢視)`)
for (const f of fails) console.log(`  ✗ ${f.cell} —— ${f.detail}`)
if (instrumentFails.length) {
  console.log(`${INSTRUMENT_FAIL_MARKER} ${instrumentFails.length} 格沒量到:`)
  for (const f of instrumentFails) console.log(`  ! ${f.cell} —— ${f.detail}`)
  process.exit(1)
}
process.exit(fails.length ? 1 : 0)
