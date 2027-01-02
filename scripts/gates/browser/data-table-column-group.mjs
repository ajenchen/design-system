#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/DataTable/data-table-header.spec.md#標頭分組 「**沒有分組的欄,欄名在最下面欄名那一列,上面留空**」
 * @implements packages/design-system/src/components/DataTable/data-table-header.spec.md#標頭分組 「**每一組的左右都是上、下各一段短線**」
 * @implements packages/design-system/src/components/DataTable/data-table-header.spec.md#標頭分組 「組裡的欄叫「群組名 欄名」(「本季 目標」)」
 * @implements packages/design-system/src/components/DataTable/data-table-header.spec.md#標頭標題換行 「欄拉寬到放得下,標頭自己變矮;左右釘選區一起變。」
 * @implements packages/design-system/src/components/DataTable/data-table-header.spec.md#標頭標題換行 「標頭變高時,每一欄的排序區都跟著長到底,欄名下面那一截也按得到」
 * @implements packages/design-system/src/components/DataTable/data-table-header.spec.md#欄位顯示面板照組列 「整組一起搬,組裡調過的先後不變」
 * @implements packages/design-system/src/components/DataTable/data-table-header.spec.md#欄位顯示面板照組列 「有欄隱藏時按下 = 先整組顯示」
 * @implements packages/design-system/src/components/DataTable/data-table-header.spec.md#欄位顯示面板照組列 「只在自己那一組裡換位置,拖不出去」
 * @implements packages/design-system/src/components/DataTable/data-table-header.spec.md#欄位顯示面板照組列 「組裡有鎖定欄時整組不能拖(畫鎖頭),沒鎖的欄照樣在組裡換位」
 * @implements packages/design-system/src/components/SortableList/sortable-list.spec.md#結構 「底下還有清單的列(`nested`,例:欄位顯示面板的組名)也維持正文色」
 * @implements packages/design-system/src/components/SortableList/sortable-list.spec.md#結構 「整列跟著移、大小不變;經過比它高或矮的列(例:底下有清單的組名)也不拉長或壓扁」
 * @gate-contract
 *   保證: 標頭分組與標題換行照 data-table-header.spec.md「標頭分組」「標頭標題換行」—— G1 長相(欄名同一列、每一組左右都有上下兩段短線而且不相連、兩邊都留空就不畫、橫線內縮)、
 *         G2 釘選切開時三區每一層等高等頂、每段都有標題、G3 拉群組寬照按下時的比例分、上面留空那段線拉的是底下那一欄而且不多一顆把手、G4 拖欄不出組 / 拖整組一起搬 / 沒分組的欄越過整組、
 *         G5 藏欄後標題變窄、整組藏掉回到一行高、G6 換行:第一行對齊、排序箭頭在第一行、拉寬後標頭變矮、G7 讀屏名稱與列序號、G8 橫捲時標題留在左緣、
 *         G9 沿著標題那一列水平拖也落得到沒分組的欄旁邊、G10 滑過換行的欄名時標頭不變高、⌄ 按得到而且不蓋住排序箭頭、
 *         G11 鍵盤搬整組與拉群組寬(連按之後比例不跑掉)、G12 只畫看得到的列時,捲到中間標頭還在、跟底下的欄對齊、列序號接得上、
 *         G13 「欄位顯示」面板照組列:眼睛先補齊再整組收、組內換位拖不出去、整組搬時組裡的先後不變、搜尋帶著組名、讀屏念「組名 欄名」、把手與眼睛鈕的名字接欄名、拖曳中列高不變、G14 組裡有鎖定欄:整組不能拖、組名維持正文色、組名的眼睛不動鎖定欄、沒鎖的欄照樣換位、「恢復預設」不把鎖定欄搬出自己那一組、
 *         G15 標頭因為一欄換行而變高時,別欄的欄名下面那一截也按得到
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
  // 標題格與它裡面的排序區都要置中:排序區跟標頭一樣高,只弄標題格,字還是在第一行
  G6: { css: '.dtHeaderRowGroup [role="columnheader"],.dtHeaderRowGroup [role="columnheader"]>[role="button"]{align-items:center!important}' },
  G7: { js: () => document.querySelectorAll('[role="columnheader"][aria-label]').forEach((el) => el.removeAttribute('aria-label')) },
  G8: { css: '[data-dt-column-group]>.sticky{position:static!important}' },
  G9: { css: '[data-dt-column-group]{pointer-events:none!important}' },
  G10: { css: '[data-column-id="rate"]:hover [data-col-menu]{width:auto!important;margin:0!important}' },
  G11: { js: () => window.addEventListener('keydown', (e) => e.stopImmediatePropagation(), true) },
  G12: { css: '[data-case="virtual"] [data-dt-column-group]{margin-left:3px}' },
  G13: { css: '[data-case="panel"] [role="group"]{pointer-events:none!important}' },
  G14: { css: '[data-case="panel-locked"] [role="group"]{pointer-events:none!important}' },
  G15: { css: '.dtHeaderRowGroup [role="columnheader"]>[role="button"]{align-self:flex-start!important}' },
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
/** 上面留空的格(aria-hidden):右邊有沒有短線、線的位置(同 read,相對於整個標頭) */
const blanks = (scope) => page.evaluate((scope) => {
  const g = document.querySelector(scope).querySelector('.dtHeaderRowGroup'), o = g.getBoundingClientRect()
  return [...g.querySelectorAll('[role="row"][aria-rowindex="1"] > [aria-hidden]:not(.invisible)')].map((c) => {
    const s = c.querySelector(':scope > span > span'), r = s?.getBoundingClientRect()
    return { line: s && getComputedStyle(s).backgroundColor !== 'rgba(0, 0, 0, 0)' ? { x: r.x - o.x, y: r.y - o.y, h: r.height } : null, tab: c.querySelectorAll('[tabindex],[role]').length }
  })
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
/** 從 `from` 拖到 `to` 的前半或後半;`along` = 全程留在起點那一列(只有左右位置變) */
async function drag(from, to, side, along = false) {
  const f = await page.locator(from).boundingBox(), t = await page.locator(to).boundingBox()
  await page.mouse.move(f.x + 30, f.y + 15); await page.mouse.down(); await page.mouse.move(f.x + 42, f.y + 18, { steps: 4 })
  await page.mouse.move(side === 'before' ? t.x + 8 : t.x + t.width - 8, (along ? f.y : t.y) + 15, { steps: 10 }); await settle(); await page.mouse.up(); await settle()
}

/** 每一條回傳問題清單(空 = 過) */
/** 「欄位顯示」面板:每一列、眼睛開或關、拖一列到另一列之後的欄順序 */
const panel = async (name) => {
  await open('column-group-states', '[data-case="panel"] [data-sortable-list-handle]')
  if (name === 'panel-locked') { await page.getByRole('button', { name: '鎖定客戶與本季目標' }).click(); await page.waitForSelector('[data-case="panel-locked"]'); await settle() }
  const P = page.locator(`[data-case="${name}"]`), row = (label, i = 0) => P.locator('[role="presentation"]', { hasText: new RegExp(`^${label}$`) }).nth(i)
  const eyes = () => P.locator('[role="presentation"] button:not([data-sortable-list-handle])').evaluateAll((els) => els.map((el) => (el.querySelector('.lucide-eye-off') ? '×' : '○')).join(''))
  const squashed = [] // 拖曳中列高變了(被縮放成目標那一塊的大小)
  const sort = async (from, to) => {
    await from.scrollIntoViewIfNeeded()
    const tall = (await from.boundingBox()).height
    const a = await from.locator('[data-sortable-list-handle]').boundingBox(), b = await to.boundingBox(), down = b.y > a.y
    await page.mouse.move(a.x + 8, a.y + 8); await page.mouse.down(); await page.mouse.move(a.x + 8, a.y + (down ? 20 : -4), { steps: 4 })
    await page.mouse.move(a.x + 8, b.y + b.height / 2 + (down ? 6 : -6), { steps: 12 }); await settle()
    const now = (await from.boundingBox()).height
    if (Math.abs(now - tall) > 0.5) squashed.push(`${tall} 變 ${now}`)
    await page.mouse.up(); await settle()
    return P.locator('[data-panel-order]').textContent()
  }
  return { P, row, eyes, sort, squashed }
}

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
      const blank = await blanks('body')
      if (blank.map((c) => (c.line ? '有' : '無')).join('') !== '無有') out.push(`上面留空的兩格,右邊的短線應該是「無有」,得到「${blank.map((c) => (c.line ? '有' : '無')).join('')}」`)
      else if (!near(blank[1].line.x + 1, top[0].x) || !near(blank[1].line.y, top[0].line.y) || !near(blank[1].line.h, top[0].line.h)) out.push(`第一組左邊的短線跟兩組之間那條位置或長度不同:${JSON.stringify([blank[1].line, top[0].line])}`)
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
      const out = w === '150 175 200' ? [] : [`120:140:160 拉 +105 應該是 150 175 200,得到 ${w}`]
      const before = names(await read('[data-case="plain"]')).map((c) => Math.round(c.w)), u = await page.locator('[data-case="plain"] .dtHeaderRowGroup [role="row"][aria-rowindex="1"] > [aria-hidden] > span').boundingBox()
      await page.mouse.move(u.x + 3, u.y + 20); await page.mouse.down(); await page.mouse.move(u.x + 43, u.y + 20, { steps: 8 }); await page.mouse.up(); await settle()
      const after = names(await read('[data-case="plain"]')).map((c) => Math.round(c.w)).join(' ')
      if (after !== before.map((n, i) => (i === 1 ? n + 40 : n)).join(' ')) out.push(`拉「業務」上面那段線 +40:${before.join(' ')} → ${after}`)
      if ((await blanks('[data-case="plain"]')).some((c) => c.tab)) out.push('上面留空的格裡多一顆進得了 Tab 或讀屏會念的把手')
      return out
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
    await open('header-wrap', '.dtHeaderRowGroup [data-column-id="rate"]')
    return { run: async () => {
      const out = [], h = await read('body'), low = names(h)
      if (h.height !== 61) out.push(`換成兩行時標頭高 ${h.height},應該是 61`)
      if (!low.every((c) => near(c.text.y, low[0].text.y))) out.push(`欄名第一行沒有對齊:${low.map((c) => c.text.y).join(' ')}`)
      const sorted = low.find((c) => c.sort)
      if (!near(sorted.sort.y + sorted.sort.h / 2, sorted.text.y + sorted.text.h / 2, 1)) out.push('排序箭頭不在第一行')
      if (!low.slice(0, -1).every((c) => c.line && near(c.line.h, low[0].h - 17))) out.push('短線沒有跟著格子變長')
      const first = low[0].text.y
      await page.locator('.dtHeaderRowGroup [data-column-id="rate"] [role="separator"]').focus()
      for (let i = 0; i < 8; i++) await page.keyboard.press('ArrowRight')
      await settle()
      const wide = await read('body')
      if (wide.height !== 40) out.push(`拉寬到放得下之後標頭高 ${wide.height},應該是 40`)
      if (!near(names(wide)[0].text.y, first)) out.push('標頭變矮時字跟著跳')
      // 範例的欄寬要留到排序後行數不變:按下去標頭一變高,整張表就往下移
      await open('header-wrap', '.dtHeaderRowGroup [data-column-id="rate"]')
      const before = (await read('body')).height
      await page.locator('.dtHeaderRowGroup [data-column-id="rate"] [role="button"]').first().click(); await settle()
      const after = await read('body')
      if (!names(after).at(-1).sort) out.push('點「達成率」沒有排序,量不到排序後的高')
      if (!near(after.height, before)) out.push(`範例按下排序,標頭高 ${before} → ${after.height}`)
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
  async G9() {
    await open('column-group-states', '[data-case="plain"] [data-dt-column-group]')
    const P = '[data-case="plain"] .dtHeaderRowGroup '
    return { run: async () => {
      const out = [], expect = async (want, what) => { const got = order(await read('[data-case="plain"]')); if (got !== want) out.push(`${what}:得到 ${got}`) }
      await drag(P + '[data-dt-column-group="thisQuarter"]', P + '[data-column-id="owner"]', 'before', true)
      await expect('customer target actual rate owner lastTarget lastActual lastRate', '水平拖標題到沒分組的欄前面')
      await drag(P + '[data-dt-column-group="lastQuarter"]', P + '[data-column-id="target"]', 'before', true)
      await expect('customer lastTarget lastActual lastRate target actual rate owner', '水平拖標題到另一組前面')
      return out
    } }
  },
  async G10() {
    await open('header-wrap', '.dtHeaderRowGroup [data-column-id="rate"]')
    const cell = page.locator('.dtHeaderRowGroup [data-column-id="rate"]')
    // 移到格子左上角滑過,量完移開;⌄ 出現前後標頭一樣高才算沒有重新折行
    const hovered = async () => {
      await page.mouse.move(2, 2); await cell.evaluate((el) => el.scrollIntoView({ inline: 'end', block: 'nearest' })) // 欄拖寬後右邊可能超出表格看得到的範圍,跟人一樣先捲過去
      await settle(); const rest = (await read('body')).height
      const b = await cell.boundingBox(); await page.mouse.move(b.x + 20, b.y + 12); await settle()
      return cell.evaluate((el, rest) => {
        const m = el.querySelector('[data-col-menu] button').getBoundingClientRect(), s = el.querySelector('[data-sort-indicator]')?.getBoundingClientRect()
        const top = document.elementFromPoint(m.x + m.width / 2, m.y + m.height / 2)
        return { rest, over: el.closest('.dtHeaderRowGroup').getBoundingClientRect().height, width: el.getBoundingClientRect().width, reach: el.querySelector('[data-col-menu]').contains(top), gap: s ? m.x - s.right : null }
      }, rest)
    }
    return { run: async () => {
      const out = [], check = async (what) => {
        const r = await hovered()
        if (!near(r.rest, r.over)) out.push(`${what}寬 ${r.width}:滑過時標頭 ${r.rest} → ${r.over}`)
        if (!r.reach) out.push(`${what}寬 ${r.width}:⌄ 被蓋住、按不到`)
        if (r.gap !== null && r.gap < 4) out.push(`${what}寬 ${r.width}:⌄ 壓到排序箭頭(間距 ${r.gap})`)
        return r.rest
      }
      const heights = new Set()
      for (let i = 0; i < 9; i++) {
        heights.add(await check(''))
        await cell.locator('[role="separator"]').focus(); await page.keyboard.press('ArrowRight')
      }
      if (heights.size < 2) out.push(`量的寬沒有跨過折行的那一刻(只有 ${[...heights].join(' ')})`)
      for (let i = 0; i < 9; i++) await page.keyboard.press('ArrowLeft')
      await cell.locator('[role="button"]').first().click(); await settle()
      if (!(await cell.locator('[data-sort-indicator]').count())) out.push('點了欄名沒有排序')
      for (let i = 0; i < 6; i++) {
        await check('已排序,')
        await cell.locator('[role="separator"]').focus(); await page.keyboard.press('ArrowRight')
      }
      return out
    } }
  },
  async G11() {
    await open('column-group-states', '[data-case="plain"] [data-dt-column-group]')
    const G = page.locator('[data-case="plain"] [data-dt-column-group="thisQuarter"]')
    return { run: async () => {
      const out = [], widths = async () => names(await read('[data-case="plain"]')).filter((c) => ['target', 'actual', 'rate'].includes(c.col)).map((c) => c.w)
      await G.locator('[role="separator"]').focus()
      for (let i = 0; i < 40; i++) await page.keyboard.press('ArrowRight')
      await settle()
      const w = await widths(), total = w[0] + w[1] + w[2]
      if (total <= 420) out.push(`按了 40 下群組沒有變寬:${w.join(' ')}`)
      if (![120, 140, 160].every((from, i) => near(w[i], total * from / 420, 1))) out.push(`連按 40 下之後不是 120:140:160 的比例:${w.join(' ')}`)
      await G.focus(); await page.keyboard.press('Space'); await settle(); await page.keyboard.press('ArrowRight'); await settle(); await page.keyboard.press('Space'); await settle()
      const got = order(await read('[data-case="plain"]'))
      if (got !== 'customer owner lastTarget lastActual lastRate target actual rate') out.push(`鍵盤把整組往右搬一格:得到 ${got}`)
      return out
    } }
  },
  async G12() {
    await open('column-group-states', '[data-case="virtual"] [data-dt-column-group]')
    return { run: async () => page.evaluate(async () => {
      const root = document.querySelector('[data-case="virtual"]'), out = [], head = root.querySelector('.dtHeaderRowGroup'), top = head.getBoundingClientRect().top
      const scroller = [...root.querySelectorAll('*')].find((el) => el.scrollHeight > el.clientHeight + 1000 && /auto|scroll/.test(getComputedStyle(el).overflowY))
      if (!scroller) return ['找不到上下捲的那一層']
      scroller.scrollTop = 6000
      for (let i = 0; i < 12; i++) await new Promise((r) => requestAnimationFrame(r))
      const rows = [...root.querySelectorAll('[data-row-index]')], index = Math.min(...rows.map((r) => Number(r.dataset.rowIndex)))
      if (index < 50 || new Set(rows.map((r) => r.dataset.rowIndex)).size > 100) out.push(`沒有只畫看得到的列(第一列 ${index}、共 ${rows.length})`)
      if (Math.abs(head.getBoundingClientRect().top - top) > 0.5) out.push('捲到中間時標頭跟著走掉')
      const row = rows.find((r) => Number(r.dataset.rowIndex) === index && r.querySelector('[data-column-id="target"]') && r.hasAttribute('aria-rowindex')) ?? rows.find((r) => r.hasAttribute('aria-rowindex'))
      if (Number(row.getAttribute('aria-rowindex')) !== Number(row.dataset.rowIndex) + 3) out.push(`資料列序號 ${row.getAttribute('aria-rowindex')},前面有兩列標頭,應該是 ${Number(row.dataset.rowIndex) + 3}`)
      const x = (el) => el.getBoundingClientRect()
      const cell = (id) => x([...root.querySelectorAll(`[data-row-index] [data-column-id="${id}"]`)][0])
      for (const [group, first, last] of [['thisQuarter', 'target', 'rate'], ['lastQuarter', 'lastTarget', 'lastRate']]) {
        const g = x(root.querySelector(`[data-dt-column-group="${group}"]`))
        if (Math.abs(g.left - cell(first).left) > 0.5 || Math.abs(g.right - cell(last).right) > 0.5) out.push(`${group} 的標題跟底下的欄沒有對齊:${g.left}–${g.right} / ${cell(first).left}–${cell(last).right}`)
      }
      return out
    }) }
  },
  async G13() {
    const { P, row, eyes, sort, squashed } = await panel('panel')
    return { run: async () => {
      const out = [], is = (got, want, what) => { if (got !== want) out.push(`${what}:得到 ${got},應該是 ${want}`) }
      is(await P.locator('[role="presentation"]').evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().x - els[0].getBoundingClientRect().x)).join(' ')), '0 0 0 24 24 24 0 24 24 24', '縮排')
      // 上季的達成率一開始是藏的:先補齊整組,再按才整組收
      const lastQuarter = row('上季').locator('button').last()
      is(await eyes(), '○○○○○○○○○×', '一開始的眼睛')
      await lastQuarter.click(); await settle(); is(await eyes(), '○○○○○○○○○○', '組裡有欄藏著時按組名的眼睛')
      await lastQuarter.click(); await settle(); is(await eyes(), '○○○○○○××××', '整組都顯示時按組名的眼睛')
      is(await sort(row('達成率'), row('目標')), 'customer,owner,rate,target,actual,lastTarget,lastActual,lastRate', '組內換位')
      is(await sort(row('上季'), row('本季')), 'customer,owner,lastTarget,lastActual,lastRate,rate,target,actual', '整組搬到另一組前面')
      is(await sort(row('本季'), row('業務')), 'customer,rate,target,actual,owner,lastTarget,lastActual,lastRate', '整組搬(組裡調過的先後要留著)')
      is(await sort(row('目標'), row('業務')), 'customer,rate,actual,target,owner,lastTarget,lastActual,lastRate', '拖出自己那一組應該只到組尾')
      is(squashed.join('、'), '', '拖曳中列高')
      await P.locator('input').fill('目標'); await settle()
      is((await P.locator('[role="presentation"]').allTextContents()).join(' '), '本季 目標 上季 目標', '搜尋欄名')
      is(await P.locator('[role="presentation"] button').evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')).join('、')), '拖曳重排 本季、隱藏這一組 本季、拖曳重排 本季 目標、隱藏此欄 本季 目標、拖曳重排 上季、顯示這一組 上季、拖曳重排 上季 目標、顯示此欄 上季 目標', '把手與眼睛鈕的名字(接欄名,組裡的欄帶組名)')
      await P.locator('input').fill('上季'); await settle()
      is((await P.locator('[role="presentation"]').allTextContents()).join(' '), '上季 目標 實際 達成率', '搜尋組名')
      await row('實際').locator('[data-sortable-list-handle]').focus(); await page.keyboard.press('Space'); await settle()
      const said = (await P.locator('[aria-live]').allTextContents()).join(' ')
      if (!said.includes('上季 實際')) out.push(`提起組裡的欄,讀屏念「${said}」,沒有組名`)
      await page.keyboard.press('Escape')
      return out
    } }
  },
  async G14() {
    const { P, row, eyes, sort } = await panel('panel-locked')
    return { run: async () => {
      const out = [], is = (got, want, what) => { if (got !== want) out.push(`${what}:得到 ${got},應該是 ${want}`) }
      const names = (what) => P.locator('[role="presentation"]').evaluateAll((els, what) => els.filter((el) => el.querySelector(what)).map((el) => el.textContent).join(' '), what)
      is(await names('.lucide-lock'), '客戶 本季 目標', '畫鎖頭、不能拖的')
      is(await names('[data-sortable-list-handle]'), '業務 實際 達成率 上季 目標 實際 達成率', '還能拖的')
      is(await names('button:disabled'), '客戶 目標', '眼睛按不下去的')
      // 字色說的是能不能用:組名那一列的眼睛還按得動,不能用停用色;鎖定欄自己才是(sortable-list.spec.md「結構」)
      const inks = await P.locator('[role="presentation"] [data-sidebar="menu-label"]').evaluateAll((els) => els.slice(0, 4).map((el) => getComputedStyle(el).color))
      is([inks[2] === inks[1], inks[0] === inks[1], inks[3] === inks[1]].join(' '), 'true false false', '組名、兩個鎖定欄的字色是不是正文色')
      const thisQuarter = row('本季').locator('button').last()
      await thisQuarter.click(); await settle(); is(await eyes(), '○○○○××○○○×', '整組都顯示時按組名的眼睛(鎖定欄留著)')
      await thisQuarter.click(); await settle(); is(await eyes(), '○○○○○○○○○×', '再按一次補齊')
      const reset = P.getByRole('button', { name: '恢復預設' })
      await row('上季').locator('button').last().click(); await settle(); is(await reset.count(), 0, '全部顯示、順序沒動過,「恢復預設」的顆數')
      is(await sort(row('達成率'), row('實際')), 'customer,owner,target,rate,actual,lastTarget,lastActual,lastRate', '沒鎖的欄在組裡換位')
      if (await reset.count() === 0) return [...out, '在組裡換過位,卻沒有「恢復預設」']
      await reset.click(); await settle(); is(await P.locator('[data-panel-order]').textContent(), 'customer,owner,target,actual,rate,lastTarget,lastActual,lastRate', '按「恢復預設」')
      return out
    } }
  },
  async G15() {
    await open('header-wrap', '.dtHeaderRowGroup [data-column-id="rate"]')
    return { run: async () => {
      const out = []
      // 只有「達成率」換行、把標頭撐高;其他能排序的欄,欄名下面那一截也要按得到
      const others = await page.locator('.dtHeaderRowGroup [data-column-id]:has([role="button"])').evaluateAll((els) => els.map((el) => el.dataset.columnId).filter((id) => id !== 'rate'))
      if (others.length < 2) out.push(`只找到 ${others.length} 個沒換行、能排序的欄,量不到`)
      for (const id of others) {
        const cell = page.locator(`.dtHeaderRowGroup [data-column-id="${id}"]`), b = await cell.boundingBox(), was = await cell.getAttribute('aria-sort')
        if (b.height < 55) out.push(`「${id}」標題格只有 ${b.height} 高,沒有被撐高`)
        await page.mouse.click(b.x + 20, b.y + b.height - 12); await settle()
        if (await cell.getAttribute('aria-sort') === was) out.push(`「${id}」欄名下面那一截按了沒有排序`)
      }
      return out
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
