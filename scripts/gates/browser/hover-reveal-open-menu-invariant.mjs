#!/usr/bin/env node
// @implements packages/design-system/src/patterns/element-anatomy/inline-action.spec.md#互動狀態 「**滑過才出現的 trigger(`ItemSuffix hoverReveal`)在浮層開著時也維持看得見**:指標離開那一列,⋯ 不消失」
// @implements packages/design-system/src/patterns/element-anatomy/inline-action.spec.md#互動狀態 「`ItemInlineActionButton` 認自己身上的 `aria-haspopup` + `aria-expanded="true"`」
// @implements packages/design-system/src/patterns/element-anatomy/inline-action.spec.md#互動狀態 「**原位換成轉圈**:圖示換成同大小的 `CircularProgress`,位置不動」
// @implements packages/design-system/src/patterns/element-anatomy/inline-action.spec.md#互動狀態 「**滑過才出現的,轉圈時常駐**,做完才恢復滑過才出現」
// @implements packages/design-system/src/patterns/element-anatomy/inline-action.spec.md#互動狀態 「**轉圈時它的 `aria-label` 與提示一起換成正在做的事**」
// @implements packages/design-system/src/patterns/element-anatomy/inline-action.spec.md#互動狀態 「**從 ⋯ 選單按的 → 選單關上後由那顆 ⋯ 轉圈**」
// ═══════════════════════════════════════════════════════════════════════════
// 滑過才出現的列尾動作,在它自己開的選單開著時不消失(BL-173,2026-12-02)
// @font-independent: 第三題量文字只取左緣(對列左緣的距離,轉圈前後不動),左緣不隨字寬變;讓位看的是放文字的那個框,不是字
// ═══════════════════════════════════════════════════════════════════════════
//
// SSOT:`packages/design-system/src/patterns/element-anatomy/inline-action.spec.md`「Overlay trigger canonical」
// (「trigger 維持 host hover 樣式直到浮層關閉」)與「出現時機」;實作 = `item-anatomy.tsx` `SUFFIX_HOVER_REVEAL_BY_GROUP`
// 加的「裡面有開著的彈出觸發點(aria-haspopup + aria-expanded=true)就顯示」。
// 修前(0.1.0-beta.158 規格核對抓到,fa16224c 起就這樣):hoverReveal 只認滑過 / 鍵盤焦點,點 ⋯ 開選單、指標一離開那一列,⋯ 透明度 0 消失,
// 選單卻還開著、指向一個看不見的鈕。
// 量(真建置、真滑鼠):側欄「完整佈局」收藏那一列、樹「列上的動作」第一列 ——
//   H0 指標離開列、選單關著:⋯ 所在後綴的 computed opacity = 0(對照:量具看得到「藏起來」)
//   H1 滑過那一列、點 ⋯ 開選單、等選單停穩,再把指標移到頁面右下角(不在列上、也不在選單上)→ ⋯ 所在後綴 opacity = 1
//   H2 在遠處點一下(列與選單以外)關選單、等選單卸載、指標仍在遠處 → opacity 回到 0(開著才留,不是一直亮;
//      點外面收起焦點留在點的地方,dropdown-menu.spec.md「A11y 預設」Focus —— 列裡沒有鍵盤焦點,出現的理由只剩「選單開著」那一條)
//   H3 再開一次、按 Esc 關選單、等選單卸載、指標仍在遠處 → 焦點回到 ⋯ 且是鍵盤焦點(:focus-visible),⋯ opacity = 1
//      (Esc → 回觸發鈕:dropdown-menu.spec.md「A11y 預設」;列裡有鍵盤焦點就出現、浮層關掉焦點回得去:
//      row-suffix.spec.md「滑過才出現的列尾後綴:沒出現不佔位」的規則與實作兩段 —— 這時亮著是規格要的,不是「一直亮」)
// 2026-12-11 改(cifix9):舊 H2 用 Esc 關、在 data-state 一離開 open 就量 —— 量到的是收起動畫中、焦點還沒回 ⋯ 的那一段空窗
//(BL-415 前 Radix 等卸載才還焦點;5e708177 的建置實量:收起那一刻焦點在 body、opacity 0,卸載後焦點回 ⋯、opacity 1)。
// BL-415 把還焦點提前到關閉那一刻,空窗消失,舊 H2 就紅了 —— 被量的性質沒變,是舊量法拿「動畫中」代替「關掉了」(M37)。
// 現在兩題都等選單卸載(停穩的終態)再量,鍵盤關與指標關各量各的。
// 判定是純函式 judge;`--selftest` 跑判定表(修前形狀:H1 = 0 必紅;一直亮:H2 = 1 必紅;Esc 後焦點沒回 ⋯ / 回了卻藏起來必紅;量不到必紅)。
// 天然對照組:830ff4b6 的建置(修前)跑主判定 H1 兩格紅(實跑紀錄見 BL-173 修正 commit 訊息)。
//
// 第二題(2026-12-22):觸發鈕自己維持滑過的樣子(同 spec「Overlay trigger canonical」)。修前要使用端寫 `overlayTrigger`,產品漏寫就看不出浮層是哪一顆開的;
// 現在元件認自己身上的 aria-haspopup + aria-expanded="true"。每一顆量四次底色與字色:靜止、滑過、開著而且指標離開、關掉 ——
//   浮層類(選單、浮層、對話框、懸浮卡片)開著 = 滑過的樣子;就地展開(Collapsible)開著 = 靜止的樣子(對照:不可誤套)。
//   「該是什麼顏色」用同一顆真的滑過去量,不寫死 token。
//
// 第三題(2026-12-24,BL-970):列尾按鈕做的事還在跑(同 spec「處理中」)。側欄直接按那一顆、樹從 ⋯ 選單按,各一:
//   真的按下去 → 圖示原位換成同大小的轉圈、列首圖示與文字不動 → 再按沒反應 → 指標離開仍看得見、文字讓位 → 做完圖示回來、按鈕收起。
//   名稱與提示:⋯ 換成正在做的事、做完換回;直接按的那顆不換。
//
// Run: `node scripts/gates/browser/hover-reveal-open-menu-invariant.mjs [--selftest]`(要 storybook-static)
//
// @gate-contract
//   保證: ItemSuffix hoverReveal 的列尾動作(側欄最愛、樹的列上動作)在它自己開的選單開著時,指標離開列仍看得見(opacity 1);
//         選單被指標關掉、指標不在列上時照舊藏起來(opacity 0);被 Esc 關掉時焦點回 ⋯、是鍵盤焦點、⋯ 看得見(opacity 1)。
//         行內小鈕開著自己的選單 / 浮層 / 對話框 / 懸浮卡片時維持滑過的底色與字色,關掉就恢復;就地展開(Collapsible)的不套。
//         列尾按鈕處理中:圖示原位換成轉圈、按不動、指標離開仍看得見,做完恢復。
//   紅: --selftest 判定表:修前形狀(選單開著、指標離開 → 0)、一直亮(指標關掉後仍 1)、Esc 後焦點沒回 ⋯、Esc 後焦點在 ⋯ 卻藏起來、量不到,各必紅;
//       第二題:開著沒維持(拿掉 item-anatomy.tsx 那兩條 class 的形狀)、就地展開誤套、關掉後沒恢復、滑過看不出差別、沒打開、少一顆,各必紅;
//       天然對照組 = 830ff4b6 的建置(SUFFIX_HOVER_REVEAL_BY_GROUP 還沒有開著那一條)主判定 H1 兩格紅;
//       現況與 --selftest 兩面由夜間分道跑(scripts/lib/gate-selftest-meta.mjs)。
//   綠: 修後建置必綠;先等 story 裡的 ⋯ 本身(openStory waitFor)、選單 data-state=open 且位置連續 3 格不變再量;
//       關掉後等選單節點卸載(收起動畫播完)再量,不在動畫中途量;量的是 computed opacity 與 activeElement / :focus-visible
//       (靜態樣式,hover 回饋不做過渡),重跑結果相同;等不到元素 = 儀器失效(exit 1)。

import { reportNotMeasured } from '../../lib/product-red-lines.mjs'
import { join } from 'node:path'

/** @returns {string[]} 不符的那幾條 */
export function judge(rows) {
  const bad = []
  if (!Array.isArray(rows) || rows.length !== 2) return [`量到 ${rows?.length ?? 0} 個情境(應 2:側欄、樹)`]
  for (const r of rows) {
    if (r.closedAway !== '0') bad.push(`${r.name} H0 選單關著、指標不在列上:⋯ opacity ${r.closedAway} ≠ 0(量具看不到藏起來,或一直亮)`)
    if (!r.menuOpened) bad.push(`${r.name} H1 前提:點 ⋯ 沒打開選單`)
    else if (r.openAway !== '1') bad.push(`${r.name} H1 選單開著、指標離開列:⋯ opacity ${r.openAway} ≠ 1(⋯ 消失,選單指向看不見的鈕)`)
    if (r.afterClose !== '0') bad.push(`${r.name} H2 在遠處點一下關掉選單、指標仍在遠處:⋯ opacity ${r.afterClose} ≠ 0`)
    if (!r.escReopened) bad.push(`${r.name} H3 前提:再點 ⋯ 沒打開選單`)
    else if (!r.escFocusVisible) bad.push(`${r.name} H3 Esc 關掉選單後焦點不在 ⋯ 上、或不是鍵盤焦點(:focus-visible)—— Esc 應回觸發鈕(dropdown-menu.spec.md「A11y 預設」)`)
    else if (r.afterEsc !== '1') bad.push(`${r.name} H3 Esc 關掉選單、焦點回 ⋯(鍵盤焦點):⋯ opacity ${r.afterEsc} ≠ 1(列裡有鍵盤焦點就出現,row-suffix.spec.md「滑過才出現的列尾後綴:沒出現不佔位」)`)
  }
  return bad
}

const ROW = (name, o = {}) => ({ name, closedAway: '0', menuOpened: true, openAway: '1', afterClose: '0', escReopened: true, escFocusVisible: true, afterEsc: '1', ...o })
const GOOD = [ROW('側欄'), ROW('樹')]
const TABLE = [
  ['正確形狀', GOOD, true],
  ['修前形狀:選單開著、指標離開列 → ⋯ 消失', [ROW('側欄', { openAway: '0' }), ROW('樹', { openAway: '0' })], false],
  ['一直亮:指標關掉選單後仍看得見', [ROW('側欄', { afterClose: '1' }), ROW('樹')], false],
  ['Esc 關掉後焦點沒回 ⋯(或不是鍵盤焦點)', [ROW('側欄', { escFocusVisible: false }), ROW('樹')], false],
  ['Esc 關掉後焦點在 ⋯ 上卻藏起來', [ROW('側欄'), ROW('樹', { afterEsc: '0' })], false],
  ['Esc 那一題再點 ⋯ 沒開選單', [ROW('側欄', { escReopened: false }), ROW('樹')], false],
  ['量具看不到藏起來', [ROW('側欄', { closedAway: '1' }), ROW('樹')], false],
  ['點了沒開選單', [ROW('側欄', { menuOpened: false }), ROW('樹')], false],
  ['少一個情境', [ROW('側欄')], false],
]

const same = (a, b) => a?.bg === b?.bg && a?.fg === b?.fg
/** 第二題:觸發鈕開著時的樣子。@returns {string[]} */
export function judgeHeld(rows, expected) {
  const bad = []
  if (!Array.isArray(rows) || rows.length !== expected) return [`量到 ${rows?.length ?? 0} 顆觸發鈕(應 ${expected})`]
  const show = (v) => `底 ${v?.bg}、字 ${v?.fg}`
  for (const r of rows) {
    if (!r.rest?.bg || r.rest.bg === r.hover?.bg) { bad.push(`${r.name} 前提:滑過的底色跟靜止一樣(${show(r.rest)}),量不出差別`); continue }
    if (!r.opened) { bad.push(`${r.name} 前提:沒打開`); continue }
    if (r.hold && !same(r.open, r.hover)) bad.push(`${r.name} 開著、指標離開:${show(r.open)} ≠ 滑過的樣子(${show(r.hover)})—— 看不出浮層是哪一顆開的`)
    if (!r.hold && !same(r.open, r.rest)) bad.push(`${r.name} 就地展開、指標離開:${show(r.open)} ≠ 靜止的樣子(${show(r.rest)})—— 不是浮層,不該維持滑過的底色`)
    if (!same(r.closed, r.rest)) bad.push(`${r.name} 關掉後:${show(r.closed)} ≠ 靜止的樣子(${show(r.rest)})`)
  }
  return bad
}
const REST = { bg: 'rest', fg: 'muted' }, HOV = { bg: 'hover', fg: 'secondary' }
const HELD = (o = {}) => ({ name: '選單', hold: true, rest: REST, hover: HOV, opened: true, open: HOV, closed: REST, ...o })
const FLAT = (o = {}) => HELD({ name: '就地展開', hold: false, open: REST, ...o })
const HELD_TABLE = [
  ['觸發鈕:正確形狀', [HELD(), FLAT()], true],
  ['觸發鈕:選單開著沒維持(使用端漏寫宣告的舊形狀)', [HELD({ open: REST }), FLAT()], false],
  ['觸發鈕:只維持底色、字色掉回去', [HELD({ open: { bg: 'hover', fg: 'muted' } }), FLAT()], false],
  ['觸發鈕:就地展開也套上了', [HELD(), FLAT({ open: HOV })], false],
  ['觸發鈕:關掉後沒恢復', [HELD({ closed: HOV }), FLAT()], false],
  ['觸發鈕:滑過看不出差別', [HELD({ hover: REST }), FLAT()], false],
  ['觸發鈕:沒打開', [HELD({ opened: false }), FLAT()], false],
  ['觸發鈕:少一顆', [HELD()], false],
]
/** 第三題:列尾按鈕處理中。x 都是相對列左緣的位置;away = 指標已離開那一列 */
export function judgeBusy(rows, expected) {
  const bad = []
  if (!Array.isArray(rows) || rows.length !== expected) return [`處理中:量到 ${rows?.length ?? 0} 顆(應 ${expected})`]
  const near = (a, b) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= 0.5
  for (const { name, renames, tip, before, busy, away, again, after } of rows) {
    if (!before || !busy || !away || !after) { bad.push(`${name}:沒量到(${!before ? '按之前' : !busy ? '按下後沒有變成處理中' : !away ? '移開後' : '做完後沒有恢復'})`); continue }
    if (before.spinner) bad.push(`${name}:還沒按就在轉圈`)
    if (!busy.spinner || busy.icon) bad.push(`${name}:圖示沒有原位換成轉圈`)
    else if (!near(busy.spinner, before.icon) || !near(busy.x, before.x)) bad.push(`${name}:轉圈(x ${busy.x}、寬 ${busy.spinner})跟原本的圖示(x ${before.x}、寬 ${before.icon})不同位置或不同大小`)
    if (!tip) bad.push(`${name}:處理中滑過按鈕沒出現提示(沒量到)`)
    else if (tip !== busy.name) bad.push(`${name}:處理中提示「${tip}」跟名稱「${busy.name}」不同一句`)
    if (renames ? busy.name === before.name : busy.name !== before.name) bad.push(`${name}:處理中名稱「${busy.name}」${renames ? '沒有換成正在做的事' : '不該換'}`)
    if (after.name !== before.name) bad.push(`${name}:做完後名稱是「${after.name}」,沒有換回「${before.name}」`)
    if (!busy.rowIcon || !near(busy.labelX, before.labelX)) bad.push(`${name}:列首圖示或文字動了`)
    if (!(away.opacity === 1 && away.width >= before.icon - 0.5)) bad.push(`${name}:指標離開後看不到轉圈(透明度 ${away.opacity}、寬 ${away.width})`)
    if (!away.clear) bad.push(`${name}:指標離開後文字沒有讓位給轉圈`)
    if (again !== 0) bad.push(`${name}:處理中還按得動(又觸發 ${again} 次)`)
    if (after.spinner || !after.icon) bad.push(`${name}:做完後圖示沒回來`)
    if (after.opacity !== 0) bad.push(`${name}:做完後指標不在列上,按鈕沒收起來(透明度 ${after.opacity})`)
  }
  return bad
}
const LOOK = (o = {}) => ({ name: '重新同步', x: 200, icon: 16, spinner: 0, labelX: 40, rowIcon: true, opacity: 1, width: 16, clear: true, ...o })
const BUSY = (o = {}) => ({ name: '側欄', renames: false, tip: '重新同步', before: LOOK(), busy: LOOK({ icon: 0, spinner: 16 }), away: LOOK({ icon: 0, spinner: 16 }), again: 0, after: LOOK({ opacity: 0, width: 0 }), ...o })
const MENU = (o = {}) => BUSY({ renames: true, tip: '正在重新同步', before: LOOK({ name: '更多操作' }), busy: LOOK({ name: '正在重新同步', icon: 0, spinner: 16 }), after: LOOK({ name: '更多操作', opacity: 0, width: 0 }), ...o })
const BUSY_TABLE = [
  ['處理中:正確形狀', [BUSY(), BUSY()], true],
  ['處理中:按了沒有任何變化(修前形狀)', [BUSY({ busy: null, away: null }), BUSY()], false],
  ['處理中:指標離開轉圈就消失', [BUSY({ away: LOOK({ icon: 0, spinner: 16, opacity: 0, width: 0 }) }), BUSY()], false],
  ['處理中:文字沒有讓位', [BUSY({ away: LOOK({ icon: 0, spinner: 16, clear: false }) }), BUSY()], false],
  ['處理中:轉圈比圖示大', [BUSY({ busy: LOOK({ icon: 0, spinner: 20 }) }), BUSY()], false],
  ['處理中:換掉的是列首圖示', [BUSY({ busy: LOOK({ icon: 0, spinner: 16, rowIcon: false }) }), BUSY()], false],
  ['處理中:還按得動', [BUSY({ again: 1 }), BUSY()], false],
  ['處理中:做完還在轉', [BUSY({ after: LOOK({ icon: 0, spinner: 16 }) }), BUSY()], false],
  ['處理中:少一顆', [BUSY()], false],
  ['處理中:⋯ 換成正在做的事、做完換回', [BUSY(), MENU()], true],
  ['處理中:⋯ 名稱與提示都還是「更多操作」(user 截圖那張)', [BUSY(), MENU({ busy: LOOK({ name: '更多操作', icon: 0, spinner: 16 }), tip: '更多操作' })], false],
  ['處理中:⋯ 只換名稱、提示沒換', [BUSY(), MENU({ tip: '更多操作' })], false],
  ['處理中:⋯ 做完沒換回', [BUSY(), MENU({ after: LOOK({ name: '正在重新同步', opacity: 0, width: 0 }) })], false],
  ['處理中:沒量到提示', [BUSY(), MENU({ tip: null })], false],
]
/** 量到一半打不開:只判已經量到的,不算缺幾個 */
const judgeSoFar = (rows, held, busy) => [...judge([...rows, ...GOOD.slice(rows.length)]), ...judgeHeld(held, held.length), ...judgeBusy(busy, busy.length)]
function selftest() {
  let f = 0
  for (const [name, args, want] of [['什麼都還沒量到', [[], [], []], true], ['量到的都對', [[GOOD[0]], [HELD()], [BUSY()]], true], ['已量到處理中還按得動', [[], [], [BUSY({ again: 1 })]], false], ['已量到選單開著 ⋯ 消失', [[ROW('側欄', { openAway: '0' })], [], []], false]]) {
    const pass = judgeSoFar(...args).length === 0
    if (pass !== want) f++
    console.log(`${pass === want ? '✓' : '✗'} selftest「量到一半打不開:${name}」→ 判${pass ? '綠' : '紅'}(應${want ? '綠' : '紅'})`)
  }
  for (const [name, rows, want] of BUSY_TABLE) {
    const pass = judgeBusy(rows, 2).length === 0
    if (pass !== want) f++
    console.log(`${pass === want ? '✓' : '✗'} selftest「${name}」→ 判${pass ? '綠' : '紅'}(應${want ? '綠' : '紅'})`)
  }
  for (const [name, rows, want] of HELD_TABLE) {
    const pass = judgeHeld(rows, 2).length === 0
    if (pass !== want) f++
    console.log(`${pass === want ? '✓' : '✗'} selftest「${name}」→ 判${pass ? '綠' : '紅'}(應${want ? '綠' : '紅'})`)
  }
  for (const [name, rows, want] of TABLE) {
    const pass = judge(rows).length === 0
    if (pass !== want) f++
    console.log(`${pass === want ? '✓' : '✗'} selftest「${name}」→ 判${pass ? '綠' : '紅'}(應${want ? '綠' : '紅'})`)
  }
  return f
}
if (process.argv.includes('--selftest')) { const f = selftest(); process.exit(f ? 1 : 0) }

const { startA11yStaticServer } = await import('../../lib/a11y-static-server.mjs')
const { openStory, StoryRenderInstrumentError, launchBrowserOrSkip, requireStorybookBuild } = await import('../../lib/launch-browser.mjs')
const S = join(process.cwd(), 'storybook-static')
requireStorybookBuild(join(S, 'index.json'))
if (selftest()) { console.error('✗ INSTRUMENT-FAIL 判定表不符'); process.exit(2) }
const sv = await startA11yStaticServer({ rootDirectory: S, defaultFile: 'iframe.html' })
const br = await launchBrowserOrSkip({}, { cleanup: () => sv.stop() })
const pg = await br.newPage({ viewport: { width: 1280, height: 800 } })
const OPEN_MENU = '[role="menu"][data-state="open"]'
const CASES = [
  { name: '側欄', id: 'design-system-components-sidebar-展示--icon-collapse', trigger: '#storybook-root button[aria-label="更多動作"][aria-haspopup="menu"]' },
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

// 第二題的觸發鈕。how:click = 點開、Esc 關;focus = 鍵盤焦點打開、移走焦點關(懸浮卡片);toggle = 點開、再點收起(就地展開)
const ACTION_STORY = 'design-system-patterns-item-anatomy--inline-action-open-triggers'
const SIDEBAR_STORY = 'design-system-components-sidebar-展示--action-hover-state'
const HELD_CASES = [
  { name: '選單觸發鈕', id: ACTION_STORY, trigger: '[data-probe="menu"]', how: 'click', hold: true },
  { name: '浮層觸發鈕', id: ACTION_STORY, trigger: '[data-probe="popover"]', how: 'click', hold: true },
  { name: '對話框觸發鈕', id: ACTION_STORY, trigger: '[data-probe="dialog"]', how: 'click', hold: true },
  { name: '懸浮卡片觸發鈕(宣告 overlayTrigger)', id: ACTION_STORY, trigger: '[data-probe="hovercard"]', how: 'focus', hold: true },
  { name: '就地展開的觸發鈕', id: ACTION_STORY, trigger: '[data-probe="collapsible"]', how: 'toggle', hold: false },
  { name: '側欄列的動作鈕', id: SIDEBAR_STORY, trigger: 'button[aria-label="更多產品路線圖操作"]', how: 'click', hold: true },
  { name: '側欄當前項旁、滑過才出現的動作鈕(字色釘住)', id: SIDEBAR_STORY, prepare: '#storybook-root [data-sidebar="menu-button"]:has(+ button[aria-label="更多發布前檢查清單操作"])', trigger: 'button[aria-label="更多發布前檢查清單操作"]', how: 'click', hold: true },
  { name: '分頁上的小鈕', id: 'design-system-components-tabs-展示--with-suffix', trigger: '#storybook-root button[aria-label="更多本週到期操作"]', how: 'click', hold: true },
  { name: '側欄收藏列的 ⋯(外包提示)', id: CASES[0].id, trigger: CASES[0].trigger, how: 'click', hold: true },
]
// 第三題:side = 直接按那一顆;tree = 從 ⋯ 選單按,由 ⋯ 轉圈
const BUSY_CASES = [
  { name: '側欄列尾按鈕', id: 'design-system-components-sidebar-展示--row-sync', row: '[data-sidebar="menu-item"]', text: '團隊行事曆', button: 'button[aria-label="重新同步"]', menuItem: null },
  { name: '樹的列尾 ⋯', id: 'design-system-components-treeview-展示--row-sync', row: '[data-tree-row]', text: '場地報價', button: 'button[aria-haspopup="menu"]', menuItem: '重新同步' },
]
// 頁內量尺:等那顆按鈕變成 want 的那一格就量(不靠固定等待搶在做完之前)。轉圈一直在轉 → 量 offsetWidth,不量旋轉中的外框
const busyLook = (c, want) => pg.waitForFunction(({ row, text, button, want }) => {
  const el = [...document.querySelectorAll(`#storybook-root ${row}`)].filter((r) => r.textContent.includes(text)).pop()
  const btn = el?.querySelector(button)
  if (!btn || (btn.getAttribute('aria-busy') === 'true') !== want) return null
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  let node = walker.nextNode()
  while (node && !node.data.includes(text)) node = walker.nextNode()
  const range = document.createRange(); range.selectNodeContents(node)
  // 讓位看的是放文字的那個框(短名稱本來就碰不到按鈕,量字會永遠過)
  const label = range.getBoundingClientRect(), box = node.parentElement.getBoundingClientRect(), left = el.getBoundingClientRect().left, b = btn.getBoundingClientRect()
  let opacity = 1, width = b.width
  for (let n = btn; n && n !== el; n = n.parentElement) { opacity = Math.min(opacity, Number(getComputedStyle(n).opacity)); if (getComputedStyle(n).overflowX === 'hidden') width = Math.min(width, n.getBoundingClientRect().width) }
  return {
    name: btn.getAttribute('aria-label'), x: b.left - left, icon: btn.querySelector('svg.lucide')?.getBoundingClientRect().width ?? 0, spinner: btn.querySelector('.animate-spin')?.offsetWidth ?? 0,
    labelX: label.left - left, rowIcon: [...el.querySelectorAll('svg.lucide')].some((s) => !s.closest('button[aria-label]') && !/chevron/.test(s.getAttribute('class'))),
    opacity, width, clear: box.right <= b.left + 0.5,
  }
}, { row: c.row, text: c.text, button: c.button, want }, { timeout: 8000, polling: 'raf' }).then((h) => h.jsonValue(), () => null)
const lookOf = (sel) => pg.evaluate((s) => {
  const el = document.querySelector(s)
  return el ? { bg: getComputedStyle(el.querySelector(':scope > span')).backgroundColor, fg: getComputedStyle(el).color } : null
}, sel)
const expanded = (sel, how) => pg.evaluate(([s, h]) => { const el = document.querySelector(s); return h === 'click' ? el?.getAttribute('aria-expanded') === 'true' : el?.getAttribute('data-state') === 'open' }, [sel, how])

const rows = []
const heldRows = []
const busyRows = []
try {
  for (const c of BUSY_CASES) {
    await openStory(pg, `${sv.origin}/iframe.html?id=${c.id}&viewMode=story`, { waitFor: `#storybook-root ${c.row}`, settleFrames: 6, notFound: sv.notFound })
    const row = pg.locator(`#storybook-root ${c.row}`).filter({ hasText: c.text }).last()
    const button = row.locator(c.button)
    await row.hover()
    await frames()
    const before = await busyLook(c, false)
    const pressedAt = Date.now()
    await button.click()
    if (c.menuItem) await pg.getByRole('menuitem', { name: c.menuItem }).click()
    await row.hover()
    const busy = await busyLook(c, true)
    // 提示要在再按之前量:按下去提示會收
    await button.hover()
    const tip = busy ? await pg.waitForSelector('[role="tooltip"]', { state: 'attached', timeout: 1500 }).then((t) => t.textContent(), () => null) : null
    // 再按一次(不等可按:它就是要按不動)。算完成通知的則數:多一則 = 又觸發了
    if (busy) await button.click({ force: true })
    const pressGap = Date.now() - pressedAt
    const reopened = c.menuItem ? await pg.locator('[role="menu"][data-state="open"]').count() : 0
    // 鍵盤焦點也會讓它出現:移開指標前先把焦點拿掉,量到的才是「處理中」那一條
    await pg.evaluate(() => document.activeElement?.blur())
    await pg.mouse.move(1270, 790)
    await frames()
    const away = busy ? await busyLook(c, true) : null
    const after = away ? await busyLook(c, false) : null
    if (after) { await frames(); after.opacity = (await busyLook(c, false))?.opacity }
    // 真的又觸發的話,第二則通知會晚「兩次按的間隔」才出來:等過那段再數
    await pg.waitForTimeout(pressGap + 300) // 固定等待:要證明第二則通知「沒有」出來,只能等過兩次按的間隔
    const toasts = await pg.locator('[data-sonner-toast]').filter({ hasText: `「${c.text}」已同步` }).count()
    busyRows.push({ name: c.name, renames: !!c.menuItem, tip, before, busy, away, again: reopened + (after ? toasts - 1 : 0), after })
  }
  for (const c of HELD_CASES) {
    await openStory(pg, `${sv.origin}/iframe.html?id=${c.id}&viewMode=story`, { waitFor: c.trigger, settleFrames: 6, notFound: sv.notFound })
    const away = async () => { await pg.mouse.move(1270, 790); await frames() }
    const waitState = (want) => pg.waitForFunction(([s, h, w]) => { const el = document.querySelector(s); return (h === 'click' ? el?.getAttribute('aria-expanded') === 'true' : el?.getAttribute('data-state') === 'open') === w }, [c.trigger, c.how, want], { timeout: 3000 }).catch(() => {})
    if (c.prepare) await pg.click(c.prepare)
    await away()
    const rest = await lookOf(c.trigger)
    // 滑過才出現的那一顆收起時寬 0:先滑到列上再量位置
    const place = async () => { const b = await pg.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } }, c.trigger); await pg.mouse.move(b.x, b.y); await frames() }
    const over = async () => { const b = await pg.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left - 40, y: r.top + r.height / 2 } }, c.trigger); await pg.mouse.move(b.x, b.y); await frames(); await place() }
    await over()
    const hover = await lookOf(c.trigger)
    if (c.how === 'focus') { await away(); await waitState(false); await pg.focus(c.trigger) } else { await pg.mouse.down(); await pg.mouse.up() }
    await waitState(true)
    const opened = await expanded(c.trigger, c.how)
    await away()
    const open = await lookOf(c.trigger)
    if (c.how === 'click') await pg.keyboard.press('Escape')
    else if (c.how === 'focus') await pg.evaluate((s) => document.querySelector(s).blur(), c.trigger)
    else { await over(); await pg.mouse.down(); await pg.mouse.up() }
    await waitState(false)
    await away()
    heldRows.push({ name: c.name, hold: c.hold, rest, hover, opened, open, closed: await lookOf(c.trigger) })
  }
  for (const c of CASES) {
    await openStory(pg, `${sv.origin}/iframe.html?id=${c.id}&viewMode=story`, { waitFor: c.trigger, settleFrames: 6, notFound: sv.notFound })
    const away = { x: 1270, y: 790 }
    await pg.mouse.move(away.x, away.y)
    await frames()
    const closedAway = await suffixOpacity(c.trigger)
    // 滑過那一列 → 點 ⋯(真滑鼠)。⋯ 的位置要在**滑過之後**量:BL-221 起收起時後綴寬 0、不佔位,
    // 出現時內容讓位、⋯ 才移到它真正的位置(收起時量到的是被裁掉、疊在列尾外側的那一顆)—— 使用者也是先滑過、看到了才點
    const boxOf = () => pg.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } }, c.trigger)
    // 滑過那一列、點 ⋯、等選單停穩、指標移到遠處;回傳選單有沒有打開
    const openFromRow = async () => {
      const collapsedBox = await boxOf()
      await pg.mouse.move(collapsedBox.x - 60, collapsedBox.y)
      await frames()
      const box = await boxOf()
      await pg.mouse.move(box.x, box.y)
      await pg.mouse.down()
      await pg.mouse.up()
      let opened = false
      try { await pg.waitForSelector(OPEN_MENU, { timeout: 3000 }); opened = true } catch { /* 前提失敗,judge 判紅 */ }
      if (opened) await settle()
      await pg.mouse.move(away.x, away.y)
      await frames()
      return opened
    }
    // 關掉 = 選單節點卸載(收起動畫播完的終態);等不到由 judge 從量到的值判(卸載不了的選單,H2 / H3 的前提就不成立)
    const waitUnmounted = () => pg.waitForFunction(() => !document.querySelector('[data-radix-menu-content]'), null, { timeout: 3000 }).catch(() => {})
    const menuOpened = await openFromRow()
    const openAway = await suffixOpacity(c.trigger)
    // H2:在遠處點一下關掉(點外面收起,焦點留在點的地方 —— 列裡沒有鍵盤焦點)
    await pg.mouse.down()
    await pg.mouse.up()
    await waitUnmounted()
    await frames()
    const afterClose = await suffixOpacity(c.trigger)
    // H3:再開一次,按 Esc 關掉(焦點回 ⋯、是鍵盤焦點)
    const escReopened = await openFromRow()
    await pg.keyboard.press('Escape')
    await waitUnmounted()
    await frames()
    const escFocusVisible = await pg.evaluate((s) => { const t = document.querySelector(s); return !!t && document.activeElement === t && t.matches(':focus-visible') }, c.trigger)
    const afterEsc = await suffixOpacity(c.trigger)
    rows.push({ name: c.name, closedAway, menuOpened, openAway, afterClose, escReopened, escFocusVisible, afterEsc })
  }
} catch (e) {
  if (!(e instanceof StoryRenderInstrumentError)) throw e
  const code = reportNotMeasured(e.message, judgeSoFar(rows, heldRows, busyRows))
  await br.close(); await sv.stop(); process.exit(code)
}
await br.close(); await sv.stop()
const bad = [...judge(rows), ...judgeHeld(heldRows, HELD_CASES.length), ...judgeBusy(busyRows, BUSY_CASES.length)]
console.log(JSON.stringify(rows))
for (const r of [...heldRows, ...busyRows]) console.log(JSON.stringify(r))
for (const b of bad) console.log(`✗ ${b}`)
console.log(bad.length ? `\n✗ ${bad.length} 項未通過` : '\n✓ 全部通過(選單開著時列尾 ⋯ 不消失;指標關掉後照舊藏起來;Esc 關掉後焦點回 ⋯、看得見;觸發鈕開著時維持滑過的樣子,就地展開的不套;列尾按鈕處理中原地轉圈、不消失)')
process.exit(bad.length ? 1 : 0)
