#!/usr/bin/env node
// @implements packages/design-system/src/tokens/elevation/elevation.spec.md#擺放 「**3. 左右兩側都放不下**」
// @implements packages/design-system/src/components/Calendar/calendar.spec.md#事件詳情浮層 「左右兩側都放不下」
// @implements packages/design-system/src/components/Calendar/calendar.spec.md#事件詳情浮層 「最寬的字由瀏覽器量」
// @font-independent: L 列比的是同一頁、同一套字型量出來的兩個寬:編輯框裡的字要多寬、框給它多寬;標籤欄上限也由元件當場用同一套字型量,換字型兩邊一起變,不依賴中文字寬(BL-276;判準見 scripts/lib/cjk-font-probe.mjs 檔頭)
/**
 * @gate-contract
 *   保證: Calendar 事件詳情浮層(`PopoverContent side="right" align="start"`)在各種視窗大小都整塊留在視窗內、開在有空間的那一側
 *         (elevation.spec.md「擺放」第 3 條左右兩側都放不下;calendar.spec.md「事件詳情浮層」位置;BL-351)。
 *         月 / 週 / 日三個檢視(展示「共用行事曆(只能看)」「團隊行事曆:切換日、週、月、議程」「團隊行事曆:日檢視」)× 視窗 390×844、768×1024、1024×600、
 *         1280×600、1366×768、1440×700,每格點開最靠近四角與中間(正中、右緣中間)的事件,外加 user 點名的那一筆
 *         (週檢視「v2.0 發布週」整週長條,user 2026-12-08「點擊 v2.0發佈週,結果popover就溢出畫面了」)。每一筆量:
 *         V  詳情四邊都在視窗內、離邊 ≥ 8(Viewport 邊距 canonical,popover.spec.md:34)。
 *         P  開在哪一側照規格的順序,由本檔用量到的錨點(被點的那一段)、詳情寬、詳情自然高(內文全部攤開的高)與視窗現算:
 *            右側放得下 → 右側、隔 8;否則左側放得下 → 左側、隔 8;否則下方放得下 → 下方、隔 8;否則上方放得下 → 上方、隔 8;
 *            四側都放不下 → 空間最大的那一側(貼著那一側、被推回視窗內,V 量離邊)。「放得下」= 那一側從錨點(加間隔 8)到視窗邊(扣 8)的距離 ≥ 詳情那一軸的長度。
 *         S  詳情比可用高還高時內文會捲(內文區 scrollHeight > clientHeight 且 overflow-y 是 auto / scroll);上面六種視窗都放得下整個詳情,
 *            另加一個矮視窗 1280×340(詳情最高 355,2026-12-29 量;原本的 420 高已放得下)讓這一列一定量得到 —— 一筆都沒量到 = 儀器失效。
 *         N  user 點名的那一筆(「v2.0 發布週」)每個視窗都有量到,而且只要有一側放得下就不蓋在長條上(詳情與長條的矩形不相交)。
 *         L  (只在 `--selftest` 的範例頁量)標籤長到頂住上限時,「開始」編輯中的日期加時間仍不被切:韓文 = 語言預設 12 小時制、
 *            加拿大法文 = 語言預設 24 小時制,兩種時制裡字最寬的語言(BL-1056;寫死一個字寬時這兩種會被切)。
 *         期望值由本檔照規格算,間隔 / 邊距 8 照規格回寫的數字逐字寫(間隔 = elevation.spec.md「浮層間距（sideOffset）」;邊距 = popover.spec.md「Viewport 邊距 canonical」),
 *         詳情寬讀畫面上量到的寬,不寫死(寬 = 344,calendar-geometry.ts CALENDAR_EVENT_DETAIL_WIDTH_PX【DT-WIDTH-344(定)】;之前是 360;判定模式改寬不必改本閘;
 *         `--selftest` 的情境列是照詳情的寬與自然高校準的,改寬 / 改高後由基準那一趟的前提核對報儀器失效、要重校 SELFTEST_ROWS)。
 *   紅: 任一筆 V / P / S / N 不符 → 逐筆點名(檢視、視窗、事件標題、量到的矩形)exit 1。
 *       兩面對照(2026-12-08,BL-351):修前 = 實作 commit 50386b58 把 `useSideFallback` 的 `enabled` 暫改 `false` 建出的 Storybook
 *       (交給 Radix 的 side / align / sideOffset 與 pkg/b162 8586b337 逐值相同);本閘點名日檢視「v2.0 發布週」各尺寸、週檢視 1440×700「v2.0 發布週」、
 *       月檢視 768×1024 / 390×844 等溢出的那幾筆(196 列 79 紅:V 37、P 36、N 6);修後 196 / 196 綠。
 *       `--selftest`(對照組,不需要 storybook):把 DS 原始碼連同一頁行事曆範例打包進空白頁(scripts/lib/ds-source-harness.mjs),
 *       判定用同一組 V / P / S / N 函式;在原始碼上各造一個根因突變(MUTANTS:拿掉整條改擺 = 修前、左右放不下直接推回首選側(蓋住長條)、
 *       推回不留 8、上下側不留間隔、下方放不下就不試上方、首選側放得下也改擺、內文區不捲、標籤欄上限用寫死的字寬),每個突變必須**剛好**紅它負責的那幾列,
 *       契約列每一條都要被某個突變弄紅過;現行原始碼必須全綠。
 *   綠: 每一格都開得到 story、每一筆都開得到詳情且量到。story 開不起來 / 詳情等不到 / 某一格挑不到任何事件 = 儀器失效(INSTRUMENT-FAIL,exit 1),不得讀成通過。
 *   開 story 走 lib/launch-browser.mjs openStory(等 Storybook 回報渲染完成與格陣出現);點開後等詳情出現、再等版面靜止(settleAfterInteraction),不睡固定時間。
 *
 * 用法:
 *   node scripts/gates/browser/calendar-detail-viewport-invariant.mjs                              判定(storybook-static;要先 npm run build-storybook)
 *   node scripts/gates/browser/calendar-detail-viewport-invariant.mjs --selftest                   對照組(DS 原始碼打包進空白頁;不需要 storybook,只需要 Chromium)
 *   node scripts/gates/browser/calendar-detail-viewport-invariant.mjs --origin=http://localhost:6006   量一個已在跑的 Storybook(例:修前那一版的建置,兩面對照用)
 *   node scripts/gates/browser/calendar-detail-viewport-invariant.mjs --static=<目錄>                 量另一份 Storybook 建置(例:修前那一版建到別的目錄;不檢查新舊)
 *   node scripts/gates/browser/calendar-detail-viewport-invariant.mjs --json=<檔>                  另把每一筆量到的值寫成 JSON(修前修後逐筆比對用)
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { INSTRUMENT_FAIL_MARKER, launchBrowserOrSkip, openStory, requireFreshStorybookBuild, settleAfterInteraction, StoryRenderInstrumentError } from '../../lib/launch-browser.mjs'
import { PageException, freshPage, pageExceptionControl, productLine, watchPage } from '../../lib/page-exceptions.mjs'
import { InstrumentError, REPO_ROOT, WAIT_CAP_MS, bundleDsHarness, compileDsCss, mountHarness, mutantFor, replaceOnce } from '../../lib/ds-source-harness.mjs'

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? null
const SELFTEST = process.argv.includes('--selftest')
const ORIGIN = arg('origin')
const STATIC = arg('static')
const JSON_OUT = arg('json')

// elevation.spec.md「浮層間距（sideOffset）」sideOffset = 8、popover.spec.md「Viewport 邊距 canonical」collisionPadding = 8(逐字照規格,不 import overlay-geometry.ts)
const SPEC = { gap: 8, edge: 8 }
const TOL = 1
const VIEWPORTS = [[390, 844], [768, 1024], [1024, 600], [1280, 600], [1366, 768], [1440, 700]]
// S 列專用:上面六種視窗都放得下整個詳情(內文不必捲),另加一個矮視窗讓詳情比可用高還高(詳情最高 355,2026-12-29 量)
const SCROLL_VIEWPORTS = [[1280, 340]]
const VIEWS = [
  { view: 'month', story: 'design-system-components-calendar-展示--shared-view-only-events' },
  { view: 'week', story: 'design-system-components-calendar-展示--team-week-view' },
  { view: 'day', story: 'design-system-components-calendar-展示--team-day-view' },
]
// user 點名(2026-12-08):團隊行事曆週檢視「v2.0 發布週」
const NAMED = { view: 'week', title: 'v2.0 發布週' }
const DETAIL = '[data-calendar-event-detail]'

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

/** 一筆詳情的 V / P / S / N 判定(判定模式與 selftest 共用同一份) */
function judge(tile, d, named) {
  const exp = expectedPlacement(tile, d)
  const inside = d.left >= SPEC.edge - 0.5 && d.top >= SPEC.edge - 0.5 && d.right <= d.vw - SPEC.edge + 0.5 && d.bottom <= d.vh - SPEC.edge + 0.5
  const out = [
    { kind: 'V', ok: inside, detail: `詳情 ${rectText(d)} 視窗 ${d.vw}×${d.vh}(四邊離邊要 ≥ ${SPEC.edge})` },
    { kind: 'P', ok: placementOk(exp, tile, d),
      detail: `期望 ${exp.side}${exp.fits ? '(放得下,隔 8)' : '(四側都放不下,空間最大的一側、推回)'} 實際 ${d.side};錨點 ${rectText(tile)} 詳情 ${rectText(d)} 寬 ${d.width} 自然高 ${d.natural};各側空間 ${JSON.stringify(Object.fromEntries(Object.entries(exp.space).map(([k, v]) => [k, Math.round(v)])))}` },
  ]
  if (d.hidden > 0) out.push({ kind: 'S', ok: d.bodyScrolls, detail: `內文藏了 ${px(d.hidden)}px,內文區要能捲(overflow-y auto / scroll)` })
  if (named) out.push({ kind: 'N', ok: inside && (!exp.fits || !intersects(d, tile)), detail: `user 點名那一筆:${exp.fits ? `有一側放得下(${exp.side}),詳情不得蓋在長條上` : '四側都放不下,至少要在視窗內'};長條 ${rectText(tile)} 詳情 ${rectText(d)}` })
  return { exp, checks: out }
}

const detailOpen = (sel) => [...document.querySelectorAll(sel)].some((n) => n.getAttribute('data-state') === 'open')

/** 點開一段事件、等詳情出現與版面靜止、量;回 { d } 或 { why }(儀器失效) */
async function openAndMeasure(page, tile) {
  // 點在那一段裡面(左緣往內 10 或正中,取小;同協調者 2026-12-08 實測的點法)
  await page.mouse.click(tile.left + Math.min(10, tile.width / 2), (tile.top + tile.bottom) / 2)
  try {
    await page.waitForFunction(detailOpen, DETAIL, { timeout: WAIT_CAP_MS })
  } catch {
    await page.keyboard.press('Escape')
    return { why: '點了等不到詳情打開' }
  }
  const settled = await settleAfterInteraction(page, { frames: 10 })
  if (settled && settled.ok === false) return { why: '詳情打開後版面等不到靜止' }
  const d = await page.evaluate(measureDetail, DETAIL)
  return d ? { d } : { why: '量不到開著的詳情' }
}

/** L:詳情開著,把「開始」點進編輯,量日期欄的字(要多寬 / 有多寬)與標籤欄有沒有頂到上限;回 { need, have, text, wrapped } 或 { why } */
async function measureStartEditing(page) {
  await page.locator(`${DETAIL} [data-calendar-detail-field="start"] button`).first().click()
  const settled = await settleAfterInteraction(page, { frames: 10 })
  if (settled && settled.ok === false) return { why: '「開始」進編輯後版面等不到靜止' }
  const got = await page.evaluate((sel) => {
    const detail = [...document.querySelectorAll(sel)].at(-1)
    const box = detail?.querySelector('[data-calendar-detail-field="start"] [aria-haspopup="dialog"]')
    const text = box && [box, ...box.querySelectorAll('*')].find((el) => getComputedStyle(el).textOverflow === 'ellipsis')
    if (!text) return null
    const lines = [...detail.querySelectorAll('[data-field-slot="label"]')].map((el) => el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight))
    return { need: text.scrollWidth, have: text.clientWidth, text: text.textContent, wrapped: Math.max(...lines) > 1.5 }
  }, DETAIL)
  if (!got) return { why: '「開始」編輯中找不到日期欄的字' }
  return got.wrapped ? got : { why: '沒有一個標籤換行 —— 標籤欄沒有頂到上限,量不到「不被切」' }
}

async function closeDetail(page) {
  for (let i = 0; i < 3; i++) {
    if (!(await page.evaluate(detailOpen, DETAIL))) return
    await page.keyboard.press('Escape')
    await settleAfterInteraction(page, { frames: 3 })
  }
}

// ── 對照組(--selftest):DS 原始碼打包進空白頁,同一組判定,每個根因突變必須剛好紅它負責的那幾列 ──────────────
//
// 場景是本檔自己的一頁行事曆範例(_calendar-demo.tsx 的 CalendarDemo + 內建詳情;事件與「團隊行事曆」同名同長相),
// 列 = 一筆「檢視 × 視窗 × 事件」,各自只認它負責的判定(kinds)。
// 每列的前提(premise:哪一側放得下;fits false = 四側都放不下、空間最大的是哪一側)是照詳情的寬與自然高校準的 —— 對照組基準那一趟逐列實量核對,
// 不成立、或離翻轉不到 PREMISE_MARGIN = 情境沒造出來,儀器失效(不讀成通過)。
// 校準紀錄:2026-12-08 BL-351 照當時的詳情 寬 432 × 自然高 480;2026-12-09 BL-353 把詳情改成 Popover 預設寬 288、開始 / 結束拆兩列(自然高 549)後
// R2(日檢視 1440×700:上方空間 511 < 549,變成四側都放不下)與 R4(月檢視 1024×600:右側空間 ≥ 288,變成右側放得下)的前提不再成立,
// 「下方放不下改試上方」「上下側隔 8」「推回右側離邊 8」三個根因突變沒有一列會紅 —— R2 改捲到 05:00(scrollTime)放進 1440×900、
// R4 改成週一起的週檢視(weekStartsOn: 1,整週長條在左五欄、右邊剩週六日兩欄)放進 1024×360,前提重新成立。
// 2026-12-09 DT-WIDTH-360 把詳情寬改成 360 後,對照組基準那一趟逐列核對前提:R0–R4 都成立、沒有離翻轉不到 PREMISE_MARGIN 的列,
// 7 個根因突變各自照舊紅了該紅的列 —— SELFTEST_ROWS 不用重校。
// 2026-12-24 欄位改成標籤在左後,詳情自然高變成 374:1280×420 放得下整個詳情、內文不必捲 —— R3 改 900×340(寬也縮,不然左側的空間 246 會大過下方的 210,就量不到「推到下方」)。
// 2026-12-29 詳情的版面間距改回標準後,自然高變成 334:R3 再改 800×320,內文照樣要捲,左側的空間仍小過下方。
// @value-role: fixture — 對照組情境的前提要離翻轉多遠才算造出來(只決定情境算不算數,V / P / S / N 判定不讀它;改它不會放寬判定)
const PREMISE_MARGIN = 8
const SELFTEST_ROWS = [
  { id: 'R0', view: 'month', vw: 1440, vh: 1000, title: '設計審查', kinds: ['P'], premise: { side: 'right', fits: true }, what: '右側放得下(下方也放得下)→ 右側、隔 8(改前就這樣)' },
  { id: 'R1', view: 'week', vw: 1440, vh: 700, title: 'v2.0 發布週', kinds: ['V', 'P', 'N'], named: true, premise: { side: 'bottom', fits: true }, what: 'user 點名的整週長條:左右放不下 → 下方' },
  { id: 'R2', view: 'day', vw: 1440, vh: 900, props: { scrollTime: '05:00' }, title: 'Q3 規劃工作坊', kinds: ['V', 'P'], premise: { side: 'top', fits: true }, what: '整欄寬的時段方塊(捲到 05:00、方塊落在下半):左右、下方放不下 → 上方' },
  { id: 'R3', view: 'week', vw: 800, vh: 320, title: 'v2.0 發布週', kinds: ['V', 'P', 'S'], premise: { side: 'bottom', fits: false }, what: '矮視窗:四側都放不下 → 空間最大的下方、推回;內文捲' },
  { id: 'R4', view: 'week', vw: 1024, vh: 360, props: { weekStartsOn: 1 }, title: 'v2.0 發布週', kinds: ['V'], premise: { side: 'right', fits: false }, what: '週一起的週檢視、極矮視窗:整週長條四側都放不下 → 空間最大的右側(週六日兩欄)、推回離邊 8' },
]

/** 對照組那一列的前提有沒有成立(回問題描述;null = 成立) */
function premiseProblem(row, exp, d) {
  const need = { right: d.width, left: d.width, bottom: d.natural, top: d.natural }
  const name = (p) => `${p.side}${p.fits ? ' 放得下' : '(四側都放不下、空間最大)'}`
  const where = `詳情寬 ${d.width} 自然高 ${d.natural};各側空間 ${JSON.stringify(Object.fromEntries(Object.entries(exp.space).map(([k, v]) => [k, Math.round(v)])))}`
  if (exp.side !== row.premise.side || exp.fits !== row.premise.fits) {
    return `前提沒成立:要 ${name(row.premise)},量到 ${name(exp)}(${where})—— 詳情的寬或自然高變了,這一列要重校`
  }
  const thin = Object.keys(need).filter((s) => Math.abs(exp.space[s] - need[s]) < PREMISE_MARGIN)
  if (thin.length) return `前提離翻轉不到 ${PREMISE_MARGIN}px:${thin.map((s) => `${s} 空間 ${Math.round(exp.space[s])} 對 ${need[s]}`).join('、')}(${where})`
  if (!exp.fits) {
    const [first, second] = Object.values(exp.space).sort((a, b) => b - a)
    if (first - second < PREMISE_MARGIN) return `前提離翻轉不到 ${PREMISE_MARGIN}px:空間最大的兩側只差 ${Math.round(first - second)}(${where})`
  }
  return null
}
// L 列:月檢視、一般視窗;一個內建標籤換成很長的字,標籤欄才會頂到上限(上限由元件照當下語言最寬的那一串算)
const LONG_LABEL = { labels: { detailDescription: 'Recording and transcription notes' } }
const LANGUAGE_ROWS = [
  { id: 'R5', locale: 'ko-KR', what: '韓文(12 小時制)' },
  { id: 'R6', locale: 'fr-CA', what: '加拿大法文(24 小時制)' },
].map((row) => ({ ...row, view: 'month', vw: 1440, vh: 900, title: '結帳頁上線', kinds: ['L'], props: { locale: row.locale, ...LONG_LABEL } }))
const GEOMETRY = 'tokens/elevation/overlay-geometry.ts'
const MUTANTS = [
  {
    id: 'no-side-fallback',
    what: '拿掉整條改擺(sideFallbackPlacement 永遠回 null)= 修前:只剩 Radix 的翻對側',
    file: GEOMETRY,
    expectRed: ['V:R1', 'P:R1', 'N:R1', 'V:R2', 'P:R2', 'V:R3', 'P:R3', 'V:R4'],
    apply: (src) => replaceOnce(src, /if \(!horizontal\(side\)\) return null/, 'return null'),
  },
  {
    id: 'push-preferred-side',
    what: '左右都放不下就把首選側推回視窗內(BL-351 原建議的寫法:會蓋住被點的那一段,不試上下)',
    file: GEOMETRY,
    expectRed: ['P:R1', 'N:R1', 'P:R2', 'P:R3'],
    apply: (src) => replaceOnce(src, /(\n\s*)const align = anchorAlign\(anchor, container \?\? \{ left: 0, top: 0, \.\.\.viewport \}\)/, (m, nl) => `${nl}return { side, align: preferredAlign, sideOffset: Math.floor(side === 'right' ? viewport.width - padding - Math.min(size.width, viewport.width - padding * 2) - anchor.left - anchor.width : anchor.left - Math.min(size.width, viewport.width - padding * 2) - padding) }${m}`),
  },
  {
    id: 'push-no-padding',
    what: '四側都放不下時推回貼死視窗邊(不留 collisionPadding)',
    file: GEOMETRY,
    expectRed: ['V:R4'],
    apply: (src) => replaceOnce(src, /Math\.floor\(space\[best\] \+ sideOffset - length\)/, "Math.floor(space[best] + sideOffset - length + (best === 'right' ? padding : 0))"),
  },
  {
    id: 'vertical-no-gap',
    what: '改開下方 / 上方時不留觸發距離(sideOffset 給 0)',
    file: GEOMETRY,
    expectRed: ['P:R1', 'P:R2'],
    apply: (src) => replaceOnce(src, /if \(fits\(s\)\) return \{ side: s, align, sideOffset \}/, 'if (fits(s)) return { side: s, align, sideOffset: 0 }'),
  },
  {
    id: 'bottom-only',
    what: '下方放不下就直接推回(不試上方)',
    file: GEOMETRY,
    expectRed: ['P:R2'],
    apply: (src) => replaceOnce(replaceOnce(src, /for \(const s of \['bottom', 'top'\] as const\)/, "for (const s of ['bottom'] as const)"), /\[side, opposite, 'bottom', 'top'\]/, "[side, opposite, 'bottom']"),
  },
  {
    id: 'fallback-when-fits',
    what: '首選側放得下也改擺(拿掉「首選側或對側放得下 → 照 Radix」那一行)',
    file: GEOMETRY,
    expectRed: ['P:R0'],
    apply: (src) => replaceOnce(src, /\n\s*if \(fits\(side\) \|\| fits\(opposite\)\) return null/, ''),
  },
  {
    id: 'body-no-scroll',
    what: '浮層內文區不捲(SurfaceBody 拿掉 overflow-y-auto)',
    file: 'patterns/overlay-surface/overlay-surface.tsx',
    expectRed: ['S:R3'],
    // 捲動層同一串 class 後面可以接別的(BL-510 起接 isolate),突變只拿掉 overflow-y-auto、其餘照留
    apply: (src) => replaceOnce(src, /'flex-1 min-h-0 overflow-y-auto((?: [^' ]+)*)',/, "'flex-1 min-h-0$1',"),
  },
  {
    id: 'detail-text-width-fixed',
    what: '標籤欄上限用寫死的字寬(繁中 24 小時制那一串的 126),不量當下語言',
    file: 'components/Calendar/calendar-geometry.ts',
    expectRed: ['L:R5', 'L:R6'],
    apply: (src) => replaceOnce(src, /Math\.ceil\(dateTimeTextPx\)/, '126'),
  },
]

const HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { CalendarDemo } from '@/design-system/components/Calendar/_calendar-demo'

// 2026-07-13(一)起那一週;「v2.0 發布週」週一到週五的全天長條(user 點名的那一筆)、週三下午兩個半小時的工作坊(日檢視整欄寬)
const D = (d, t) => '2026-07-' + String(d).padStart(2, '0') + (t ? 'T' + t : '')
const EVENTS = [
  { id: 'w1', title: 'v2.0 發布週', start: D(13), end: D(18), color: 'blue', allDay: true, categoryId: 'meeting' },
  { id: 'w2', title: '設計審查', start: D(14, '09:30'), end: D(14, '10:30'), color: 'blue', categoryId: 'meeting', description: '結帳頁改版第二輪:確認信用卡分期的金額顯示與錯誤訊息。' },
  { id: 'w3', title: 'Q3 規劃工作坊', start: D(15, '14:00'), end: D(15, '16:30'), color: 'green', categoryId: 'review', location: '台北辦公室 3F 大會議室' },
  { id: 'w4', title: '每日站會', start: D(16, '09:30'), end: D(16, '10:00'), color: 'blue', categoryId: 'meeting', location: 'Slack 語音頻道' },
  // 兩位數的日與時:日期加時間最長的樣子(L 列)
  { id: 'w5', title: '結帳頁上線', start: D(22, '10:00'), end: D(22, '10:30'), color: 'green', categoryId: 'review' },
]
const CATEGORIES = [{ id: 'meeting', label: '會議', color: 'blue' }, { id: 'review', label: '檢討', color: 'green' }]
function Scene() {
  const [s, setS] = React.useState(null)
  window.__scene = setS
  if (!s) return <p id="idle">待命</p>
  return (
    <div data-layout-body="fill" className="h-screen px-[var(--layout-space-loose)] bg-canvas">
      <CalendarDemo key={s.key} defaultReferenceDate={new Date(2026, 6, 15)} today={new Date(2026, 6, 15, 10, 20)} events={EVENTS} locale="zh-TW"
        categories={CATEGORIES} views={['day', 'week', 'month']} defaultView={s.view} {...s.props} />
    </div>
  )
}
createRoot(document.getElementById('root')).render(<TooltipProvider><main id="ready"><Scene /></main></TooltipProvider>)
`

async function runSelftest() {
  const STYLE = await compileDsCss({ root: REPO_ROOT, extraSources: [HARNESS] })
  const browser = await launchBrowserOrSkip({}, { hint: 'calendar-detail-viewport-invariant --selftest 不需要 storybook 建置,只需要 Chromium' })
  const shared = await browser.newPage({ deviceScaleFactor: 1 })
  let key = 0

  async function runVariant(label, mutate, page = shared, steps = null) {
    const code = await bundleDsHarness({ root: REPO_ROOT, harness: HARNESS, harnessName: 'calendar-detail-viewport-harness.tsx', mutate })
    mutate?.assertApplied?.()
    const { pageErrors, dispose } = await mountHarness(page, code, '#ready'), watch = watchPage(page, pageErrors)
    return watch.judge(steps ? () => steps(page) : async () => {
      await page.addStyleTag({ content: STYLE })
      const checks = []
      for (const row of [...SELFTEST_ROWS, ...LANGUAGE_ROWS]) {
        await page.setViewportSize({ width: row.vw, height: row.vh })
        await page.evaluate(() => window.__scene(null))
        await page.waitForSelector('#idle', { state: 'attached', timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${row.id}:場景清不掉`) })
        await page.evaluate((s) => window.__scene(s), { view: row.view, props: row.props ?? {}, key: key++ })
        await page.waitForSelector('[role="grid"] [role="button"]', { timeout: WAIT_CAP_MS }).catch(() => { throw new InstrumentError(`${row.id}:行事曆沒有畫出來`) })
        const quiet = await settleAfterInteraction(page, { frames: 5 })
        if (quiet && quiet.ok === false) throw new InstrumentError(`${row.id}:行事曆畫出來後版面等不到靜止`)
        const tile = (await page.evaluate(listTiles)).find((t) => t.title.includes(row.title))
        if (!tile) throw new InstrumentError(`${row.id}:${row.view}@${row.vw}x${row.vh} 找不到看得見的「${row.title}」`)
        const got = await openAndMeasure(page, tile)
        if (got.why) throw new InstrumentError(`${row.id}:${got.why}`)
        if (row.locale) {
          const m = await measureStartEditing(page)
          if (m.why) throw new InstrumentError(`${row.id}:${m.why}`)
          checks.push({ id: `L:${row.id}`, pass: m.need <= m.have, title: `${row.what}:「開始」編輯中的日期加時間不被切`, detail: `「${m.text}」要 ${m.need}、只有 ${m.have}` })
          continue // 下一列先把整個場景卸掉
        }
        const { exp, checks: judged } = judge(tile, got.d, row.named)
        // 前提只在基準那一趟核對(情境與現行原始碼的詳情大小決定前提;突變改的是擺法,不改錨點與詳情大小)
        const premise = mutate ? null : premiseProblem(row, exp, got.d)
        if (premise) throw new InstrumentError(`${row.id}:${row.view}@${row.vw}x${row.vh}「${row.title}」${premise}`)
        for (const kind of row.kinds) {
          const c = judged.find((x) => x.kind === kind)
          if (!c) throw new InstrumentError(`${row.id}:這一列要量 ${kind},但量不到(${kind === 'S' ? '內文沒有藏起來的部分 —— 矮視窗的情境沒成立' : '判定沒產出'})`)
          checks.push({ id: `${kind}:${row.id}`, pass: c.ok, title: `${row.view}@${row.vw}x${row.vh}「${row.title}」${row.what}`, detail: c.detail })
        }
        await closeDetail(page)
      }
      return { label, checks }
    }).finally(() => { watch.dispose(); dispose() })
  }

  const report = ({ label, checks }) => {
    console.log(`\n── ${label} ──`)
    for (const c of checks) {
      console.log(`  ${c.pass ? '✓' : '✗'} ${c.id.padEnd(5)} ${c.title}`)
      if (!c.pass) console.log(`      ${c.detail}`)
    }
  }
  const redIds = (checks) => checks.filter((c) => !c.pass).map((c) => c.id).sort()

  try {
    // 標籤刻意不用 ci-workflow-scope.test.mjs 認的「selftest 基準」標記字樣:那個字樣代表「基準 = 判定模式同一趟」(CI 只准跑 --selftest);
    // 本閘的基準是原始碼打包的範例頁,判定模式量的是 storybook-static,兩趟都要跑
    const baseline = await runVariant('對照組基準 = 現行原始碼打包的範例頁(必須全綠;與判定模式量的 storybook 不是同一趟)', null)
    report(baseline)
    // 頁面丟例外判產品紅、當掉與等不到判沒量到:走這支自己的那一趟驗
    const problems = await pageExceptionControl({ open: freshPage(() => launchBrowserOrSkip({}, { hint: 'calendar-detail-viewport-invariant --selftest 不需要 storybook 建置,只需要 Chromium' })), go: (p, steps) => runVariant('對照', null, p, steps) })
    if (redIds(baseline.checks).length) problems.push(`現行原始碼本身就紅(${redIds(baseline.checks).join(' / ')}),突變的紅燈無法歸因`)
    const covered = new Set()
    for (const m of MUTANTS) {
      const result = await runVariant(`突變 ${m.id}:${m.what}`, mutantFor(REPO_ROOT, m.file, m.apply))
      report(result)
      const red = redIds(result.checks)
      const want = [...m.expectRed].sort()
      if (!red.length) problems.push(`${m.id}:一條都沒紅 —— 量具看不到這個根因`)
      else if (JSON.stringify(red) !== JSON.stringify(want)) problems.push(`${m.id}:紅的是 [${red.join(', ')}],應剛好是 [${want.join(', ')}]`)
      for (const id of red) covered.add(id)
    }
    const uncovered = baseline.checks.map((c) => c.id).filter((id) => !covered.has(id))
    if (uncovered.length) problems.push(`契約列 ${uncovered.join(' / ')} 沒有任何突變能讓它紅 —— 它的綠燈是零證據`)
    if (problems.length) {
      console.log('\n✗ selftest:量具不可信 ——')
      for (const p of problems) console.log(`  - ${p}`)
      process.exitCode = 1
    } else {
      console.log(`\n✓ selftest:${MUTANTS.length} 個根因突變各自剛好紅了該紅的列(契約 ${baseline.checks.length} 條全被覆蓋)—— 量具會紅`)
    }
  } catch (error) {
    if (error instanceof PageException) {
      console.error(productLine(error))
      process.exitCode = 1
    } else if (error instanceof InstrumentError) {
      console.error(`\n✗ ${INSTRUMENT_FAIL_MARKER}:${error.message} —— 不是產品裁決,但這一趟不能算通過`)
      process.exitCode = 1
    } else throw error
  } finally {
    await browser.close()
  }
}

async function runStorybook() {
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
        // 手機寬時這一則只有行事曆那一塊橫向捲(BL-1071):點名的長條先捲進來再挑;本來就整條看得見的視窗不會動
        if (view === NAMED.view) {
          await page.evaluate((title) => [...document.querySelectorAll('[role="grid"] [role="button"]')].find((e) => e.textContent.includes(title))?.scrollIntoView({ block: 'nearest', inline: 'center' }), NAMED.title)
          await settleAfterInteraction(page, { frames: 5 })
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
          const got = await openAndMeasure(page, t)
          if (got.why) { instrumentFails.push({ cell, detail: got.why }); continue }
          const { exp, checks } = judge(t, got.d, t.named)
          records.push({ view, vw, vh, title: t.title, tile: t, detail: got.d, expected: exp })
          for (const c of checks) {
            results.push({ cell: `${c.kind} ${cell}`, ok: c.ok })
            if (!c.ok) fails.push({ cell: `${c.kind} ${cell}`, detail: c.detail })
          }
          if (t.named) namedSeen++
          await closeDetail(page)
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
}

if (SELFTEST) await runSelftest()
else await runStorybook()
