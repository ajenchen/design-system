#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/SplitButton/split-button.spec.md#定位 「主鈕永遠直接執行最常用的那個動作;只有箭頭那一半開選單」 sha:42f9afc8ee5f
 * @implements packages/design-system/src/components/SplitButton/split-button.spec.md#四型的組成 「**外側維持 Button 的圓角**(`rounded-md`),只有交接處兩邊是直角」 sha:9ab3c566b559
 * @implements packages/design-system/src/components/SplitButton/split-button.spec.md#箭頭 「盒 xs / sm / md **10px**、lg **12px**,線粗 = 旁邊主圖示的實畫線粗」 sha:f49c8c5e7fda
 * @implements packages/design-system/src/components/SplitButton/split-button.spec.md#選單 「**起始邊對齊整組的起始邊**(不是箭頭鈕的起始邊);與整組的間距 = `OVERLAY_SIDE_OFFSET` 8」 sha:cc7fc7084917
 * @implements packages/design-system/src/components/SplitButton/split-button.spec.md#狀態 「兩半一起停用(Button `disabled`);不提供只停一半」 sha:19fd1a47bc52
 * @implements packages/design-system/src/components/SplitButton/split-button.spec.md#A11y 預設 「**兩個 Tab 停點**:先主鈕、再箭頭鈕」 sha:9af6834fb0ac
 * @gate-contract
 *   保證: 分割按鈕四型的接縫(primary 空 1、secondary / tertiary 疊 1、text 貼齊;交接處直角、外側有圓角)、箭頭盒與箭頭鈕寬、
 *         四個尺寸、選單以整組為基準(起始邊、間距、最窄 = max(180, 整組寬))、滑過與開著的那一半往上疊、焦點框往內、整組一起停用、直排撐滿,
 *         以及真鍵盤:兩個 Tab 停點、主鈕按 Enter 不開選單、箭頭按 Enter / ↓ 開選單且焦點到第一項、Esc 焦點回箭頭。
 *   紅: 任一格不符 → 指名哪一則、哪一型、量到多少,exit 1。
 *   綠: 四型 × 量測全部相符。期望值從 icon-size.ts / overlay-geometry.ts / dropdown-menu.tsx 讀,不在這裡另寫一份。
 *   量法: 靜態站開 story,讀 getBoundingClientRect 與 computed style;無動畫,重複跑恆等。
 *         --selftest = 判定表(每種錯各自必紅)+ 真頁面注入錯誤(接縫留縫、外側直角、只停一半、主鈕開選單的屬性)必紅。
 *
 * Run: `node scripts/gates/browser/split-button-invariant.mjs [--static=<dir>] [--selftest]`
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { INSTRUMENT_FAIL_MARKER, launchBrowserOrSkip, openStory, requireFreshStorybookBuild, settleAfterInteraction, StoryRenderInstrumentError } from '../../lib/launch-browser.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { isDirectRun } from '../../lib/direct-run.mjs'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const DS = 'packages/design-system/src'
const staticArg = process.argv.find((a) => a.startsWith('--static='))
const STATIC = path.resolve(staticArg ? staticArg.slice('--static='.length) : path.join(REPO, 'storybook-static'))
const STORY = 'design-system-components-splitbutton-'
// 幾何容差:量到的是 CSS px,四捨五入誤差以內
const TOL = 0.6

function readNumber(file, pattern, label) {
  const value = Number(pattern.exec(readFileSync(path.join(REPO, DS, file), 'utf8'))?.[1])
  if (!Number.isFinite(value)) throw new StoryRenderInstrumentError(`讀不到 ${label}(${file})`)
  return value
}
export function loadExpected() {
  const icon = 'tokens/uiSize/icon-size.ts'
  const arrow = (size) => readNumber(icon, new RegExp(`DISCLOSURE_INDICATOR_SIZE = \\{[^}]*\\b${size}: (\\d+)`), `DISCLOSURE_INDICATOR_SIZE.${size}`)
  return {
    arrow: { xs: arrow('xs'), sm: arrow('sm'), md: arrow('md'), lg: arrow('lg') },
    sideOffset: readNumber('tokens/elevation/overlay-geometry.ts', /export const OVERLAY_SIDE_OFFSET = (\d+)/, 'OVERLAY_SIDE_OFFSET'),
    menuMin: readNumber('components/DropdownMenu/dropdown-menu.tsx', /DROPDOWN_MENU_MIN_WIDTH_PX = (\d+)/, 'DROPDOWN_MENU_MIN_WIDTH_PX'),
    // 往內的焦點框:一般 / 主色底各自的「退幾 px」,讀 styles/base.css 的 utility
    ring: Object.fromEntries([['inset', 'focus-ring-inset'], ['emphasis', 'focus-ring-inset-emphasis']].map(([k, name]) =>
      [k, -readNumber('styles/base.css', new RegExp(`@utility ${name} \\{[^}]*outline-offset: -(\\d+)px`), name)])),
  }
}

const SEAM = { primary: 1, secondary: -1, tertiary: -1, text: 0 }
const near = (a, b) => Math.abs(a - b) <= TOL

/** 純函式:一組 SplitButton 的靜態量測 → 不符的句子。size 沒給 = 不驗箭頭盒的尺寸檔。 */
export function judgeGroup(g, expected) {
  const out = []
  const where = `${g.where} ${g.variant}${g.size ? ` ${g.size}` : ''}`
  if (!(g.variant in SEAM) || g.buttons !== 2) return [`${INSTRUMENT_FAIL_MARKER}:${where} 不是兩顆鈕或不認得的型`]
  if (!near(g.seam, SEAM[g.variant])) out.push(`${where} 交接處 ${g.seam}px,應 ${SEAM[g.variant]}`)
  if (g.innerRadius.some((r) => r !== 0)) out.push(`${where} 交接處不是直角(${g.innerRadius.join(' / ')})`)
  if (g.outerRadius.some((r) => !(r > 0))) out.push(`${where} 外側沒有 Button 的圓角(${g.outerRadius.join(' / ')})`)
  if (!near(g.mainH, g.arrowH)) out.push(`${where} 兩半不等高(${g.mainH} / ${g.arrowH})`)
  if (g.size && !near(g.icon, expected.arrow[g.size])) out.push(`${where} 箭頭盒 ${g.icon}px,應 ${expected.arrow[g.size]}`)
  if (g.variant === 'text') { if (!near(g.arrowW, g.icon)) out.push(`${where} 箭頭鈕寬 ${g.arrowW}px,應等於箭頭 ${g.icon}`) }
  else if (!near(g.arrowW, g.arrowH)) out.push(`${where} 箭頭鈕 ${g.arrowW} × ${g.arrowH},應是正方形`)
  if (g.mainStroke !== null && !near(g.stroke, g.mainStroke)) out.push(`${where} 箭頭線粗 ${g.stroke}px,旁邊主圖示 ${g.mainStroke}px`)
  if (g.mainPopup || g.mainExpanded !== null) out.push(`${where} 主鈕帶了選單屬性(aria-haspopup / aria-expanded)`)
  if (g.arrowPopup !== 'menu' || g.arrowExpanded === null) out.push(`${where} 箭頭鈕缺 aria-haspopup="menu" 或 aria-expanded`)
  if (!g.arrowName) out.push(`${where} 箭頭鈕沒有名字`)
  if (g.disabled[0] !== g.disabled[1]) out.push(`${where} 只停了一半(主鈕 ${g.disabled[0]} / 箭頭 ${g.disabled[1]})`)
  return out
}

/** 純函式:每一半聚焦時的焦點框 → 不符的句子(另一半緊貼著,一律往內;主色底用白線那一條)。 */
export function judgeFocusRing(list, expected) {
  if (!list.length) return [`${INSTRUMENT_FAIL_MARKER}:沒有量到任何一半的焦點框`]
  return list.filter((f) => f.style === 'none' || f.offset !== (f.variant === 'primary' ? expected.ring.emphasis : expected.ring.inset))
    .map((f) => `${f.variant} ${f.half} 的焦點框退 ${f.offset}px(${f.style}),應 ${f.variant === 'primary' ? expected.ring.emphasis : expected.ring.inset}px 往內`)
}

/** 純函式:開著的選單 → 不符的句子。 */
export function judgeMenu(m, expected) {
  const out = []
  if (!m) return [`${INSTRUMENT_FAIL_MARKER}:選單沒有打開,量不到基準`]
  if (!near(m.left, m.groupLeft)) out.push(`選單起始邊離整組 ${m.left - m.groupLeft}px,應對齊`)
  if (!near(m.top - m.groupBottom, expected.sideOffset)) out.push(`選單離整組 ${m.top - m.groupBottom}px,應 ${expected.sideOffset}`)
  if (m.width < Math.max(expected.menuMin, m.groupWidth) - TOL) out.push(`選單寬 ${m.width}px,最窄應 ${Math.max(expected.menuMin, m.groupWidth)}`)
  if (!(m.arrowZ > 0)) out.push('選單開著時箭頭鈕沒有往上疊')
  return out
}

/** 純函式:真鍵盤走一遍的紀錄 → 不符的句子。 */
export function judgeKeyboard(k) {
  const out = []
  if (k.tab.join(',') !== 'main,arrow') out.push(`Tab 依序停在 ${k.tab.join(' → ') || '(都沒停)'},應是主鈕 → 箭頭鈕`)
  if (k.mainEnterOpens) out.push('主鈕按 Enter 開了選單')
  if (k.mainEnterRan !== true) out.push('主鈕按 Enter 沒有執行主動作')
  for (const key of ['Enter', 'ArrowDown']) if (k.open[key] !== 'first-item') out.push(`箭頭鈕按 ${key}:焦點在 ${k.open[key]},應是選單第一項`)
  if (k.escape !== 'arrow') out.push(`選單裡按 Esc:焦點在 ${k.escape},應回箭頭鈕`)
  return out
}

// 頁面裡讀一組的量測(Playwright evaluate 用;不引外層變數)
const readGroups = (where) => {
  const px = (v) => Math.round(parseFloat(v) * 100) / 100
  const strokeOf = (svg) => {
    if (!svg) return null
    const w = parseFloat(getComputedStyle(svg).strokeWidth)
    return Math.round((w * svg.getBoundingClientRect().width / 24) * 100) / 100
  }
  return [...document.querySelectorAll('#storybook-root [data-split-button]')].map((group) => {
    const buttons = [...group.querySelectorAll(':scope > button')]
    const [main, arrow] = buttons
    if (buttons.length !== 2) return { where, variant: group.dataset.variant, buttons: buttons.length }
    const a = main.getBoundingClientRect(), b = arrow.getBoundingClientRect()
    const ms = getComputedStyle(main), as = getComputedStyle(arrow)
    const off = (el) => el.disabled || el.getAttribute('aria-disabled') === 'true'
    const row = group.closest('tr')?.querySelector('td')?.textContent?.match(/^(xs|sm|md|lg)\b/)?.[1] ?? null
    return {
      where, variant: group.dataset.variant, size: row, buttons: 2,
      seam: px(b.left - a.right), mainH: px(a.height), arrowH: px(b.height), arrowW: px(b.width),
      icon: px(arrow.querySelector('svg')?.getBoundingClientRect().width ?? NaN), stroke: strokeOf(arrow.querySelector('svg')), mainStroke: strokeOf(main.querySelector('svg')),
      innerRadius: [ms.borderTopRightRadius, ms.borderBottomRightRadius, as.borderTopLeftRadius, as.borderBottomLeftRadius].map(px),
      outerRadius: [ms.borderTopLeftRadius, ms.borderBottomLeftRadius, as.borderTopRightRadius, as.borderBottomRightRadius].map(px),
      mainPopup: main.getAttribute('aria-haspopup'), mainExpanded: main.getAttribute('aria-expanded'),
      arrowPopup: arrow.getAttribute('aria-haspopup'), arrowExpanded: arrow.getAttribute('aria-expanded'),
      arrowName: arrow.getAttribute('aria-label') ?? '', disabled: [off(main), off(arrow)],
    }
  })
}

const open = (page, origin, id) => openStory(page, `${origin}/iframe.html?id=${encodeURIComponent(STORY + id)}&viewMode=story`, { waitFor: '#storybook-root [data-split-button]', label: id })
const half = (page) => page.evaluate(() => {
  const el = document.activeElement
  const buttons = [...(el?.closest('[data-split-button]')?.querySelectorAll(':scope > button') ?? [])]
  if (el?.closest('[role="menu"]')) return el === el.closest('[role="menu"]').querySelector('[role^="menuitem"]') ? 'first-item' : 'menu'
  return ['main', 'arrow'][buttons.indexOf(el)] ?? 'elsewhere'
})
const menuOpen = (page) => page.evaluate(() => document.querySelector('[role="menu"]') !== null)
const settle = async (page) => {
  const r = await settleAfterInteraction(page, { frames: 6 })
  if (!r.ok) throw new StoryRenderInstrumentError('互動後版面一直沒有停')
}
const readMenu = (page) => page.evaluate(() => {
  const menu = document.querySelector('[role="menu"]')
  const arrow = document.querySelector('[data-split-button] > button[aria-expanded="true"]')
  const group = arrow?.closest('[data-split-button]')
  if (!menu || !group) return null
  const m = menu.getBoundingClientRect(), g = group.getBoundingClientRect(), r = (v) => Math.round(v * 100) / 100
  return { left: r(m.left), top: r(m.top), width: r(m.width), groupLeft: r(g.left), groupBottom: r(g.bottom), groupWidth: r(g.width), arrowZ: Number(getComputedStyle(arrow).zIndex) || 0 }
})

const STATIC_STORIES = ['設計規格--overview', '設計規格--size-matrix', '設計規格--state-behavior']

async function check(page, origin, expected, { inject = null } = {}) {
  const failures = [], seen = new Set()
  for (const id of STATIC_STORIES) {
    await open(page, origin, id)
    if (inject) await page.evaluate(inject)
    for (const g of await page.evaluate(readGroups, id.split('--')[1])) { failures.push(...judgeGroup(g, expected)); seen.add(g.size ? `${g.variant}-${g.size}` : g.variant) }
  }
  for (const need of ['primary', 'secondary', 'tertiary', 'text', 'tertiary-xs', 'tertiary-lg', 'text-xs', 'text-lg']) if (!seen.has(need)) failures.push(`${INSTRUMENT_FAIL_MARKER}:範例裡找不到 ${need}`)
  if (inject) return { failures, seen: seen.size }

  // 滑過的那一半往上疊;直排撐滿、箭頭照舊(state-behavior 還開著)
  const hover = page.locator('#storybook-root [data-variant="secondary"] > button').first()
  await hover.hover(); await settle(page)
  if (!(await hover.evaluate((el) => Number(getComputedStyle(el).zIndex) > 0))) failures.push('滑過主鈕時沒有往上疊')
  const vertical = await page.evaluate(() => {
    const groups = [...document.querySelectorAll('#storybook-root [data-variant="primary"]')], group = groups.at(-1)
    if (!group) return null
    const [main, arrow] = group.querySelectorAll(':scope > button')
    return { group: group.getBoundingClientRect().width, parent: group.parentElement.getBoundingClientRect().width, sum: main.getBoundingClientRect().width + arrow.getBoundingClientRect().width + 1 }
  })
  if (!vertical) failures.push(`${INSTRUMENT_FAIL_MARKER}:找不到直排的那一組`)
  else if (!near(vertical.group, vertical.parent) || !near(vertical.sum, vertical.group)) failures.push(`直排 ButtonGroup 裡沒有撐滿(整組 ${vertical.group} / 可用 ${vertical.parent} / 兩半合計 ${vertical.sum})`)

  // 選單基準:短字(最窄 180)與長字(最窄 = 整組寬)各量一次
  for (const index of [0, 1]) {
    await open(page, origin, '設計規格--menu-anchor')
    await page.locator('#storybook-root [data-split-button] > button[aria-haspopup="menu"]').nth(index).click(); await settle(page)
    failures.push(...judgeMenu(await readMenu(page), expected).map((s) => `第 ${index + 1} 組:${s}`))
  }

  // 焦點框:按過一次 Tab(鍵盤模式)之後逐一聚焦每一半
  await open(page, origin, STATIC_STORIES[0])
  await page.keyboard.press('Tab')
  failures.push(...judgeFocusRing(await page.evaluate(() => [...document.querySelectorAll('#storybook-root [data-split-button]')].flatMap((group) => [...group.querySelectorAll(':scope > button:not(:disabled)')].map((button, i) => {
    button.focus()
    const cs = getComputedStyle(button)
    return { variant: group.dataset.variant, half: i ? '箭頭鈕' : '主鈕', style: button.matches(':focus-visible') ? cs.outlineStyle : 'none', offset: parseFloat(cs.outlineOffset) }
  }))), expected))

  // 真鍵盤
  await open(page, origin, '展示--create-task')
  const k = { tab: [], open: {} }
  const items = () => page.locator('#storybook-root ul[aria-label="任務"] > li').count()
  await page.evaluate(() => { const g = document.querySelector('[data-split-button]'); const start = document.createElement('span'); start.tabIndex = -1; g.before(start); start.focus() })
  for (const _ of [0, 1]) { await page.keyboard.press('Tab'); k.tab.push(await half(page)) }
  await page.keyboard.press('Shift+Tab')
  const before = await items()
  await page.keyboard.press('Enter'); await settle(page)
  k.mainEnterOpens = await menuOpen(page); k.mainEnterRan = (await items()) > before
  await page.keyboard.press('Tab')
  for (const key of ['Enter', 'ArrowDown']) {
    await page.keyboard.press(key); await settle(page); k.open[key] = await half(page)
    await page.keyboard.press('Escape'); await settle(page); k.escape = await half(page)
  }
  failures.push(...judgeKeyboard(k))
  return { failures, seen: seen.size }
}

/** 判定表:每種錯各自必紅(純函式)。 */
function selftestTable(expected) {
  const ok = { where: 't', variant: 'primary', size: 'md', buttons: 2, seam: 1, mainH: 32, arrowH: 32, arrowW: 32, icon: expected.arrow.md, stroke: 1.17, mainStroke: 1.17, innerRadius: [0, 0, 0, 0], outerRadius: [6, 6, 6, 6], mainPopup: null, mainExpanded: null, arrowPopup: 'menu', arrowExpanded: 'false', arrowName: '更多', disabled: [false, false] }
  const text = { ...ok, variant: 'text', seam: 0, arrowW: expected.arrow.md }
  const menu = { left: 10, top: 40 + expected.sideOffset, width: expected.menuMin, groupLeft: 10, groupBottom: 40, groupWidth: 120, arrowZ: 10 }
  const keys = { tab: ['main', 'arrow'], mainEnterOpens: false, mainEnterRan: true, open: { Enter: 'first-item', ArrowDown: 'first-item' }, escape: 'arrow' }
  const cases = [
    ['好的有字', judgeGroup(ok, expected), 0], ['好的只有圖示', judgeGroup(text, expected), 0], ['好的選單', judgeMenu(menu, expected), 0], ['好的鍵盤', judgeKeyboard(keys), 0],
    ['接縫', judgeGroup({ ...ok, seam: 0 }, expected), 1], ['交接處圓角', judgeGroup({ ...ok, innerRadius: [6, 6, 0, 0] }, expected), 1], ['外側直角', judgeGroup({ ...ok, outerRadius: [0, 0, 6, 6] }, expected), 1],
    ['箭頭盒', judgeGroup({ ...ok, icon: 16 }, expected), 1], ['只有圖示的箭頭鈕太寬', judgeGroup({ ...text, arrowW: 32 }, expected), 1], ['有字的箭頭鈕不方', judgeGroup({ ...ok, arrowW: 20 }, expected), 1],
    ['箭頭線粗', judgeGroup({ ...ok, stroke: 2 }, expected), 1], ['主鈕帶選單屬性', judgeGroup({ ...ok, mainPopup: 'menu' }, expected), 1], ['箭頭沒名字', judgeGroup({ ...ok, arrowName: '' }, expected), 1], ['只停一半', judgeGroup({ ...ok, disabled: [false, true] }, expected), 1],
    ['選單對齊箭頭鈕', judgeMenu({ ...menu, left: 90 }, expected), 1], ['選單太窄', judgeMenu({ ...menu, groupWidth: 260 }, expected), 1], ['選單間距', judgeMenu({ ...menu, top: 40 }, expected), 1], ['沒往上疊', judgeMenu({ ...menu, arrowZ: 0 }, expected), 1], ['選單沒開', judgeMenu(null, expected), 1],
    ['好的焦點框', judgeFocusRing([{ variant: 'primary', half: '主鈕', style: 'solid', offset: expected.ring.emphasis }, { variant: 'text', half: '箭頭鈕', style: 'solid', offset: expected.ring.inset }], expected), 0],
    ['焦點框往外', judgeFocusRing([{ variant: 'secondary', half: '主鈕', style: 'solid', offset: 2 }], expected), 1], ['主色底用藍線', judgeFocusRing([{ variant: 'primary', half: '主鈕', style: 'solid', offset: expected.ring.inset }], expected), 1], ['沒有焦點框', judgeFocusRing([{ variant: 'text', half: '主鈕', style: 'none', offset: expected.ring.inset }], expected), 1],
    ['一個停點', judgeKeyboard({ ...keys, tab: ['main', 'elsewhere'] }), 1], ['主鈕開選單', judgeKeyboard({ ...keys, mainEnterOpens: true }), 1], ['主動作沒跑', judgeKeyboard({ ...keys, mainEnterRan: false }), 1], ['↓ 沒開', judgeKeyboard({ ...keys, open: { ...keys.open, ArrowDown: 'arrow' } }), 1], ['Esc 沒還焦點', judgeKeyboard({ ...keys, escape: 'elsewhere' }), 1],
  ]
  return cases.filter(([, got, want]) => (want === 0) !== (got.length === 0)).map(([name, got, want]) => `判定表「${name}」應${want ? '紅' : '綠'},實得 ${JSON.stringify(got)}`)
}

const INJECT = {
  '交接處': () => { for (const g of document.querySelectorAll('[data-split-button]')) g.style.gap = '4px' },
  '外側沒有': () => { for (const b of document.querySelectorAll('[data-split-button] > button')) b.style.borderRadius = '0' },
  '只停了一半': () => { for (const g of document.querySelectorAll('[data-split-button]')) { const b = g.querySelector('button'); b.removeAttribute('aria-disabled'); b.disabled = false; g.querySelectorAll('button')[1].disabled = true } },
  '主鈕帶了選單屬性': () => { for (const g of document.querySelectorAll('[data-split-button]')) g.querySelector('button').setAttribute('aria-haspopup', 'menu') },
}

async function main() {
  const expected = loadExpected()
  const selftest = process.argv.includes('--selftest')
  const problems = selftest ? selftestTable(expected) : []
  if (!staticArg) requireFreshStorybookBuild(STATIC, [`${DS}/components/SplitButton/split-button.tsx`, `${DS}/components/SplitButton/split-button.stories.tsx`, `${DS}/components/SplitButton/split-button.anatomy.stories.tsx`, `${DS}/components/Button/button.tsx`, `${DS}/components/DropdownMenu/dropdown-menu.tsx`])
  const server = await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html' })
  const browser = await launchBrowserOrSkip({}, { cleanup: () => server.stop() })
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    if (selftest) {
      for (const [want, inject] of Object.entries(INJECT)) {
        const { failures } = await check(page, server.origin, expected, { inject })
        if (!failures.some((s) => s.includes(want))) problems.push(`注入「${want}」沒有被抓到`)
      }
      if (problems.length) { console.error(`❌ split-button selftest FAIL:\n  ${problems.join('\n  ')}`); return 1 }
      console.log(`✅ split-button selftest PASS(判定表 + 真頁面注入 ${Object.keys(INJECT).length} 種)`)
      return 0
    }
    const { failures, seen } = await check(page, server.origin, expected)
    if (failures.length) { console.error(`❌ split-button FAIL(split-button.spec.md):\n  ${failures.join('\n  ')}`); return 1 }
    console.log(`✅ split-button PASS(${seen} 種型 × 尺寸的接縫 / 箭頭 / 停用、選單基準 2 組、鍵盤一輪)`)
    return 0
  } finally { await browser.close(); await server.stop() }
}

if (isDirectRun(import.meta.url)) {
  try { process.exitCode = await main() } catch (error) {
    if (!(error instanceof StoryRenderInstrumentError)) throw error
    console.error(`✗ ${INSTRUMENT_FAIL_MARKER}:${error.message}`); process.exitCode = 1
  }
}
