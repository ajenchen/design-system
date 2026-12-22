#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/PeoplePicker/people-picker.spec.md#E. 共享 SSOT 「互動:滑過 / 聚焦頭像只出名片,**不出移除 ×**」 sha:75c115a81c23
 * @implements-reviewed 2026-12-22: 「E. 共享 SSOT」只改出處標示:「**搜尋預設模式(2026-05-15 原記 user 拍板〔UD-J37〕,查無原話 —— 2026-12-22 改標 AI 推導,BL-269)**:多選系列 default `searchIn='menu'`(panel-top search)。」;本檔守的互動沒變
 * @gate-contract
 *   保證: PeoplePicker「多人只選 1 位」降階成單人樣子,**互動也跟單人一樣** —— 編輯態滑過頭像只出名片、沒有移除 ×
 *         (people-picker.spec.md §C「互動」列、§E「互動」列;BL-098。user 2026-11-30 逐字:「為何這個 people picker 明明只有顯示一個人，
 *         但是 hover 上去頭像會出現x? 不合理吧？root cause 是啥？何時改壞的？」「要確保 ssot」)。
 *         量 PeoplePicker 展示「單人與多人只選 1 位對照驗證」(test-only),三對:
 *           多人 1 位・浮層內搜尋 vs 單人欄位;多人 1 位・欄位內搜尋 vs 單人欄位;MultiPersonDisplay 剩 1 人(傳了 onRemove)vs PersonDisplay。
 *         每一格滑過頭像之後:(1) 那一格沒有任何移除鈕(`[data-collection-remove]`);(2) × 會出現的位置(頭像右緣 −2、上緣 +5,
 *         AvatarDismissOverlay 的中心)點下去不是按鈕;(3) 頭像在格子裡的位置與大小與基準相同,而且頭像那一塊(頭像盒 + × 會凸出的
 *         上 1px / 右 4px)與基準逐像素相同(pixelmatch,色差門檻 0.1,差異像素必須是 0)。
 *   紅: 任一格有移除鈕 / × 位置是按鈕 / 頭像位置或大小與基準不同 / 有像素不同 → 指名格子與量到的值,exit 1。
 *   綠: 全部成立,而且每次都跑的兩面對照也成立:
 *         (a) 儀器對照:同頁兩人的頭像堆疊滑過第一顆頭像,看得到它的 ×(不透明度 1、× 正中央點下去就是它)—— 證明滑過真的生效,
 *             否則「沒看到 ×」只是沒滑過(M32「儀器要先有對照組」、M37「沒觀察到 ≠ 沒發生」);
 *         (b) 對照組:另開一次頁面,從堆疊複製真的 ×(連同修前的 `relative inline-flex group/avatar` 外層)放回三個受測格 —— 這就是
 *             2026-08-02 ccf83b24 到 2026-12-01 的 DOM —— 三格都必須紅在 (1)(2)(3)。
 *       任一對照不成立 = 儀器失效(INSTRUMENT-FAIL,exit 1),不讀成通過。
 *   量法: 靜態站開 story(openStory:渲染完成、圖片就緒、版面靜止);每格量之前 parkPointer 並等上一格的名片卡(HoverCard 關閉延遲)
 *         真的不見了,免得蓋到下一格;page.mouse.move 到頭像正中央 → settleAfterInteraction → 讀 DOM / elementFromPoint →
 *         page.screenshot(clip) 用 pngjs 解碼、pixelmatch 比。每格包一層固定高的 `data-sole-person-case`(整數高),兩格頭像的小數位相同,
 *         光柵化結果才可比。沒有固定睡眠當「已滑過」「已就緒」的代理。
 *   --selftest: 判定表(純函式,不開瀏覽器):正確形狀必綠;修前形狀(有移除鈕 / × 位置是按鈕 / 像素不同 / 頭像位置不同)各自必紅;
 *         缺量測、儀器對照沒看到 × 必判儀器失效;對照組判定(controlRedEnough)缺任何一族必判沒紅。
 * 用法:node scripts/gates/browser/people-picker-sole-person-parity-invariant.mjs [--static=<storybook-static dir>] [--selftest]
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PNG } from 'pngjs'
import pixelmatch from 'pixelmatch'
import {
  INSTRUMENT_FAIL_MARKER, launchBrowserOrSkip, openStory, parkPointer, requireFreshStorybookBuild, settleAfterInteraction, StoryRenderInstrumentError,
} from '../../lib/launch-browser.mjs'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { isDirectRun } from '../../lib/direct-run.mjs'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const staticArg = process.argv.find((a) => a.startsWith('--static='))
const STATIC = path.resolve(staticArg ? staticArg.slice('--static='.length) : path.join(REPO, 'storybook-static'))
const SETTLE_FRAMES = 10 // 與其他瀏覽器閘同值(named-constant-drift 閘:同名常數不得有第二個值)
const GEOMETRY_TOL_PX = 0.01
/** 頭像那一塊往外多拍的範圍 = AvatarDismissOverlay 凸出頭像盒的部分(person-display.tsx:top −1 / right −4,AVATAR_DISMISS_OVERLAY_PX) */
const CROP_OUT = Object.freeze({ top: 1, right: 4 })

export const STORY = 'design-system-components-peoplepicker-展示--sole-person-parity-contract'
export const PAIRS = Object.freeze([
  { subject: 'multi-menu', reference: 'single', what: '多人只選 1 位(浮層內搜尋)vs 單人欄位' },
  { subject: 'multi-trigger', reference: 'single', what: '多人只選 1 位(欄位內搜尋)vs 單人欄位' },
  { subject: 'display-multi', reference: 'display-single', what: 'MultiPersonDisplay 剩 1 人(傳了 onRemove)vs PersonDisplay' },
])
export const INSTRUMENT_CASE = 'stack'
const MEASURED_CASES = [...new Set(PAIRS.flatMap((p) => [p.reference, p.subject]))]

// ── 判定(純函式;CLI 與 selftest 共用)─────────────────────────────────────────
/**
 * @param {{ cases: Record<string, { found: boolean, geom?: { dx: number, dy: number, w: number, h: number }, removes?: number, hitButton?: boolean, hit?: string }>,
 *           pairs: { subject: string, reference: string, diffPixels?: number, sizeMismatch?: boolean }[],
 *           instrument: { found: boolean, xVisible?: boolean, xHit?: boolean } }} m
 * @returns {{ failures: { case: string, kind: 'remove' | 'hit' | 'geometry' | 'pixel', message: string }[], instrument: string[] }}
 */
export function judge(m) {
  const failures = []
  const instrument = []
  if (!m?.instrument?.found) instrument.push(`儀器對照「${INSTRUMENT_CASE}」那一格找不到頭像`)
  else if (!m.instrument.xVisible || !m.instrument.xHit) {
    instrument.push(`儀器對照失效:兩人頭像堆疊滑過第一顆頭像,× ${m.instrument.xVisible ? '看得到' : '看不到'}、正中央${m.instrument.xHit ? '' : '不'}是它 —— 滑過沒生效,「沒看到 ×」不算證據`)
  }
  for (const id of MEASURED_CASES) {
    const c = m?.cases?.[id]
    if (!c?.found) { instrument.push(`「${id}」那一格找不到頭像`); continue }
    if (!Number.isInteger(c.removes) || typeof c.hitButton !== 'boolean') { instrument.push(`「${id}」沒量到移除鈕數或 × 位置`); continue }
    if (c.removes > 0) failures.push({ case: id, kind: 'remove', message: `「${id}」滑過頭像後那一格有 ${c.removes} 個移除鈕([data-collection-remove])—— 單人樣子不該有 ×(§C / §E「互動」列)` })
    if (c.hitButton) failures.push({ case: id, kind: 'hit', message: `「${id}」× 會出現的位置點下去是按鈕(${c.hit})` })
  }
  for (const p of PAIRS) {
    const s = m?.cases?.[p.subject]
    const r = m?.cases?.[p.reference]
    if (!s?.found || !r?.found || !s.geom || !r.geom) continue // 上面已判儀器失效
    const off = ['dx', 'dy', 'w', 'h'].filter((k) => Math.abs(s.geom[k] - r.geom[k]) > GEOMETRY_TOL_PX)
    if (off.length) {
      failures.push({ case: p.subject, kind: 'geometry', message: `${p.what}:頭像在格子裡的位置 / 大小不同(${off.map((k) => `${k} ${s.geom[k]} vs ${r.geom[k]}`).join('、')})—— §E 單人 ↔ 多人 1 位必對齊` })
      continue // 位置不同時逐像素比沒有意義
    }
    const pair = m.pairs?.find((x) => x.subject === p.subject && x.reference === p.reference)
    if (!pair || (!Number.isInteger(pair.diffPixels) && !pair.sizeMismatch)) { instrument.push(`${p.what}:沒量到像素差`); continue }
    if (pair.sizeMismatch) failures.push({ case: p.subject, kind: 'pixel', message: `${p.what}:頭像那一塊的截圖大小不同` })
    else if (pair.diffPixels > 0) failures.push({ case: p.subject, kind: 'pixel', message: `${p.what}:頭像那一塊有 ${pair.diffPixels} 個像素與基準不同` })
  }
  return { failures, instrument }
}

/** 對照組(放回修前的 ×)必須在每個受測格紅在 remove / hit / pixel 三族;回傳沒紅的清單(空 = 對照組成立)。 */
export function controlRedEnough(result) {
  const missing = []
  for (const p of PAIRS) for (const kind of ['remove', 'hit', 'pixel']) {
    if (!result.failures.some((f) => f.case === p.subject && f.kind === kind)) missing.push(`${p.subject}/${kind}`)
  }
  return missing
}

function selftest() {
  let ok = true
  const expect = (cond, msg) => { if (!cond) { console.error(`✗ selftest:${msg}`); ok = false } }
  const geom = { dx: 13, dy: 8, w: 24, h: 24 }
  const goodCase = () => ({ found: true, geom: { ...geom }, removes: 0, hitButton: false, hit: 'DIV' })
  const good = () => ({
    cases: Object.fromEntries(MEASURED_CASES.map((id) => [id, goodCase()])),
    pairs: PAIRS.map((p) => ({ subject: p.subject, reference: p.reference, diffPixels: 0 })),
    instrument: { found: true, xVisible: true, xHit: true },
  })
  const g = judge(good())
  expect(g.failures.length === 0 && g.instrument.length === 0, `正確形狀應綠,實得 ${JSON.stringify(g)}`)
  // 修前形狀:三個受測格都有 ×(ccf83b24 → 2026-12-01)
  const before = good()
  for (const p of PAIRS) { Object.assign(before.cases[p.subject], { removes: 1, hitButton: true, hit: 'BUTTON「移除 Alice Chen」' }); before.pairs.find((x) => x.subject === p.subject).diffPixels = 97 }
  const b = judge(before)
  expect(controlRedEnough(b).length === 0, `修前形狀應三格都紅在 remove / hit / pixel,缺 ${controlRedEnough(b).join(', ')}`)
  const one = (mut) => { const m = good(); mut(m); return judge(m) }
  expect(one((m) => { m.cases['multi-menu'].removes = 1 }).failures.some((f) => f.case === 'multi-menu' && f.kind === 'remove'), '只有移除鈕應紅在 remove')
  expect(one((m) => { m.cases['multi-trigger'].hitButton = true }).failures.some((f) => f.case === 'multi-trigger' && f.kind === 'hit'), '× 位置是按鈕應紅在 hit')
  expect(one((m) => { m.pairs[2].diffPixels = 3 }).failures.some((f) => f.case === 'display-multi' && f.kind === 'pixel'), '像素不同應紅在 pixel')
  expect(one((m) => { m.cases['multi-menu'].geom.dx = 17 }).failures.some((f) => f.kind === 'geometry'), '頭像位置不同應紅在 geometry')
  expect(one((m) => { m.cases.single.removes = 1 }).failures.some((f) => f.case === 'single'), '基準格(單人)有 × 也要紅')
  expect(one((m) => { delete m.cases['multi-trigger'] }).instrument.length > 0, '缺一格應判儀器失效')
  expect(one((m) => { m.pairs[0].diffPixels = undefined }).instrument.length > 0, '缺像素差應判儀器失效')
  expect(one((m) => { m.instrument.xVisible = false }).instrument.length > 0, '儀器對照看不到 × 應判儀器失效')
  expect(controlRedEnough(g).length === PAIRS.length * 3, '正確形狀當對照組結果時應判「沒紅」')
  console.log(ok ? '✅ people-picker-sole-person-parity selftest PASS' : '❌ people-picker-sole-person-parity selftest FAIL')
  return ok
}

// ── 量測 ─────────────────────────────────────────────────────────────────────
/** 頁面端:放回修前的 ×(從堆疊複製真的那一顆,連同 `relative inline-flex group/avatar` 外層)。**以 evaluate 序列化傳入,不得引用外部變數。** */
function restorePreFixRemove({ cases, source }) {
  const real = document.querySelector(`[data-sole-person-case="${source}"] [data-collection-remove]`)
  if (!real) return { ok: false, why: '堆疊那一格沒有 × 可以複製' }
  for (const id of cases) {
    const avatar = document.querySelector(`[data-sole-person-case="${id}"] [data-avatar-size]`)
    if (!avatar) return { ok: false, why: `「${id}」找不到頭像` }
    // 頭像在 ItemPrefix(一行高格子 line-slot)裡的那一個節點 = 修前包在 group/avatar 外層裡的那一個
    let node = avatar
    while (node.parentElement && !node.parentElement.classList.contains('line-slot')) node = node.parentElement
    if (!node.parentElement) return { ok: false, why: `「${id}」找不到頭像所在的 ItemPrefix` }
    const wrapper = document.createElement('span')
    wrapper.className = 'relative inline-flex group/avatar'
    node.replaceWith(wrapper)
    wrapper.append(node, real.cloneNode(true))
  }
  return { ok: true }
}

/** 頁面端:一格的量測(滑過之後讀)。 */
function readCase({ id, instrument }) {
  const root = document.querySelector(`[data-sole-person-case="${id}"]`)
  const avatar = root?.querySelector('[data-avatar-size]')
  if (!root || !avatar) return { found: false }
  const rr = root.getBoundingClientRect()
  const r = avatar.getBoundingClientRect()
  const describe = (el) => (el ? `${el.tagName}${el.getAttribute('aria-label') ? `「${el.getAttribute('aria-label')}」` : ''}` : 'null')
  const out = {
    found: true,
    abs: { left: r.left, top: r.top, width: r.width, height: r.height },
    geom: { dx: r.left - rr.left, dy: r.top - rr.top, w: r.width, h: r.height },
    removes: root.querySelectorAll('[data-collection-remove]').length,
  }
  const hit = document.elementFromPoint(r.right - 2, r.top + 5)
  const button = hit?.closest('button, [role="button"]')
  out.hitButton = !!button && root.contains(button)
  out.hit = describe(button ?? hit)
  if (instrument) {
    const x = avatar.closest('.group\\/avatar')?.querySelector('[data-collection-remove]')
    if (x) {
      const xr = x.getBoundingClientRect()
      const at = document.elementFromPoint(xr.left + xr.width / 2, xr.top + xr.height / 2)
      out.xVisible = Number(getComputedStyle(x).opacity) === 1 && xr.width > 0
      out.xHit = !!at && x.contains(at)
    } else { out.xVisible = false; out.xHit = false }
  }
  return out
}

async function hoverAndRead(page, id, instrument = false) {
  await parkPointer(page)
  // 上一格的名片卡(HoverCard,關閉延遲 MOTION_DELAY_CLOSE_MS)真的不見了才量下一格:卡片在頭像下方,會蓋到下面幾格
  await page.waitForFunction(() => ![...document.querySelectorAll('[data-radix-popper-content-wrapper]')].some((w) => w.getClientRects().length > 0), null, { timeout: 10_000 })
  const box = await page.evaluate((cid) => {
    const a = document.querySelector(`[data-sole-person-case="${cid}"] [data-avatar-size]`)
    if (!a) return null
    const r = a.getBoundingClientRect()
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
  }, id)
  if (!box) return { found: false }
  await page.mouse.move(box.x, box.y)
  const settled = await settleAfterInteraction(page, { frames: SETTLE_FRAMES })
  if (!settled.ok) throw new StoryRenderInstrumentError(`滑過「${id}」的頭像之後版面等不到靜止`)
  const state = await page.evaluate(readCase, { id, instrument })
  if (state.found) {
    const clip = {
      x: Math.floor(state.abs.left), y: Math.floor(state.abs.top) - CROP_OUT.top,
      width: Math.ceil(state.abs.width) + CROP_OUT.right, height: Math.ceil(state.abs.height) + CROP_OUT.top,
    }
    state.png = PNG.sync.read(await page.screenshot({ clip }))
  }
  return state
}

async function measureOnce(page, origin, { control }) {
  const url = `${origin}/iframe.html?id=${encodeURIComponent(STORY)}&viewMode=story`
  await openStory(page, url, { waitFor: `[data-sole-person-case="${INSTRUMENT_CASE}"] [data-avatar-size]`, label: STORY, settleFrames: SETTLE_FRAMES })
  if (control) {
    const done = await page.evaluate(restorePreFixRemove, { cases: PAIRS.map((p) => p.subject), source: INSTRUMENT_CASE })
    if (!done.ok) throw new StoryRenderInstrumentError(`對照組放不回 ×:${done.why}`)
  }
  const cases = {}
  for (const id of MEASURED_CASES) cases[id] = await hoverAndRead(page, id)
  const instrument = await hoverAndRead(page, INSTRUMENT_CASE, true)
  await parkPointer(page)
  const pairs = PAIRS.map((p) => {
    const s = cases[p.subject]?.png
    const r = cases[p.reference]?.png
    if (!s || !r) return { subject: p.subject, reference: p.reference }
    if (s.width !== r.width || s.height !== r.height) return { subject: p.subject, reference: p.reference, sizeMismatch: true }
    return { subject: p.subject, reference: p.reference, diffPixels: pixelmatch(s.data, r.data, null, s.width, s.height, { threshold: 0.1 }) }
  })
  for (const c of Object.values(cases)) delete c.png
  delete instrument.png
  return { cases, pairs, instrument }
}

async function measure() {
  if (!staticArg) {
    requireFreshStorybookBuild(STATIC, [
      'packages/design-system/src/components/PeoplePicker/person-display.tsx',
      'packages/design-system/src/components/PeoplePicker/people-picker.tsx',
      'packages/design-system/src/components/PeoplePicker/people-picker.stories.tsx',
    ])
  }
  const server = await startA11yStaticServer({ rootDirectory: STATIC, defaultFile: 'iframe.html' })
  const browser = await launchBrowserOrSkip()
  if (!browser) { await server.stop(); return null }
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    const clean = await measureOnce(page, server.origin, { control: false })
    const control = await measureOnce(page, server.origin, { control: true })
    return { clean, control }
  } finally { await browser.close(); await server.stop() }
}

const isMain = isDirectRun(import.meta.url)
if (isMain) {
  if (process.argv.includes('--selftest')) process.exit(selftest() ? 0 : 1)
  try {
    const m = await measure()
    if (m === null) process.exit(0) // launchBrowserOrSkip 已印 SKIPPED-ENV / INSTRUMENT-FAIL 判定
    for (const id of MEASURED_CASES) {
      const c = m.clean.cases[id]
      console.log(`  ${id.padEnd(15)} 頭像 ${c.found ? `${c.geom.dx}, ${c.geom.dy} / ${c.geom.w}×${c.geom.h}` : '-'}  移除鈕 ${c.removes ?? '-'}  × 位置 ${c.hit ?? '-'}`)
    }
    for (const p of m.clean.pairs) console.log(`  ${p.subject} vs ${p.reference}:差異像素 ${p.diffPixels ?? (p.sizeMismatch ? '截圖大小不同' : '-')}`)
    const clean = judge(m.clean)
    const control = judge(m.control)
    const missing = controlRedEnough(control)
    const instrument = [...clean.instrument, ...control.instrument.map((s) => `(對照組)${s}`)]
    if (missing.length) instrument.push(`對照組(放回修前的 ×)沒紅在:${missing.join(', ')} —— 這支閘的綠燈是零證據`)
    if (instrument.length) { console.error(`✗ ${INSTRUMENT_FAIL_MARKER}:\n  ${instrument.join('\n  ')}`); process.exit(1) }
    if (clean.failures.length) { console.error('❌ people-picker-sole-person-parity FAIL:\n  ' + clean.failures.map((f) => f.message).join('\n  ')); process.exit(1) }
    console.log(`✅ people-picker-sole-person-parity PASS(三對都沒有 ×、與基準逐像素相同;儀器對照看得到堆疊的 ×;對照組放回 × 三格都紅在 ${control.failures.length} 條)`)
  } catch (error) {
    if (error instanceof StoryRenderInstrumentError) { console.error(`✗ ${INSTRUMENT_FAIL_MARKER}:${error.message}`); process.exit(1) }
    throw error
  }
}
