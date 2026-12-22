#!/usr/bin/env node
// @implements packages/design-system/src/components/AppShell/app-shell.spec.md#API skeleton 「**Aside 底部區(`footer`,選填;2026-12-01,BL-147)**:放在捲動區**之外**、不跟著捲的一區(例:討論串的留言輸入盒,永遠在面板底部)」 sha:8c93ede5fc49
// @implements-reviewed 2026-12-20: 「API skeleton」段 AppShellAside「標題下限」前提外那一句改寫(BL-633):「超過多少就擠出多少:超出不到 loose 時擠進右內距,超出更多時 × 會被擠出面板、點不到」;「右側操作不收合」另加一句「0.1.0-beta.168 BL-633 做預設會收合的 `Toolbar` 時三個容器一起看過、維持不收」;都只管標頭標題列,本閘量的 footer 那一句一字未改,判定不用改
// @implements-reviewed 2026-12-19: 「API skeleton」段多了 AppShellAside 的「標題下限(`titleMinWidth`,選填;2026-12-19,BL-710 第三輪)」一段(推導算式、前提「右側整組 + 3 × loose ≤ widthRange.min 時」、右側操作不收合),只管標頭標題列;本閘量的是 Aside 底部區(footer)的位置與捲動,判定不用改
// @implements-reviewed 2026-12-17: Aside body padding 段尾加一句「內容自帶的留白放在捲動內容裡(ScrollArea 內層),不放在 aside 捲動區外面」(BL-632,指向 scroll-area.spec.md 通用規則);只說留白放哪一層,footer 那一句一字未改,判定不用改
// @implements-reviewed 2026-12-12: 規格核對必修 —— Aside body padding 那一句改成「沒有底部區時靠上、有底部區時在標頭與底部區之間置中」(BL-392);只動主體裡只放一個 Empty 時的位置,footer 那一句一字未改,判定不用改
// @implements-reviewed 2026-12-12: 同日第二次,Aside body padding 那一句改成「DS 擺成靠上、上下各 2 × `bottom`(面板下緣是視窗底、不算邊),不傳 `placement`」(BL-392,空狀態預設靠上);只動主體裡的空狀態,footer 那一句一字未改,判定不用改
// @implements-reviewed 2026-12-12: 「API skeleton」的 Aside body padding 補一句「主體只放一個 Empty 時不包內距層、DS 在面板可視高置中」(BL-392);footer 那一句一字未改,判定不用改
// @implements-reviewed 2026-12-11: 同段 Sub-component 簽名加了「onWidthCommit? tabsSlot? actions? footer?」裡的 tabsSlot / actions,並多一段「Aside 標頭(`tabsSlot` / `actions`,選填」(BL-427);兩者都在標頭,footer 仍在捲動區之外、貼面板底部,判定不用改
// @implements-reviewed 2026-12-22: 只改出處標示,新字「2026-07-17 原記 user 拍板,查無原話」(BL-269);本檔引的句子一字未改
// ═══════════════════════════════════════════════════════════════════════════
// AppShellAside 的底部區(footer)不跟著捲、貼在面板底部(BL-147,2026-12-01)
// ═══════════════════════════════════════════════════════════════════════════
//
// SSOT:`components/AppShell/app-shell.spec.md`「Aside 底部區(`footer`,選填)」。
// 量(範例「右側面板底部的留言輸入盒」,視窗 1440×320 讓詳情放不下):
//   A. 底部區在捲動區(Radix ScrollArea viewport)之外、在 aside 裡;下緣 = aside 下緣(±0.5)
//   B. 詳情真的捲得動(否則量不到「不跟著捲」= 儀器失效);捲到底之後底部區的位置不變(±0.5),捲動區下緣 ≤ 底部區上緣
// 判定是純函式 judge;`--selftest` 跑判定表(底部區在捲動區裡 / 跟著捲 / 不貼底 必紅)。
//
// Run: `node scripts/gates/browser/app-shell-aside-footer-invariant.mjs [--selftest]`(要 storybook-static)
//
// @gate-contract
//   保證: AppShellAside 的底部區(footer)在捲動區之外、貼在面板底部,詳情捲到底時它的位置不變、捲動區下緣不蓋到它。量的是元素位置本身。
//   紅: 對照組 = 把底部區放回 ScrollArea 裡的建置:在捲動區裡 / 跟著捲 / 不貼底 共 4 格紅(BL-147 commit 25efb929 訊息);
//       --selftest 判定表三種錯形狀必紅,meta-test scripts/tests/gates/browser/test-app-shell-aside-footer-invariant.mjs 兩面都跑。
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
  return bad
}
const B = { insideViewport: false, insideAside: true, footerBottom: 560, asideBottom: 560, footerTop: 504, scrollable: 300 }
const A = { footerTop: 504, viewportBottom: 504 }
const TABLE = [
  ['正確形狀', { before: B, after: A }, true],
  ['底部區放在捲動區裡', { before: { ...B, insideViewport: true }, after: A }, false],
  ['跟著捲', { before: B, after: { ...A, footerTop: 200 } }, false],
  ['不貼底', { before: { ...B, footerBottom: 520 }, after: A }, false],
  ['詳情捲不動 = 量不到', { before: { ...B, scrollable: 0 }, after: A }, false],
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
await br.close(); await sv.stop()
const bad = judge({ before, after })
console.log(JSON.stringify({ before, after }))
for (const b of bad) console.log(`✗ ${b}`)
console.log(bad.length ? `\n✗ ${bad.length} 項未通過` : '\n✓ 全部通過(底部區在捲動區外、貼底、不跟著捲)')
process.exit(bad.length ? 1 : 0)
