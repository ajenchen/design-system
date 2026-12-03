#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// 滑過才出現的列尾後綴:沒出現不佔位、出現時內容截斷讓位(BL-221,2026-12-03)
// ═══════════════════════════════════════════════════════════════════════════
//
// SSOT:`packages/design-system/src/patterns/element-anatomy/item-anatomy.spec.md`「滑過才出現的列尾後綴:沒出現不佔位」
// (user 2026-12-03 逐表面決定:表頭 ⌄、格內鉛筆、側欄列尾、樹狀列尾、選單項列尾 → 同一條規則、同一份實作)。
// 實作 = `styles/base.css` 的 `hover-reveal-collapsed` / `hover-reveal-expanded` + `item-anatomy.tsx` `ItemSuffix hoverReveal`
// (側欄另有列鈕右內距只在出現時讓出,`sidebar.tsx` revealReserve)。
// 修前(fa22e76d 以前):只切透明度,收起時後綴的寬(+ 距離)照樣佔著 —— 字在一個看不見的鈕前面就被截斷。
//
// 量(真建置、真滑鼠、真按鍵),每個表面一列:
//   C 收起(指標在遠處、沒有焦點):後綴寬 0、透明;內容格的右緣 = 出現時後綴的右緣(= 內容用滿整列 / 整格,沒有空位)
//   H 滑過那一列:後綴看得見(寬 > 0、opacity 1);內容右緣不超過後綴左緣,而且內容讓出的寬 ≥ 後綴寬(截斷讓位)
//   K 鍵盤:從該表面自己的鍵盤路線(側欄 / 樹:焦點在列、→;選單項:搜尋框、→;格 / 表頭:前一個停點、Tab)
//     走進後綴裡的鈕 → 焦點在後綴裡、是鍵盤焦點(:focus-visible 且沒有 data-pointer-focus)、後綴出現、內容讓位
// 判定是純函式 judge;`--selftest` 跑判定表(只切透明度 / 只藏不讓 / 出現時壓字 / 鍵盤走不到 / 少一個表面,各必紅)。
// `--control`:同一份建置,在頁面上把收起態改回「只切透明度」(寬照樣佔著;側欄列鈕的預留一直套上)→ 每個表面的 C 都必紅。
//
// Run: `node scripts/hover-reveal-no-reserve-invariant.mjs [--selftest | --control]`(要 storybook-static)
//
// @gate-contract
//   保證: 側欄列尾 ⋯ / +(含 SidebarMenuAction showOnHover)、樹狀列尾動作、選單項列尾(AI 對話列改名 / 刪除)、格內編輯鉛筆(網址格、標題格)、DataTable 表頭 ⌄
//         沒出現時不佔位(內容用滿整列 / 整格),出現時內容截斷讓位,鍵盤走得到而且走到就出現。
//   紅: --selftest 判定表:只切透明度、只藏不讓(寬 0 但內容沒拿回)、出現時壓到字、鍵盤走不到 / 走到沒出現、少一個表面,各必紅;
//       --control 在真建置上注入「收起照樣佔寬」的 CSS → 每個表面的 C 全紅(證明量得到佔位);
//       meta-test scripts/test-hover-reveal-no-reserve-invariant.mjs 跑 --selftest 與現況兩面。
//   綠: 修後建置必綠;先等 story 裡的後綴本身(openStory waitFor),量 computed 寬 / opacity 與 getBoundingClientRect
//       (hover 回饋不做過渡,兩幀後即穩態),重跑結果相同;找不到後綴 / 內容格 = 儀器失效(exit 1),不是產品裁決。

import { join } from 'node:path'

const TOL = 1

/** @returns {string[]} 不符的那幾條 */
export function judge(rows, expectedNames) {
  const bad = []
  const names = (rows ?? []).map((r) => r.name)
  for (const n of expectedNames) if (!names.includes(n)) bad.push(`少量了「${n}」這個表面`)
  for (const r of rows ?? []) {
    const { C, H, K } = r
    if (!(C.sW <= 0.5)) bad.push(`${r.name} C 收起:後綴寬 ${C.sW.toFixed(1)} ≠ 0(沒出現卻佔位)`)
    if (C.op !== '0') bad.push(`${r.name} C 收起:後綴 opacity ${C.op} ≠ 0`)
    if (!(C.cR >= H.sR - TOL)) bad.push(`${r.name} C 收起:內容右緣 ${C.cR.toFixed(1)} 沒到整列(出現時後綴右緣 ${H.sR.toFixed(1)}),空出 ${(H.sR - C.cR).toFixed(1)}px`)
    if (!(H.sW > 0) || H.op !== '1') bad.push(`${r.name} H 滑過:後綴寬 ${H.sW.toFixed(1)} / opacity ${H.op}(應看得見)`)
    else {
      if (!(H.cR <= H.sL + 0.5)) bad.push(`${r.name} H 滑過:內容右緣 ${H.cR.toFixed(1)} 壓到後綴左緣 ${H.sL.toFixed(1)}(沒讓位)`)
      if (!(C.cR - H.cR >= H.sW - 0.5)) bad.push(`${r.name} H 滑過:內容只讓出 ${(C.cR - H.cR).toFixed(1)}px < 後綴寬 ${H.sW.toFixed(1)}`)
    }
    if (!K.inSuffix) bad.push(`${r.name} K 鍵盤:走完路線焦點不在後綴裡(在 ${K.who})`)
    else {
      if (!K.keyboard) bad.push(`${r.name} K 鍵盤:焦點在後綴裡但不是鍵盤焦點(${K.who})`)
      if (!(K.sW > 0) || K.op !== '1') bad.push(`${r.name} K 鍵盤:焦點在後綴裡、後綴寬 ${K.sW.toFixed(1)} / opacity ${K.op}(應出現)`)
      else if (!(K.cR <= K.sL + 0.5)) bad.push(`${r.name} K 鍵盤:內容右緣 ${K.cR.toFixed(1)} 壓到後綴左緣 ${K.sL.toFixed(1)}`)
    }
  }
  return bad
}

// ── 表面(story、後綴、鍵盤路線)────────────────────────────────────────────
// keyStart:鍵盤路線的起點。'row' = 列本身(側欄是列鈕);其他字串 = 在列裡找的選擇器;`doc:` 開頭 = 整頁找。
const SURFACES = [
  { name: '側欄列尾 ⋯ / +', id: 'design-system-components-sidebar-展示--mixed-content', suffix: '[data-sidebar="menu-inline-actions"][data-hover-reveal]', keyStart: 'row', keys: ['ArrowRight'] },
  // SidebarMenuAction showOnHover(絕對定位的單顆動作鈕;2026-12-04 規格核對必修 2 補進來 —— 之前只切透明度、列一直預留)
  { name: '側欄 SidebarMenuAction(showOnHover)', id: 'design-system-components-sidebar-展示--action-hover-state', suffix: '[data-sidebar="menu-action"][data-hover-reveal]', keyStart: 'row', keys: ['ArrowRight'] },
  { name: '樹狀列尾動作', id: 'design-system-components-treeview-展示--row-actions', suffix: '[data-tree-row]:not([aria-expanded]) > [data-hover-reveal]', keyStart: 'row', keys: ['ArrowRight'] },
  { name: '選單項列尾(AI 對話列)', id: 'design-system-components-agentpanel-展示--history-open', suffix: '[cmdk-item] [data-hover-reveal]', keyStart: 'doc:[cmdk-input]', keys: ['ArrowRight'] },
  { name: '格內鉛筆(網址格)', id: 'design-system-components-datatable-展示--inline-edit', suffix: '[data-cell-id] [data-hover-reveal]', keyStart: 'a', keys: ['Tab'] },
  { name: '格內鉛筆(標題格)', id: 'design-system-components-datatable-展示--openable-title', suffix: '[data-cell-id] [data-hover-reveal]', keyStart: 'a', keys: ['Tab'] },
  { name: '表頭 ⌄ 欄位選單', id: 'design-system-components-datatable-展示--inline-edit', suffix: '[role="columnheader"] [data-col-menu]', keyStart: '[role="button"]', keys: ['Tab'] },
]
const NAMES = SURFACES.map((s) => s.name)

// ── 判定表 ──────────────────────────────────────────────────────────────────
const ROW = (name, o = {}) => ({
  name,
  C: { sW: 0, op: '0', sL: 300, sR: 300, cR: 300, ...o.C },
  H: { sW: 40, op: '1', sL: 252, sR: 292, cR: 244, ...o.H },
  K: { inSuffix: true, keyboard: true, who: 'button', sW: 40, op: '1', sL: 252, sR: 292, cR: 244, ...o.K },
})
const GOOD = NAMES.map((n) => ROW(n))
const swap = (i, o) => GOOD.map((r, j) => (j === i ? ROW(r.name, o) : r))
const TABLE = [
  ['正確形狀', GOOD, true],
  ['修前形狀:只切透明度(收起時寬照樣佔著、內容沒到整列)', swap(0, { C: { sW: 40, cR: 244 } }), false],
  ['只藏不讓:寬 0 但內容沒拿回(右內距仍預留)', swap(1, { C: { cR: 244 } }), false],
  ['收起時仍看得見', swap(2, { C: { op: '1' } }), false],
  ['出現時壓到字', swap(3, { H: { cR: 270 } }), false],
  ['出現時內容沒讓夠', swap(3, { H: { cR: 252 }, C: { cR: 270 } }), false],
  ['滑過沒出現', swap(4, { H: { sW: 0, op: '0' } }), false],
  ['鍵盤走不到後綴', swap(5, { K: { inSuffix: false, who: 'body' } }), false],
  ['鍵盤走到了但沒出現(寬 0 的透明鈕)', swap(0, { K: { sW: 0, op: '0' } }), false],
  ['焦點在後綴裡但是指標焦點', swap(1, { K: { keyboard: false } }), false],
  ['少一個表面', GOOD.slice(1), false],
]
function selftest() {
  let f = 0
  for (const [name, rows, want] of TABLE) {
    const pass = judge(rows, NAMES).length === 0
    if (pass !== want) f++
    console.log(`${pass === want ? '✓' : '✗'} selftest「${name}」→ 判${pass ? '綠' : '紅'}(應${want ? '綠' : '紅'})`)
  }
  return f
}
if (process.argv.includes('--selftest')) { const f = selftest(); process.exit(f ? 1 : 0) }

// ── 量測 ────────────────────────────────────────────────────────────────────
const CONTROL = process.argv.includes('--control')
// 對照組:收起態改回「只切透明度」—— 寬照樣佔著(連同與內容的距離);側欄列鈕的預留一直套上;表頭修前寫法的 ⌄ 一樣佔寬
const CONTROL_CSS = [
  '.hover-reveal-collapsed{width:auto!important;overflow:visible!important;margin-inline-end:0!important}',
  '[data-sidebar="menu-button"][style*="--sidebar-inline-actions-reserve"]{padding-right:var(--sidebar-inline-actions-reserve)!important}',
  // SidebarMenuAction showOnHover:修前列鈕一直讓出 --sidebar-menu-action-reserve
  'li:has(> [data-sidebar="menu-action"][data-hover-reveal]) > [data-sidebar="menu-button"]{padding-right:var(--sidebar-menu-action-reserve)!important}',
  '[data-col-menu]:not([data-hover-reveal]){width:auto!important;margin-inline-start:.5rem!important}',
].join('\n')

const { startA11yStaticServer } = await import('./lib/a11y-static-server.mjs')
const { openStory, StoryRenderInstrumentError, launchBrowserOrSkip, requireStorybookBuild } = await import('./lib/launch-browser.mjs')
const S = join(process.cwd(), 'storybook-static')
requireStorybookBuild(join(S, 'index.json'))
if (selftest()) { console.error('✗ INSTRUMENT-FAIL 判定表不符'); process.exit(2) }
const VW = 1600
const VH = 1000
const sv = await startA11yStaticServer({ rootDirectory: S, defaultFile: 'iframe.html' })
const br = await launchBrowserOrSkip({}, { cleanup: () => sv.stop() })
const pg = await br.newPage({ viewport: { width: VW, height: VH } })
const frames = () => pg.evaluate(() => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))))
const away = async () => { await pg.mouse.move(VW - 2, VH - 2); await frames() }

// 頁內:後綴 → 列(側欄 = 同一個 li 的列鈕,後綴絕對定位在它外面)→ 內容格(列裡撐滿的那一格)
const IN_PAGE = `
window.__hrRowOf = (s) => s.matches('[data-sidebar="menu-inline-actions"], [data-sidebar="menu-action"]') ? s.closest('li')?.querySelector('[data-sidebar="menu-button"]') : s.parentElement
window.__hrContentOf = (row, s) => row ? [...row.children].find((c) => c !== s && !c.contains(s) && getComputedStyle(c).position !== 'absolute' && parseFloat(getComputedStyle(c).flexGrow) >= 1) : null
window.__hrGeom = (s) => {
  const row = window.__hrRowOf(s); const content = window.__hrContentOf(row, s)
  if (!row || !content) return { error: !row ? '找不到後綴所在的列' : '列裡找不到撐滿的內容格(flex-grow ≥ 1)' }
  const r = s.getBoundingClientRect(); const c = content.getBoundingClientRect()
  return { sW: r.width, sL: r.left, sR: r.right, op: getComputedStyle(s).opacity, cR: c.right }
}
`

const rows = []
const instrument = []
try {
  for (const sf of SURFACES) {
    await openStory(pg, `${sv.origin}/iframe.html?id=${encodeURIComponent(sf.id)}&viewMode=story`, { waitFor: sf.suffix, settleFrames: 6, notFound: sv.notFound })
    if (CONTROL) await pg.addStyleTag({ content: CONTROL_CSS })
    await pg.addScriptTag({ content: IN_PAGE })
    const marked = await pg.evaluate((sel) => {
      document.querySelectorAll('[data-hr-target]').forEach((e) => e.removeAttribute('data-hr-target'))
      const s = document.querySelector(sel)
      if (!s) return false
      s.setAttribute('data-hr-target', '')
      window.__hrRowOf(s)?.scrollIntoView({ block: 'center', inline: 'center' })
      return true
    }, sf.suffix)
    if (!marked) { instrument.push(`${sf.name}:找不到後綴 ${sf.suffix}`); continue }
    // C:指標在遠處、沒有焦點
    await pg.evaluate(() => document.activeElement?.blur?.())
    await away()
    const C = await pg.evaluate(() => window.__hrGeom(document.querySelector('[data-hr-target]')))
    // H:真滑鼠滑過那一列(列的左側,不碰後綴)
    const pt = await pg.evaluate(() => { const row = window.__hrRowOf(document.querySelector('[data-hr-target]')); const b = row.getBoundingClientRect(); return { x: b.left + 6, y: b.top + b.height / 2 } })
    await pg.mouse.move(pt.x + 40, pt.y)
    await pg.mouse.move(pt.x, pt.y)
    await frames()
    const H = await pg.evaluate(() => window.__hrGeom(document.querySelector('[data-hr-target]')))
    // K:指標移開,從該表面的鍵盤起點走進後綴
    await away()
    await pg.keyboard.press('Shift')
    const started = await pg.evaluate((start) => {
      const s = document.querySelector('[data-hr-target]'); const row = window.__hrRowOf(s)
      const el = start === 'row' ? row : start.startsWith('doc:') ? document.querySelector(start.slice(4)) : row?.querySelector(start) ?? row?.parentElement?.querySelector(start)
      if (!el) return false
      el.focus()
      return document.activeElement === el
    }, sf.keyStart)
    if (!started) { instrument.push(`${sf.name}:鍵盤起點 ${sf.keyStart} 找不到或拿不到焦點`); continue }
    for (const k of sf.keys) { await pg.keyboard.press(k); await frames() }
    await frames()
    const K = await pg.evaluate(() => {
      const a = document.activeElement
      const who = a ? `${a.tagName.toLowerCase()}${a.getAttribute('aria-label') ? `「${a.getAttribute('aria-label')}」` : ''}` : 'none'
      const s = a?.closest('[data-hover-reveal], [data-col-menu]')
      if (!s) return { inSuffix: false, who }
      return { inSuffix: true, who, keyboard: a.matches(':focus-visible') && !a.hasAttribute('data-pointer-focus'), ...window.__hrGeom(s) }
    })
    for (const [k, v] of [['C', C], ['H', H], ['K', K]]) if (v.error) instrument.push(`${sf.name} ${k}:${v.error}`)
    rows.push({ name: sf.name, C, H, K })
  }
} catch (e) {
  if (!(e instanceof StoryRenderInstrumentError)) throw e
  instrument.push(e.message)
}
await br.close(); await sv.stop()
if (instrument.length) {
  for (const m of instrument) console.error(`✗ INSTRUMENT-FAIL ${m}`)
  process.exit(1)
}
const bad = judge(rows, NAMES)
console.log(JSON.stringify(rows))
for (const b of bad) console.log(`✗ ${b}`)
if (CONTROL) {
  const missed = NAMES.filter((n) => !bad.some((b) => b.startsWith(`${n} C 收起`)))
  console.log(missed.length
    ? `\n✗ 對照組:改回只切透明度後這幾個表面的收起態仍判綠 —— 量具看不到佔位:${missed.join('、')}`
    : `\n✓ 對照組:改回只切透明度後 ${NAMES.length} 個表面的收起態全部判紅(量得到佔位)`)
  process.exit(missed.length ? 1 : 0)
}
console.log(bad.length ? `\n✗ ${bad.length} 項未通過` : `\n✓ 全部通過(${NAMES.length} 個表面:沒出現不佔位、出現時讓位、鍵盤走得到而且出現)`)
process.exit(bad.length ? 1 : 0)
