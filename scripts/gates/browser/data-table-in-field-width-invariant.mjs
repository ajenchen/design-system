#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/DataTable/data-table.spec.md#十之一、放進 Field 「在 Field 裡**寬 = 控件列寬**、與上下的輸入框同寬,欄寬再照「六之二」長滿;產品不用寫 `w-full`。consumer 的 `className` 照樣蓋得過(要窄就寫寬度)。不在 Field 裡不受影響。」
 * @gate-contract
 *   保證: DataTable 放進 Field 當控件時是整塊控件,**表格最外層的寬 = Field 控件列的寬**(與上下的輸入框同寬),欄寬再長滿
 *         (data-table.spec.md「十之一、放進 Field」;field.spec.md「Control area:Inline vs Block」;BL-123)。
 *         量 DataTable 展示「放進 Field 的寬度驗證」(test-only,_in-field-width-fixture.tsx):
 *           vertical / horizontal / paginated —— 最外層寬 = 控件列寬(±0.5px),表頭各欄合計 = 表格內寬(欄長滿,±1px);
 *           consumer-width —— consumer 寫 `w-80` 照 consumer(320px;field.tsx「consumer 顯式指定 > primitive 自我宣告」);
 *           outside-field —— 不在 Field、放在橫排 flex 裡不受影響,照舊依內容寬:比容器窄,而且表頭各欄合計 = 表格內寬(欄沒被拉長)。
 *             不寫死寬度:欄寬設 160 / 120 / 100,實測每欄 161 / 121 / 101、整張 385(2026-12-01 規格核對),依內容寬的寬由表格自己算,
 *             閘只問「有沒有被撐到容器寬」(第一版寫死 380 + 2 = 382,正常那一輪就紅)。
 *         另量真實範例 Dialog 展示「開著換寬度:新增事件或任務」:打開、切「任務」(lg)、等換寬過渡跑完,子任務表寬 = 控件列寬
 *         (de2949cd 建置實測:控件列 606 = 640 − 左右框線 1×2 − 左右 loose 16×2,表格 606;對照組 426;BL-123)。
 *   紅: 任一格不符 → 指名格子、量到的寬與應為的寬,exit 1。
 *   綠: 全部成立,而且每次都跑的對照組也成立:第二輪在**頁面渲染之前**(addInitScript)注入
 *       `[data-field-slot="control"] > * { width: auto !important }`(= 修前:控件列裡的表格依內容寬),vertical / horizontal / paginated
 *       與 Dialog 範例都必須紅 —— 沒紅 = 這支閘量不到修前的樣子,判儀器失效(INSTRUMENT-FAIL,exit 1),不讀成通過。
 *       必須在渲染前:表格渲染完就把欄寬寫成固定 px(219 / 180 / 159),之後才把外層改回依內容寬,寬度仍是 560 —— 第一版在渲染後注入,
 *       三格紅不起來(2026-12-01 規格核對抓到;渲染前注入三格都變 385)。
 *   量法: 靜態站開 story(openStory:渲染完成、版面靜止);讀 getBoundingClientRect(M32 量像素不量 class);Dialog 範例點開、點「任務」
 *         之後等表格本身出現再 settleAfterInteraction(等寬度過渡與欄寬重算停下),不用固定睡眠。
 *   --selftest: 判定表(純函式,不開瀏覽器):修後形狀必綠;修前形狀(表格 = 欄寬合計)、欄沒長滿、consumer 寬被蓋掉、Field 外被撐滿各自必紅;
 *         缺量測必判儀器失效;對照組判定(controlRedEnough)缺任何一格必判沒紅。
 * 用法:node scripts/gates/browser/data-table-in-field-width-invariant.mjs [--static=<storybook-static dir>] [--selftest]
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  INSTRUMENT_FAIL_MARKER, launchBrowserOrSkip, openStory, requireFreshStorybookBuild, settleAfterInteraction, StoryRenderInstrumentError,
} from '../../lib/launch-browser.mjs'
import { SUBPIXEL_TOLERANCE_PX, GEOMETRY_TOLERANCE_PX } from '../../lib/browser-gate-limits.mjs' // 同值只留一份(BL-279)
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { isDirectRun } from '../../lib/direct-run.mjs'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const staticArg = process.argv.find((a) => a.startsWith('--static='))
const STATIC = path.resolve(staticArg ? staticArg.slice('--static='.length) : path.join(REPO, 'storybook-static'))
const SETTLE_FRAMES = 10 // 與其他瀏覽器閘同值(named-constant-drift 閘:同名常數不得有第二個值)
const EDGE_TOL_PX = SUBPIXEL_TOLERANCE_PX
const SUM_TOL_PX = GEOMETRY_TOLERANCE_PX

export const FIXTURE_STORY = 'design-system-components-datatable-展示--in-field-width-contract'
export const DIALOG_STORY = 'design-system-components-dialog-展示--resize-while-open'
// @value-role: fixture — 夾具 consumer-width 那格寫的 w-80 換成 px;值跟著夾具走,容差另有 EDGE_TOL_PX
const CONSUMER_WIDTH_PX = 320 // 夾具 consumer-width 那格的 `w-80`
/** 對照組注入的樣式(修前:控件列裡的表格依內容寬);以 data-gate-control 標記,量之前先確認它真的在頁面上 */
const CONTROL_MARK = 'data-table-in-field-width'
export const FILL_CASES = Object.freeze(['vertical', 'horizontal', 'paginated', 'dialog'])

// ── 判定(純函式)─────────────────────────────────────────────────────────────
/**
 * @param {Record<string, { found: boolean, outer?: number, slot?: number, inner?: number, headers?: number, container?: number }>} m  各格量到的寬(px)
 *   outer = 表格最外層寬;slot = Field 控件列內容寬(outside-field 沒有);inner = 表格根的內寬(扣框);headers = 表頭各欄寬合計;
 *   container = 最外層的父容器寬(Field 裡 = 控件列、outside-field = 夾具那一格)
 * @returns {{ failures: { case: string, message: string }[], instrument: string[] }}
 */
export function judge(m) {
  const failures = []
  const instrument = []
  const need = (id, keys) => {
    const c = m?.[id]
    if (!c?.found) { instrument.push(`「${id}」那一格找不到表格`); return null }
    const miss = keys.filter((k) => !Number.isFinite(c[k]))
    if (miss.length) { instrument.push(`「${id}」沒量到 ${miss.join(' / ')}`); return null }
    return c
  }
  for (const id of FILL_CASES) {
    const c = need(id, ['outer', 'slot', 'inner', 'headers'])
    if (!c) continue
    if (Math.abs(c.outer - c.slot) > EDGE_TOL_PX) {
      failures.push({ case: id, message: `「${id}」表格寬 ${c.outer}px ≠ 控件列寬 ${c.slot}px —— 放進 Field 的表格要撐滿控件列(data-table.spec.md「十之一」)` })
    } else if (Math.abs(c.headers - c.inner) > SUM_TOL_PX) {
      failures.push({ case: id, message: `「${id}」表頭各欄合計 ${c.headers}px ≠ 表格內寬 ${c.inner}px —— 表格撐滿了但欄沒長滿(右邊留空白)` })
    }
  }
  const consumer = need('consumer-width', ['outer'])
  if (consumer && Math.abs(consumer.outer - CONSUMER_WIDTH_PX) > EDGE_TOL_PX) {
    failures.push({ case: 'consumer-width', message: `「consumer-width」consumer 寫了 w-80,表格寬 ${consumer.outer}px ≠ ${CONSUMER_WIDTH_PX}px —— consumer 顯式指定要蓋過元件的自我宣告` })
  }
  // Field 外:依內容寬 = 比容器窄、而且欄沒被拉長(表頭合計 = 內寬)。寬度本身由表格自己算(實測 385,不寫死)
  const outside = need('outside-field', ['outer', 'inner', 'headers', 'container'])
  if (outside && outside.outer >= outside.container - EDGE_TOL_PX) {
    failures.push({ case: 'outside-field', message: `「outside-field」不在 Field 裡的表格寬 ${outside.outer}px = 容器寬 ${outside.container}px —— 被撐滿了,Field 以外不得受影響(應依內容寬)` })
  } else if (outside && Math.abs(outside.headers - outside.inner) > SUM_TOL_PX) {
    failures.push({ case: 'outside-field', message: `「outside-field」表頭各欄合計 ${outside.headers}px ≠ 表格內寬 ${outside.inner}px —— 依內容寬的表格不該有空白或被裁` })
  }
  return { failures, instrument }
}

/** 對照組(控件列裡的表格改回依內容寬)必須讓每個撐滿格都紅;回傳沒紅的格子(空 = 對照組成立)。 */
export function controlRedEnough(result) {
  return FILL_CASES.filter((id) => !result.failures.some((f) => f.case === id))
}

function selftest() {
  let ok = true
  const expect = (cond, msg) => { if (!cond) { console.error(`✗ selftest:${msg}`); ok = false } }
  // 數字取自 2026-12-01 規格核對在 de2949cd 建置上的實測(夾具容器 560、標籤在左那格控件列 452、Dialog lg 控件列 606)
  const filled = (slot) => ({ found: true, outer: slot, slot, inner: slot - 2, headers: slot - 2, container: slot })
  const good = () => ({
    vertical: filled(560), horizontal: filled(452), paginated: filled(560), dialog: filled(606),
    'consumer-width': { found: true, outer: 320 }, 'outside-field': { found: true, outer: 385, inner: 383, headers: 383, container: 560 },
  })
  const g = judge(good())
  expect(g.failures.length === 0 && g.instrument.length === 0, `修後形狀應綠,實得 ${JSON.stringify(g)}`)
  // 修前(對照組實測):控件列裡的表格依內容寬 —— 夾具三格 385、Dialog 範例 426(控件列 606)
  const before = good()
  for (const id of ['vertical', 'horizontal', 'paginated']) Object.assign(before[id], { outer: 385, inner: 383, headers: 383 })
  Object.assign(before.dialog, { outer: 426, inner: 424, headers: 424 })
  const b = judge(before)
  expect(controlRedEnough(b).length === 0, `修前形狀應四格都紅,沒紅 ${controlRedEnough(b).join(', ')}`)
  const one = (mut) => { const m = good(); mut(m); return judge(m) }
  expect(one((m) => { m.vertical.headers = 383 }).failures.some((f) => f.case === 'vertical' && f.message.includes('欄沒長滿')), '欄沒長滿應紅')
  expect(one((m) => { m['consumer-width'].outer = 560 }).failures.some((f) => f.case === 'consumer-width'), 'consumer 寬被蓋掉應紅')
  expect(one((m) => { Object.assign(m['outside-field'], { outer: 560, inner: 558, headers: 558 }) }).failures.some((f) => f.case === 'outside-field'), 'Field 外被撐滿應紅')
  expect(one((m) => { m['outside-field'].headers = 300 }).failures.some((f) => f.case === 'outside-field'), 'Field 外表頭合計 ≠ 內寬應紅')
  expect(one((m) => { delete m['outside-field'].container }).instrument.length > 0, 'Field 外缺容器寬應判儀器失效')
  expect(one((m) => { delete m.dialog }).instrument.length > 0, '缺一格應判儀器失效')
  expect(one((m) => { m.paginated.headers = undefined }).instrument.length > 0, '缺量測值應判儀器失效')
  expect(controlRedEnough(g).length === FILL_CASES.length, '修後形狀當對照組結果時應判「沒紅」')
  console.log(ok ? '✅ data-table-in-field-width selftest PASS' : '❌ data-table-in-field-width selftest FAIL')
  return ok
}

// ── 量測 ─────────────────────────────────────────────────────────────────────
/** 頁面端:量一張表(表格根 = 帶 aria-label 的那一個;最外層 = 控件列 / 容器的直接子項裡包著它的那一個)。**以 evaluate 序列化傳入,不得引用外部變數。** */
function readTable({ scope, label }) {
  const host = scope ? document.querySelector(scope) : document
  const tableRoot = host?.querySelector(`[aria-label="${label}"]`)
  if (!tableRoot) return { found: false }
  const slot = tableRoot.closest('[data-field-slot="control"]')
  const container = slot ?? tableRoot.closest('[data-in-field-case]')
  let outer = tableRoot
  while (outer.parentElement && outer.parentElement !== container) outer = outer.parentElement
  const round = (v) => Math.round(v * 100) / 100
  const cs = getComputedStyle(tableRoot)
  const inner = tableRoot.getBoundingClientRect().width - parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth)
  // 表頭各欄:每個 data-column-id 取第一個看得見的(三區 / 量寬用的隱形副本不重複算)
  const seen = new Set()
  let headers = 0
  for (const h of tableRoot.querySelectorAll('[role="columnheader"][data-column-id]')) {
    const id = h.getAttribute('data-column-id')
    if (seen.has(id) || h.getClientRects().length === 0 || getComputedStyle(h).visibility === 'hidden') continue
    seen.add(id)
    headers += h.getBoundingClientRect().width
  }
  const out = {
    found: true, outer: round(outer.getBoundingClientRect().width), inner: round(inner), headers: seen.size ? round(headers) : NaN,
    container: container ? round(container.getBoundingClientRect().width) : NaN,
  }
  if (slot) {
    const ss = getComputedStyle(slot)
    out.slot = round(slot.getBoundingClientRect().width - parseFloat(ss.paddingLeft) - parseFloat(ss.paddingRight) - parseFloat(ss.borderLeftWidth) - parseFloat(ss.borderRightWidth))
  }
  return out
}

/**
 * 頁面端(addInitScript,文件一開始就跑):對照組 —— 控件列裡的表格改回依內容寬(= 修前)。**必須在渲染之前**:
 * 表格渲染完就把每一欄的寬寫成固定 px,之後才改外層,外層仍被那些 px 撐在原寬(第一版在渲染後注入,三格紅不起來)。
 */
function shrinkToContentAtStart(mark) {
  const add = () => {
    if (document.querySelector(`style[data-gate-control="${mark}"]`)) return true
    const root = document.head || document.documentElement
    if (!root) return false // init script 跑的時候文件可能還沒有根節點:等它出現(仍在任何 script 執行之前)
    const style = document.createElement('style')
    style.setAttribute('data-gate-control', mark)
    style.textContent = '[data-field-slot="control"] > * { width: auto !important; }'
    root.appendChild(style)
    return true
  }
  if (!add()) new MutationObserver((_, observer) => { if (add()) observer.disconnect() }).observe(document, { childList: true, subtree: true })
}
async function assertControlInjected(page, what) {
  const ok = await page.evaluate((mark) => !!document.querySelector(`style[data-gate-control="${mark}"]`), CONTROL_MARK)
  if (!ok) throw new StoryRenderInstrumentError(`對照組的樣式沒有在頁面上(${what})—— 量到的不是修前的樣子`)
}

async function measureFixture(page, origin, { control }) {
  const url = `${origin}/iframe.html?id=${encodeURIComponent(FIXTURE_STORY)}&viewMode=story`
  await openStory(page, url, { waitFor: '[data-in-field-case="outside-field"] [role="columnheader"]', label: FIXTURE_STORY, settleFrames: SETTLE_FRAMES })
  if (control) await assertControlInjected(page, FIXTURE_STORY)
  const out = {}
  for (const id of ['vertical', 'horizontal', 'paginated', 'consumer-width', 'outside-field']) {
    out[id] = await page.evaluate(readTable, { scope: `[data-in-field-case="${id}"]`, label: '子任務' })
  }
  return out
}

async function measureDialog(page, origin, { control }) {
  const url = `${origin}/iframe.html?id=${encodeURIComponent(DIALOG_STORY)}&viewMode=story`
  await openStory(page, url, { label: DIALOG_STORY, settleFrames: SETTLE_FRAMES })
  if (control) await assertControlInjected(page, DIALOG_STORY)
  await page.mouse.move(0, 0)
  await page.locator('#storybook-root button[aria-haspopup="dialog"]').first().click()
  await page.waitForSelector('body > [role="dialog"] [role="radio"]', { timeout: 10_000 })
  // 類型的分段控制(Radix ToggleGroup 單選,每一顆 role=radio):點「任務」→ 對話框換到 lg、下面多一張子任務表
  await page.locator('body > [role="dialog"] [role="radio"]').filter({ hasText: /^任務$/ }).first().click()
  await page.waitForSelector('body > [role="dialog"] [aria-label="子任務"] [role="columnheader"]', { timeout: 10_000 })
  const s = await settleAfterInteraction(page, { frames: SETTLE_FRAMES })
  if (!s.ok) throw new StoryRenderInstrumentError('切到「任務」之後換寬過渡 / 欄寬重算等不到靜止')
  return page.evaluate(readTable, { scope: 'body > [role="dialog"]', label: '子任務' })
}

async function measure() {
  if (!staticArg) {
    requireFreshStorybookBuild(STATIC, [
      'packages/design-system/src/components/DataTable/data-table.tsx',
      'packages/design-system/src/components/DataTable/_in-field-width-fixture.tsx',
      'packages/design-system/src/components/DataTable/data-table.stories.tsx',
      'packages/design-system/src/components/Field/field.tsx',
      'packages/design-system/src/components/Dialog/dialog.stories.tsx',
    ])
  }
  const server = await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html' })
  const browser = await launchBrowserOrSkip()
  if (!browser) { await server.stop(); return null }
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    const clean = { ...(await measureFixture(page, server.origin, { control: false })), dialog: await measureDialog(page, server.origin, { control: false }) }
    // 對照組那一輪:之後每一次導覽,文件一開始就注入(正常那一輪已量完,不受影響;沙箱的 Chromium 是 --single-process,不另開分頁)
    await page.addInitScript(shrinkToContentAtStart, CONTROL_MARK)
    const control = { ...(await measureFixture(page, server.origin, { control: true })), dialog: await measureDialog(page, server.origin, { control: true }) }
    return { clean, control }
  } finally { await browser.close(); await server.stop() }
}

const isMain = isDirectRun(import.meta.url)
if (isMain) {
  if (process.argv.includes('--selftest')) process.exit(selftest() ? 0 : 1)
  try {
    const m = await measure()
    if (m === null) process.exit(0) // launchBrowserOrSkip 已印 SKIPPED-ENV / INSTRUMENT-FAIL 判定
    for (const [id, c] of Object.entries(m.clean)) {
      console.log(`  ${id.padEnd(15)} 表格 ${c.outer ?? '-'}px  控件列 ${c.slot ?? '—'}px  表頭合計 ${c.headers ?? '-'} / 內寬 ${c.inner ?? '-'}  | 對照組表格 ${m.control[id]?.outer ?? '-'}px`)
    }
    const clean = judge(m.clean)
    const control = judge(m.control)
    const missing = controlRedEnough(control)
    const instrument = [...clean.instrument, ...control.instrument.map((s) => `(對照組)${s}`)]
    if (missing.length) instrument.push(`對照組(控件列裡的表格改回依內容寬)沒紅在:${missing.join(', ')} —— 這支閘量不到修前的樣子`)
    if (instrument.length) { console.error(`✗ ${INSTRUMENT_FAIL_MARKER}:\n  ${instrument.join('\n  ')}`); process.exit(1) }
    if (clean.failures.length) { console.error('❌ data-table-in-field-width FAIL:\n  ' + clean.failures.map((f) => f.message).join('\n  ')); process.exit(1) }
    console.log(`✅ data-table-in-field-width PASS(Field 裡的表格 = 控件列寬、欄長滿;consumer 寫寬照 consumer;Field 外不受影響;對照組四格都紅)`)
  } catch (error) {
    if (error instanceof StoryRenderInstrumentError) { console.error(`✗ ${INSTRUMENT_FAIL_MARKER}:${error.message}`); process.exit(1) }
    throw error
  }
}
