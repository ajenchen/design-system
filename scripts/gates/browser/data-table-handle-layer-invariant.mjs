#!/usr/bin/env node
// @implements packages/design-system/src/tokens/elevation/elevation.spec.md#疊放順序 「DataTable 列拖曳把手(`z-20`,`position: fixed`,portal 到表格旁的浮層宿主」 sha:d4844dddcdd2
// @implements-reviewed 2026-12-08: 規格只在第 2、3、4 列的成員加「components/AppShell/_mask-paint-probe.tsx」,第 2、3 列說明各補「遮罩挖洞探針裡的入口鈕複製品」「遮罩挖洞探針裡舞台那段遮罩的複製品」,第 4 列說明末補「逐字重現這一組的 DOM 與層級」與拿掉時機(test-only 探針,BL-215);值、順序、規則一字未改,本閘判定不用改;DataTable 把手那一句未動
// @implements-reviewed 2026-12-09: 規格拿掉第 2、3、4 列的成員「components/AppShell/_mask-paint-probe.tsx」與 2026-12-08 為它補的三句說明(BL-215 定修法、探針拿掉),三列回到加探針之前的原文;值、順序、規則一字未改,本閘判定不用改
// @implements-reviewed 2026-12-16: 疊放順序段只在逐對裁示表之後加一段「畫在遮罩上面的就能操作,遮罩底下的不能」(BL-481,modal 開著時誰點得到);層級表的值、順序與 DataTable 列拖曳把手那一列一字未改,判定不用改
// @implements-reviewed 2026-12-17: 疊放順序段只在第 1 列加兩個成員與一句說明(「捲動區的焦點框圖層(ScrollArea 外層與 AppShell 主欄的 `::after`,`z-[1]`,不接指標)」,BL-510);DataTable 列拖曳把手那一列一字未改,判定不用改
// @implements-reviewed 2026-12-20: 疊放順序段改第 10 列(拖曳影像)的成員(改成「`lib/drag-overlay-portal.tsx`」)與說明、兩條拖曳影像的逐對裁示、怎麼讀與規則的「第 10 列」字樣、閘說明加 S6 / F(BL-023,拖影經 portal 掛到 body);第 2 列(本閘量的把手)一字未動,判定不變
// @implements-reviewed 2026-12-20: 疊放順序段只在第 1 列成員加 `patterns/overlay-surface/overlay-surface.tsx`、說明的「捲動區的焦點框圖層」加 SurfaceBody 外層(BL-510);本檔量的 DataTable 列拖曳把手那一句沒變,判定不用改
// @implements-reviewed 2026-12-22: 疊放順序段只在第 1 列成員加「`components/SplitButton/split-button.tsx`」與它的說明(BL-008);本檔量的 DataTable 列拖曳把手那一句沒變,判定不用改
// @implements-reviewed 2026-12-22: 例外清單補 Popover:「使用端自選 modal 的 DropdownMenu / ContextMenu / Popover」(BL-648);層級表與逐對裁示一字未改,判定不用改
// ═══════════════════════════════════════════════════════════════════════════
// DataTable 列拖曳把手的層級:在表格內容之上、在並存遮罩之下(BL-099,2026-12-01)
// ═══════════════════════════════════════════════════════════════════════════
//
// SSOT:`tokens/elevation/elevation.spec.md`「疊放順序」第 2 列(舞台常駐框架,`z-20`)與第 3 列(並存遮罩,`z-30`)。
// 由來:把手(`position: fixed`,portal 到表格旁的浮層宿主)寫死 `zIndex: 50`(第 7 列;當時是第 6 列)—— 表格在頁面裡、並存對話框打開時,
// 把手畫在並存遮罩 z-30 / 並存本體 z-40 上面(workspace 2026-11-30:觸控點列後開並存對話框重現)。
//
// 量法(問的是「誰畫在上面」,elementFromPoint):
//   1. 頁面層的「列拖曳重排(含釘選欄)」,指標移到第 1 列 → 等把手淡入完成(opacity 1)
//   2. 把手中心 elementFromPoint = 把手本身(在表格內容之上)
//   3. 在 body 末端注入一張遮罩,用建置裡同一組 utility `fixed inset-0 z-30`(= CoexistenceMask 的層級,lib/overlay-coexistence.ts),
//      先讀回 computed z-index = 30、position = fixed(讀不回 = 儀器失效);把手中心 elementFromPoint = 遮罩(把手在第 3 列之下)
//   4. 觸控點一下列(點完沒有 pointerleave,把手留著)→ 表格所在的樹設 inert(= 並存浮層打開時宿主以外的樹)→ 把手收起(opacity 0)
// `--selftest`:把手行內改回 `z-index: 50`(修前的值),第 3 步必紅 —— 紅不了 = 量具沒在量層級,exit 1。
// 對照組 = 0.1.0-beta.157 建置(修前):第 3、4 步紅(實跑紀錄見 BL-099 的 commit 訊息)。
//
// Run: `node scripts/gates/browser/data-table-handle-layer-invariant.mjs [--selftest]`(要 storybook-static)
//
// @gate-contract
//   保證: DataTable 列拖曳把手畫在表格內容之上、在並存遮罩(z-30)之下,表格被 inert(並存浮層打開)時把手收起。問的是「誰畫在上面」:
//         把手中心的 elementFromPoint,不讀 class 或 z-index 字串。
//   紅: --selftest:把手行內改回 z-index 50(修前值),第 3 步(遮罩應在把手之上)必紅;對照組 = 0.1.0-beta.157 建置第 3、4 步紅
//       (BL-099 commit 973bc218 訊息);meta-test scripts/tests/gates/browser/test-data-table-handle-layer-invariant.mjs 兩面都跑。
//   綠: 修後建置必綠;先等把手淡入完成(opacity 1)再量,注入的遮罩先讀回 computed z-index 30 / position fixed(讀不回 = 儀器失效);
//       判的是穩態的命中測試,重跑結果相同。

import { join } from 'node:path'
import { startA11yStaticServer } from '../../lib/a11y-static-server.mjs'
import { openStory, StoryRenderInstrumentError, launchBrowserOrSkip, requireStorybookBuild, settleAfterInteraction } from '../../lib/launch-browser.mjs'

const SELFTEST = process.argv.includes('--selftest')
const S = join(process.cwd(), 'storybook-static')
requireStorybookBuild(join(S, 'index.json'))
const sv = await startA11yStaticServer({ rootDirectory: S, defaultFile: 'iframe.html' })
const br = await launchBrowserOrSkip({}, { cleanup: () => sv.stop() })
// hasTouch:第 4 步要觸控點列(一個 browser 只開這一個 context;滑鼠事件照常可用)
const pg = await (await br.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true })).newPage()
const ID = 'design-system-components-datatable-展示--row-drag-interactive'
const ROW = '[role="row"][data-row-index="0"]'
const HANDLE = '[data-row-drag-handle]'
const bail = async (msg) => { console.error(`✗ INSTRUMENT-FAIL ${msg}`); await br.close(); await sv.stop(); process.exit(1) }

try { await openStory(pg, `${sv.origin}/iframe.html?id=${ID}&viewMode=story`, { waitFor: ROW, settleFrames: 10, notFound: sv.notFound }) }
catch (e) { if (!(e instanceof StoryRenderInstrumentError)) throw e; await bail(e.message) }

const row = await pg.$(ROW)
const rb = await row.boundingBox()
await pg.mouse.move(rb.x + rb.width / 2, rb.y + rb.height / 2)
// 等把手本身淡入完成(150ms 過渡;不用固定睡眠)
try {
  await pg.waitForFunction((sel) => [...document.querySelectorAll(sel)].some((h) => getComputedStyle(h).opacity === '1'), HANDLE, { timeout: 10000 })
} catch { await bail('指標停在第 1 列 10 秒內沒有任何把手淡入完成(範例改了?)') }
const s = await settleAfterInteraction(pg, { frames: 10 })
if (!s.ok) await bail('把手淡入後版面沒有靜止')

if (SELFTEST) await pg.evaluate((sel) => document.querySelectorAll(sel).forEach((h) => h.style.setProperty('z-index', '50')), HANDLE)

const out = []; let fail = 0
const ck = (t, p, d = '') => { out.push(`${p ? '✓' : '✗'} ${t}${d ? ' | ' + d : ''}`); if (!p) fail++ }
const probe = () => pg.evaluate((sel) => {
  const h = [...document.querySelectorAll(sel)].find((x) => getComputedStyle(x).opacity === '1')
  if (!h) return null
  const r = h.getBoundingClientRect(); const x = r.left + r.width / 2; const y = r.top + r.height / 2
  const hit = document.elementFromPoint(x, y)
  return { onHandle: !!hit && (hit === h || h.contains(hit)), onMask: !!hit?.closest('[data-layer-probe-mask]'), hit: hit ? `${hit.tagName.toLowerCase()}${hit.getAttribute('data-layer-probe-mask') !== null ? '[遮罩]' : ''}` : null, z: getComputedStyle(h).zIndex }
}, HANDLE)

const a = await probe()
if (!a) await bail('量的那一刻找不到可見的把手')
ck('把手在表格內容之上:中心點命中把手', a.onHandle, JSON.stringify(a))

const mask = await pg.evaluate(() => {
  const m = document.createElement('div')
  m.setAttribute('data-layer-probe-mask', '')
  m.className = 'fixed inset-0 z-30'
  document.body.appendChild(m)
  const cs = getComputedStyle(m)
  return { z: cs.zIndex, position: cs.position }
})
if (mask.z !== '30' || mask.position !== 'fixed') await bail(`注入的遮罩沒拿到建置裡的 fixed / z-30(讀回 ${JSON.stringify(mask)})—— 量不到第 3 列`)
const b = await probe()
ck('把手在並存遮罩(第 3 列 z-30)之下:中心點命中遮罩', !!b && b.onMask && !b.onHandle, JSON.stringify(b))

// 4. 觸控點一下列(workspace 的重現:點完沒有 pointerleave,列的滑過狀態留著、把手畫出來)→ 表格所在的樹設 inert
//    (= 並存浮層打開時 lib/overlay-coexistence.ts inertOutside 對宿主以外的樹做的事)→ 把手收起。
//    用觸控是因為滑鼠下設 inert 會讓瀏覽器自己送出離開事件、把手本來就會收,量不到這條。重新開同一則範例(乾淨的滑過狀態)。
const tp = pg
try { await openStory(tp, `${sv.origin}/iframe.html?id=${ID}&viewMode=story`, { waitFor: ROW, settleFrames: 10, notFound: sv.notFound }) }
catch (e) { if (!(e instanceof StoryRenderInstrumentError)) throw e; await bail(`觸控情境:${e.message}`) }
const trb = await (await tp.$(ROW)).boundingBox()
await tp.touchscreen.tap(trb.x + trb.width * 0.6, trb.y + trb.height / 2)
const shown = await tp.waitForFunction((sel) => [...document.querySelectorAll(sel)].some((h) => getComputedStyle(h).opacity === '1'), HANDLE, { timeout: 10000 }).then(() => true, () => false)
if (!shown) await bail('觸控點第 1 列 10 秒內沒有把手淡入完成 —— 量不到「點完留著的把手」(觸控滑過的行為改了?)')
await tp.evaluate(() => document.querySelector('#storybook-root')?.setAttribute('inert', ''))
const hidden = await tp.waitForFunction((sel) => [...document.querySelectorAll(sel)].every((h) => getComputedStyle(h).opacity === '0'), HANDLE, { timeout: 10000 }).then(() => true, () => false)
const c = await tp.evaluate((sel) => [...document.querySelectorAll(sel)].map((h) => getComputedStyle(h).opacity), HANDLE)
ck('觸控點列後表格進入 inert 的樹(並存浮層打開)→ 把手收起', hidden, `把手 opacity ${JSON.stringify(c)}`)

await br.close(); await sv.stop()
console.log(out.join('\n'))
if (SELFTEST) {
  // 對照組:把手改回 50 → 第二條必紅、第一 / 三條仍綠
  const ok = fail === 1 && out[1]?.startsWith('✗') && out[0]?.startsWith('✓') && out[2]?.startsWith('✓')
  console.log(ok ? '\n✓ selftest:把手改回 z-index 50 時「在並存遮罩之下」紅 —— 量具有效' : '\n✗ selftest:對照組沒被抓到 —— 量具無效')
  process.exit(ok ? 0 : 1)
}
console.log(fail ? `\n✗ ${fail} 項未通過` : '\n✓ 全部通過')
process.exit(fail ? 1 : 0)
