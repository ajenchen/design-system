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
//
// 判定是純函式 judge;`--selftest` 只跑判定表(三格:修前形狀必紅、放不下卻沒停點必紅、正確形狀必綠),不開瀏覽器。
// 量測一律等「被量的元素本身」出現(lib/launch-browser.mjs openStory),等不到 = 儀器失效 exit 1,不是產品裁決。
//
// Run: `node scripts/gates/browser/scroll-area-tab-stop-invariant.mjs`(要 storybook-static);`--selftest`
//
// @implements packages/design-system/src/components/ScrollArea/scroll-area.spec.md#A11y 預設 「**內容真的放不下(任一軸捲得動,差 1px 以內當放得下)才**在 Viewport 加 `tabIndex={0}`」 sha:88549d0916f9
// @implements packages/design-system/src/components/ScrollArea/scroll-area.spec.md#A11y 預設 「**放得下時不掛 tabindex、不多一個 Tab 停點**」 sha:88549d0916f9
// @gate-contract
//   保證: ScrollArea 的捲動區只有內容放不下(任一軸真的捲得動,scroll distance > 1px)時才是 Tab 停點 —— 放得下的對話框 / 側邊面板 /
//         AgentPanel 新對話 / FileViewer 不多一站;放不下的「長內容」對話框主體仍是停點(鍵盤捲得到)。量的是 viewport 的 tabindex 與捲動距離本身,不讀 class。
//   紅: 對照組 = 0.1.0-beta.157 建置(viewport 一律 tabindex=0):A 在四則範例都紅、各指名範例與 viewport(BL-042 commit dffbf398 訊息);
//       --selftest 判定表:修前形狀、放不下卻沒有停點兩格必紅,meta-test scripts/tests/gates/browser/test-scroll-area-tab-stop-invariant.mjs 兩面都跑。
//   綠: 修後建置必綠;量的是 DOM 的 tabindex 與 scrollHeight - clientHeight / scrollWidth - clientWidth(穩態值,不是時間取樣),每則先等被量的
//       viewport 出現(openStory)、等不到 = 儀器失效不算綠;本機與審查各自重跑多次結果相同,不是抽籤。

import { join } from 'node:path'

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

function selftest() {
  let fail = 0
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
await br.close(); await sv.stop()
const bad = judge(cases)
for (const b of bad) console.log(`✗ ${b}`)
console.log(bad.length ? `\n✗ ${bad.length} 項未通過` : `\n✓ 全部通過(${cases.length} 則範例:放得下的不是 Tab 停點、放不下的是)`)
process.exit(bad.length ? 1 : 0)
