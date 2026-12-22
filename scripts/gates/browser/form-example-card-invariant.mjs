#!/usr/bin/env node
/**
 * @implements packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md#規則 4:底部 「容器底邊這一段跟規則 2 的頂部一樣,同一段距離只由一層給:容器給內距,元件不再加外距去推容器。」
 * @implements packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md#總原則:一段話 + 五條 「但最上面是文字、內容靠上對齊時,上方預設建議 `tight`」
 * @gate-contract
 *   保證: 表單範例(Field 展示「表單驗證」兩張、Rating「包在 Field 內」、Select 設計原則「隨 form 送出」)放在卡片裡,
 *         卡片左 / 下 = loose;上方看最上面那一個是什麼:文字(這四張都是欄位標籤)→ tight,有框 / 有底色的東西 → loose
 *         (layoutSpace.spec.md 總原則 ③ 第 1 條;user 2026-12-22「文字在最上面時（靠上對齊），預設建議可以距離上方tight」;圓角本閘不量,照 radius.spec.md),
 *         所以「按鈕下方 = 容器自己的底內距」看得出來(layoutSpace.spec.md 規則 4;user 2026-10-21 09:25「Q5可以基於你的建議」
 *         同意的 Q5 建議「表單放進看得見的容器」、2026-10-28「頁面上的卡片照你建議」= 卡片四邊 16)。
 *   紅: 從送出鈕往上 3 層內找不到四邊都有框線的容器,或卡片內左 / 下(最後一顆按鈕 → 卡片底)與 loose、上與該有的值差 > 0.6px
 *       → 指名 case / 密度 / 數字並 exit 1。歷史紅燈(修前 main 8eb473c7 建置):4 處都沒有外框(按鈕下方是畫布留白)。
 *   綠: 4 處卡片內左 / 下 = loose(標準密度 16 / 寬鬆 24)、上 = tight(12 / 16)。純幾何,無動畫;重複跑恆等。
 *   量法: 靜態站開 story,等被量的按鈕本身出現,讀 getBoundingClientRect(M32);loose / tight 從卡片 computed `--layout-space-*` 讀;
 *         「最上面是文字」= 從卡片第一個子元素往下走,先遇到自己直接有字的元素(先遇到有框 / 有底色的 = 不是文字)。
 *         `--selftest` 把修前形狀(沒有卡片)、單邊縮回、沒量到餵進判定函式必紅,修後形狀必綠。
 *         `--static=<dir>` 指定建置(例:拿修前建置證明會紅);指定時不跑新鮮度守衛。
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { INSTRUMENT_FAIL_MARKER, launchBrowserOrSkip, openStory, requireFreshStorybookBuild, StoryRenderInstrumentError } from '../../lib/launch-browser.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { isDirectRun } from '../../lib/direct-run.mjs'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const staticArg = process.argv.find((a) => a.startsWith('--static='))
const STATIC = path.resolve(staticArg ? staticArg.slice('--static='.length) : path.join(REPO, 'storybook-static'))
const TOL = 0.6
const DENSITIES = ['md', 'lg']

export const CASES = [
  { id: 'field-update', story: 'design-system-components-field-展示--form-validation', button: '儲存變更' },
  { id: 'field-create', story: 'design-system-components-field-展示--form-validation', button: '建立專案' },
  { id: 'rating-in-field', story: 'design-system-components-rating-展示--in-field', button: '送出評分' },
  { id: 'select-submit', story: 'design-system-components-select-設計原則--immediate-vs-submit-rule', button: '儲存' },
]

/** 純函式:[{ id, density, loose, tight, topIsText, card:boolean, gaps:{ top, left, bottom } }] → 不符合的訊息清單。 */
export function judge(rows) {
  const failures = []
  for (const r of rows) {
    const where = `${r.id} @${r.density}`
    if (r.found === false) { failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 找不到送出鈕`); continue }
    if (!r.card) { failures.push(`${where} 送出鈕往上 3 層內沒有卡片(四邊框線)—— 表單範例沒放進容器,示範不出「按鈕下方 = 容器底內距」`); continue }
    if (!(r.loose > 0) || !(r.tight > 0)) { failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 讀不到 --layout-space-loose / --layout-space-tight`); continue }
    if (typeof r.topIsText !== 'boolean') { failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 認不出卡片最上面是文字還是有框的東西`); continue }
    for (const side of ['top', 'left', 'bottom']) {
      const g = r.gaps?.[side]
      if (!Number.isFinite(g)) { failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 沒量到 ${side}`); continue }
      const [want, why] = side !== 'top' ? [r.loose, '卡片左 / 下 = loose'] : r.topIsText ? [r.tight, '最上面是文字 → tight'] : [r.loose, '最上面不是文字 → loose']
      if (Math.abs(g - want) > TOL) failures.push(`${where} 卡片內 ${side} = ${g}px,應 ${want}(${why})`)
    }
  }
  return failures
}

function selftest() {
  let ok = true
  const expect = (cond, msg) => { if (!cond) { console.error(`✗ selftest:${msg}`); ok = false } }
  const row = (id, density, card, gaps, more = {}) => ({ id, density, loose: density === 'md' ? 16 : 24, tight: density === 'md' ? 12 : 16, topIsText: true, card, gaps, ...more })
  const good = CASES.flatMap((c) => [row(c.id, 'md', true, { top: 12, left: 16, bottom: 16 }), row(c.id, 'lg', true, { top: 16, left: 24, bottom: 24 })])
  expect(judge(good).length === 0, `現況形狀應綠,實得 ${JSON.stringify(judge(good))}`)
  const before = CASES.map((c) => row(c.id, 'md', false, null))
  expect(judge(before).length === CASES.length && judge(before).every((s) => s.includes('沒有卡片')), '修前沒有卡片應 4 處都紅')
  const only = (rows, word) => { const f = judge(rows); return f.length === 1 && f[0].includes(word) }
  expect(only([row('field-update', 'md', true, { top: 16, left: 16, bottom: 16 })], 'top = 16px,應 12'), '最上面是文字卻給 loose 應只紅 top')
  expect(only([row('field-update', 'md', true, { top: 12, left: 16, bottom: 16 }, { topIsText: false })], 'top = 12px,應 16'), '最上面是有框的東西卻給 tight 應只紅 top')
  expect(judge([row('field-update', 'md', true, { top: 16, left: 16, bottom: 16 }, { topIsText: false })]).length === 0, '最上面是有框的東西、四邊 loose 應綠')
  expect(only([row('field-update', 'md', true, { top: 12, left: 12, bottom: 16 })], 'left = 12px,應 16'), '左邊縮成 tight 應只紅 left')
  expect(only([row('field-update', 'md', true, { top: 12, left: 16, bottom: 0 })], 'bottom = 0px'), '按鈕貼卡片底應只紅 bottom')
  expect(only([row('field-update', 'md', true, { top: 12, left: 16 })], INSTRUMENT_FAIL_MARKER), '沒量到應判儀器失效')
  expect(only([row('field-update', 'md', true, { top: 12, left: 16, bottom: 16 }, { topIsText: null })], INSTRUMENT_FAIL_MARKER), '認不出最上面是什麼應判儀器失效')
  expect(judge([{ id: 'x', density: 'md', found: false }]).some((s) => s.includes(INSTRUMENT_FAIL_MARKER)), '找不到按鈕應判儀器失效')
  console.log(ok ? '✅ form-example-card selftest PASS' : '❌ form-example-card selftest FAIL')
  return ok
}

async function measureCase(page, origin, c, density) {
  const url = `${origin}/iframe.html?id=${encodeURIComponent(c.story)}&viewMode=story&globals=${encodeURIComponent(`theme:light;density:${density}`)}`
  await openStory(page, url, { waitFor: '#storybook-root button', label: c.story })
  await page.waitForFunction((name) => [...document.querySelectorAll('#storybook-root button')].some((b) => b.textContent.trim() === name && b.getBoundingClientRect().height > 0), c.button)
  return page.evaluate((name) => {
    const button = [...document.querySelectorAll('#storybook-root button')].find((b) => b.textContent.trim() === name)
    if (!button) return { found: false }
    const round = (v) => Math.round(v * 10) / 10
    let card = null
    for (let el = button.parentElement, i = 0; el && i < 3; el = el.parentElement, i++) {
      const cs = getComputedStyle(el)
      if (['Top', 'Right', 'Bottom', 'Left'].every((s) => parseFloat(cs[`border${s}Width`]) >= 1 && cs[`border${s}Style`] !== 'none')) { card = el; break }
    }
    if (!card) return { card: false }
    const cs = getComputedStyle(card)
    const r = card.getBoundingClientRect()
    const first = card.firstElementChild.getBoundingClientRect()
    // 最上面是文字還是有框的東西:一路走第一個看得見的子元素,先遇到誰算誰
    let topIsText = null
    for (let el = card.firstElementChild; el; el = [...el.children].find((e) => e.getBoundingClientRect().height > 0)) {
      if ([...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) { topIsText = true; break }
      const e = getComputedStyle(el)
      if ((parseFloat(e.borderTopWidth) >= 1 && e.borderTopStyle !== 'none') || !/^(transparent|rgba\(.*, 0\))$/.test(e.backgroundColor)) { topIsText = false; break }
    }
    const innerTop = r.top + parseFloat(cs.borderTopWidth), innerLeft = r.left + parseFloat(cs.borderLeftWidth), innerBottom = r.bottom - parseFloat(cs.borderBottomWidth)
    return {
      card: true,
      topIsText,
      loose: parseFloat(cs.getPropertyValue('--layout-space-loose')),
      tight: parseFloat(cs.getPropertyValue('--layout-space-tight')),
      gaps: { top: round(first.top - innerTop), left: round(first.left - innerLeft), bottom: round(innerBottom - button.getBoundingClientRect().bottom) },
    }
  }, c.button)
}

async function measure() {
  if (!staticArg) requireFreshStorybookBuild(STATIC, ['packages/design-system/src/components/Field/field.stories.tsx', 'packages/design-system/src/components/Rating/rating.stories.tsx', 'packages/design-system/src/components/Select/select.principles.stories.tsx', 'packages/design-system/src/tokens/layoutSpace/layoutSpace.css'])
  const server = await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html' })
  const browser = await launchBrowserOrSkip()
  if (!browser) { await server.stop(); return null }
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    const rows = []
    for (const c of CASES) for (const density of DENSITIES) rows.push({ id: c.id, density, ...(await measureCase(page, server.origin, c, density)) })
    return rows
  } finally { await browser.close(); await server.stop() }
}

const isMain = isDirectRun(import.meta.url)
if (isMain) {
  if (process.argv.includes('--selftest')) process.exit(selftest() ? 0 : 1)
  try {
    const rows = await measure()
    if (rows === null) process.exit(0) // launchBrowserOrSkip 已印 SKIPPED-ENV / INSTRUMENT-FAIL 判定
    for (const r of rows) console.log(`  ${r.id.padEnd(16)} ${r.density}  card ${r.card}  loose ${r.loose ?? '-'}  tight ${r.tight ?? '-'}  最上面 ${r.topIsText === true ? '文字' : r.topIsText === false ? '有框' : '-'}  上 / 左 / 下 ${r.gaps ? `${r.gaps.top} / ${r.gaps.left} / ${r.gaps.bottom}` : '-'}`)
    const failures = judge(rows)
    if (failures.length) { console.error('❌ form-example-card FAIL:\n  ' + failures.join('\n  ')); process.exit(1) }
    console.log('✅ form-example-card PASS(4 處表單範例在卡片裡、左 / 下 loose、上方照最上面是文字還是有框、按鈕下方 = 卡片底內距)')
  } catch (error) {
    if (error instanceof StoryRenderInstrumentError) { console.error(`✗ ${INSTRUMENT_FAIL_MARKER}:${error.message}`); process.exit(1) }
    throw error
  }
}
