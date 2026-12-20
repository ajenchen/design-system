#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// ScrollArea 捲動區只有放不下時才是 Tab 停點(BL-042,2026-12-01)
// ═══════════════════════════════════════════════════════════════════════════
//
// SSOT:`components/ScrollArea/scroll-area.spec.md`「A11y 預設」鍵盤捲動那條;
//       `patterns/overlay-surface/overlay-surface.spec.md`「Focus ownership」(短內容不是捲動區)。
//
// 保證(兩面都量):
//   A. 放得下:每個 tabindex="0" 的 Radix viewport 都真的捲得動(任一軸 scroll distance > 1px)——
//      DialogBody / SheetBody / AgentPanel 新對話 / FileViewer 不支援的檔案在一般尺寸不多一個 Tab 停點。
//   B. 放不下:「長內容」對話框的主體 viewport 捲得動,而且是 Tab 停點(鍵盤捲得到,axe scrollable-region-focusable)。
// 修前(0.1.0-beta.157):viewport 一律 tabindex="0" → A 在四則範例都紅(對照組實跑紀錄見 BL-042 的 commit 訊息)。
//   C. 框畫出來(BL-510,2026-12-16):捲動區(ScrollArea viewport、AppShell 主內容區)鍵盤聚焦後,焦點框四邊每一點都真的畫在畫面上
//      (lib/ring-edge-probe.mjs:`--ring` 換洋紅、沿四邊逐點判)。修前:捲動區裡放 DataTable 時,有定位的格 / 表頭畫在 Viewport 的 outline
//      上面,淺色整圈被蓋(0 點畫出)、深色頂邊與左緣缺段;0.1.0-beta.167 main 上 AppShell 主內容區底邊也被有定位的字蓋掉幾段。
//      2026-12-20 加 SurfaceBody(overlay-surface.tsx 外層 data-surface-body-frame 的 ::after;test-only 範例「內文捲動(焦點框量測)」列是 relative、壓在底緣)。
//
// 判定是純函式 judge;`--selftest` 只跑判定表(三格:修前形狀必紅、放不下卻沒停點必紅、正確形狀必綠),不開瀏覽器。
// 量測一律等「被量的元素本身」出現(lib/launch-browser.mjs openStory),等不到 = 儀器失效 exit 1,不是產品裁決。
//
// Run: `node scripts/gates/browser/scroll-area-tab-stop-invariant.mjs`(要 storybook-static);`--selftest`
//
// @implements packages/design-system/src/components/ScrollArea/scroll-area.spec.md#A11y 預設 「**內容真的放不下(任一軸捲得動,差 1px 以內當放得下)才**在 Viewport 加 `tabIndex={0}`」 sha:0dcc15d85780
// @implements packages/design-system/src/components/ScrollArea/scroll-area.spec.md#A11y 預設 「**放得下時不掛 tabindex、不多一個 Tab 停點**」 sha:0dcc15d85780
// @implements packages/design-system/src/components/ScrollArea/scroll-area.spec.md#A11y 預設 「**Focus 可見**:聚焦的 Viewport 顯示 DS 焦點框(`focus-visible:focus-ring-inset`,往內 2px),非瀏覽器原生 focus ring(`scroll-area.tsx` Viewport 的 class)。」 sha:0dcc15d85780
// @implements packages/design-system/src/components/ScrollArea/scroll-area.spec.md#A11y 預設 「框另在 Root 上疊一層與 Viewport 同形同大的框圖層(Root 的 `::after`,疊在捲動內容上面;Viewport `isolate` 把捲動內容收成一層),四邊每一點都畫得出來 —— 框只畫在 Viewport 自己身上時,捲動內容裡有定位的東西(DataTable 的格與黏頂表頭、`relative` 的列)畫在它上面,框缺一段(2026-12-16 BL-510;幾何不變,`../../../ds-canonical/references/focus-canonical.md`「框怎麼畫」)。」 sha:0dcc15d85780
// @implements packages/design-system/src/patterns/overlay-surface/overlay-surface.spec.md#SurfaceBody 「框另由外層框圖層再畫一次:SurfaceBody 自己多一層不捲動的外層 `data-surface-body-frame`,用 `::after` 疊在捲動內容上面、與捲動層同形同大(捲動層 `isolate`),捲到上下緣的有定位的內容(勾選框、`relative` 的列)不再蓋掉框的一段(2026-12-20 BL-510;同 ScrollArea Root 的框圖層,`../../../ds-canonical/references/focus-canonical.md`「框怎麼畫」捲動區那一列)。」 sha:fd93cd3e6d41
// @implements-reviewed 2026-12-17: 「A11y 預設」Pointer 支援那一條之後加一條「捲軸疊在捲動內容上面」(「捲軸浮出時畫在所有捲動內容上面」與「Root 自己不自成疊放脈絡:捲軸的 z 值要能跟 Root 外面的鄰居比」兩句)(BL-510 的連帶結果;Root 拿掉 isolate、Viewport 的照舊);本檔守的停點、Focus 可見、框圖層四句一字未改,(C) 框畫出來的判定不用改
// @gate-contract
//   保證: (C)捲動區鍵盤聚焦時焦點框四邊每一點都畫在畫面上(量畫面,不讀 class);
//   保證: ScrollArea 的捲動區只有內容放不下(任一軸真的捲得動,scroll distance > 1px)時才是 Tab 停點 —— 放得下的對話框 / 側邊面板 /
//         AgentPanel 新對話 / FileViewer 不多一站;放不下的「長內容」對話框主體仍是停點(鍵盤捲得到)。量的是 viewport 的 tabindex 與捲動距離本身,不讀 class。
//   紅: 對照組 = 0.1.0-beta.157 建置(viewport 一律 tabindex=0):A 在四則範例都紅、各指名範例與 viewport(BL-042 commit dffbf398 訊息);
//       --selftest 判定表:修前形狀、放不下卻沒有停點兩格必紅,meta-test scripts/tests/gates/browser/test-scroll-area-tab-stop-invariant.mjs 兩面都跑。
//       (C)對照組 = 0.1.0-beta.168 修前建置(Root 沒有框圖層):ScrollArea「橫向產品表」淺色 1772 點、深色 721 點沒畫出,各指名蓋在上面的表頭格;
//       --selftest 判定表另三格(被蓋、量不到、一則都沒量)必紅。
//   綠: 修後建置必綠;量的是 DOM 的 tabindex 與 scrollHeight - clientHeight / scrollWidth - clientWidth(穩態值,不是時間取樣),每則先等被量的
//       viewport 出現(openStory)、等不到 = 儀器失效不算綠;本機與審查各自重跑多次結果相同,不是抽籤。

import { join } from 'node:path'
import { ringEdgeGaps } from '../../lib/ring-edge-probe.mjs'

/** 1px 以內當放得下(小數像素捨入),與 scroll-area.tsx useViewportOverflows 同一條 */
const SLACK = 1

/**
 * @param {{ name: string, mustScroll: boolean, viewports: { tabindex: string|null, dy: number, dx: number }[] }[]} cases
 * @returns {string[]} 不符的那幾條
 */
export function judge(cases) {
  const bad = []
  for (const c of cases) {
    if (!c.viewports.length) { bad.push(`${c.name}:量不到任何捲動區(範例改了?)`); continue }
    for (const [i, v] of c.viewports.entries()) {
      const scrolls = v.dy > SLACK || v.dx > SLACK
      if (v.tabindex === '0' && !scrolls) bad.push(`${c.name}:第 ${i + 1} 個捲動區放得下(縱 ${v.dy}px / 橫 ${v.dx}px)卻是 Tab 停點`)
    }
    if (c.mustScroll && !c.viewports.some((v) => (v.dy > SLACK || v.dx > SLACK) && v.tabindex === '0')) {
      bad.push(`${c.name}:長內容應捲得動且是 Tab 停點,量到 ${JSON.stringify(c.viewports)}`)
    }
  }
  return bad
}

const SELFTEST_TABLE = [
  ['修前形狀:放得下仍 tabindex 0', [{ name: '對話框', mustScroll: false, viewports: [{ tabindex: '0', dy: 0, dx: 0 }] }], false],
  ['放不下卻沒有停點', [{ name: '長內容', mustScroll: true, viewports: [{ tabindex: null, dy: 876, dx: 0 }] }], false],
  ['量不到捲動區 = 紅(不准當通過)', [{ name: '空', mustScroll: false, viewports: [] }], false],
  ['正確:放得下沒有停點、放不下有', [
    { name: '對話框', mustScroll: false, viewports: [{ tabindex: null, dy: 0, dx: 0 }] },
    { name: '長內容', mustScroll: true, viewports: [{ tabindex: '0', dy: 876, dx: 0 }] },
  ], true],
  ['1px 捨入當放得下', [{ name: '對話框', mustScroll: false, viewports: [{ tabindex: null, dy: 1, dx: 0 }] }], true],
]

/**
 * (C)焦點框畫出來:量不到(儀器)= 紅,不是通過;有任何一點沒畫出 = 紅。
 * @param {{ name: string, instrument?: string[], total?: number, segs?: string[] }[]} rows
 * @returns {string[]}
 */
export function judgeRing(rows) {
  const bad = []
  if (!rows.length) bad.push('一則焦點框都沒量到(範例改了?)')
  for (const r of rows) {
    if (r.instrument?.length) { bad.push(`${r.name}:量不到焦點框(${r.instrument.join(';')}),儀器失效不算通過`); continue }
    if (r.total > 0) bad.push(`${r.name}:焦點框有 ${r.total} 點沒畫出來 —— ${(r.segs ?? []).slice(0, 4).join(' / ')}`)
  }
  return bad
}

const RING_SELFTEST_TABLE = [
  ['修前形狀:表頭格蓋住捲動區的框', [{ name: '橫向產品表', instrument: [], total: 1772, segs: ['top 25–646(622px,div[columnheader](relative))'] }], false],
  ['量不到 = 紅(不准當通過)', [{ name: '橫向產品表', instrument: ['受測元素沒命中 :focus-visible'] }], false],
  ['一則都沒量 = 紅', [], false],
  ['正確:整圈畫出', [{ name: '橫向產品表', instrument: [], total: 0, segs: [] }], true],
  // SurfaceBody(BL-510):修前形狀 = 框只畫在捲動層自己身上,壓在底緣的 relative 列蓋掉底邊一段;修後外層框圖層整圈畫出
  ['SurfaceBody 修前形狀:底緣的列蓋住捲動層的框', [{ name: 'SurfaceBody「內文捲動(焦點框量測)」', instrument: [], total: 320, segs: ['bottom 2–321(320px,div(relative))'] }], false],
  ['SurfaceBody 正確:整圈畫出', [{ name: 'SurfaceBody「內文捲動(焦點框量測)」', instrument: [], total: 0, segs: [] }], true],
]

function selftest() {
  let fail = 0
  for (const [name, cases, wantPass] of RING_SELFTEST_TABLE) {
    const pass = judgeRing(cases).length === 0
    const ok = pass === wantPass
    if (!ok) fail++
    console.log(`${ok ? '✓' : '✗'} selftest(框)「${name}」→ 判${pass ? '綠' : '紅'}(應${wantPass ? '綠' : '紅'})`)
  }
  for (const [name, cases, wantPass] of SELFTEST_TABLE) {
    const pass = judge(cases).length === 0
    const ok = pass === wantPass
    if (!ok) fail++
    console.log(`${ok ? '✓' : '✗'} selftest「${name}」→ 判${pass ? '綠' : '紅'}(應${wantPass ? '綠' : '紅'})`)
  }
  return fail
}

if (process.argv.includes('--selftest')) {
  const f = selftest()
  console.log(f ? `\n✗ selftest ${f} 格不符` : '\n✓ selftest 全部符合')
  process.exit(f ? 1 : 0)
}

const { startA11yStaticServer } = await import('../../lib/a11y-static-server.mjs')
const { openStory, StoryRenderInstrumentError, launchBrowserOrSkip, requireStorybookBuild, settleAfterInteraction } = await import('../../lib/launch-browser.mjs')
const S = join(process.cwd(), 'storybook-static')
requireStorybookBuild(join(S, 'index.json'))
// 判定表先跑一次:判定本身失效就不用開瀏覽器
if (selftest()) { console.error('✗ INSTRUMENT-FAIL 判定表不符,量具不可信'); process.exit(2) }
const sv = await startA11yStaticServer({ rootDirectory: S, defaultFile: 'iframe.html' })
const br = await launchBrowserOrSkip({}, { cleanup: () => sv.stop() })
const pg = await br.newPage({ viewport: { width: 1280, height: 800 } })
const VP = '[data-radix-scroll-area-viewport]'

/** [名稱, story id, 放不下才對, 開之前要點的按鈕(沒有 = null)] */
const STORIES = [
  ['對話框「開啟狀態」(短表單)', 'design-system-components-dialog-展示--open-snapshot', false, null],
  ['側邊面板「開啟狀態」', 'design-system-components-sheet-展示--open-snapshot', false, null],
  ['AgentPanel「新對話(空狀態)」', 'design-system-components-agentpanel-展示--new-conversation', false, null],
  ['FileViewer「不支援的檔案類型」', 'design-system-components-fileviewer-展示--fallback-unknown-type', false, '#storybook-root button'],
  ['對話框「長內容:開啟狀態」', 'design-system-components-dialog-展示--long-content-open', true, null],
]

const cases = []
for (const [name, id, mustScroll, clickFirst] of STORIES) {
  try {
    await openStory(pg, `${sv.origin}/iframe.html?id=${id}&viewMode=story`, { waitFor: clickFirst ?? VP, settleFrames: 10, notFound: sv.notFound })
    if (clickFirst) {
      await pg.click(clickFirst)
      await pg.waitForSelector(VP, { timeout: 10000 })
    }
  } catch (e) {
    if (!(e instanceof StoryRenderInstrumentError) && !/Timeout/.test(String(e))) throw e
    console.error(`✗ INSTRUMENT-FAIL ${name}:${e.message}`); await br.close(); await sv.stop(); process.exit(1)
  }
  const r = await settleAfterInteraction(pg, { frames: 10 })
  if (!r.ok) { console.error(`✗ INSTRUMENT-FAIL ${name}:版面 ${r.framesWaited} 格內沒有靜止`); await br.close(); await sv.stop(); process.exit(1) }
  const viewports = await pg.evaluate((sel) => [...document.querySelectorAll(sel)].map((v) => ({
    tabindex: v.getAttribute('tabindex'), dy: v.scrollHeight - v.clientHeight, dx: v.scrollWidth - v.clientWidth,
  })), VP)
  cases.push({ name, mustScroll, viewports })
  console.log(`  ${name}:${JSON.stringify(viewports)}`)
}

// (C)框畫出來:鍵盤互動後以程式聚焦(Chromium:最後一次互動是鍵盤 → 命中 :focus-visible;量具另驗),兩個主題各量一次。
// AppShell 主內容區是 tabIndex -1(跳到主內容、面板收起後的後備才聚焦),所以也用程式聚焦。
/** [名稱, story id, 受測元素] */
const RING_STORIES = [
  ['ScrollArea「橫向產品表」(捲動區裡放 DataTable)', 'design-system-components-scrollarea-展示--horizontal-product-table', `${VP}[tabindex="0"]`],
  ['對話框「長內容:開啟狀態」主體', 'design-system-components-dialog-展示--long-content-open', `${VP}[tabindex="0"]`],
  ['AppShell 主內容區(行事曆:側欄日期導覽)', 'design-system-components-calendar-展示--sidebar-date-navigator-and-sources', '#app-shell-main'],
  // SurfaceBody(2026-12-20,BL-510):放不下時使用端傳 tabIndex 0 的捲動層;列是 relative、壓在底緣,外層框圖層(data-surface-body-frame 的 ::after)要畫在列上面
  ['SurfaceBody「內文捲動(焦點框量測)」', 'design-system-internal-patterns-overlay-surface--body-scroll-ring', '[data-slot="surface-body"][tabindex="0"]'],
]
const ringRows = []
const settle = async () => (await settleAfterInteraction(pg, { frames: 6 })).ok
for (const [name, id, sel] of RING_STORIES) {
  try {
    await openStory(pg, `${sv.origin}/iframe.html?id=${encodeURIComponent(id)}&viewMode=story`, { waitFor: sel, settleFrames: 10, notFound: sv.notFound })
  } catch (e) {
    if (!(e instanceof StoryRenderInstrumentError) && !/Timeout/.test(String(e))) throw e
    console.error(`✗ INSTRUMENT-FAIL ${name}:${e.message}`); await br.close(); await sv.stop(); process.exit(1)
  }
  for (const theme of ['light', 'dark']) {
    await pg.evaluate((t) => { document.documentElement.dataset.theme = t }, theme)
    await pg.keyboard.press('Shift')
    await pg.evaluate((s) => { const el = document.querySelector(s); el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); el.focus({ preventScroll: true }) }, sel)
    const r = await ringEdgeGaps(pg, { selector: sel, settle })
    ringRows.push({ name: `${name}(${theme === 'light' ? '淺色' : '深色'})`, ...r })
    console.log(`  框 ${name} ${theme}:${r.instrument.length ? `量不到 ${r.instrument.join(';')}` : `沒畫出 ${r.total} 點${r.segs.length ? ' ' + r.segs.slice(0, 3).join(' / ') : ''}`}`)
    await pg.evaluate((s) => document.querySelector(s)?.blur(), sel)
  }
}
await br.close(); await sv.stop()
if (ringRows.some((r) => r.instrument?.length)) console.error('✗ INSTRUMENT-FAIL 焦點框有量不到的(見上)')
const bad = [...judge(cases), ...judgeRing(ringRows)]
for (const b of bad) console.log(`✗ ${b}`)
console.log(bad.length ? `\n✗ ${bad.length} 項未通過` : `\n✓ 全部通過(${cases.length} 則範例:放得下的不是 Tab 停點、放不下的是;${ringRows.length} 個焦點框四邊都畫出來)`)
process.exit(bad.length ? 1 : 0)
