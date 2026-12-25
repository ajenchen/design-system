#!/usr/bin/env node
// @implements packages/design-system/src/components/AppShell/app-shell.spec.md#API skeleton 「**Aside 底部區(`footer`,選填;2026-12-01,BL-147)**:放在捲動區**之外**、不跟著捲的一區(例:討論串的留言輸入盒,永遠在面板底部」
// ═══════════════════════════════════════════════════════════════════════════
// AppShellAside 的底部區(footer)不跟著捲、貼在面板底部(BL-147,2026-12-01)
// ═══════════════════════════════════════════════════════════════════════════
//
// SSOT:`components/AppShell/app-shell.spec.md`「Aside 底部區(`footer`,選填)」。
// 量(範例「右側面板底部的留言輸入盒」,視窗 1440×320 讓詳情放不下):
//   A. 底部區在捲動區(Radix ScrollArea viewport)之外、在 aside 裡;下緣 = aside 下緣(±0.5)
//   B. 詳情真的捲得動(否則量不到「不跟著捲」= 儀器失效);捲到底之後底部區的位置不變(±0.5),捲動區下緣 ≤ 底部區上緣
//   C. 列尾已按下的「開啟詳情」(面板正開著這一筆)再按一次 → 面板收起、鈕不再是按下的樣子;再按 → 打開(2026-12-24;button.spec.md「pressed（toggle）」)
// 判定是純函式 judge;`--selftest` 跑判定表(底部區在捲動區裡 / 跟著捲 / 不貼底 / 再按一次收不起來 必紅)。
//
// Run: `node scripts/gates/browser/app-shell-aside-footer-invariant.mjs [--selftest]`(要 storybook-static)
//
// @gate-contract
//   保證: AppShellAside 的底部區(footer)在捲動區之外、貼在面板底部,詳情捲到底時它的位置不變、捲動區下緣不蓋到它。量的是元素位置本身。
//         同一則範例列尾已按下的「開啟詳情」再按一次,面板收起;再按一次打開。
//   紅: 對照組 = 把底部區放回 ScrollArea 裡的建置:在捲動區裡 / 跟著捲 / 不貼底 共 4 格紅(BL-147 commit 25efb929 訊息);
//       2026-12-24 前的範例(再按只會重開同一筆)在 C 紅;--selftest 判定表的錯形狀必紅,現況與 --selftest 兩面由夜間分道跑(scripts/lib/gate-selftest-meta.mjs)。
//   綠: 修後建置必綠;視窗固定 1440×320 讓詳情一定放不下,詳情捲不動 = 儀器失效(不讀成「沒跟著捲」的綠);位置是捲動前後的穩態值,重跑結果相同。

import { join } from 'node:path'

/** @returns {string[]} */
export function judge(m) {
  const bad = []
  if (!m?.before || !m?.after) return ['量不到底部區(範例改了?)']
  if (m.before.insideViewport) bad.push('底部區在捲動區裡面(會跟著捲)')
  if (!m.before.insideAside) bad.push('底部區不在 aside 裡')
  if (Math.abs(m.before.footerBottom - m.before.asideBottom) > 0.5) bad.push(`底部區下緣 ${m.before.footerBottom} ≠ aside 下緣 ${m.before.asideBottom}`)
  if (!(m.before.scrollable > 1)) bad.push(`INSTRUMENT:詳情捲不動(捲動距離 ${m.before.scrollable}),量不到「不跟著捲」`)
  if (Math.abs(m.after.footerTop - m.before.footerTop) > 0.5) bad.push(`捲到底後底部區移動了(${m.before.footerTop} → ${m.after.footerTop})`)
  if (m.after.viewportBottom > m.after.footerTop + 0.5) bad.push(`捲動區下緣 ${m.after.viewportBottom} 蓋到底部區上緣 ${m.after.footerTop}`)
  const t = m.toggle
  const shape = (x) => `面板${x.open ? '開著' : '收起'}、鈕${x.pressed ? '按下' : '沒按下'}`
  if (!t?.start?.open || !t.start.pressed) return [...bad, 'INSTRUMENT:面板開著時,列尾沒有一顆「開啟詳情」是按下的,量不到「再按一次」']
  if (t.again.open || t.again.pressed) bad.push(`已按下的「開啟詳情」再按一次沒有收起面板(${shape(t.again)})`)
  if (!t.third.open || !t.third.pressed) bad.push(`收起後再按「開啟詳情」沒有打開面板(${shape(t.third)})`)
  return bad
}
const B = { insideViewport: false, insideAside: true, footerBottom: 560, asideBottom: 560, footerTop: 504, scrollable: 300 }
const A = { footerTop: 504, viewportBottom: 504 }
const ON = { open: true, pressed: true }, OFF = { open: false, pressed: false }
const T = { start: ON, again: OFF, third: ON }
const TABLE = [
  ['正確形狀', { before: B, after: A, toggle: T }, true],
  ['底部區放在捲動區裡', { before: { ...B, insideViewport: true }, after: A, toggle: T }, false],
  ['跟著捲', { before: B, after: { ...A, footerTop: 200 }, toggle: T }, false],
  ['不貼底', { before: { ...B, footerBottom: 520 }, after: A, toggle: T }, false],
  ['詳情捲不動 = 量不到', { before: { ...B, scrollable: 0 }, after: A, toggle: T }, false],
  ['再按一次收不起來', { before: B, after: A, toggle: { ...T, again: ON } }, false],
  ['收起後按了打不開', { before: B, after: A, toggle: { ...T, third: OFF } }, false],
  ['沒有一顆是按下的 = 量不到', { before: B, after: A, toggle: { ...T, start: { open: true, pressed: false } } }, false],
]
function selftest() {
  let f = 0
  for (const [name, m, want] of TABLE) { const pass = judge(m).length === 0; if (pass !== want) f++; console.log(`${pass === want ? '✓' : '✗'} selftest「${name}」→ 判${pass ? '綠' : '紅'}(應${want ? '綠' : '紅'})`) }
  return f
}
if (process.argv.includes('--selftest')) process.exit(selftest() ? 1 : 0)

const { startA11yStaticServer } = await import('../../lib/a11y-static-server.mjs')
const { openStory, StoryRenderInstrumentError, launchBrowserOrSkip, requireStorybookBuild, settleAfterInteraction } = await import('../../lib/launch-browser.mjs')
const S = join(process.cwd(), 'storybook-static')
requireStorybookBuild(join(S, 'index.json'))
if (selftest()) { console.error('✗ INSTRUMENT-FAIL 判定表不符'); process.exit(2) }
const sv = await startA11yStaticServer({ rootDirectory: S, defaultFile: 'iframe.html' })
const br = await launchBrowserOrSkip({}, { cleanup: () => sv.stop() })
const pg = await br.newPage({ viewport: { width: 1440, height: 320 } })
const ID = 'design-system-components-appshell-展示--aside-footer-composer'
try { await openStory(pg, `${sv.origin}/iframe.html?id=${encodeURIComponent(ID)}&viewMode=story`, { waitFor: '[data-app-shell-aside-footer]', settleFrames: 10, notFound: sv.notFound }) }
catch (e) { if (!(e instanceof StoryRenderInstrumentError)) throw e; console.error(`✗ INSTRUMENT-FAIL ${e.message}`); await br.close(); await sv.stop(); process.exit(1) }
const measure = () => pg.evaluate(() => {
  const f = document.querySelector('[data-app-shell-aside-footer]')
  const aside = f?.closest('aside')
  const vp = aside?.querySelector('[data-radix-scroll-area-viewport]')
  if (!f || !aside || !vp) return null
  const fr = f.getBoundingClientRect(), ar = aside.getBoundingClientRect(), vr = vp.getBoundingClientRect()
  const n = (v) => Math.round(v * 10) / 10
  return { insideViewport: vp.contains(f), insideAside: aside.contains(f), footerBottom: n(fr.bottom), asideBottom: n(ar.bottom), footerTop: n(fr.top), viewportBottom: n(vr.bottom), scrollable: vp.scrollHeight - vp.clientHeight }
})
const before = await measure()
await pg.evaluate(() => { const vp = document.querySelector('[data-app-shell-aside-footer]')?.closest('aside')?.querySelector('[data-radix-scroll-area-viewport]'); if (vp) vp.scrollTop = vp.scrollHeight })
await settleAfterInteraction(pg, { frames: 6 })
const after = await measure()
// C:同一顆鈕連按兩次。表頭另有一份量寬用的隱形複本 → 找看得見的那一顆
const opener = await pg.evaluateHandle(() => Array.from(document.querySelectorAll('button[aria-pressed="true"][aria-label^="開啟 "]')).find((b) => getComputedStyle(b).visibility === 'visible') ?? null)
const state = () => pg.evaluate((b) => ({ open: (document.querySelector('[data-app-shell-aside-footer]')?.closest('aside')?.getBoundingClientRect().width ?? 0) > 1, pressed: b?.getAttribute('aria-pressed') === 'true' }), opener)
const press = async () => { await opener.asElement()?.click(); await settleAfterInteraction(pg, { frames: 6 }); return state() }
const toggle = { start: await state(), again: await press(), third: await press() }
await br.close(); await sv.stop()
const bad = judge({ before, after, toggle })
console.log(JSON.stringify({ before, after, toggle }))
for (const b of bad) console.log(`✗ ${b}`)
console.log(bad.length ? `\n✗ ${bad.length} 項未通過` : '\n✓ 全部通過(底部區在捲動區外、貼底、不跟著捲;列尾的「開啟詳情」再按一次收起面板)')
process.exit(bad.length ? 1 : 0)
