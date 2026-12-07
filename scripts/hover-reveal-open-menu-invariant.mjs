#!/usr/bin/env node
// @implements packages/design-system/src/patterns/element-anatomy/inline-action.spec.md#互動狀態 「**滑過才出現的 trigger(`ItemSuffix hoverReveal`)在浮層開著時也維持看得見**:指標離開那一列,⋯ 不消失」 sha:ff43ed976a0f
// ═══════════════════════════════════════════════════════════════════════════
// 滑過才出現的列尾動作,在它自己開的選單開著時不消失(BL-173,2026-12-02)
// ═══════════════════════════════════════════════════════════════════════════
//
// SSOT:`packages/design-system/src/patterns/element-anatomy/inline-action.spec.md`「Overlay trigger canonical」
// (「trigger 維持 host hover 樣式直到浮層關閉」)與「出現時機」;實作 = `item-anatomy.tsx` `SUFFIX_HOVER_REVEAL_BY_GROUP`
// 加的「裡面有開著的彈出觸發點(aria-haspopup + aria-expanded=true)就顯示」。
// 修前(0.1.0-beta.158 規格核對抓到,fa16224c 起就這樣):hoverReveal 只認滑過 / 鍵盤焦點,點 ⋯ 開選單、指標一離開那一列,⋯ 透明度 0 消失,
// 選單卻還開著、指向一個看不見的鈕。
// 量(真建置、真滑鼠):側欄「混合內容」最愛那一列、樹「列上的動作」第一列 ——
//   H0 指標離開列、選單關著:⋯ 所在後綴的 computed opacity = 0(對照:量具看得到「藏起來」)
//   H1 滑過那一列、點 ⋯ 開選單、等選單停穩,再把指標移到頁面右下角(不在列上、也不在選單上)→ ⋯ 所在後綴 opacity = 1
//   H2 按 Esc 關選單、指標仍在遠處 → opacity 回到 0(開著才留,不是一直亮)
// 判定是純函式 judge;`--selftest` 跑判定表(修前形狀:H1 = 0 必紅;一直亮:H2 = 1 必紅;量不到必紅)。
// 天然對照組:830ff4b6 的建置(修前)跑主判定 H1 兩格紅(實跑紀錄見 BL-173 修正 commit 訊息)。
//
// Run: `node scripts/hover-reveal-open-menu-invariant.mjs [--selftest]`(要 storybook-static)
//
// @gate-contract
//   保證: ItemSuffix hoverReveal 的列尾動作(側欄最愛、樹的列上動作)在它自己開的選單開著時,指標離開列仍看得見(opacity 1);
//         選單關掉、指標不在列上時照舊藏起來(opacity 0)。
//   紅: --selftest 判定表:修前形狀(選單開著、指標離開 → 0)、一直亮(關掉後仍 1)、量不到,各必紅;
//       天然對照組 = 830ff4b6 的建置(SUFFIX_HOVER_REVEAL_BY_GROUP 還沒有開著那一條)主判定 H1 兩格紅;
//       meta-test scripts/test-hover-reveal-open-menu-invariant.mjs 兩面都跑。
//   綠: 修後建置必綠;先等 story 裡的 ⋯ 本身(openStory waitFor)、選單 data-state=open 且位置連續 3 格不變再量,
//       量的是 computed opacity(靜態樣式,不受動畫時序影響:hover 回饋不做過渡),重跑結果相同;等不到元素 = 儀器失效(exit 1)。

import { join } from 'node:path'

/** @returns {string[]} 不符的那幾條 */
export function judge(rows) {
  const bad = []
  if (!Array.isArray(rows) || rows.length !== 2) return [`量到 ${rows?.length ?? 0} 個情境(應 2:側欄、樹)`]
  for (const r of rows) {
    if (r.closedAway !== '0') bad.push(`${r.name} H0 選單關著、指標不在列上:⋯ opacity ${r.closedAway} ≠ 0(量具看不到藏起來,或一直亮)`)
    if (!r.menuOpened) bad.push(`${r.name} H1 前提:點 ⋯ 沒打開選單`)
    else if (r.openAway !== '1') bad.push(`${r.name} H1 選單開著、指標離開列:⋯ opacity ${r.openAway} ≠ 1(⋯ 消失,選單指向看不見的鈕)`)
    if (r.afterClose !== '0') bad.push(`${r.name} H2 關掉選單、指標仍在遠處:⋯ opacity ${r.afterClose} ≠ 0`)
  }
  return bad
}

const ROW = (name, o = {}) => ({ name, closedAway: '0', menuOpened: true, openAway: '1', afterClose: '0', ...o })
const GOOD = [ROW('側欄'), ROW('樹')]
const TABLE = [
  ['正確形狀', GOOD, true],
  ['修前形狀:選單開著、指標離開列 → ⋯ 消失', [ROW('側欄', { openAway: '0' }), ROW('樹', { openAway: '0' })], false],
  ['一直亮:關掉選單後仍看得見', [ROW('側欄', { afterClose: '1' }), ROW('樹')], false],
  ['量具看不到藏起來', [ROW('側欄', { closedAway: '1' }), ROW('樹')], false],
  ['點了沒開選單', [ROW('側欄', { menuOpened: false }), ROW('樹')], false],
  ['少一個情境', [ROW('側欄')], false],
]
function selftest() {
  let f = 0
  for (const [name, rows, want] of TABLE) {
    const pass = judge(rows).length === 0
    if (pass !== want) f++
    console.log(`${pass === want ? '✓' : '✗'} selftest「${name}」→ 判${pass ? '綠' : '紅'}(應${want ? '綠' : '紅'})`)
  }
  return f
}
if (process.argv.includes('--selftest')) { const f = selftest(); process.exit(f ? 1 : 0) }

const { startA11yStaticServer } = await import('./lib/a11y-static-server.mjs')
const { openStory, StoryRenderInstrumentError, launchBrowserOrSkip, requireStorybookBuild } = await import('./lib/launch-browser.mjs')
const S = join(process.cwd(), 'storybook-static')
requireStorybookBuild(join(S, 'index.json'))
if (selftest()) { console.error('✗ INSTRUMENT-FAIL 判定表不符'); process.exit(2) }
const sv = await startA11yStaticServer({ rootDirectory: S, defaultFile: 'iframe.html' })
const br = await launchBrowserOrSkip({}, { cleanup: () => sv.stop() })
const pg = await br.newPage({ viewport: { width: 1280, height: 800 } })
const OPEN_MENU = '[role="menu"][data-state="open"]'
const CASES = [
  { name: '側欄', id: 'design-system-components-sidebar-展示--mixed-content', trigger: '#storybook-root button[aria-label="更多動作"][aria-haspopup="menu"]' },
  { name: '樹', id: 'design-system-components-treeview-展示--row-actions', trigger: '#storybook-root [role="gridcell"] button[aria-label="更多操作"][aria-haspopup="menu"]' },
]
// ⋯ 所在的那一層 hoverReveal 後綴(ItemSuffix 標的 data-hover-reveal 最近祖先)的 computed opacity
//(BL-221 起收起 = 寬 0 + 透明,class 從 opacity-0 換成 hover-reveal-collapsed;認屬性不認 class)
const suffixOpacity = (sel) => pg.evaluate((s) => {
  const el = document.querySelector(s)?.closest('[data-hover-reveal]')
  return el ? getComputedStyle(el).opacity : 'no-suffix'
}, sel)
const settle = () => pg.evaluate(() => { window.__hrSettle = { k: '', n: 0 } }).then(() => pg.waitForFunction((sel) => {
  const el = document.querySelector(sel)
  if (!el) return false
  const r = el.getBoundingClientRect()
  const k = `${r.left},${r.top}`
  const w = window.__hrSettle
  if (w.k === k && el.getAnimations({ subtree: true }).length === 0) w.n++
  else { w.k = k; w.n = 0 }
  return w.n >= 3
}, OPEN_MENU, { timeout: 3000, polling: 'raf' })).then(() => true, () => false)
const frames = () => pg.evaluate(() => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))))

const rows = []
try {
  for (const c of CASES) {
    await openStory(pg, `${sv.origin}/iframe.html?id=${c.id}&viewMode=story`, { waitFor: c.trigger, settleFrames: 6, notFound: sv.notFound })
    const away = { x: 1270, y: 790 }
    await pg.mouse.move(away.x, away.y)
    await frames()
    const closedAway = await suffixOpacity(c.trigger)
    // 滑過那一列 → 點 ⋯(真滑鼠)。⋯ 的位置要在**滑過之後**量:BL-221 起收起時後綴寬 0、不佔位,
    // 出現時內容讓位、⋯ 才移到它真正的位置(收起時量到的是被裁掉、疊在列尾外側的那一顆)—— 使用者也是先滑過、看到了才點
    const boxOf = () => pg.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } }, c.trigger)
    const collapsedBox = await boxOf()
    await pg.mouse.move(collapsedBox.x - 60, collapsedBox.y)
    await frames()
    const box = await boxOf()
    await pg.mouse.move(box.x, box.y)
    await pg.mouse.down()
    await pg.mouse.up()
    let menuOpened = false
    try { await pg.waitForSelector(OPEN_MENU, { timeout: 3000 }); menuOpened = true } catch { /* 前提失敗,judge 判紅 */ }
    if (menuOpened) await settle()
    await pg.mouse.move(away.x, away.y)
    await frames()
    const openAway = await suffixOpacity(c.trigger)
    await pg.keyboard.press('Escape')
    try { await pg.waitForFunction((sel) => !document.querySelector(sel), OPEN_MENU, { timeout: 3000 }) } catch { /* judge 判 */ }
    await pg.mouse.move(away.x, away.y)
    await frames()
    const afterClose = await suffixOpacity(c.trigger)
    rows.push({ name: c.name, closedAway, menuOpened, openAway, afterClose })
  }
} catch (e) {
  if (!(e instanceof StoryRenderInstrumentError)) throw e
  console.error(`✗ INSTRUMENT-FAIL ${e.message}`)
  await br.close(); await sv.stop(); process.exit(1)
}
await br.close(); await sv.stop()
const bad = judge(rows)
console.log(JSON.stringify(rows))
for (const b of bad) console.log(`✗ ${b}`)
console.log(bad.length ? `\n✗ ${bad.length} 項未通過` : '\n✓ 全部通過(選單開著時列尾 ⋯ 不消失;關掉後照舊藏起來)')
process.exit(bad.length ? 1 : 0)
