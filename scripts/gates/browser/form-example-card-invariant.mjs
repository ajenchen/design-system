#!/usr/bin/env node
/**
 * @implements packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md#規則 4:底部 「容器底邊這一段跟規則 2 的頂部一樣,同一段距離只由一層給:容器給內距,元件不再加外距去推容器。」 sha:c8c9abcfeed0
 * @implements-reviewed 2026-12-21: 規則 4 改引「agent-panel.stories.tsx#TaskListView」。該處仍由表格外層給底部外距，表單卡片的按鈕下方仍只量容器自己的內距，判定不變。
 * @implements-reviewed 2026-12-12: 同段引用的範例行號因 BL-392 在 app-shell.stories.tsx 新增範例「右側面板還沒選議題」,附件清單那一行原封不動移到 368,「app-shell.stories.tsx:355」改成「app-shell.stories.tsx:368」,指的仍是同一個範例(owner-claims C6);規則意思沒變,判定不用改
 * @implements-reviewed 2026-12-09: 規則 4 段落裡引用的範例行號 2026-12-08 曾因 BL-215 探針多一行 import 從 183 改成 184(7b0ba8c0),探針拿掉後改回「app-shell.stories.tsx:185」,段落回到 0.1.0-beta.161 原文;規則意思沒變,判定不用改
 * @implements-reviewed 2026-12-09: 同一段的「AgentPanel 規格例外(agent-panel.tsx:1096)」因漂移包 6(BL-382,稽核 L-39)在 agent-panel.tsx 加一行 import 與兩行註解,那一行原封不動移到 1097,引用跟著改(owner-claims C6);規則意思沒變,判定不用改
 * @implements-reviewed 2026-12-11: 規則 4「容器自己判」那段的邊緣標記列舉補 `"control-row"`(控件列 = 總原則 ③ 第 1 條,最後一塊 → `tight`;DataTable 分頁列早在 data-table.tsx 宣告)與這個名字的 DS 內部依據(BL-090);本檔引用的「同一段距離只由一層給」一字未改、本檔也不判邊緣標記,判定不用改
 * @implements-reviewed 2026-12-11: 同一段的「AgentPanel 規格例外(agent-panel.tsx:1099)」因 BL-429 在 agent-panel.tsx 加一行 import(開發提醒改經 dsDevWarn),那一行原封不動移到 1098,引用跟著改(owner-claims C6);規則意思沒變,判定不用改
 * @implements-reviewed 2026-12-11: 同段引用的範例行號因 BL-427 在 app-shell.stories.tsx 的 import 多兩行,從「app-shell.stories.tsx:183」改成「app-shell.stories.tsx:185」,指的仍是同一個範例;規則意思沒變,判定不用改
 * @implements-reviewed 2026-12-20: layoutSpace.spec.md「規則 4」「容器自己判」段補撐滿欄位記號 data-field-fill 的指標、範例 5 補撐滿欄位給 loose(0.1.0-beta.168 BL-775);本支量表單示範卡片,裡面沒有撐滿的欄位,新增的是「撐滿剩下高度的欄位由 Field 根自己帶 `data-field-fill`」那一句;引用句一字未改,判定不用改
 * @implements-reviewed 2026-12-21: 同一段「AgentPanel 規格例外」引用的 agent-panel.tsx 行號因 vis3 包(dc064b96f)在該檔加一行 import(hasSlotContent),那一行原封不動往下移一行,引用跟著改(owner-claims C6 --fix-moved-cites);規則意思沒變,判定不用改
 * @implements-reviewed 2026-12-22: 同段只把引用的行號改成搬動後的現行位置(ref 轉交收成一支,那幾支檔少了幾行),規則文字與本檔判定不變
 * @gate-contract
 *   保證: 表單範例(Field 展示「表單驗證」兩張、Rating「包在 Field 內」、Select 設計原則「隨 form 送出」)放在卡片裡,
 *         卡片四邊 = loose(同 Checkbox 設計原則「使用指引」裡的卡片:四邊框線、四邊 loose 內距;圓角本閘不量,照 radius.spec.md),
 *         所以「按鈕下方 = 容器自己的底內距」看得出來(layoutSpace.spec.md 規則 4;user 2026-10-21 09:25「Q5可以基於你的建議」
 *         同意的 Q5 建議「表單放進看得見的容器」、2026-10-28「頁面上的卡片照你建議」= 卡片四邊 16)。
 *   紅: 從送出鈕往上 3 層內找不到四邊都有框線的容器,或卡片內上 / 左 / 下(最後一顆按鈕 → 卡片底)距離與 loose 差 > 0.6px
 *       → 指名 case / 密度 / 數字並 exit 1。歷史紅燈(修前 main 8eb473c7 建置):4 處都沒有外框(按鈕下方是畫布留白)。
 *   綠: 4 處卡片內上 / 左 / 下 = loose(標準密度 16 / 寬鬆 24)。純幾何,無動畫;重複跑恆等。
 *   量法: 靜態站開 story,等被量的按鈕本身出現,讀 getBoundingClientRect(M32);loose 從卡片 computed `--layout-space-loose` 讀。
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

/** 純函式:[{ id, density, loose, card:boolean, gaps:{ top, left, bottom } }] → 不符合的訊息清單。 */
export function judge(rows) {
  const failures = []
  for (const r of rows) {
    const where = `${r.id} @${r.density}`
    if (r.found === false) { failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 找不到送出鈕`); continue }
    if (!r.card) { failures.push(`${where} 送出鈕往上 3 層內沒有卡片(四邊框線)—— 表單範例沒放進容器,示範不出「按鈕下方 = 容器底內距」`); continue }
    if (!(r.loose > 0)) { failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 讀不到 --layout-space-loose`); continue }
    for (const side of ['top', 'left', 'bottom']) {
      const g = r.gaps?.[side]
      if (!Number.isFinite(g)) { failures.push(`${INSTRUMENT_FAIL_MARKER}:${where} 沒量到 ${side}`); continue }
      if (Math.abs(g - r.loose) > TOL) failures.push(`${where} 卡片內 ${side} = ${g}px,應 ${r.loose}(卡片四邊 loose)`)
    }
  }
  return failures
}

function selftest() {
  let ok = true
  const expect = (cond, msg) => { if (!cond) { console.error(`✗ selftest:${msg}`); ok = false } }
  const row = (id, density, loose, card, gaps) => ({ id, density, loose, card, gaps })
  const good = CASES.flatMap((c) => [row(c.id, 'md', 16, true, { top: 16, left: 16, bottom: 16 }), row(c.id, 'lg', 24, true, { top: 24, left: 24, bottom: 24 })])
  expect(judge(good).length === 0, `修後形狀應綠,實得 ${JSON.stringify(judge(good))}`)
  const before = CASES.map((c) => row(c.id, 'md', 16, false, null))
  expect(judge(before).length === CASES.length && judge(before).every((s) => s.includes('沒有卡片')), '修前沒有卡片應 4 處都紅')
  expect(judge([row('field-update', 'md', 16, true, { top: 16, left: 16, bottom: 0 })]).some((s) => s.includes('bottom = 0px')), '按鈕貼卡片底應紅')
  expect(judge([row('field-update', 'md', 16, true, { top: 16, left: 16 })]).some((s) => s.includes(INSTRUMENT_FAIL_MARKER)), '沒量到應判儀器失效')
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
    const innerTop = r.top + parseFloat(cs.borderTopWidth), innerLeft = r.left + parseFloat(cs.borderLeftWidth), innerBottom = r.bottom - parseFloat(cs.borderBottomWidth)
    return {
      card: true,
      loose: parseFloat(cs.getPropertyValue('--layout-space-loose')),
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
    for (const r of rows) console.log(`  ${r.id.padEnd(16)} ${r.density}  card ${r.card}  loose ${r.loose ?? '-'}  上 / 左 / 下 ${r.gaps ? `${r.gaps.top} / ${r.gaps.left} / ${r.gaps.bottom}` : '-'}`)
    const failures = judge(rows)
    if (failures.length) { console.error('❌ form-example-card FAIL:\n  ' + failures.join('\n  ')); process.exit(1) }
    console.log('✅ form-example-card PASS(4 處表單範例在卡片裡、卡片四邊 loose、按鈕下方 = 卡片底內距)')
  } catch (error) {
    if (error instanceof StoryRenderInstrumentError) { console.error(`✗ ${INSTRUMENT_FAIL_MARKER}:${error.message}`); process.exit(1) }
    throw error
  }
}
