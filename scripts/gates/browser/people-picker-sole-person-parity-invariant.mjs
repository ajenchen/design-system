#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/PeoplePicker/people-picker.spec.md#E. 共享 SSOT 「互動:滑過 / 聚焦頭像只出名片,**不出移除 ×**」
 * @implements packages/design-system/src/components/PeoplePicker/people-picker.spec.md#邊界案例 「**`people` 清單變動(async fetch 後更新)**:已選 value 顯示不依賴 `people` 查找 — display 路徑直接渲染 value 自帶資料;edit 路徑回查 `people` 與 `suggestions`(兩邊都有 `id` 比 `id`,否則比姓名),查不到就用值自己帶的資料(頭像加名字;沒有照片用姓名縮寫),不報錯(`people-picker-helpers.ts#indexPeople`)。在名單裡出現過的人照 `id` 記住:選了他之後,清單清空、換成別人或換成同名的另一位,欄位都是他本人的名字與頭像。同一位的名字在值與名單(或記住的)不同時,欄位、表單與移除播報照值,值沒寫的頭像等用名單的補;選單那一列照名單、照樣打勾,點它就換成名單那一筆。選單選項即時跟隨 props 重渲。」
 * @implements packages/design-system/src/components/PeoplePicker/people-picker.spec.md#邊界案例 「**同名的人**:名單裡有兩位以上同名時,每一位都要給 `PersonData.id`,才選得到、也才標得出已選的是哪一位;沒給 `id` 的同名項目無法分辨(比姓名,取第一位)。只有同名的那幾位改用 `id` 當選項的識別值,`name` 表單送出的也是它;其他人照舊是姓名。」
 * @implements packages/design-system/src/components/PeoplePicker/people-picker.spec.md#邊界案例 「**頭像堆疊放得下幾顆**:量的是頭像那一格分到的寬 —— 父層的內距、同排的標籤都已扣掉,`+N` 一定完整留在欄位裡;依內容寬(`width="hug"`)時改算容器分得給它的寬(`avatar-stack-overflow.ts` `fitAvatarStack`)。」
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
 *   原始碼段(2026-12-22;DS 原始碼打包進空白頁,`scripts/lib/ds-source-rows.mjs`,不需要 storybook 建置;`--source` 只跑這段):
 *         同名、id 不同的人點到誰產品就收到誰、只有那一列打勾;已選的人不在名單時,欄位是頭像加名字、移除播報是名字(名單裡有同名的別人也一樣,不是編號);
 *         從搜尋結果選過的人,之後清單清空、換成別人、換成同名的另一位再清空,欄位都是他本人的名字與照片(單選、頭像堆疊、標籤);同一位的名字在值與名單(在用、清掉或換掉)不同時,欄位、表單與移除播報照值,沒帶的照片用名單的,選單那一列照名單並打勾;頭像堆疊的「+N」不超出欄位(容器有內距 / 同排有標籤 / 固定寬 / 依內容寬)
 *         (people-picker.spec.md「邊界案例」)。--selftest 逐一把根因還原成修前,必須剛好紅該紅的列;對照列恆綠。
 */
import { InstrumentError, replaceOnce } from '../../lib/ds-source-harness.mjs'
import { runSourceRows } from '../../lib/ds-source-rows.mjs'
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
// @value-source: governance/planning/2026-12-07-threshold-source-measurements.md 「容差 0.01 只吸收浮點誤差」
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

// ── 原始碼段:同名的人選到誰就是誰、頭像堆疊放得下幾顆(people-picker.spec.md「邊界案例」)──────────────
const SOURCE_HARNESS = `
import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { TooltipProvider } from '@/design-system/components/Tooltip/tooltip'
import { PeoplePicker } from '@/design-system/components/PeoplePicker/people-picker'

const w = window as any
const person = (id: string, name: string) => ({ id, name })
const SAME = [person('p-01', 'Alice Chen'), person('p-02', 'Alice Chen'), person('p-03', 'Bob Lin')]
const TEAM = ['Alice Chen', 'Bob Lin', 'Charlie Wu', 'Diana Hsu', 'Evan Lee', 'Fiona Ho', 'George Su', 'Helen Yu'].map((n, i) => person('t-0' + i, n))
function Picker({ initial, people, keepIdOnly, ...rest }: any) {
  const [value, setValue] = React.useState(initial)
  w.__setValue = setValue
  return <PeoplePicker aria-label="負責人" people={people} value={value} onChange={(next: any) => { w.__emitted.push(next.map((p: any) => (typeof p === 'string' ? p : p.id))); w.__names = next.map((p: any) => (typeof p === 'string' ? p : p.name)); const kept = keepIdOnly ? next.map((p: any) => ({ id: p.id, name: p.name })) : next; setValue(rest.multiple ? kept : kept[0] ?? null) }} {...rest} />
}
// 遠端名錄:預設那一批有一位 Alice Chen,搜「legal」回來的是另一位
const LEGAL = person('p-09', 'Alice Chen')
function Remote() {
  const [people, setPeople] = React.useState<any[]>([SAME[0], SAME[2]])
  return <Picker people={people} initial={null} filterOption={false} onSearchChange={(q: string) => setPeople(q ? [LEGAL] : [SAME[0], SAME[2]])} />
}
// 搜尋回來兩位同名、照片不同的人;選完由量測的人用 __setPeople 換清單
const photo = (color: string) => "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='8' height='8'%3E%3Crect width='8' height='8' fill='" + color + "'/%3E%3C/svg%3E"
const TWINS = [{ ...person('p-21', 'Alice Chen'), avatarUrl: photo('red') }, { ...person('p-22', 'Alice Chen'), avatarUrl: photo('blue') }]
// 同一位(編號不變)改了名字;後一筆連照片也自己帶
w.__renamed = { name: person('p-21', 'Alice Wang'), photo: { ...person('p-21', 'Alice Wang'), avatarUrl: photo('blue') } }
w.__lists = { twins: TWINS, first: [TWINS[0]], second: [TWINS[1]], other: [SAME[2]], none: [],
  older: [SAME[2], TWINS[0]], newer: [SAME[2], { ...person('p-21', 'Alice Wu'), avatarUrl: photo('blue') }] }
function Changing({ start = 'none', ...rest }: any) {
  const [people, setPeople] = React.useState<any[]>(w.__lists[start])
  w.__setPeople = (key: string) => setPeople(w.__lists[key])
  return <Picker people={people} initial={rest.multiple ? [] : null} filterOption={false} {...rest} />
}
const box = (style: React.CSSProperties, node: React.ReactNode) => <div style={{ boxSizing: 'border-box', ...style }} data-t="box">{node}</div>
// 會縮、放不下就省略的標題(產品寫 min-w-0 truncate);floor = 標題自己寫的下限
const title = (floor = 0, text = '結帳頁送出訂單後沒有導向付款完成頁,使用者重複付款三次以上的處理方式與後續追蹤') => <span data-t="title" style={{ minWidth: floor, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{text}</span>
const stack = (props: any = {}) => <Picker multiple people={TEAM} initial={TEAM} {...props} />
const pair = (width: number) => box({ width, display: 'flex', gap: 8 }, <>{stack({ width: 'hug', initial: TEAM.slice(0, 5) })}{stack({ width: 'hug' })}</>)
const CASES: Record<string, () => React.ReactNode> = {
  'same-single': () => <Picker people={SAME} initial={null} />,
  'same-stack': () => <Picker multiple people={SAME} initial={[]} />,
  'same-pill': () => <Picker multiple multiDisplay="pill" people={SAME} initial={[]} />,
  'plain-names': () => <Picker multiple people={['Alice Chen', 'Bob Lin']} initial={[]} />,
  'gone-single': () => <Picker people={[SAME[0], SAME[2]]} initial={LEGAL} />,
  'gone-twins': () => <Picker people={SAME} initial={LEGAL} />,
  'gone-stack': () => <Picker multiple people={[SAME[0], SAME[2]]} initial={[SAME[2], LEGAL]} />,
  'gone-pill': () => <Picker multiple multiDisplay="pill" people={[SAME[0], SAME[2]]} initial={[SAME[2], LEGAL]} />,
  'gone-remote': () => <Remote />,
  'picked-single': () => <Changing start="twins" />,
  'picked-stack': () => <Changing start="twins" multiple keepIdOnly />,
  'picked-pill': () => <Changing start="twins" multiple multiDisplay="pill" keepIdOnly />,
  'picked-lone': () => <Changing start="first" keepIdOnly />,
  'renamed-single': () => <Changing start="first" initial={TWINS[0]} name="owner" />,
  'renamed-stack': () => <Changing start="first" multiple initial={[TWINS[0]]} />,
  'renamed-pill': () => <Changing start="first" multiple multiDisplay="pill" initial={[TWINS[0]]} />,
  'listed-single': () => <Changing start="older" initial={w.__renamed.name} name="owner" />,
  'listed-stack': () => <Changing start="older" multiple initial={[w.__renamed.name]} />,
  'listed-pill': () => <Changing start="older" multiple multiDisplay="pill" initial={[w.__renamed.name]} />,
  'same-name-photo': () => <Changing start="newer" initial={{ ...person('p-21', 'Alice Wu'), avatarUrl: photo('red') }} />,
  'own-photo': () => <Changing initial={TWINS[0]} />,
  'gone-unique': () => <Picker people={[SAME[2]]} initial={LEGAL} />,
  'gone-name-only': () => <Picker people={[SAME[2]]} initial="Alice Chen" />,
  'padded-edit': () => box({ width: 200, padding: 24 }, stack()),
  'padded-readonly': () => box({ width: 200, padding: 24 }, stack({ mode: 'readonly' })),
  'labelled-row': () => box({ width: 260, display: 'flex', gap: 8 }, <><span style={{ width: 100, flex: 'none' }}>負責人</span>{stack()}</>),
  'fixed-width': () => box({ width: 600 }, stack({ width: 160 })),
  'hug-padded': () => box({ width: 200, padding: 24 }, stack({ width: 'hug' })),
  'hug-roomy': () => box({ width: 600 }, stack({ width: 'hug' })),
  'fill-roomy': () => box({ width: 600 }, stack()),
  'hug-beside-title': () => box({ width: 420, display: 'flex', gap: 8 }, <>{title()}{stack({ width: 'hug' })}</>),
  'hug-beside-title-narrow': () => box({ width: 300, display: 'flex', gap: 8 }, <>{title()}{stack({ width: 'hug' })}</>),
  'hug-beside-title-readonly': () => box({ width: 270, display: 'flex', gap: 8 }, <>{title()}{stack({ width: 'hug', mode: 'readonly' })}</>),
  'hug-beside-title-tight': () => box({ width: 200, display: 'flex', gap: 8 }, <>{title()}{stack({ width: 'hug' })}</>),
  'hug-beside-short-title': () => box({ width: 200, display: 'flex', gap: 8 }, <>{title(0, '結帳頁')}{stack({ width: 'hug' })}</>),
  'hug-beside-floor': () => box({ width: 300, display: 'flex', gap: 8 }, <>{title(120)}{stack({ width: 'hug' })}</>),
  'hug-pair': () => box({ width: 204, display: 'flex', gap: 8 }, <>{title(20)}{stack({ width: 'hug', initial: TEAM.slice(0, 5) })}{stack({ width: 'hug' })}</>),
  'hug-pair-still': () => pair(600),
  'hug-pair-crowded': () => pair(300),
  'hug-too-narrow': () => box({ width: 100, display: 'flex', gap: 8 }, <>{title(40)}{stack({ width: 'hug' })}</>),
}
const root = createRoot(document.getElementById('root')!)
w.__show = (id: string) => { w.__n = (w.__n ?? 0) + 1; w.__emitted = []; root.render(<TooltipProvider key={w.__n}><div data-case={id} style={{ width: 600, padding: 20 }}>{CASES[id]()}</div></TooltipProvider>) }
root.render(<p data-harness-ready="">ready</p>)
`

/** 開選單、點第 n 個選項,回傳產品收到的 id 與打勾的列數 */
const pickNth = async (page, d, n) => {
  await page.locator('[data-case] [data-field-mode] [role="combobox"], [data-case] [role="combobox"]').first().click()
  await page.waitForSelector('[role="option"]', { timeout: 5000 }).catch(() => { throw new InstrumentError('人員選單沒有打開') })
  await d.settle()
  const options = page.locator('[role="option"]')
  await options.nth(n).click(); await d.settle()
  if (!await page.locator('[role="option"]').count()) { await page.locator('[data-case] [role="combobox"]').first().click(); await page.waitForSelector('[role="option"]'); await d.settle() }
  return page.evaluate(() => ({ emitted: window.__emitted.at(-1) ?? [], checked: [...document.querySelectorAll('[role="option"]')].map((o, i) => (o.getAttribute('aria-selected') === 'true' ? i : -1)).filter((i) => i >= 0) }))
}
const sameNameRow = (id, what) => ({ id, group: 'same-name', show: id, what, run: async ({ page, d }) => {
  const r = await pickNth(page, d, 1)
  return [r.emitted.length === 1 && r.emitted[0] === 'p-02' && r.checked.length === 1 && r.checked[0] === 1, `產品收到 ${JSON.stringify(r.emitted)}、打勾的列 ${JSON.stringify(r.checked)}`]
} })
/** 欄位裡看得到的字與頭像數、讀屏的移除播報 */
const fieldState = (page) => page.evaluate(() => ({ text: document.querySelector('[data-case] [data-field-mode]').innerText.replace(/\s+/g, ' ').trim(), avatars: document.querySelectorAll('[data-case] [data-field-mode] [data-avatar-size]').length,
  said: [...document.querySelectorAll('[data-case] [role="status"]')].map((e) => e.textContent.trim()).join('') }))
const goneSingleRow = (id, what, before = async () => {}) => ({ id, group: 'gone', show: id, what, run: async ({ page, d }) => {
  await before(page, d)
  const s = await fieldState(page)
  return [s.text.endsWith('Alice Chen') && !s.text.includes('p-09') && s.avatars === 1, `欄位寫「${s.text}」、頭像 ${s.avatars} 顆`]
} })
/** 選第一位(紅色照片)之後照 lists 逐次換清單,每換一次欄位都要是他本人:一顆頭像、紅色、名字 */
const pickedRow = (id, show, what, lists) => ({ id, group: 'gone', show, what, run: async ({ page, d }) => {
  await page.locator('[data-case] [role="combobox"]').first().click(); await page.waitForSelector('[role="option"]').catch(() => { throw new InstrumentError('人員選單沒有打開') })
  await page.locator('[role="option"]').first().click(); await d.settle()
  if (await page.locator('[role="option"]').count()) { await page.keyboard.press('Escape'); await d.settle() }
  const emitted = await page.evaluate(() => window.__emitted.at(-1)); if (JSON.stringify(emitted) !== '["p-21"]') throw new InstrumentError(`${id}:沒選到第一位(${JSON.stringify(emitted)})`)
  const seen = []
  for (const list of ['', ...lists]) {
    if (list) { await page.evaluate((key) => window.__setPeople(key), list); await d.settle() }
    const s = await fieldState(page)
    const colors = await page.evaluate(() => [...document.querySelectorAll('[data-case] [data-field-mode] img')].map((i) => /fill='(\w+)'/.exec(decodeURIComponent(i.src))?.[1] ?? '?'))
    if (!list && colors.join() !== 'red') throw new InstrumentError(`${id}:清單還沒換就看不到他的照片(${colors.join() || '沒有'})`)
    seen.push({ list: list || '剛選完', ok: s.avatars === 1 && colors.join() === 'red' && s.text.endsWith('Alice Chen') && !s.text.includes('p-2'), say: `${list || '剛選完'}:「${s.text}」${s.avatars} 顆 ${colors.join() || '沒有照片'}` })
  }
  return [seen.every((s) => s.ok), seen.map((s) => s.say).join(';')]
} })
/** 名單裡出現過「Alice Chen」(紅色照片)之後清掉或換掉,值換成同編號的「Alice Wang」:畫面與表單都是新名,值沒帶照片就用記住的,帶了就用值的 */
/** 欄位裡照片的底色 */
const photoColors = (page) => page.evaluate(() => [...document.querySelectorAll('[data-case] [data-field-mode] img')].map((i) => /fill='(\w+)'/.exec(decodeURIComponent(i.src))?.[1] ?? '?').join())
/** 名單第二列就是他、但名字跟值(Alice Wang)不同;名單比值舊、比值新各量一次,最後點那一列 / 移除 */
const listedRow = (id, what, multi) => ({ id, group: 'renamed', show: id, what, run: async ({ page, d }) => {
  const seen = []
  for (const [list, name, color] of [['older', 'Alice Chen', 'red'], ['newer', 'Alice Wu', 'blue']]) {
    await page.evaluate((key) => window.__setPeople(key), list); await d.settle()
    const s = await fieldState(page); const colors = await photoColors(page)
    const sent = await page.evaluate(() => [...document.querySelectorAll('[data-case] input[name="owner"]')].map((i) => i.value).join())
    await page.locator('[data-case] [role="combobox"]').first().click(); await page.waitForSelector('[role="option"]').catch(() => { throw new InstrumentError('人員選單沒有打開') }); await d.settle()
    const menu = await page.evaluate(() => [...document.querySelectorAll('[role="option"]')].map((o) => `${o.getAttribute('aria-checked') === 'true' || (!o.hasAttribute('aria-checked') && o.getAttribute('aria-selected') === 'true') ? '勾 ' : ''}${o.innerText.replace(/\s+/g, ' ').trim().replace(/^. (?=\S+ \S+$)/, '')}`).join('、')) // 多選的勾是 aria-checked(aria-selected 只跟游標);沒照片的人前面多一個字首
    await page.keyboard.press('Escape'); await d.settle()
    seen.push({ ok: s.text.endsWith('Alice Wang') && s.avatars === 1 && colors === color && sent === (multi ? '' : 'Alice Wang') && menu === `Bob Lin、勾 ${name}`, say: `${list}:欄位寫「${s.text}」、照片 ${colors || '沒有'}(要 ${color})${multi ? '' : `、表單送「${sent}」`}、選單「${menu}」` })
  }
  await page.locator('[data-case] [role="combobox"]').first().click(); await page.waitForSelector('[role="option"]'); await d.settle()
  await page.locator('[role="option"]').nth(multi ? 0 : 1).click(); await d.settle()
  const names = await page.evaluate(() => window.__names?.join())
  seen.push({ ok: names === (multi ? 'Alice Wang,Bob Lin' : 'Alice Wu'), say: `${multi ? '再選 Bob' : '點他那一列'} → 產品收到 ${names}` })
  if (multi) {
    await page.keyboard.press('Escape'); await d.settle(); await page.locator('[data-case] [role="combobox"]').first().focus()
    for (let i = 0; i < 2; i++) { await page.keyboard.press('Backspace'); await d.settle() }
    const { said } = await fieldState(page); seen.push({ ok: said.includes('Alice Wang'), say: `移除時念「${said}」` })
  }
  return [seen.every((s) => s.ok), seen.map((s) => s.say).join(';')]
} })
// 多選不送原生表單(combobox.tsx 的 name 只掛在觸發欄位上),只有單選比表單送出的字
const renamedRow = (id, what, submits = false) => ({ id, group: 'renamed', show: id, what, run: async ({ page, d }) => {
  const read = async () => {
    const s = await fieldState(page)
    const more = await page.evaluate(() => ({ colors: [...document.querySelectorAll('[data-case] [data-field-mode] img')].map((i) => /fill='(\w+)'/.exec(decodeURIComponent(i.src))?.[1] ?? '?').join(), sent: [...document.querySelectorAll('[data-case] input[name="owner"]')].map((i) => i.value).join() }))
    return { ...s, ...more }
  }
  const before = await read()
  if (!before.text.endsWith('Alice Chen') || before.colors !== 'red' || before.sent !== (submits ? 'Alice Chen' : '')) throw new InstrumentError(`${id}:換值之前就不對(${JSON.stringify(before)})`)
  const seen = []
  for (const [list, value, color] of [['none', 'name', 'red'], ['other', 'name', 'red'], ['none', 'photo', 'blue']]) {
    await page.evaluate(([key, next]) => { const v = window.__renamed[next]; window.__setPeople(key); window.__setValue((now) => (Array.isArray(now) ? [v] : v)) }, [list, value]); await d.settle()
    const s = await read()
    seen.push({ ok: s.text.endsWith('Alice Wang') && !s.text.includes('Alice Chen') && s.sent === (submits ? 'Alice Wang' : '') && s.avatars === 1 && s.colors === color, say: `${list} / ${value}:欄位寫「${s.text}」${submits ? `、表單送「${s.sent}」` : ''}、照片 ${s.colors || '沒有'}(要 ${color})` })
  }
  return [seen.every((s) => s.ok), seen.map((s) => s.say).join(';')]
} })
const goneMultiRow = (id, what) => ({ id, group: 'gone', show: id, what, run: async ({ page, d }) => {
  const at = await fieldState(page)
  await page.locator('[data-case] [role="combobox"]').first().focus(); await page.keyboard.press('Backspace'); await d.settle()
  const s = await fieldState(page)
  const emitted = await page.evaluate(() => window.__emitted.at(-1))
  if (JSON.stringify(emitted) !== '["p-03"]') throw new InstrumentError(`${id}:Backspace 沒有移掉最後一位(產品收到 ${JSON.stringify(emitted)})`)
  return [at.avatars === 2 && !at.text.includes('p-09') && s.said.includes('Alice Chen') && !s.said.includes('p-09'), `欄位寫「${at.text}」、頭像 ${at.avatars} 顆;移除時念「${s.said}」`]
} })
/** 看得見的頭像數、「+N」、最右緣有沒有超出外框 */
const stackState = (page) => page.evaluate(() => {
  const wrapper = document.querySelector('[data-case] [data-field-mode]')
  const visible = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible'
  const avatars = [...wrapper.querySelectorAll('[data-avatar-size]')].filter(visible)
  const plus = [...wrapper.querySelectorAll('*')].find((e) => !e.children.length && /^\+\d+$/.test(e.textContent.trim()) && visible(e))
  const right = Math.max(...[...avatars, ...(plus ? [plus] : [])].map((e) => e.getBoundingClientRect().right))
  const cs = getComputedStyle(wrapper), wr = wrapper.getBoundingClientRect()
  const box = document.querySelector('[data-t="box"]'), bs = getComputedStyle(box)
  const title = document.querySelector('[data-t="title"]')
  return { title: title?.offsetWidth ?? 0, cut: !!title && title.scrollWidth > title.offsetWidth, shown: avatars.length, plus: plus?.textContent.trim() ?? '', over: Math.round((right - (wr.right - parseFloat(cs.paddingRight))) * 10) / 10,
    wrapperOver: Math.round((wr.right - (box.getBoundingClientRect().right - parseFloat(bs.paddingRight))) * 10) / 10 }
})
const fitRow = (id, what, control = false) => ({ id, group: 'fit', show: id, what, control, run: async ({ page }) => {
  const s = await stackState(page)
  return [s.plus !== '' && s.shown >= 1 && s.shown + Number(s.plus.slice(1)) === 8 && s.over <= 0.5 && s.wrapperOver <= 0.5, `${s.shown} 顆 + 「${s.plus}」,右緣超出內容區 ${s.over}px、外框超出容器 ${s.wrapperOver}px`]
} })
const allRow = (id, what, control = true) => ({ id, group: 'fit', show: id, what, control, run: async ({ page }) => {
  const s = await stackState(page); return [s.shown === 8 && s.plus === '' && s.over <= 0.5 && s.wrapperOver <= 0.5, `${s.shown} 顆、「${s.plus}」,右緣超出內容區 ${s.over}px、外框超出容器 ${s.wrapperOver}px`]
} })
/** 旁邊有標題:頭像在欄位裡、「+N」對得上,標題至少 `atLeast` 寬(`whole` = 一個字都沒省略);`shown` = 至少畫幾顆 */
const besideRow = (id, what, { shown, atLeast = 0, whole = false }) => ({ id, group: 'fit', show: id, what, run: async ({ page }) => {
  const s = await stackState(page)
  return [s.shown >= shown && s.shown + Number(s.plus.slice(1)) === 8 && s.over <= 0.5 && s.wrapperOver <= 0.5 && s.title >= atLeast && !(whole && s.cut),
    `${s.shown} 顆${s.plus && ` + 「${s.plus}」`}、標題 ${s.title}px${s.cut ? '(省略)' : '(完整)'},右緣超出內容區 ${s.over}px、外框超出容器 ${s.wrapperOver}px`]
} })
/** 每個欄位都在容器裡;`circles` = 頭像與「+N」也都在自己的欄位裡(極窄時連「+N」都放不下,只看欄位) */
const insideRow = (id, what, circles) => ({ id, group: 'fit', show: id, what, run: async ({ page }) => {
  const over = await page.evaluate(() => {
    const box = document.querySelector('[data-t="box"]').getBoundingClientRect().right, right = (e) => e.getBoundingClientRect().right
    const visible = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible'
    return [...document.querySelectorAll('[data-case] [data-field-mode]')].map((f) => ({ field: Math.round((right(f) - box) * 10) / 10,
      circle: Math.round((Math.max(...[...f.querySelectorAll('[data-avatar-size]'), ...[...f.querySelectorAll('*')].filter((e) => !e.children.length && /^\+\d+$/.test(e.textContent.trim()))].filter(visible).map(right)) - (right(f) - parseFloat(getComputedStyle(f).paddingRight))) * 10) / 10 }))
  })
  return [over.length > 0 && over.every((o) => o.field <= 0.5 && (!circles || o.circle <= 0.5)), over.map((o) => `欄位超出容器 ${o.field}px、頭像超出內容區 ${o.circle}px`).join(';')]
} })

const SOURCE_ROWS = [
  sameNameRow('same-single', '單選:點第二位同名的人 → 產品收到第二位、只有那一列打勾'),
  sameNameRow('same-stack', '多選(頭像堆疊):同上'),
  sameNameRow('same-pill', '多選(標籤):同上'),
  { id: 'plain-names', group: 'same-name', show: 'plain-names', control: true, what: '對照:名單是純字串時照名字選', run: async ({ page, d }) => {
    const r = await pickNth(page, d, 1); return [r.emitted.length === 1 && r.emitted[0] === 'Bob Lin' && r.checked.length === 1, `產品收到 ${JSON.stringify(r.emitted)}`]
  } },
  goneSingleRow('gone-single', '單選:已選的人不在名單、名單裡有同名的別人 → 欄位是頭像加名字,不是編號'),
  goneSingleRow('gone-remote', '單選:遠端搜尋選到的人,清單換回預設那一批(有同名的別人)→ 同上', async (page, d) => {
    await page.locator('[data-case] [role="combobox"]').first().click(); await page.waitForSelector('[role="option"]').catch(() => { throw new InstrumentError('人員選單沒有打開') })
    await page.keyboard.type('legal'); await d.settle(); await page.locator('[role="option"]').first().click(); await d.settle()
    const emitted = await page.evaluate(() => window.__emitted.at(-1)); if (JSON.stringify(emitted) !== '["p-09"]') throw new InstrumentError(`gone-remote:沒選到搜尋回來的那一位(${JSON.stringify(emitted)})`)
  }),
  goneSingleRow('gone-twins', '單選:名單裡有兩位同名的別人(那兩位的識別值是編號,姓名空出來)→ 同上'),
  goneMultiRow('gone-stack', '多選(頭像堆疊):同上,移除時念名字'),
  goneMultiRow('gone-pill', '多選(標籤):同上'),
  pickedRow('picked-empty', 'picked-single', '單選:搜到兩位同名的,選第一位後清單清空 → 還是他本人的照片與名字', ['none']),
  pickedRow('picked-other', 'picked-single', '單選:同上,清單換成別人', ['other']),
  pickedRow('picked-namesake', 'picked-lone', '單選:產品只存編號與名字,選完清單換成同名的另一位、再清空 → 還是他本人的照片', ['second', 'none']),
  pickedRow('picked-stack', 'picked-stack', '多選(頭像堆疊):產品只存編號與名字,選第一位後清空、換成另一位、再清空 → 同上', ['none', 'second', 'none']),
  pickedRow('picked-pill', 'picked-pill', '多選(標籤):同上', ['none', 'second', 'none']),
  renamedRow('renamed-single', '單選:名單裡看過的人,名單清掉或換掉後值換成同編號的新名 → 畫面與表單都是新名,照片只在值沒帶時用記住的', true),
  renamedRow('renamed-stack', '多選(頭像堆疊):同上,只比畫面'),
  renamedRow('renamed-pill', '多選(標籤):同上,只比畫面'),
  listedRow('listed-single', '單選:名單裡就有他、名字跟值不同(名單較舊、較新)→ 畫面與表單照值、照片用名單的補;選單那一列照名單並打勾,點它就換成名單那一筆', false),
  listedRow('listed-stack', '多選(頭像堆疊):同上;再選一位時他的名字不被改回,移除時念值的名字', true),
  listedRow('listed-pill', '多選(標籤):同上', true),
  { id: 'same-name-photo', group: 'renamed', show: 'same-name-photo', control: true, what: '對照:名字相同、照片不同 → 名單在或清掉都用名單那張,不跳來跳去', run: async ({ page, d }) => {
    const before = await photoColors(page); await page.evaluate(() => window.__setPeople('none')); await d.settle(); const after = await photoColors(page)
    return [before === 'blue' && after === 'blue', `名單在 ${before};清掉後 ${after}`]
  } },
  { id: 'own-photo', group: 'gone', show: 'own-photo', what: '從沒在清單出現過、值自己帶照片的單選 → 頭像加名字', run: async ({ page }) => {
    const s = await fieldState(page); return [s.text.endsWith('Alice Chen') && s.avatars === 1, `欄位寫「${s.text}」、頭像 ${s.avatars} 顆`]
  } },
  goneSingleRow('gone-unique', '單選:不在名單、也沒有同名的人 → 頭像加名字'),
  goneSingleRow('gone-name-only', '單選:值只有姓名、不在名單 → 頭像(姓名縮寫)加名字'),
  fitRow('padded-edit', '填滿寬、容器有 24 內距(編輯):「+N」在欄位內'),
  fitRow('padded-readonly', '填滿寬、容器有 24 內距(唯讀):同上'),
  fitRow('labelled-row', '同排有 100 寬的標籤:同上'),
  fitRow('fixed-width', '固定寬 160、容器 600:同上'),
  fitRow('hug-padded', '依內容寬、容器有 24 內距:外框不超出容器'),
  allRow('hug-roomy', '對照:依內容寬、容器夠寬 → 8 顆全出'),
  allRow('fill-roomy', '對照:填滿寬、容器夠寬 → 8 顆全出'),
  besideRow('hug-beside-title', '依內容寬、同排有會省略的長標題、放得下 → 8 顆全出,不凸到欄位外,標題留預設的 160 以上', { shown: 8, atLeast: 160 }),
  besideRow('hug-beside-title-narrow', '同上、整排較窄:標題縮到 160 為止,放不下的收進「+N」', { shown: 1, atLeast: 160 }),
  besideRow('hug-beside-title-readonly', '同上(唯讀)', { shown: 1, atLeast: 160 }),
  besideRow('hug-beside-title-tight', '同上、留了 160 連「+N」都放不下:標題再讓到「+N」完整為止', { shown: 0, atLeast: 100 }),
  besideRow('hug-beside-short-title', '同排是三個字的短標題:標題一個字都不少,放不下的頭像收進「+N」', { shown: 1, whole: true }),
  besideRow('hug-beside-floor', '標題寫了下限 120:縮到 120 為止,其餘收進「+N」', { shown: 1, atLeast: 120 }),
  insideRow('hug-pair', '標題(下限 20)加兩個依內容寬的多人欄位(5 位、8 位):兩個的「+N」都完整', true),
  { id: 'hug-pair-still', group: 'fit', show: 'hug-pair-still', what: '兩個依內容寬的多人欄位並排,放不下全部時放著不動:連看 30 格都是同一個樣子', run: async ({ page }) => {
    // 這一格自己換上擠的那一組、看完換回放得下的:跳不停的畫面等不到靜止,由量具來開會判成儀器失效而不是紅
    const looks = await page.evaluate(async () => {
      const seen = [], frame = () => new Promise((next) => requestAnimationFrame(next))
      window.__show('hug-pair-crowded'); await frame(); await frame()
      for (let i = 0; i < 30; i++) {
        await frame()
        seen.push([...document.querySelectorAll('[data-case] [data-field-mode]')].map((f) => `${[...f.querySelectorAll('[data-avatar-size]')].filter((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible').length} 顆 ${Math.round(f.getBoundingClientRect().width)}px`).join('、'))
      }
      window.__show('hug-pair-still'); await frame()
      return [...new Set(seen)]
    })
    return [looks.length === 1 && looks[0].includes('、'), `30 格看到 ${looks.length} 種:${looks.join(' | ')}`]
  } },
  insideRow('hug-too-narrow', '標題(下限 40)旁邊放不下「+N」:欄位不超出容器', false),
]
const HELPERS = 'components/PeoplePicker/people-picker-helpers.ts'
const PICKER = 'components/PeoplePicker/people-picker.tsx'
const OVERFLOW = 'components/PeoplePicker/avatar-stack-overflow.ts'
const ROOM = 'lib/hug-field-room.ts'
const byContainerWidth = (s) => replaceOnce(s, /const availablePx = hugFieldRoomPx\([^\n]*/, 'chrome = layoutBorderBox(wrapper).width - layoutContentInlineSize(slot); const availablePx = container.clientWidth - chrome')
const SOURCE_MUTANTS = [
  { id: 'key-is-name', group: 'same-name', what: '識別值一律用姓名', file: HELPERS, red: ['same-single', 'same-stack', 'same-pill'],
    apply: (s) => replaceOnce(s, /return id && \(idsByName\.get\(name\)\?\.size \?\? 0\) > 1 \? id : name/, 'return name') },
  { id: 'unlisted-not-forwarded', group: 'gone', what: '不在名單的人沒把名字與頭像帶給欄位', file: HELPERS, red: ['gone-single', 'gone-remote', 'gone-twins', 'gone-stack', 'gone-pill', 'gone-unique', 'gone-name-only', 'own-photo', 'picked-empty', 'picked-other', 'picked-namesake'],
    apply: (s) => replaceOnce(s, /\.\.\.unlisted\.map\(\(person, i\)/, '...([] as PersonValue[]).map((person, i)') },
  { id: 'name-only-dropped', group: 'gone', what: '值只有姓名的人沒帶給欄位(改動前:只有名字、沒有頭像)', file: PICKER, red: ['gone-name-only'],
    apply: (s) => replaceOnce(s, /mergeSamePerson\(v, known\) : v\n      \}\)/, 'mergeSamePerson(v, known) : resolvePerson(v).id ? v : undefined\n      }).filter((p): p is PersonValue => !!p)') },
  { id: 'remembered-by-name', group: 'gone', what: '看過的人只照名字記(同名的另一位出現過,就找不回他本人)', file: PICKER, red: ['picked-namesake', 'picked-stack', 'picked-pill'],
    apply: (s) => replaceOnce(s, /const findKnownById = useKnownOptions\(\[people, suggestions\], [^\n]*/, 'const findKnownById = (_id: string | null) => undefined as PersonValue | undefined') },
  { id: 'remembered-wins', group: 'renamed', what: '名字不同時也整筆照名單或記住的(改了名字的人,畫面與表單還是舊名)', file: HELPERS, red: ['renamed-single', 'renamed-stack', 'renamed-pill', 'listed-single', 'listed-stack', 'listed-pill'],
    apply: (s) => replaceOnce(s, /return \{ \.\.\.resolvePerson\(listed\), \.\.\.written \}/, 'return listed') },
  { id: 'missing-not-filled', group: 'renamed', what: '名字不同時值沒帶的欄位沒用名單的補(產品只存編號與名字,照片就不見)', file: HELPERS, red: ['renamed-single', 'renamed-stack', 'renamed-pill', 'listed-single', 'listed-stack', 'listed-pill'],
    apply: (s) => replaceOnce(s, /return \{ \.\.\.resolvePerson\(listed\), \.\.\.written \}/, 'return value') },
  { id: 'listed-name-wins', group: 'renamed', what: '名單裡就有他時整筆照名單(值的新名字不見)', file: PICKER, red: ['listed-single', 'listed-stack', 'listed-pill'],
    apply: (s) => replaceOnce(s, /indexPeople\(base, missing, selected\)/, 'indexPeople(base, missing)') },
  { id: 'removal-says-listed-name', group: 'renamed', what: '移除時念選單那一列的名字', file: 'components/Combobox/combobox.tsx', red: ['listed-stack', 'listed-pill'],
    apply: (s) => replaceOnce(s, /selectedOptions\?\.find\(o => o\.value === v\) \?\? options\.find\(o => o\.value === v\)/, 'options.find(o => o.value === v) ?? selectedOptions?.find(o => o.value === v)') },
  { id: 'pick-keeps-own', group: 'renamed', what: '點名單那一列,產品收到的還是值原本那一筆', file: PICKER, red: ['listed-single'],
    apply: (s) => replaceOnce(s, /key \? \[directory\.listedOf\(key\)\]/, 'key ? [directory.personOf(key)]') },
  { id: 'same-name-uses-value', group: 'renamed', what: '名字相同時也照值(名單在用名單的照片、清掉就換成值的)', file: HELPERS, red: ['same-name-photo'],
    apply: (s) => replaceOnce(s, / \|\| value\.name === resolvePerson\(listed\)\.name/, '') },
  { id: 'measure-container', group: 'fit', what: '每種寬都拿容器(含內距)減外框開銷', file: OVERFLOW, red: ['padded-edit', 'padded-readonly', 'labelled-row', 'fixed-width', 'hug-padded', 'hug-beside-title-narrow', 'hug-beside-title-readonly', 'hug-beside-title-tight', 'hug-beside-short-title', 'hug-beside-floor', 'hug-pair', 'hug-too-narrow'],
    apply: (s) => byContainerWidth(replaceOnce(s, /return wrapper\?\.classList\.contains\('w-fit'\) \? wrapper : null/, 'return wrapper')) },
  { id: 'hug-ignores-padding', group: 'fit', what: '依內容寬時容器內距沒扣', file: ROOM, red: ['hug-padded'], apply: (s) => replaceOnce(s, /let room = layoutContentInlineSize\(parent\)/, 'let room = parent.clientWidth') },
  { id: 'sibling-current-width', group: 'fit', what: '會縮的標題照現在的寬扣(修前:標題長進讓出來的空間,只剩「+N」)', file: ROOM, red: ['hug-beside-title', 'hug-beside-title-narrow', 'hug-beside-title-readonly', 'hug-beside-title-tight', 'hug-beside-floor', 'hug-pair'],
    apply: (s) => replaceOnce(replaceOnce(s, /field\.style\.flex = '0 0 100%'/, ''), /el\.style\.flexShrink = '0'/, '') },
  { id: 'sibling-to-nothing', group: 'fit', what: '標題沒寫下限就讓它縮到底(短標題只剩幾 px)', file: ROOM, red: ['hug-beside-title-narrow', 'hug-beside-title-readonly', 'hug-beside-title-tight', 'hug-beside-short-title'],
    apply: (s) => replaceOnce(s, /DEFAULT_SIBLING_FLOOR_PX = 160/, 'DEFAULT_SIBLING_FLOOR_PX = 0') },
  { id: 'floor-never-yields', group: 'fit', what: '標題守住 160 不再讓(「+N」被切掉)', file: ROOM, red: ['hug-beside-title-tight'],
    apply: (s) => replaceOnce(s, /return room < collapsed && [^\n]*/, 'return room') },
  { id: 'hug-squeezed', group: 'fit', what: '欄位跟標題一起被壓窄(頭像凸到欄位外)', file: OVERFLOW, red: ['hug-beside-title', 'hug-beside-title-narrow', 'hug-beside-title-readonly', 'hug-beside-title-tight', 'hug-beside-floor', 'hug-pair', 'hug-pair-still'],
    apply: (s) => replaceOnce(s, /const fits = [^\n]*/, 'const fits = false') },
  { id: 'pair-sees-stale', group: 'fit', what: '算完不馬上寫寬(同一次更新裡,另一個欄位看到的是舊的寬,兩個一直互相追)', file: OVERFLOW, red: ['hug-pair-still'],
    apply: (s) => replaceOnce(s, /wrapper\.style\.width = [^\n]*/, '') },
  { id: 'pair-watch-each-other', group: 'fit', what: '還原修前:兄弟一律照現在的寬扣,外框可以被壓窄(兩個並排時一直在兩種樣子間跳)', file: OVERFLOW, red: ['hug-pair-still', 'hug-beside-title', 'hug-beside-title-narrow', 'hug-beside-title-readonly', 'hug-beside-title-tight', 'hug-beside-floor', 'hug-pair'],
    apply: (s) => replaceOnce(replaceOnce(replaceOnce(s, /import \{ layoutBorderBox, layoutContentInlineSize \}/, 'import { layoutBorderBox, layoutContentInlineSize, layoutOuterInlineSize }'), /const availablePx = hugFieldRoomPx\([^\n]*/, `chrome = layoutBorderBox(wrapper).width - layoutContentInlineSize(slot)
  const availablePx = Array.from(container.children).reduce((room, el) => (el === wrapper ? room : room - layoutOuterInlineSize(el) - parseFloat(getComputedStyle(container).columnGap || '0')), layoutContentInlineSize(container)) - chrome`), /const fits = [^\n]*/, 'const fits = false') },
  { id: 'floor-when-no-room', group: 'fit', what: '放不下「+N」時也不准縮(欄位比容器寬)', file: OVERFLOW, red: ['hug-too-narrow'],
    apply: (s) => replaceOnce(s, /const fits = [^\n]*/, 'const fits = true') },
]
const runSource = (selftestMode) => runSourceRows({ name: 'people-picker', harness: SOURCE_HARNESS, rows: SOURCE_ROWS, mutants: SOURCE_MUTANTS, selftest: selftestMode })

const isMain = isDirectRun(import.meta.url)
if (isMain) {
  const selftestMode = process.argv.includes('--selftest')
  const sourceOnly = process.argv.includes('--source') // 只跑原始碼段(不需要 storybook 建置)
  const tableOk = !selftestMode || sourceOnly || selftest()
  const sourceExit = await runSource(selftestMode)
  if (selftestMode || sourceOnly || sourceExit) process.exit(tableOk && !sourceExit ? 0 : 1)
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
