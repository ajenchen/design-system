#!/usr/bin/env node
// @implements packages/design-system/src/components/Sidebar/sidebar.spec.md#邊界案例 「**第一次掛上不滑開**(2026-12-01,BL-145):展開 / 收合的寬度過渡(`transition-[width] 200ms`)只給掛上之後的寬度改變(按開關、⌘B、版面切換);第一次定寬那幾格不過渡」 sha:1ff114440371
// ═══════════════════════════════════════════════════════════════════════════
// AppShell 第一次掛上時 Menu 側欄不從別的寬滑開(BL-145,2026-12-01)
// ═══════════════════════════════════════════════════════════════════════════
//
// SSOT:`components/Sidebar/sidebar.spec.md`「Sidebar 是持續存在的 chrome…不讓內容載入時整個 shell 改形」;
//       寬度過渡只給「掛上之後」的寬度改變(開關、版面切換)。
// 由來:workspace 回報(平台殼為此掛載後 300ms 才開轉場)。實測 0.1.0-beta.157:主側欄佈局第一次掛上,Menu 寬 48 → 160 → 176 … → 240,
//   約 90ms 滑開(AppShell 在 layout effect 量版面寬 / 登記面板時讀了版面,寬度的「改變前樣式」被定在 48,接著的定寬就吃到過渡)。
// 量(兩面):
//   A. 第一次掛上:頁面一開始(addInitScript)就每個影格記 Menu 外框寬,直到 2 秒;出現過的寬不得有「介於最小與最大之間」的中間值
//      (只准一個值,或從一個值直接跳到另一個值)。
//   B. 掛上之後按開關:收合 / 展開仍有過渡(看得到中間值)—— 證明修法沒有把過渡整個關掉。
// 判定是純函式 judge;`--selftest` 跑判定表(修前實量的序列必紅、只有一個值 / 直接跳必綠、B 沒有中間值必紅)。
//
// Run: `node scripts/gates/browser/app-shell-first-mount-width-invariant.mjs [--selftest]`(要 storybook-static)
//
// @gate-contract
//   保證: AppShell 主側欄佈局第一次掛上時,Menu 側欄寬度不從別的寬滑開(第一次定寬沒有過渡);掛上之後按開關,收合 / 展開仍有過渡。
//         量的是每個影格的 Menu 外框寬(第一次掛上起 2 秒),不讀 class。
//   紅: 對照組 = 0.1.0-beta.157 建置:第一次掛上的寬度序列 48 → 160 → 176 … → 240 有中間值 → 紅(BL-145 commit 25efb929 訊息);
//       --selftest 判定表:修前實量序列必紅、按開關後沒有中間值(過渡被整個關掉)必紅,meta-test scripts/tests/gates/browser/test-app-shell-first-mount-width-invariant.mjs 兩面都跑。
//   綠: 修後建置必綠:A 只准一個值或直接跳到另一個值(聚合整段序列判,不看單一影格);B 必須看得到中間值,所以「把過渡全關掉」不會被讀成綠;
//       序列從頁面一開始(addInitScript)每個影格記,重跑結果相同。

import { join } from 'node:path'

/** 序列(依時間)裡有沒有嚴格介於最小與最大之間的值(容差 0.5px) */
export function hasIntermediate(widths) {
  if (widths.length < 2) return false
  const lo = Math.min(...widths), hi = Math.max(...widths)
  return widths.some((w) => w > lo + 0.5 && w < hi - 0.5)
}
/** @returns {string[]} 不符的那幾條 */
export function judge({ mount, toggle }) {
  const bad = []
  if (!mount?.length) bad.push('第一次掛上:一個寬度都沒量到(找不到 Menu?)')
  else if (hasIntermediate(mount)) bad.push(`第一次掛上:Menu 寬有中間值(滑開)${JSON.stringify(mount)}`)
  if (!toggle?.length) bad.push('按開關:一個寬度都沒量到')
  else if (!hasIntermediate(toggle)) bad.push(`按開關:沒有中間值 = 過渡被整個關掉了 ${JSON.stringify(toggle)}`)
  return bad
}
const TABLE = [
  ['修前實量:48 → 160 → … → 240', { mount: [48, 160, 176, 192, 208, 224, 240], toggle: [240, 200, 120, 48] }, false],
  ['一開始就是 240', { mount: [240], toggle: [240, 200, 120, 48] }, true],
  ['從 48 直接跳到 240(第一格不過渡)', { mount: [48, 240], toggle: [240, 200, 120, 48] }, true],
  ['開關也沒有過渡(修過頭)', { mount: [240], toggle: [240, 48] }, false],
  ['量不到', { mount: [], toggle: [] }, false],
]
function selftest() {
  let f = 0
  for (const [name, m, want] of TABLE) { const pass = judge(m).length === 0; if (pass !== want) f++; console.log(`${pass === want ? '✓' : '✗'} selftest「${name}」→ 判${pass ? '綠' : '紅'}(應${want ? '綠' : '紅'})`) }
  return f
}
if (process.argv.includes('--selftest')) process.exit(selftest() ? 1 : 0)

const { startA11yStaticServer } = await import('../../lib/a11y-static-server.mjs')
const { launchBrowserOrSkip, requireStorybookBuild, settleAfterInteraction } = await import('../../lib/launch-browser.mjs')
const S = join(process.cwd(), 'storybook-static')
requireStorybookBuild(join(S, 'index.json'))
if (selftest()) { console.error('✗ INSTRUMENT-FAIL 判定表不符'); process.exit(2) }
const sv = await startA11yStaticServer({ rootDirectory: S, defaultFile: 'iframe.html' })
const br = await launchBrowserOrSkip({}, { cleanup: () => sv.stop() })
const pg = await br.newPage({ viewport: { width: 1440, height: 900 } })
const ID = 'design-system-components-appshell-展示--primary-sidebar'
// 從文件一開始就記:每個影格 Menu 外框寬(變了才記),記 2 秒;window.__menuW.rec(false) 停
await pg.addInitScript(() => {
  const out = []; let on = true
  window.__menuW = { out, rec: (v) => { on = v } }
  const t0 = performance.now()
  const tick = () => {
    const m = document.querySelector('[data-app-shell-panel="menu"]')
    if (m && on) { const w = Math.round(m.getBoundingClientRect().width * 10) / 10; if (out.at(-1) !== w) out.push(w) }
    if (performance.now() - t0 < 60000) requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
})
await pg.goto(`${sv.origin}/iframe.html?id=${encodeURIComponent(ID)}&viewMode=story`)
try { await pg.waitForSelector('[data-app-shell-panel="menu"]', { timeout: 30000 }) } catch { console.error(`✗ INSTRUMENT-FAIL 30 秒內等不到 Menu(${ID})`); await br.close(); await sv.stop(); process.exit(1) }
const s1 = await settleAfterInteraction(pg, { frames: 20 })
if (!s1.ok) { console.error('✗ INSTRUMENT-FAIL 掛上後版面沒有靜止'); await br.close(); await sv.stop(); process.exit(1) }
const mount = await pg.evaluate(() => [...window.__menuW.out])
// B:按開關收合(真按 SidebarTrigger),記這一段的寬度序列
await pg.evaluate(() => { window.__menuW.out.length = 0 })
const trigger = await pg.$('[data-sidebar="trigger"]')
if (!trigger) { console.error('✗ INSTRUMENT-FAIL 找不到 Menu 開關([data-sidebar="trigger"])'); await br.close(); await sv.stop(); process.exit(1) }
await trigger.click()
await settleAfterInteraction(pg, { frames: 20 })
const toggle = await pg.evaluate(() => [...window.__menuW.out])
await br.close(); await sv.stop()
const bad = judge({ mount, toggle })
console.log(`第一次掛上:${JSON.stringify(mount)}\n按開關:${JSON.stringify(toggle)}`)
for (const b of bad) console.log(`✗ ${b}`)
console.log(bad.length ? `\n✗ ${bad.length} 項未通過` : '\n✓ 全部通過(第一次掛上不滑開、按開關照常過渡)')
process.exit(bad.length ? 1 : 0)
