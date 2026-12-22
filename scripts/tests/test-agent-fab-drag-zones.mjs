#!/usr/bin/env node
// @implements packages/design-system/src/components/AgentPanel/agent-panel-fab.spec.md#AgentFab(浮動開關鈕;附屬資產) 「**指標 x 夾在舞台內再判區(超出右緣讀作右緣;y 不夾)**」 sha:d49fbe690120
// @implements-reviewed 2026-12-19: 只改出處標示(BL-269:查無原話的改標 AI 推導、找得到原話的補逐字),agent-panel-fab.spec.md#AgentFab(浮動開關鈕;附屬資產) 規範字沒變,判定不用改;改到的字:「- 動畫:待機=靜止(=標誌 still 態;2026-09-02 user」「我認為 ai agent logo的待機狀態的動畫一律改成靜止」「(登記簿 UD-I09,對話紀錄 b1e3fe19 訊息 908de128),全家族照標誌同一條);」「- **放置與互斥**(2026-09-02 user 拍板;互斥原話(逐字)」「agent panel 跟 fab 不會同時出現」「(對話紀錄 b1e3fe19 第 55233 行),放置原話(逐字)」「第十題，位置的定義我覺得可以」「(第 55337 行)與 2026-09-03」「然後我認為40px按鈕的位置目前就只會有一個，就是原本定義的右下角」「(第 62345 行);2026-09-03 抽成元件):FAB 為 opt-in 浮動入口,固定於舞台右下、內距」「- **遮擋與貼邊**(`AgentFabDock`;演進:2026-09-02 拖到邊 → hover 小鈕 → 拖曳自由座標 → 2026-09-03 user 拍板(下面引號裡是轉述;原話(逐字)」「然後我認為40px按鈕的位置目前就只會有一個，就是原本定義的右下角,且在該位置點擊右鍵時,選單並不會出現回到右下角,我是認為只有貼邊時的y軸才能任意」「,對話紀錄 b1e3fe19 第 62345 行)」「- **右緣帶**(磁吸區;2026-09-03 原記 user 留言拍板幾何。」「留言原文只有一句被 user 自己引回對話:」「“小鈕中心 y 不能大於視窗中心”這句原話,我不確定我是不是寫錯,我的意思是小按鈕其圓心會從視窗中心開始,然後只能再以視窗中心往視窗下方拖動到規範的位置,換言之貼邊區會在下半部吧？」「(對話紀錄 b1e3fe19 第 64005 行)—— 上緣在中線、只能往下拖是 user 說的意思,結尾是問句;寬 36、遲滯 16、下緣算式查無原話,2026-12-19 改標 AI 推導,BL-269):寬 36(= `--field-height-md`;游標離右緣 ≤ 36 即進帶,已在帶內時」「- **帶的樣式**(2026-09-03 原記 user 拍板;最接近的是 user 問句」「是否要把“放開後會被吸住成為小fab的地方”在 fab 被 drag 拖曳的時候用藍色框線框起來？」「樣式跟drag and drop upload 的藍色框線同一種ssot?」「(對話紀錄 b1e3fe19 第 62345 行)與」「此外你認為藍框區域是否要上底色？」「用帶有透明度的藍？」「然後仔細研究到底藍框的右邊要不要有邊框」「(第 64005 行),核准查無 —— 2026-12-19 改標 AI 推導,BL-269;SSOT = `color.spec.md`」「Drop target」「段):消費 DS」「可放下的區域」「配對 ——」
// @implements-reviewed 2026-12-22: 只改出處標示(BL-057:查無原話的改標 AI 推導、找得到原話的補逐字),agent-panel-fab.spec.md#AgentFab 規範字沒變,判定不用改;改到的字:「(user 2026-10-13 決定〔UD-H31〕;規則、原話與理由只住 `../Toast/toast.spec.md`」「落點」「- **右緣帶**(磁吸區;2026-09-03 原記 user 留言拍板幾何,2026-12-19 改標 AI 推導(BL-269)。」「(對話紀錄 b1e3fe19 第 64005 行)—— 上緣在中線、只能往下拖是 user 說的意思,結尾是問句;寬 36、遲滯 16、下緣算式查無原話):寬 36(= `--field-height-md`;游標離右緣 ≤ 36 即進帶,已在帶內時」「- **帶的樣式**(2026-09-03 原記 user 拍板,核准查無、2026-12-19 改標 AI 推導(BL-269);最接近的是 user 問句」「是否要把“放開後會被吸住成為小fab的地方”在 fab 被 drag 拖曳的時候用藍色框線框起來？」「然後仔細研究到底藍框的右邊要不要有邊框」「(第 64005 行);SSOT = `color.spec.md`」「Drop target」「段):消費 DS」「可放下的區域」「配對 ——」
// AgentFab 拖曳磁吸純函式單測 —— 守「拖過視窗右緣、y 在帶內,仍算貼邊」
// (agent-panel-fab.spec.md「區域 → 落點表」;user 2026-09-04 回報「拖到最右邊放開卻飛回家」)。
//
// 為什麼需要:這條規則住在 `useSnapDrag` onMove 的 `dragPoint`(指標 x 夾在舞台內再判區)。只有 pointer capture
// 讓 `clientX` 超出視窗時才會走到,沒有任何 story 或瀏覽器閘會產生這種座標;修好當天(f0464cff)唯一的證據是一次
// 手動合成指標的紀錄,把「夾」那一行拿掉,所有既有閘照樣綠(2026-09-05 稽核抓到)。
//
// 載入方式:esbuild 把 agent-panel-fab.tsx 連同相對 import 打成單檔(`.css` 用 empty loader)後在 Node 直接 import,
// 測到的是 source 本身,不會因為忘了 build:lib 而測到舊的。只碰 `AGENT_FAB_DRAG_INTERNALS`(@internal 純函式),
// 不渲染任何 React。
//
// Run: `node --test scripts/tests/test-agent-fab-drag-zones.mjs`(CI 的 browser step 直接呼叫)

import assert from 'node:assert/strict'
import test from 'node:test'
import { build } from 'esbuild'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const SRC = join(ROOT, 'packages/design-system/src/components/AgentPanel/agent-panel-fab.tsx')

const { outputFiles } = await build({
  entryPoints: [SRC],
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
  jsx: 'automatic',
  absWorkingDir: ROOT,
  logLevel: 'silent',
  loader: { '.css': 'empty' },
})
// 固定檔名而非 mktemp 亂數路徑:治理 harness 只允許字面字串的 import(),亂數路徑會被判成
// 動態模組載入、擋掉整個 runner(這支閘因此從沒被 runner 跑過)。每次執行先覆寫,不會測到舊的。
mkdirSync(join(ROOT, 'scripts/.gate-bundles'), { recursive: true })
writeFileSync(join(ROOT, 'scripts/.gate-bundles/agent-panel-fab.mjs'), outputFiles[0].text)
const { AGENT_FAB_DRAG_INTERNALS: I } = await import('../.gate-bundles/agent-panel-fab.mjs')
assert.ok(I && typeof I.dragPoint === 'function' && typeof I.findZone === 'function', '取不到 AGENT_FAB_DRAG_INTERNALS(export 名稱改了?)')

// 與 f0464cff 的手動紀錄同一個舞台:視窗寬 1207,拖到 clientX=1267(超出 60px)。
const stage = { w: 1207, h: 720, inset: 16 }
const band = I.SNAP_ZONES[0]
const bandRect = band.rect(stage)
const yInBand = I.dockMinY(stage) + 10
/** 與 onMove 同一條鏈:指標(舞台座標)→ dragPoint 夾 x → findZone 判區。 */
const zoneAt = (dx, dy, active = null) => I.findZone(I.dragPoint(stage, dx, dy), stage, active)

test('右緣帶的右界就是舞台右緣(沒有夾,拖過頭就落在帶外)', () => {
  assert.equal(bandRect.x + bandRect.w, stage.w)
  assert.equal(bandRect.w, I.BAND_PX)
})

test('拖過舞台右緣 60px、y 在帶內 → 仍判在右緣帶,落點 = 貼邊且 y 在合法範圍', () => {
  const zone = zoneAt(stage.w + 60, yInBand)
  assert.equal(zone, band, '超出右緣應讀作「就在右緣」,不是「不在帶內 → 放開飛回家」')
  const placement = zone.placement(I.dragPoint(stage, stage.w + 60, yInBand), { x: 14, y: 14 }, stage)
  assert.equal(placement.kind, 'dock')
  assert.ok(placement.y >= I.dockMinY(stage) && placement.y <= I.dockMaxY(stage), `y=${placement.y} 超出合法範圍`)
})

test('dragPoint 夾的是 x 的上界:超出右緣讀作右緣、舞台內原樣、左邊夾到 0', () => {
  assert.equal(I.dragPoint(stage, stage.w + 60, yInBand).x, stage.w)
  assert.equal(I.dragPoint(stage, stage.w, yInBand).x, stage.w)
  assert.equal(I.dragPoint(stage, 5, yInBand).x, 5)
  assert.equal(I.dragPoint(stage, -30, yInBand).x, 0)
})

test('y 不夾:帶的上方 / 下方是合法的「不在帶內」,拖過右緣也一樣', () => {
  assert.equal(I.dragPoint(stage, 0, -50).y, -50)
  assert.equal(zoneAt(stage.w + 60, I.dockMinY(stage) - 1), null)
  assert.equal(zoneAt(stage.w + 60, bandRect.y + bandRect.h + 1), null)
})

test('往左拖離帶:已在帶內多 16px 遲滯才算離開;未曾在帶內則以帶的左界為準', () => {
  const edge = stage.w - I.BAND_PX
  assert.equal(zoneAt(edge - I.HYSTERESIS + 1, yInBand, band), band, '遲滯內仍在帶')
  assert.equal(zoneAt(edge - I.HYSTERESIS - 1, yInBand, band), null, '超過遲滯才離開')
  assert.equal(zoneAt(edge, yInBand, null), band)
  assert.equal(zoneAt(edge - 1, yInBand, null), null, '沒有 active zone 就沒有遲滯')
})

test('onMove 真的走 dragPoint(防止測試只測自己:規則若被改回 inline clamp,本測必紅)', () => {
  const src = readFileSync(SRC, 'utf8')
  assert.match(src, /const p = dragPoint\(stage, ev\.clientX - originX, ev\.clientY - originY\)/)
  assert.doesNotMatch(src, /x:\s*clamp\(ev\.clientX - originX/)
})

// ── N30(2026-09-29):靜止位置由 CSS 對舞台錨定,不依賴量測 ──────────────────────────────
// 舊版 `placementStyle(stage, p)` 在舞台高還是 0 的第一次 commit 放行未夾的 y(agent-panel-fab.spec.md「2026-09-04 對抗式稽核登記的兩條」(a));
// 現在合法範圍直接寫成對舞台的百分比 clamp,與 dockMinY / dockMaxY 同一組常數 —— 這裡守「同一組」。
test('N30 貼邊 = clamp(50% − 14px, y, max(50% − 14px, 100% − 2·loose − 68px));家 = calc(100% − loose − 40px) + right: loose', () => {
  const half = I.DOCK_PX / 2
  const dock = I.placementStyle({ kind: 'dock', y: 700 })
  assert.equal(dock.top, `clamp(calc(50% - ${half}px), 700px, max(calc(50% - ${half}px), calc(100% - 2 * var(--layout-space-loose) - ${I.FAB_PX + I.DOCK_PX}px)))`)
  assert.equal(dock.right, 0)
  const home = I.placementStyle({ kind: 'home' })
  assert.equal(home.top, `calc(100% - var(--layout-space-loose) - ${I.FAB_PX}px)`)
  assert.equal(home.right, 'var(--layout-space-loose)')
  // 負的 y 不外洩(舊版也是 Math.max(0, y))
  assert.match(String(I.placementStyle({ kind: 'dock', y: -30 }).top), /, 0px, /)
})

test('N30 CSS 表達式與 JS dockMinY / dockMaxY 用同一組常數(舞台 720 高、loose 16:JS 上界 = 720 − 32 − 68)', () => {
  assert.equal(I.dockMaxY(stage), stage.h - 2 * stage.inset - I.FAB_PX - I.DOCK_PX)
  assert.equal(I.dockMinY(stage), Math.floor(stage.h / 2 - I.DOCK_PX / 2))
  const top = String(I.placementStyle({ kind: 'dock', y: 0 }).top)
  assert.ok(top.includes(`- ${I.FAB_PX + I.DOCK_PX}px`) && top.includes(`- ${I.DOCK_PX / 2}px`) && top.includes('2 * var(--layout-space-loose)'), top)
})

test('N30 placementStyle 不再讀舞台尺寸(規則若被改回「量到才夾」,本測必紅)', () => {
  const src = readFileSync(SRC, 'utf8')
  assert.match(src, /const placementStyle = \(p: AgentFabPlacement\): React\.CSSProperties =>/)
  assert.doesNotMatch(src, /s\.h > 0 \? clamp\(p\.y/)
  assert.match(src, /: placementStyle\(placement\)/)
})
