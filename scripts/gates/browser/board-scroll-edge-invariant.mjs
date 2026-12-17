#!/usr/bin/env node
// @implements packages/design-system/src/tokens/layoutSpace/layoutSpace.spec.md#總原則 「2. **一整塊貼邊 → 上下跟左右一樣 `loose`**(眼睛會比一整塊的四邊)。」 sha:a781ad4c8500
// @implements-reviewed 2026-12-09: 「總原則」只在第 6 條(不歸這段、照各自規則的清單)把「整頁狀態」補成「整頁狀態與靠上的空狀態」,第 2 條一字未改,判定不用改
// @implements packages/design-system/src/components/ScrollArea/scroll-area.spec.md#捲動區撐到邊界 「沿捲動軸,從捲動區的邊往外看,碰到的第一個邊界(畫得出來的邊:面板邊、分隔線、固定的標頭 / 頁尾)要直接貼著捲動區;中間隔著 ≥ 2px 的空白 = 留白放錯層」 sha:26667fe70767
// @implements packages/design-system/src/components/ScrollArea/scroll-area.spec.md#捲動區撐到邊界 「跟捲動區同一條邊的裁切層(例:ScrollArea 根層的 `overflow-hidden`)不算邊界」 sha:26667fe70767
// @implements packages/design-system/src/components/ScrollArea/scroll-area.spec.md#禁止事項 「**不把捲動那一段的留白放在捲動區外面**——祖先的內距、兄弟的外距、父層的 gap 都會讓內容捲到一半就在離邊界那段距離處被切掉;留白放進捲動內容」 sha:ef64107e90d4
// @implements packages/design-system/src/components/FileViewer/file-viewer.spec.md#Filmstrip 規則 「縮圖列左右的 loose 放在捲動內容裡(內層群組)」 sha:29d72e768a78
// @implements packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md#Body overflow canonical 「Padding 搬進 ScrollArea viewport 內的 inner div(因 ScrollArea Root 自己是 `overflow-hidden`,padding 應在捲動內容上」 sha:6bf823d5f626
// ═══════════════════════════════════════════════════════════════════════════
// 看板範例的捲動區到主區底、橫向捲軸貼主區底、欄底離主區底 loose(BL-354,2026-12-08)
// ═══════════════════════════════════════════════════════════════════════════
//
// 範例:AppShell 展示「看板檢視頁」(不分泳道)與「看板檢視頁:依任務群組分泳道」(components/AppShell/_board-view.tsx)。
// 看板的寫法是「捲動區到邊、留白在內容裡」(_board-layout.ts BOARD_SCROLL_BLEED:捲動容器抵掉整頁那一層的左右 loose、
//   捲動內容自己帶左右 loose)。底部同一件事:捲動區底 = 主區底,底部那段 loose 在捲動內容裡;欄 / 格子最低到離主區底 loose
//   (layoutSpace.spec.md 總原則 ③ 第 2 條:格子 = 一整塊,上下跟左右一樣 loose)。
// 由來:workspace 2026-12-08 轉述 owner「為何 board 的水平捲軸會懸空？」—— 修前不分泳道時 loose 寫在整頁那一層的 pb(捲動區外面),
//   捲動區底離主區底 loose,橫向捲軸畫在捲動區底緣、下面再空一條 loose。
//
// 量(真瀏覽器、真捲軸:拿掉 headless 預設的 --hide-scrollbars;md / lg 兩種密度;視窗 1024×640 讓看板一定橫向放不下、欄一定撐到上限):
//   A. 不分泳道:捲動區(看板 ScrollArea 根)底 = 主區(#app-shell-main)底;指標移進看板後出現的橫向捲軸底 = 主區底;
//      最高的欄底 = 主區底 − loose(至少一欄撐到上限、欄裡自己在捲);看板那一塊不能上下捲(欄的最大高有扣掉底部 loose);主區本身不捲。
//   B. 分泳道:捲動區底 = 主區底;橫向捲軸底 = 主區底;捲到最底時最後一個泳道底 = 主區底 − loose;主區本身不捲。
//   C. 空狀態(搜尋打一串對不到的字):沒有看板捲動區、沒有橫向捲軸;整頁那一層的底內距 = loose(照舊);主區本身不捲。
//   loose 用探針元素量 `var(--layout-space-loose)` 的實際像素(在看板那一層裡,跟著密度)。
//   D. 捲動區到邊(通用,BL-632,2026-12-17;規則 = scroll-area.spec.md「捲動區撐到邊界(留白放進捲動內容)」):每個目標的捲動元素沿捲動軸兩端各量一次
//      「捲動區的邊 → 第一個邊界」的空白。邊界 = 往外一像素一像素探到的第一個**不是祖先**的元素(兄弟、分隔線、固定的標頭 / 頁尾、箭頭),
//      或第一個**畫得出邊**的祖先(背景 / 陰影 / 那一側的框線;邊界在框線內緣),取近的那個;沒有背景、沒有框線的祖先(含跟捲動區同一條邊的
//      裁切層,例:ScrollArea 根層的 overflow-hidden)不算邊界,它的內距算空白。空白 ≥ 2px 紅。目標:FileViewer 縮圖列(左右,修前 = 紅)、Chip 排版對照表、超出處理原則與元件檢閱器(args layout:scroll)的 scroll 框(左右,BL-NEW-2 修前 = 紅)、
//      選單本體與對話框內容(上下,綠燈對照)。
// 判定是純函式 judge / judgeEdge;`--selftest` 跑判定表(修前實量的形狀、欄最大高沒扣 loose、泳道底少了 loose、空狀態多出捲動區、
//   縮圖列修前左右各空一份 loose 必紅;量不到 = 儀器失效)。
//
// Run: `node scripts/gates/browser/board-scroll-edge-invariant.mjs [--selftest] [--static=<storybook 建置>] [--shots=<資料夾> --shot-prefix=<字首>]`
//   --static 指定別的建置(修前 / 修後對照);--shots 把 md 密度三種畫面各存一張(捲軸浮出時)。
//
// @gate-contract
//   保證: 看板範例不分泳道 / 分泳道兩種,捲動區底與橫向捲軸底都貼主區底,欄(泳道)最低到離主區底 loose;不分泳道時看板整塊不上下捲;
//         空狀態沒有捲動區、整頁那一層的底內距照舊 loose。量的是元素位置本身(getBoundingClientRect)與捲動距離,不讀 class。
//   紅: 對照組 = 修前建置(83582e3e):不分泳道兩種密度的捲動區底與橫向捲軸底離主區底 loose,紅並指名「橫向捲軸懸空」;
//       D 段 Chip 範例對照組 = BL-NEW-2 修前建置(28ebe970c):三則 scroll 框的左右內距在捲動區外面,紅並指名「捲動區沒撐到邊界」;
//       D 段對照組 = BL-632 修前建置(b8788594e):縮圖列兩種密度左右各空一份 loose(md 16 / lg 24),紅並指名「捲動區沒撐到邊界」;
//       --selftest 判定表(修前實量形狀 / 欄最大高沒扣 loose / 泳道底少了 loose / 空狀態多出捲動區 必紅),
//       meta-test scripts/tests/gates/browser/test-board-scroll-edge-invariant.mjs 兩面都跑。
//   綠: 修後建置必綠;看板沒有橫向放不下、捲軸沒浮出、沒有一欄撐到上限、泳道捲不動、空狀態沒出現 = 儀器失效(exit 2,不讀成綠);
//       D 段找不到捲動元素、它沿那一軸不捲、探不到任何邊界 = 儀器失效;
//       位置是開頁 / 捲動 / 指標移入之後版面靜止的穩態值,重跑結果相同。

import { join, resolve } from 'node:path'

const TOL = 0.5
const r1 = (v) => Math.round(v * 10) / 10
const off = (a, b) => Math.abs(a - b) > TOL

/**
 * @param {{ mode: 'status' | 'lanes' | 'empty', density: string } & Record<string, any>} m 一個密度 × 一種畫面的量測
 * @returns {{ bad: string[], instrument: string[] }}
 */
export function judge(m) {
  const bad = [], instrument = []
  const at = `${m.mode === 'status' ? '不分泳道' : m.mode === 'lanes' ? '分泳道' : '空狀態'} @${m.density}`
  if (!m || m.missing) return { bad, instrument: [`${at}:${m?.missing ?? '量不到'}`] }
  if (!(m.loose > 0)) instrument.push(`${at}:量不到 loose(${m.loose})`)
  if (m.mainOverflow > 1) bad.push(`${at}:主區本身多出 ${r1(m.mainOverflow)}px 可捲(看板撐出主區)`)
  if (m.mode === 'empty') {
    if (!m.emptyVisible) instrument.push(`${at}:空狀態沒出現(搜尋沒生效?)`)
    if (m.scroller) bad.push(`${at}:空狀態不該有看板捲動區`)
    if (m.bar) bad.push(`${at}:空狀態不該有橫向捲軸`)
    if (off(m.framePadBottom, m.loose)) bad.push(`${at}:整頁那一層的底內距 ${r1(m.framePadBottom)},應 = loose ${r1(m.loose)}(空狀態照舊)`)
    return { bad, instrument }
  }
  if (!(m.hOverflow > 1)) instrument.push(`${at}:看板沒有橫向放不下(多出 ${m.hOverflow}px),量不到橫向捲軸`)
  if (!m.bar) instrument.push(`${at}:指標移進看板後橫向捲軸沒浮出`)
  if (off(m.scrollerBottom, m.mainBottom)) bad.push(`${at}:捲動區底 ${r1(m.scrollerBottom)} ≠ 主區底 ${r1(m.mainBottom)}(差 ${r1(m.mainBottom - m.scrollerBottom)}):捲動區沒到邊`)
  if (m.bar && off(m.bar.bottom, m.mainBottom)) bad.push(`${at}:橫向捲軸懸空 —— 捲軸 ${r1(m.bar.top)}–${r1(m.bar.bottom)},主區底 ${r1(m.mainBottom)}(下面空 ${r1(m.mainBottom - m.bar.bottom)})`)
  const want = m.mainBottom - m.loose
  if (m.mode === 'status') {
    if (!(m.capped > 0)) instrument.push(`${at}:沒有一欄撐到最大高(欄裡都沒在捲),量不到「欄最高到哪」`)
    if (off(m.colMaxBottom, want)) bad.push(`${at}:最高的欄底 ${r1(m.colMaxBottom)},應 = 主區底 − loose = ${r1(want)}`)
    if (m.vOverflow > 1) bad.push(`${at}:看板整塊多出 ${r1(m.vOverflow)}px 可上下捲(欄的最大高沒扣掉底部 loose)`)
  } else {
    if (!(m.vScrollable > 1)) instrument.push(`${at}:泳道上下捲不動(多出 ${m.vScrollable}px),量不到「捲到底」`)
    if (off(m.lastLaneBottom, want)) bad.push(`${at}:捲到底時最後一個泳道底 ${r1(m.lastLaneBottom)},應 = 主區底 − loose = ${r1(want)}`)
    if (!(m.headerPoints > 0)) instrument.push(`${at}:欄頭列一個取樣點都沒有(找不到固定在上面的欄頭列?)`)
    if (off(m.headerTop, m.viewportTop)) bad.push(`${at}:捲到底時欄頭列頂 ${r1(m.headerTop)} ≠ 捲動區頂 ${r1(m.viewportTop)}(欄頭列沒有固定在上面)`)
    if (m.headerCovered > 0) bad.push(`${at}:捲到底時欄頭列有 ${m.headerCovered} / ${m.headerPoints} 個取樣點被捲過去的卡片蓋到`)
  }
  return { bad, instrument }
}

/** 捲動區到邊:空白到這個值(含)以上就紅(scroll-area.spec.md「捲動區撐到邊界」「怎麼判」) */
export const EDGE_GAP_RED = 2
/**
 * D 段:一個目標 × 一種密度。m.sides = { left|right|top|bottom: { gap, boundary } }
 * @returns {{ bad: string[], instrument: string[] }}
 */
export function judgeEdge(m) {
  const bad = [], instrument = []
  const at = `捲動區到邊「${m?.name}」@${m?.density}`
  if (!m || m.missing) return { bad, instrument: [`${at}:${m?.missing ?? '量不到'}`] }
  const entries = Object.entries(m.sides ?? {})
  if (entries.length !== 2) return { bad, instrument: [`${at}:應量兩端,量到 ${entries.length} 端`] }
  for (const [side, v] of entries) {
    if (!Number.isFinite(v?.gap)) { instrument.push(`${at} ${side}:探不到邊界(${v?.gap})`); continue }
    if (v.gap >= EDGE_GAP_RED) bad.push(`${at} ${side}:捲動區沒撐到邊界 —— 捲動區的邊到「${v.boundary}」空 ${r1(v.gap)}px(留白放在捲動區外面,捲動中的內容在那裡就被切)`)
  }
  return { bad, instrument }
}
const EDGE_OK = { name: 'FileViewer 縮圖列', density: 'md', sides: { left: { gap: 0, boundary: 'div.bg-surface-raised' }, right: { gap: 0, boundary: 'div.bg-surface-raised' } } }
const EDGE_TABLE = [
  ['捲動區到邊:修後形狀(兩端 0)', EDGE_OK, 'green'],
  ['捲動區到邊:修前縮圖列(左右各空一份 loose 16)', { ...EDGE_OK, sides: { left: { gap: 16, boundary: 'div.bg-surface-raised' }, right: { gap: 16, boundary: 'div.bg-surface-raised' } } }, 'red'],
  ['捲動區到邊:只有一端空 2(門檻)', { ...EDGE_OK, sides: { left: { gap: 0, boundary: 'x' }, right: { gap: 2, boundary: 'x' } } }, 'red'],
  ['捲動區到邊:空 1.5(小於門檻,次像素對齊)', { ...EDGE_OK, sides: { left: { gap: 1.5, boundary: 'x' }, right: { gap: 0, boundary: 'x' } } }, 'green'],
  ['捲動區到邊:探不到邊界 = 量不到', { ...EDGE_OK, sides: { left: { gap: NaN, boundary: '' }, right: { gap: 0, boundary: 'x' } } }, 'instrument'],
  ['捲動區到邊:找不到捲動元素 = 量不到', { ...EDGE_OK, missing: '找不到捲動元素' }, 'instrument'],
  ['捲動區到邊:只量到一端 = 量不到', { ...EDGE_OK, sides: { left: { gap: 0, boundary: 'x' } } }, 'instrument'],
]

// 判定表:修前實量(0.1.0-beta.162 83582e3e 建置、md、視窗 1024×640)與它的變形
const STATUS_OK = { mode: 'status', density: 'md', loose: 16, mainBottom: 640, mainOverflow: 0, hOverflow: 300, bar: { top: 630, bottom: 640 }, scrollerBottom: 640, capped: 2, colMaxBottom: 624, vOverflow: 0 }
const LANES_OK = { mode: 'lanes', density: 'md', loose: 16, mainBottom: 640, mainOverflow: 0, hOverflow: 300, bar: { top: 630, bottom: 640 }, scrollerBottom: 640, vScrollable: 500, lastLaneBottom: 624, headerTop: 133, viewportTop: 133, headerPoints: 600, headerCovered: 0 }
const EMPTY_OK = { mode: 'empty', density: 'md', loose: 16, mainOverflow: 0, emptyVisible: true, scroller: false, bar: false, framePadBottom: 16 }
const TABLE = [
  ['不分泳道:修後形狀', STATUS_OK, 'green'],
  ['不分泳道:修前形狀(loose 在捲動區外,捲動區底 / 捲軸離主區底 16)', { ...STATUS_OK, scrollerBottom: 624, bar: { top: 614, bottom: 624 }, colMaxBottom: 624 }, 'red'],
  ['不分泳道:捲動內容補了底部 loose,欄最大高卻沒扣(看板整塊多 16 可上下捲)', { ...STATUS_OK, colMaxBottom: 640, vOverflow: 16 }, 'red'],
  ['不分泳道:欄撐到主區底(少了底部 loose)', { ...STATUS_OK, colMaxBottom: 640 }, 'red'],
  ['不分泳道:主區本身捲得動', { ...STATUS_OK, mainOverflow: 16 }, 'red'],
  ['不分泳道:沒有一欄撐到上限 = 量不到', { ...STATUS_OK, capped: 0 }, 'instrument'],
  ['不分泳道:捲軸沒浮出 = 量不到', { ...STATUS_OK, bar: null }, 'instrument'],
  ['不分泳道:看板沒有橫向放不下 = 量不到', { ...STATUS_OK, hOverflow: 0 }, 'instrument'],
  ['分泳道:修後(= 修前)形狀', LANES_OK, 'green'],
  ['分泳道:底部 loose 不見了(最後一個泳道貼主區底)', { ...LANES_OK, lastLaneBottom: 640 }, 'red'],
  ['分泳道:loose 改寫在捲動區外(同不分泳道修前)', { ...LANES_OK, scrollerBottom: 624, bar: { top: 614, bottom: 624 }, lastLaneBottom: 608 }, 'red'],
  ['分泳道:捲不動 = 量不到', { ...LANES_OK, vScrollable: 0 }, 'instrument'],
  ['分泳道:卡片上的頭像(z-index 1)畫在欄頭列上面(修前實量 md 27 / 672 點)', { ...LANES_OK, headerCovered: 2 }, 'red'],
  ['分泳道:欄頭列跟著捲走(主區自己捲、看板沒在捲的形狀)', { ...LANES_OK, headerTop: -266 }, 'red'],
  ['分泳道:欄頭列沒取樣點 = 量不到', { ...LANES_OK, headerPoints: 0 }, 'instrument'],
  ['空狀態:修後(= 修前)形狀', EMPTY_OK, 'green'],
  ['空狀態:多出看板捲動區與捲軸', { ...EMPTY_OK, scroller: true, bar: true }, 'red'],
  ['空狀態:整頁那一層的底內距被拿掉', { ...EMPTY_OK, framePadBottom: 0 }, 'red'],
  ['空狀態:沒出現 = 量不到', { ...EMPTY_OK, emptyVisible: false }, 'instrument'],
  ['量不到 loose', { ...STATUS_OK, loose: NaN }, 'instrument'],
]
function selftest() {
  let f = 0
  for (const [name, m, want, fn = judge] of [...TABLE, ...EDGE_TABLE.map((row) => [...row, judgeEdge])]) {
    const { bad, instrument } = fn(m)
    const got = instrument.length ? 'instrument' : bad.length ? 'red' : 'green'
    if (got !== want) f++
    console.log(`${got === want ? '✓' : '✗'} selftest「${name}」→ ${got}(應 ${want})`)
  }
  return f
}
if (process.argv.includes('--selftest')) process.exit(selftest() ? 1 : 0)

const ARGS = process.argv.slice(2)
const argValue = (name) => ARGS.find((a) => a.startsWith(`${name}=`))?.slice(name.length + 1) ?? null
const { startA11yStaticServer } = await import('../../lib/a11y-static-server.mjs')
const { INSTRUMENT_FAIL_MARKER, openStory, StoryRenderInstrumentError, launchBrowserOrSkip, requireStorybookBuild, settleAfterInteraction } = await import('../../lib/launch-browser.mjs')
const S = argValue('--static') ? resolve(argValue('--static')) : join(process.cwd(), 'storybook-static')
const SHOTS = argValue('--shots') ? resolve(argValue('--shots')) : null
const SHOT_PREFIX = argValue('--shot-prefix') ?? 'shot'
requireStorybookBuild(join(S, 'index.json'))
if (selftest()) { console.error(`✗ ${INSTRUMENT_FAIL_MARKER} 判定表不符`); process.exit(2) }

const C = 'design-system-components-appshell-展示--'
const RUNS = [
  { mode: 'status', story: `${C}board-view-by-status` },
  { mode: 'lanes', story: `${C}board-view-swimlanes` },
  { mode: 'empty', story: `${C}board-view-by-status` },
]
const DENSITIES = ['md', 'lg']
/**
 * D 段的目標(BL-632):find = 捲動元素的 CSS 選擇器,或 'filmstrip'(包著縮圖群組、沿 x 捲的那一層);axis = 捲動軸;args(選填)= 帶進網址的 Storybook args。
 * 縮圖列 = 修前會紅的那一個;選單本體(Content 的捲動區內層帶 py-2)、對話框內容(Body 的內距在捲動內容裡)= 做對的,當綠燈對照。
 * Chip 三則範例的 scroll 框(BL-NEW-2):排版對照表、超出處理原則、元件檢閱器(Controls 切到 scroll);框只留上下內距,左右那一份由 ChipGroup 的 className
 * 帶進被捲的內容;修前框的左右內距在捲動區外面 = 紅。量的是頁面上第一個 [data-overflow-scroller](三則都是 scroll 那個框;
 * menu 那個框的右端接 ⌄,由 arrowmask 包加的 E 段量)。
 */
const EDGE_TARGETS = [
  // 縮圖列只在 showFilmstrip 的範例出現,而那幾則都要按鈕才開:先等按鈕、按下去、再等縮圖本身
  { name: 'FileViewer 縮圖列', story: 'design-system-components-fileviewer-展示--event-photos-collection', waitFor: 'button', openWith: '檢視活動相集', ready: '[role="dialog"] [role="group"] button', find: 'filmstrip', axis: 'x' },
  { name: '選單本體', story: 'design-system-components-dropdownmenu-展示--open-snapshot', waitFor: '[role="menu"] [data-radix-scroll-area-viewport]', find: '[role="menu"] [data-radix-scroll-area-viewport]', axis: 'y' },
  { name: '對話框內容', story: 'design-system-components-dialog-展示--long-content-open', waitFor: '[role="dialog"] [data-radix-scroll-area-viewport]', find: '[role="dialog"] [data-radix-scroll-area-viewport]', axis: 'y' },
  { name: 'Chip 超出處理原則 scroll 框', story: 'design-system-components-chip-設計原則--layout-rule', waitFor: '[data-overflow-scroller]', find: '[data-overflow-scroller]', axis: 'x' },
  { name: 'Chip 排版對照表 scroll 框', story: 'design-system-components-chip-設計規格--layout-matrix', waitFor: '[data-overflow-scroller]', find: '[data-overflow-scroller]', axis: 'x' },
  { name: 'Chip 元件檢閱器 scroll 框', story: 'design-system-components-chip-設計規格--inspector', args: 'layout:scroll', waitFor: '[data-overflow-scroller]', find: '[data-overflow-scroller]', axis: 'x' },
]

/** 頁面函式(D 段):捲動元素沿捲動軸兩端,各量「捲動區的邊 → 第一個邊界」的空白(判法見檔頭 D) */
const measureEdgePage = ({ find, axis }) => {
  const scrolls = (el, ax) => /auto|scroll/.test(getComputedStyle(el)[ax === 'x' ? 'overflowX' : 'overflowY'])
  const el = find === 'filmstrip'
    ? [...document.querySelectorAll('[role="dialog"] [role="group"]')].map((g) => g.parentElement).find((p) => p && scrolls(p, 'x'))
    : document.querySelector(find)
  if (!el) return { missing: `找不到捲動元素(${find})` }
  if (!scrolls(el, axis)) return { missing: `捲動元素沿 ${axis} 軸不捲` }
  const r = el.getBoundingClientRect()
  if (r.width < 4 || r.height < 4) return { missing: `捲動元素沒有大小(${r.width}×${r.height})` }
  const describe = (n) => {
    const cls = typeof n.className === 'string' ? n.className.trim().split(/\s+/).slice(0, 2).join('.') : ''
    return `${n.tagName.toLowerCase()}${n.getAttribute('role') ? `[role=${n.getAttribute('role')}]` : ''}${n.dataset?.slot ? `[data-slot=${n.dataset.slot}]` : ''}${cls ? `.${cls}` : ''}`
  }
  const transparent = (c) => !c || c === 'transparent' || /rgba?\([^)]*,\s*0\)$/.test(c.replace(/\s+/g, ' '))
  const sides = axis === 'x' ? ['left', 'right'] : ['top', 'bottom']
  const out = {}
  for (const side of sides) {
    const sign = side === 'left' || side === 'top' ? -1 : 1
    const edge = r[side]
    const outward = (v) => sign * (v - edge)
    const Side = side[0].toUpperCase() + side.slice(1)
    // 1. 第一個畫得出邊的祖先:背景 / 背景圖 / 陰影 / 那一側的框線;邊界在那一側框線的內緣
    let ancGap = Infinity, ancName = ''
    for (let a = el.parentElement; a && a !== document.documentElement; a = a.parentElement) {
      const cs = getComputedStyle(a)
      const bw = parseFloat(cs[`border${Side}Width`]) || 0
      if (bw > 0 || !transparent(cs.backgroundColor) || cs.backgroundImage !== 'none' || cs.boxShadow !== 'none') {
        ancGap = outward(a.getBoundingClientRect()[side]) - bw
        ancName = describe(a)
        break
      }
    }
    // 2. 沿軸往外一像素一像素探(三條取樣線):第一個不是祖先的元素
    let sibGap = Infinity, sibName = ''
    const cross = axis === 'x' ? [0.25, 0.5, 0.75].map((t) => r.top + r.height * t) : [0.25, 0.5, 0.75].map((t) => r.left + r.width * t)
    const limit = Math.min(Number.isFinite(ancGap) ? Math.ceil(ancGap) : 400, 400)
    for (let k = 1; k <= limit + 1 && !Number.isFinite(sibGap); k++) {
      for (const c of cross) {
        const x = axis === 'x' ? edge + sign * (k - 0.5) : c
        const y = axis === 'x' ? c : edge + sign * (k - 0.5)
        if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue
        const hit = document.elementFromPoint(x, y)
        // 祖先 = 還在空白裡;捲動元素自己的子孫 = 取樣點因次像素落回捲動區裡(子孫被它裁切,出不了它的框),兩者都繼續往外
        if (hit && !hit.contains(el) && !el.contains(hit)) { sibGap = k - 1; sibName = describe(hit); break }
      }
    }
    const gap = Math.min(ancGap, sibGap)
    out[side] = { gap: Number.isFinite(gap) ? gap : NaN, boundary: sibGap <= ancGap ? sibName : ancName }
  }
  return { sides: out }
}
const REGION = '[role="region"][aria-label$=" board"]'

/** 頁面函式:量一種畫面。看板的捲動區 = 看板那一層裡第一個 Radix viewport 的根(欄裡的捲動區在它裡面、DOM 順序在後) */
const measurePage = (mode) => {
  const region = document.querySelector('[role="region"][aria-label$=" board"]')
  const main = document.getElementById('app-shell-main')
  if (!region || !main) return { missing: `找不到看板那一層或 #app-shell-main` }
  const probe = document.createElement('div')
  probe.style.paddingBottom = 'var(--layout-space-loose)'
  region.appendChild(probe)
  const loose = parseFloat(getComputedStyle(probe).paddingBottom)
  probe.remove()
  const mainBottom = main.getBoundingClientRect().bottom
  const mainOverflow = main.scrollHeight - main.clientHeight
  const vp = region.querySelector('[data-radix-scroll-area-viewport]')
  const root = vp?.parentElement ?? null
  // 橫向捲軸:範例把 <ScrollBar orientation="horizontal" /> 當 children 傳進去,Radix 把它畫在 viewport 裡(絕對定位、對齊根);
  // 認法 = 這個捲動區自己的(最近的 viewport 是外層這一個,或直接掛在根上)、data-orientation="horizontal" 而且帶 data-state 的那一條
  const barEl = root ? [...root.querySelectorAll('[data-orientation="horizontal"][data-state]')]
    .find((c) => c.parentElement === root || c.closest('[data-radix-scroll-area-viewport]') === vp) : null
  const barRect = barEl?.getBoundingClientRect()
  const bar = barRect && barRect.height > 0 ? { top: barRect.top, bottom: barRect.bottom } : null
  if (mode === 'empty') {
    const frame = region.firstElementChild
    return {
      loose, mainBottom, mainOverflow, scroller: !!vp, bar: !!barEl,
      emptyVisible: !!region.querySelector('[role="status"] button') && region.textContent.includes('No work items match'),
      framePadBottom: parseFloat(getComputedStyle(frame).paddingBottom),
    }
  }
  if (!vp) return { missing: '找不到看板的捲動區' }
  const out = { loose, mainBottom, mainOverflow, bar, scrollerBottom: root.getBoundingClientRect().bottom, hOverflow: vp.scrollWidth - vp.clientWidth }
  if (mode === 'status') {
    const content = vp.firstElementChild?.firstElementChild
    const cols = content ? [...content.children] : []
    const inner = cols.map((c) => c.querySelector('[data-radix-scroll-area-viewport]'))
    return {
      ...out,
      colMaxBottom: Math.max(...cols.map((c) => c.getBoundingClientRect().bottom)),
      capped: inner.filter((v) => v && v.scrollHeight - v.clientHeight > 1).length,
      vOverflow: vp.scrollHeight - vp.clientHeight,
    }
  }
  const lanes = [...region.querySelectorAll('section')]
  // 欄頭列(sticky,含它自己帶的底 tight):捲到底時仍貼在捲動區頂、捲過去的卡片不畫在它上面 ——
  // 整條欄頭列(在捲動區看得到的範圍內)每 8px 取一點,點到的元素要在欄頭列裡
  const content = vp.firstElementChild?.firstElementChild
  const header = content ? [...content.children].find((c) => getComputedStyle(c).position === 'sticky') : null
  const rr = root.getBoundingClientRect()
  let headerPoints = 0, headerCovered = 0
  if (header) {
    const hr = header.getBoundingClientRect()
    for (let y = Math.max(hr.top, rr.top) + 1; y <= Math.min(hr.bottom, rr.bottom) - 1; y += 8) {
      for (let x = Math.max(hr.left, rr.left) + 1; x <= Math.min(hr.right, rr.right) - 2; x += 8) {
        headerPoints++
        if (!header.contains(document.elementFromPoint(x, y))) headerCovered++
      }
    }
  }
  return {
    ...out, vScrollable: vp.scrollHeight - vp.clientHeight, lastLaneBottom: lanes.length ? lanes.at(-1).getBoundingClientRect().bottom : NaN,
    headerTop: header ? header.getBoundingClientRect().top : NaN, viewportTop: vp.getBoundingClientRect().top, headerPoints, headerCovered,
  }
}

const sv = await startA11yStaticServer({ rootDirectory: S, defaultFile: 'iframe.html' })
const br = await launchBrowserOrSkip({ ignoreDefaultArgs: ['--hide-scrollbars'] }, { cleanup: () => sv.stop() })
const results = []
// 同一個分頁逐則重開(--single-process 下關掉分頁會連瀏覽器一起關)
const pg = await br.newPage({ viewport: { width: 1024, height: 640 } })
try {
  for (const density of DENSITIES) {
    for (const run of RUNS) {
      await pg.mouse.move(0, 0)
      const url = `${sv.origin}/iframe.html?id=${encodeURIComponent(run.story)}&viewMode=story&globals=${encodeURIComponent(`theme:light;density:${density}`)}`
      await openStory(pg, url, { waitFor: `${REGION} [data-radix-scroll-area-viewport]`, settleFrames: 10, notFound: sv.notFound, label: `${run.story} @${density}` })
      if (run.mode === 'empty') {
        await pg.fill('input[aria-label="Search work items"]', 'zzzz-no-such-work-item')
        try { await pg.waitForFunction(() => document.querySelector('[role="region"][aria-label$=" board"]')?.textContent.includes('No work items match'), null, { timeout: 5000 }) } catch { /* 沒出現 → judge 判儀器失效 */ }
        await settleAfterInteraction(pg, { frames: 10 })
      } else {
        if (run.mode === 'lanes') {
          await pg.evaluate((sel) => { const vp = document.querySelector(sel)?.querySelector('[data-radix-scroll-area-viewport]'); if (vp) vp.scrollTop = vp.scrollHeight }, REGION)
          await settleAfterInteraction(pg, { frames: 6 })
        }
        // 橫向捲軸是 Radix type="hover":指標進到捲動區才浮出。移到捲動區左下角裡面一點(真的指標事件)
        const box = await pg.evaluate((sel) => { const r = document.querySelector(sel)?.querySelector('[data-radix-scroll-area-viewport]')?.parentElement?.getBoundingClientRect(); return r ? { x: r.left + 4, y: r.bottom - 4 } : null }, REGION)
        if (box) {
          await pg.mouse.move(box.x, box.y, { steps: 5 })
          try {
            await pg.waitForFunction((sel) => {
              const vp = document.querySelector(sel)?.querySelector('[data-radix-scroll-area-viewport]')
              const root = vp?.parentElement
              return !!root && [...root.querySelectorAll('[data-orientation="horizontal"][data-state]')]
                .some((c) => (c.parentElement === root || c.closest('[data-radix-scroll-area-viewport]') === vp) && c.getBoundingClientRect().height > 0)
            }, REGION, { timeout: 3000 })
          } catch { /* 沒浮出 → judge 判儀器失效 */ }
          await settleAfterInteraction(pg, { frames: 6 })
        }
      }
      const m = { mode: run.mode, density, ...(await pg.evaluate(measurePage, run.mode)) }
      results.push(m)
      if (SHOTS && density === 'md') await pg.screenshot({ path: join(SHOTS, `${SHOT_PREFIX}-${run.mode}.png`) })
    }
    // D 段:捲動區到邊(等捲動元素本身出現,再等版面靜止;不靠固定睡眠)
    for (const t of EDGE_TARGETS) {
      await pg.mouse.move(0, 0)
      const url = `${sv.origin}/iframe.html?id=${encodeURIComponent(t.story)}&viewMode=story&globals=${encodeURIComponent(`theme:light;density:${density}`)}${t.args ? `&args=${encodeURIComponent(t.args)}` : ''}`
      await openStory(pg, url, { waitFor: t.waitFor, settleFrames: 10, notFound: sv.notFound, label: `${t.story} @${density}` })
      if (t.openWith) {
        await pg.getByRole('button', { name: t.openWith }).click()
        try { await pg.waitForSelector(t.ready, { timeout: 10000 }) } catch { /* 沒開 → 量到「找不到捲動元素」= 儀器失效 */ }
        await settleAfterInteraction(pg, { frames: 10 })
      }
      results.push({ mode: 'edge', name: t.name, density, ...(await pg.evaluate(measureEdgePage, { find: t.find, axis: t.axis })) })
      if (SHOTS && density === 'md') await pg.screenshot({ path: join(SHOTS, `${SHOT_PREFIX}-edge-${EDGE_TARGETS.indexOf(t)}.png`) })
    }
  }
} catch (e) {
  await br.close(); await sv.stop()
  if (e instanceof StoryRenderInstrumentError) { console.error(`✗ ${e.message}`); process.exit(2) }
  throw e
}
await br.close(); await sv.stop()

let red = 0, inst = 0
for (const m of results) {
  const { bad, instrument } = m.mode === 'edge' ? judgeEdge(m) : judge(m)
  // 數字照實印(D 段的 sides 是兩層:端 → { gap, boundary })
  const round = (v) => typeof v === 'number' ? r1(v) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, round(x)])) : v
  const nums = round(m)
  console.log(JSON.stringify(nums))
  for (const b of instrument) { inst++; console.log(`✗ ${INSTRUMENT_FAIL_MARKER} ${b}`) }
  for (const b of bad) { red++; console.log(`✗ ${b}`) }
}
if (inst) { console.log(`\n✗ ${INSTRUMENT_FAIL_MARKER} ${inst} 項量不到(不是產品裁決,也不算通過)`); process.exit(2) }
console.log(red ? `\n✗ ${red} 項未通過` : '\n✓ 全部通過(捲動區與橫向捲軸貼主區底、欄底離主區底 loose、空狀態照舊;縮圖列 / 選單本體 / 對話框內容的捲動區撐到邊界)')
process.exit(red ? 1 : 0)
