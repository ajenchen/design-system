#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#標頭分組 「**沒有分組的欄,欄名在最下面欄名那一列,上面留空、不畫線**」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#標頭分組 「兩組之間上、下各一段短線,不連成一條」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#標頭分組 「組裡的欄叫「群組名 欄名」(「本季 目標」)」
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#標頭標題換行 「欄拉寬到放得下,標頭自己變矮;左右釘選區一起變。」
 * @gate-contract
 *   保證: 標頭分組與標題換行照 data-table.spec.md「標頭分組」「標頭標題換行」—— G1 長相(欄名同一列、上排留空處沒有線、組間上下兩段短線不相連、橫線內縮)、
 *         G2 釘選切開時三區每一層等高等頂、每段都有標題、G3 拉群組寬照按下時的比例分、G4 拖欄不出組 / 拖整組一起搬 / 沒分組的欄越過整組、
 *         G5 藏欄後標題變窄、整組藏掉回到一行高、G6 換行:第一行對齊、排序箭頭在第一行、拉寬後標頭變矮、G7 讀屏名稱與列序號、G8 橫捲時標題留在左緣
 *   紅: --selftest 每一條各注入一種破法(RIGS),指名的那一條必須紅
 *   綠: 現行兩則範例與「標頭分組各種情況」全部符合
 * 用法: node scripts/gates/browser/data-table-column-group.mjs [--static=<Storybook 建置>] [--selftest]
 */
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { launchBrowser, openStory, requireStorybookBuild, requireFreshStorybookBuild, settleAfterInteraction, StoryRenderInstrumentError } from '../../lib/launch-browser.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { describeCjkFont, probeCjkFont } from '../../lib/cjk-font-probe.mjs'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const SELFTEST = process.argv.includes('--selftest')
const staticArg = process.argv.find((a) => a.startsWith('--static='))?.slice('--static='.length)
const STATIC = resolve(REPO, staticArg ?? 'storybook-static')
const STORY = 'design-system-components-datatable-展示--'
requireStorybookBuild(join(STATIC, 'index.json'))
if (!staticArg) requireFreshStorybookBuild(STATIC, ['packages/design-system/src/components/DataTable/data-table.tsx', 'packages/design-system/src/components/DataTable/data-table-column-group.tsx'])

/** 每一條的破法:注入之後指名的那一條必須紅(CSS 蓋掉要保證的東西,或把標記拿掉) */
const RIGS = {
  G1: { css: '[data-dt-group-line]{left:0!important}' },
  G2: { css: '[aria-hidden].invisible{display:none!important}' },
  G3: { css: '[data-dt-column-group] [role="separator"]{pointer-events:none!important}' },
  G4: { css: '.dtHeaderRowGroup [role="columnheader"]{pointer-events:none!important}' },
  G5: { css: '.dtHeaderRowGroup{min-height:120px}' },
  G6: { css: '.dtHeaderRowGroup [role="columnheader"]{align-items:center!important}' },
  G7: { js: () => document.querySelectorAll('[role="columnheader"][aria-label]').forEach((el) => el.removeAttribute('aria-label')) },
  G8: { css: '[data-dt-column-group]>.sticky{position:static!important}' },
}

const server = await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html' })
const browser = await launchBrowser()
const page = await (await browser.newContext({ viewport: { width: 1280, height: 1000 } })).newPage()

/** 一張表的標頭幾何(相對標頭左上角) */
const read = (scope) => page.evaluate((scope) => {
  const g = document.querySelector(`${scope} .dtHeaderRowGroup`), o = g.getBoundingClientRect()
  const rel = (r) => ({ x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height })
  const line = (el) => { const s = el.querySelector('[role="separator"] > span, [role="presentation"] > span'); return s && getComputedStyle(s).backgroundColor !== 'rgba(0, 0, 0, 0)' ? rel(s.getBoundingClientRect()) : null }
  const textBox = (el) => { const n = document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode(); const r = document.createRange(); r.selectNodeContents(n); return rel(r.getClientRects()[0]) }
  return {
    height: o.height, rowcount: g.closest('[aria-rowcount]').getAttribute('aria-rowcount'),
    firstBodyRow: g.closest('[aria-rowcount]').querySelector('[data-row-index="0"]').getAttribute('aria-rowindex'),
    cells: [...g.querySelectorAll('[role="columnheader"]')].map((c) => ({
      group: c.getAttribute('data-dt-column-group'), col: c.getAttribute('data-column-id'), label: c.getAttribute('aria-label'), span: c.getAttribute('aria-colspan'),
      row: c.closest('[role="row"]').getAttribute('aria-rowindex'), zone: c.closest('[data-datatable-header-panel]').getAttribute('data-datatable-header-panel'),
      ...rel(c.getBoundingClientRect()), text: textBox(c), line: line(c),
      under: c.querySelector('[data-dt-group-line]') && rel(c.querySelector('[data-dt-group-line]').getBoundingClientRect()),
      sort: c.querySelector('[data-sort-indicator]') && rel(c.querySelector('[data-sort-indicator]').getBoundingClientRect()),
    })),
  }
}, scope)
const near = (a, b, tol = 0.51) => Math.abs(a - b) <= tol
const names = (h) => h.cells.filter((c) => !c.group)
const groups = (h) => h.cells.filter((c) => c.group)
const order = (h) => names(h).map((c) => c.col).join(' ')
const settle = () => settleAfterInteraction(page, { frames: 6 })
// 換行、截斷靠中文字寬:第一則範例開好就確認中文是用真的中文字型畫的,不成立 = 儀器失效(BL-276)
let cjkFont = null
async function open(id, waitFor) {
  await openStory(page, `${server.origin}/iframe.html?id=${encodeURIComponent(STORY + id)}&viewMode=story`, { waitFor, settleFrames: 6, notFound: server.notFound })
  if (cjkFont) return
  cjkFont = await probeCjkFont(page, { within: '#storybook-root' })
  if (!cjkFont.ok) throw new StoryRenderInstrumentError({ reason: describeCjkFont(cjkFont) })
}
async function drag(from, to, side) {
  const f = await page.locator(from).boundingBox(), t = await page.locator(to).boundingBox()
  await page.mouse.move(f.x + 30, f.y + 15); await page.mouse.down(); await page.mouse.move(f.x + 42, f.y + 18, { steps: 4 })
  await page.mouse.move(side === 'before' ? t.x + 8 : t.x + t.width - 8, t.y + 15, { steps: 10 }); await settle(); await page.mouse.up(); await settle()
}

/** 每一條回傳問題清單(空 = 過) */
const CHECKS = {
  async G1() {
    await open('column-groups', '[data-dt-column-group]')
    return { scope: 'body', run: async () => {
      const h = await read('body'), out = [], top = groups(h), low = names(h)
      if (!low.every((c) => near(c.y, low[0].y) && near(c.h, low[0].h))) out.push('欄名不在同一列')
      if (!top.every((c) => c.y + c.h <= low[0].y + 1)) out.push('群組標題沒有在欄名上面')
      if (!top.every((c) => near(c.under.x, c.x + 12) && near(c.under.w, c.w - 24) && near(c.under.h, 1))) out.push('標題底下的橫線沒有左右各內縮一個格子內距')
      if (!top[0].line || !(top[0].line.y + top[0].line.h < low.at(-1).y)) out.push('兩組之間上排沒有短線,或跟下排連成一條')
      if (top.at(-1).line) out.push('最後一組右邊多一條短線')
      if (h.height !== 80) out.push(`標頭高 ${h.height},應該是兩行 80`)
      return out
    } }
  },
  async G2() {
    await open('column-group-states', '[data-case="pinned"] [data-dt-column-group]')
    return { run: async () => {
      const h = await read('[data-case="pinned"]'), out = []
      const same = (list, what) => { if (!list.every((c) => near(c.y, list[0].y) && near(c.h, list[0].h))) out.push(`${what}在三區不一樣高:${list.map((c) => `${c.zone} ${c.y}/${c.h}`).join(' ')}`) }
      same(groups(h), '群組標題'); same(names(h), '欄名')
      const split = groups(h).map((c) => `${c.zone}:${c.group}`).join(' ')
      if (split !== 'left:thisQuarter center:thisQuarter center:lastQuarter right:lastQuarter') out.push(`釘選切開後的標題不對:${split}`)
      return out
    } }
  },
  async G3() {
    await open('column-group-states', '[data-case="plain"] [data-dt-column-group]')
    return { run: async () => {
      const b = await page.locator('[data-case="plain"] [data-dt-column-group="thisQuarter"] [role="separator"]').boundingBox()
      await page.mouse.move(b.x + b.width / 2, b.y + 15); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2 + 105, b.y + 15, { steps: 9 }); await page.mouse.up(); await settle()
      const w = names(await read('[data-case="plain"]')).slice(2, 5).map((c) => Math.round(c.w)).join(' ')
      return w === '150 175 200' ? [] : [`120:140:160 拉 +105 應該是 150 175 200,得到 ${w}`]
    } }
  },
  async G4() {
    await open('column-group-states', '[data-case="plain"] [data-dt-column-group]')
    const P = '[data-case="plain"] .dtHeaderRowGroup '
    return { run: async () => {
      const out = [], expect = async (want, what) => { const got = order(await read('[data-case="plain"]')); if (got !== want) out.push(`${what}:得到 ${got}`) }
      await drag(P + '[data-column-id="target"]', P + '[data-column-id="actual"]', 'after')
      await expect('customer owner actual target rate lastTarget lastActual lastRate', '組內換位')
      await drag(P + '[data-column-id="rate"]', P + '[data-column-id="lastTarget"]', 'after')
      await expect('customer owner actual target rate lastTarget lastActual lastRate', '拖到別組應該不動')
      await drag(P + '[data-dt-column-group="thisQuarter"]', P + '[data-column-id="owner"]', 'before')
      await expect('customer actual target rate owner lastTarget lastActual lastRate', '拖整組')
      await drag(P + '[data-column-id="customer"]', P + '[data-column-id="actual"]', 'after')
      await expect('customer actual target rate owner lastTarget lastActual lastRate', '指標還在整組的左半,不換')
      await drag(P + '[data-column-id="customer"]', P + '[data-column-id="rate"]', 'after')
      await expect('actual target rate customer owner lastTarget lastActual lastRate', '沒分組的欄越過整組')
      return out
    } }
  },
  async G5() {
    await open('column-group-states', '[data-case="nested"] [data-dt-column-group]')
    const N = '[data-case="nested"]'
    return { run: async () => {
      const out = [], before = await read(N)
      if (before.height !== 120) out.push(`三層標頭高 ${before.height}`)
      await page.getByRole('button', { name: '隱藏上季' }).click(); await settle()
      const some = groups(await read(N)).map((c) => `${c.group}:${c.span}`).join(' ')
      if (some !== 'year:2 thisQuarter:2') out.push(`藏掉上季之後的標題:${some}`)
      await page.getByRole('button', { name: '隱藏全年' }).click(); await settle()
      const none = await read(N)
      if (none.height !== 40 || groups(none).length) out.push(`一組都不剩,標頭高 ${none.height}、還有 ${groups(none).length} 個標題`)
      return out
    } }
  },
  async G6() {
    await open('header-wrap', '[data-dt-column-group]')
    return { run: async () => {
      const out = [], h = await read('body'), low = names(h)
      if (h.height !== 101) out.push(`換成兩行時標頭高 ${h.height},應該是 101`)
      if (!low.every((c) => near(c.text.y, low[0].text.y))) out.push(`欄名第一行沒有對齊:${low.map((c) => c.text.y).join(' ')}`)
      const sorted = low.find((c) => c.sort)
      if (!near(sorted.sort.y + sorted.sort.h / 2, sorted.text.y + sorted.text.h / 2, 1)) out.push('排序箭頭不在第一行')
      if (!low.slice(0, -1).every((c) => c.line && near(c.line.h, low[0].h - 17))) out.push('短線沒有跟著格子變長')
      const first = low[0].text.y
      await page.locator('.dtHeaderRowGroup [data-column-id="rate"] [role="separator"]').focus()
      for (let i = 0; i < 8; i++) await page.keyboard.press('ArrowRight')
      await settle()
      const wide = await read('body')
      if (wide.height !== 80) out.push(`拉寬到放得下之後標頭高 ${wide.height},應該是 80`)
      if (!near(names(wide)[0].text.y, first)) out.push('標頭變矮時字跟著跳')
      return out
    } }
  },
  async G7() {
    await open('column-group-states', '[data-case="plain"] [data-dt-column-group]')
    return { run: async () => {
      const h = await read('[data-case="plain"]'), out = []
      const labels = h.cells.filter((c) => c.group || c.col === 'target' || c.col === 'lastTarget').map((c) => c.label).join('、')
      if (labels !== '本季、上季、本季 目標、上季 目標') out.push(`讀屏名稱:${labels}`)
      if (groups(h).some((c) => c.row !== '1' || c.span !== '3') || names(h).some((c) => c.row !== '2') || h.firstBodyRow !== '3' || h.rowcount !== '7') out.push('列序號或跨欄數不對')
      return out
    } }
  },
  async G8() {
    await open('column-group-states', '[data-case="pinned"] [data-dt-column-group]')
    return { run: async () => {
      await page.evaluate(() => { document.querySelector('[data-case="pinned"] [data-datatable-hscroll]').scrollLeft = 460 }); await settle()
      const h = await read('[data-case="pinned"]'), g = groups(h).find((c) => c.zone === 'center' && c.group === 'lastQuarter'), left = h.cells.filter((c) => c.zone === 'left').reduce((m, c) => Math.max(m, c.x + c.w), 0)
      return g.x < left - 5 && near(g.text.x, left + 12, 1) ? [] : [`標題沒有留在左緣:格 ${g.x}、字 ${g.text.x}、左緣 ${left}`]
    } }
  },
}

let bad = 0, instrument = false
try {
  for (const [id, prepare] of Object.entries(CHECKS)) {
    const { run } = await prepare()
    if (SELFTEST) { const rig = RIGS[id]; if (rig.css) await page.addStyleTag({ content: rig.css }); else await page.evaluate(rig.js); await settle() }
    const problems = await run()
    const ok = SELFTEST ? problems.length > 0 : problems.length === 0
    if (!ok) bad++
    console.log(`${ok ? '✓' : '✗'} ${id}${SELFTEST ? (ok ? ` 弄壞後變紅:${problems[0]}` : ' 弄壞了還是綠') : problems.length ? `:${problems.join(';')}` : ''}`)
  }
} catch (error) {
  if (!(error instanceof StoryRenderInstrumentError)) throw error
  console.error(`INSTRUMENT-FAIL ${error.message}`); instrument = true
} finally {
  await browser.close(); await server.stop()
}
process.exit(instrument ? 2 : bad ? 1 : 0)
