#!/usr/bin/env node
/**
 * @implements packages/design-system/src/tokens/elevation/elevation.spec.md#在浮層上捲動 「指標停在浮層上捲動、浮層自己沒東西可捲時,捲的是錨點所在的捲動區」
 * @gate-contract
 *   保證: 指標(滑鼠滾輪 / 手指)停在錨定浮層上捲動時(elevation.spec.md「在浮層上捲動」):
 *         F  選取後跟著文字走的小浮層:指標停在編輯區不動、一直捲,浮層移到指標底下之後照樣捲得下去(對話框裡);
 *         W  Popover / DropdownMenu / HoverCard / Tooltip、浮層裡再開的浮層 → 錨點所在的捲動區跟著捲,對話框內外都是;
 *         T  手指在浮層上滑 → 同上;
 *         N  不該捲的不捲:浮層自己有東西可捲(捲自己、到底也不外流)、模態浮層的背景、右鍵選單、手指落在 touch-action: none 的零件。
 *   紅: 任一格的捲動區位移方向不符 → 指名那一格並 exit 1。修法前 F 停在浮層蓋上指標的那一刻,W / T 全部 0。
 *       `--selftest` 把原始碼弄壞再打包,各自必須讓指定的格紅、其他格照綠:
 *       (a) handoff 不接手(修前)  → F / W / T 紅   (b) own 不看浮層自己有沒有得捲 → N-own 紅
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

/** moves:捲動區應該動(true)還是不動(false);own:浮層自己的捲動區應該動 */
const CASES = [
  { id: 'F-follow', q: 'dialog:popover', input: 'follow', moves: true, what: '指標停在編輯區一直捲,小浮層移到指標底下之後照樣捲得下去' },
  { id: 'W-dialog-popover', q: 'dialog:popover', moves: true, what: '對話框裡、指標停在 Popover 上' },
  { id: 'W-dialog-nested', q: 'dialog:nested', moves: true, what: '對話框裡、指標停在 Popover 裡再開的 Popover 上' },
  { id: 'W-dialog-dropdown', q: 'dialog:dropdown', moves: true, what: '對話框裡、指標停在 DropdownMenu 上' },
  { id: 'W-dialog-hover-card', q: 'dialog:hover-card', moves: true, what: '對話框裡、指標停在 HoverCard 上' },
  { id: 'W-dialog-tooltip', q: 'dialog:tooltip', moves: true, what: '對話框裡、指標停在 Tooltip 上' },
  { id: 'W-page-popover', q: 'page:popover', moves: true, what: '頁面內部的捲動區、指標停在 Popover 上' },
  { id: 'T-dialog-popover', q: 'dialog:popover', input: 'touch', moves: true, what: '對話框裡、手指在 Popover 上滑' },
  { id: 'T-page-dropdown', q: 'page:dropdown', input: 'touch', moves: true, what: '頁面內部的捲動區、手指在 DropdownMenu 上滑' },
  { id: 'N-own', q: 'dialog:own-scroll', moves: false, own: true, what: '浮層自己有清單可捲 → 捲清單,到底也不帶著背景跑' },
  { id: 'N-modal', q: 'page:popover-modal', moves: false, what: '模態 Popover → 背景不捲' },
  { id: 'N-context-menu', q: 'page:context-menu', open: 'contextmenu', moves: false, what: '右鍵選單 → 背景不捲' },
  { id: 'N-touch-none', q: 'dialog:touch-none', input: 'touch', at: '#drag', moves: false, what: '手指落在自己管手勢的零件 → 背景不捲' },
]
const POSITIVE = CASES.filter((c) => c.moves).map((c) => c.id)

/** 原始碼突變(lib/storybook-css-fixture.mjs mutate):每一種正好改一處 */
const MUTATIONS = [
  { name: 'handoff', what: '不接手(修前)', from: 'if (known) return', to: 'return', mustFail: POSITIVE },
  { name: 'own', what: '不看浮層自己有沒有得捲', from: 'if (overflows(el, axis)) return true', to: '', mustFail: ['N-own'] },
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
const browser = await launchBrowserOrSkip({}, {})
const page = await browser.newPage({ viewport: { width: 1000, height: 700 }, reducedMotion: 'reduce', hasTouch: true })
const cdp = await page.context().newCDPSession(page)

const STATE = () => ({
  pane: document.getElementById('pane').scrollTop,
  own: document.getElementById('own')?.scrollTop ?? null,
  scrollable: document.getElementById('pane').scrollHeight > document.getElementById('pane').clientHeight + 1,
})
const HIT = ([x, y]) => !!document.elementFromPoint(x, y)?.closest('#layer')
const centre = async (selector) => {
  const box = await page.locator(selector).boundingBox()
  return [box.x + box.width / 2, box.y + box.height / 2]
}
/** 連續兩個影格 scrollTop 不變才讀 */
const settled = () => page.evaluate(() => new Promise((done) => {
  const read = () => `${document.getElementById('pane').scrollTop}/${document.getElementById('own')?.scrollTop}`
  let last = read(); let still = 0
  const tick = () => { const now = read(); still = now === last ? still + 1 : 0; last = now; if (still >= 3) done(); else requestAnimationFrame(tick) }
  requestAnimationFrame(tick)
}))

async function runCase(fx, c) {
  const fail = (reason) => new StoryRenderInstrumentError({ storyId: `夾具 ${c.id}`, url: c.q, kind: 'precondition', reason, failedRequests: [] })
  await page.mouse.move(2, 2)
  await openStory(page, `${fx.url}?case=${encodeURIComponent(c.q)}`, { waitFor: c.open ? '#anchor' : '#layer', settleFrames: 5, notFound: fx.notFound, label: `夾具 ${c.id}` })
  if (c.open) { await page.locator('#anchor').click({ button: 'right' }); await page.locator('#layer').waitFor() }
  await settled()
  const before = await page.evaluate(STATE)
  if (!before.scrollable) throw fail('捲動區捲不動')

  if (c.input === 'follow') {
    // 指標停在小浮層上方兩格的地方:捲兩格後浮層移上來蓋住它,之後的滾輪都落在它身上
    const [x, y] = await centre('#layer')
    const at = [x, y - STEP_PX * 2]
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
  // 自己有清單的那一格多捲到底,再接著捲
  const steps = c.own ? 60 : STEPS
  if (c.input === 'touch') {
    const send = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: y == null ? [] : [{ x: at[0], y }] })
    await send('touchStart', at[1])
    for (let i = 1; i <= steps; i++) await send('touchMove', at[1] - i * STEP_PX / 2)
    await send('touchEnd')
  } else {
    await page.mouse.move(...at)
    for (let i = 0; i < steps; i++) await page.mouse.wheel(0, c.own ? STEP_PX * 4 : STEP_PX)
  }
  await settled()
  const after = await page.evaluate(STATE)
  const moved = after.pane - before.pane
  const problems = []
  if (c.moves ? moved < STEP_PX : moved !== 0) problems.push(c.moves ? '捲動區沒有跟著捲' : '捲動區不該動')
  if (c.own && !(after.own > before.own)) problems.push('浮層自己的清單沒有捲')
  return { ok: !problems.length, detail: `${problems.join('、')}${problems.length ? ':' : ''}捲動區 ${before.pane} → ${after.pane}${c.own ? `、清單 ${before.own} → ${after.own}` : ''}` }
}

async function runAll(mutation) {
  const fx = await startStorybookCssFixture(STATIC, { source: SOURCE, label: '浮層捲動夾具', title: '浮層捲動夾具', ...(mutation ? { mutate: mutatorOf(mutation) } : {}) })
  try {
    const rows = []
    for (const c of CASES) rows.push({ ...c, ...(await runCase(fx, c)) })
    return rows
  } finally { await fx.stop() }
}

let exitCode = 0
try {
  if (!SELFTEST) {
    const rows = await runAll()
    for (const r of rows) console.log(`${r.ok ? '✓' : '✗'} ${r.id} ${r.what} | ${r.detail}`)
    const bad = rows.filter((r) => !r.ok).length
    console.log(bad ? `\n✗ overlay-scroll-handoff-invariant:${bad} / ${rows.length} 格不符(規格:packages/design-system/src/tokens/elevation/elevation.spec.md「在浮層上捲動」)` : `\n✅ overlay-scroll-handoff-invariant:${rows.length} 格全過`)
    exitCode = bad ? 1 : 0
  } else {
    let broken = 0
    for (const mutation of MUTATIONS) {
      const red = (await runAll(mutation)).filter((r) => !r.ok).map((r) => r.id)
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
  await browser.close()
}
process.exit(exitCode)
