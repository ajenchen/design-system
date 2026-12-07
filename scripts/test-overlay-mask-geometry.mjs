#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/Dialog/dialog.spec.md#並存 「**洞的形狀一律一筆畫**(2026-12-03,BL-215):外框與所有洞連成一圈(沿左緣、經零寬水平縫進出每個洞,`../../lib/overlay-mask-geometry.ts` `keyholeClipPath`)」 sha:fb5a5ca9e53f
 * @implements packages/design-system/src/components/Dialog/dialog.spec.md#並存 「不寫成「外框一段、每個洞各一段、全部直線」的多段 path」 sha:fb5a5ca9e53f
 * @gate-contract
 *   保證: 並存遮罩(`lib/overlay-coexistence.ts` `CoexistenceMask`)的形狀只從 `lib/overlay-mask-geometry.ts` 算,而且
 *         (1) 挖洞的 clip-path 一律一筆畫(單一子路徑),不是「兩段以上、全部只有直線」的 path —— 下游 owner 的 Chrome 156 畫不對那一種
 *             (BL-215;owner 實機測試頁 ① ④ 暗、② ③ ⑤ ⑥ 亮,原文存檔見 scripts/lib/clip-path-shape.mjs 檔頭);
 *         (2) 一筆畫的填色結果 = 「外框扣掉每個洞」(evenodd 逐點算:洞心不填、洞外與縫的上下緣都填 —— 縫不留像素);
 *         (3) 宿主那段讓出舞台 = 最多四條矩形,互不重疊、不碰舞台、面積 = 宿主 − 舞台(盒子幾何,= owner 第 ③ 格「縮寬」);
 *         (4) 判定 `straightMultiContour` 的判定表兩面成立:owner 壞掉的 ① ④、0.1.0-beta.159 產生器的實際輸出 → 判壞;好的 ② ⑤ ⑥、inset()、單段 → 判好。
 *   紅: 0.1.0-beta.159 的產生器(本檔逐字留存的 `legacyHolesClipPath` / `legacyYieldClipPath`)對同一組輸入的輸出必須被判壞(對照組:判定會紅);
 *       新產生器任何一筆輸出被判壞、解析回來的洞與輸入不符、四條矩形面積或重疊不對 → 該題失敗、exit 1。
 *   綠: node --test 全過。純運算,不開瀏覽器、不讀時間。
 *   不涵蓋: 頁面上真的畫成什麼 —— scripts/dialog-coexistence-invariant.mjs AS 段量像素與 AS8 讀每一個遮罩元素的 computed clip-path(同一支判定);
 *           owner 的 Chrome 156 畫不畫得對,無頭瀏覽器量不到,驗收以 owner 實機讀回為準(BL-215 suggestion (3b)(4))。
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { clipPathShape, straightMultiContour, maskClipGeometry, tokenizePathData } from './lib/clip-path-shape.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
// 載入:原始碼 → esbuild → 固定檔名(scripts/.gate-bundles/README.md:治理 harness 的來源審查只准 import('<字面字串>');每次執行先覆寫,不會測到舊的)
const bundle = await build({
  entryPoints: [join(ROOT, 'packages/design-system/src/lib/overlay-mask-geometry.ts')],
  bundle: true, format: 'esm', platform: 'node', target: 'node22', write: false, logLevel: 'silent',
})
assert.equal(bundle.outputFiles.length, 1)
mkdirSync(join(ROOT, 'scripts/.gate-bundles'), { recursive: true })
writeFileSync(join(ROOT, 'scripts/.gate-bundles/overlay-mask-geometry.mjs'), bundle.outputFiles[0].text)
const { keyholeClipPath, yieldStrips } = await import('./.gate-bundles/overlay-mask-geometry.mjs')

// ── 0.1.0-beta.159 的產生器(逐字留存,只當對照組;lib/overlay-coexistence.ts 2026-12-02 版 useKeepHolesClipPath 與宿主那段讓出)──
function legacyHolesClipPath(W, H, holes) {
  const n = (v) => Math.round(v * 100) / 100
  const outer = `M0 0H${W}V${H}H0Z`
  const body = holes.map(({ x1: ax1, y1: ay1, x2: ax2, y2: ay2, radii: [tl, tr, br, bl] }) => {
    const x1 = Math.max(0, ax1), y1 = Math.max(0, ay1)
    const x2 = Math.min(W, ax2), y2 = Math.min(H, ay2)
    if (!(x2 > x1 && y2 > y1)) return ''
    if (tl + tr + br + bl === 0) return `M${n(x1)} ${n(y1)}H${n(x2)}V${n(y2)}H${n(x1)}Z`
    const arc = (rad, x, y) => (rad > 0 ? `A${n(rad)} ${n(rad)} 0 0 1 ${n(x)} ${n(y)}` : `L${n(x)} ${n(y)}`)
    return `M${n(x1 + tl)} ${n(y1)}H${n(x2 - tr)}${arc(tr, x2, y1 + tr)}V${n(y2 - br)}${arc(br, x2 - br, y2)}H${n(x1 + bl)}${arc(bl, x1, y2 - bl)}V${n(y1 + tl)}${arc(tl, x1 + tl, y1)}Z`
  }).join('')
  return `path(evenodd, '${outer}${body}')`
}
function legacyYieldClipPath(W, H, { x1, y1, x2, y2 }) {
  const n = (v) => Math.round(v * 100) / 100
  return x2 > x1 && y2 > y1 ? `path(evenodd, 'M0 0H${W}V${H}H0ZM${n(x1)} ${n(y1)}H${n(x2)}V${n(y2)}H${n(x1)}Z')` : 'none'
}

// ── 版面情境(數字取自 BL-215 / BL-219 evidence 的實量)──
const SQUARE = [0, 0, 0, 0]
const fab = (cx, cy) => ({ x1: cx - 20, y1: cy - 20, x2: cx + 20, y2: cy + 20, radii: [20, 20, 20, 20] })
const CASES = {
  // 宿主 1406×821、舞台 = 左側 App Bar 右邊那一塊(48..1006)—— 159 宿主那段讓出的實際輸出就是這組(BL-215 evidence)
  hostLeftBar: { W: 1406, H: 821, stage: { x1: 48, y1: 0, x2: 1006, y2: 821 } },
  // 浮層的 AI agent 面板(直角)貼著舞台右、上、下三邊:AI agent 遮罩舞台那段、並存對話框舞台那段在浮層時的洞
  panelHole: { W: 900, H: 831, holes: [{ x1: 540, y1: 0, x2: 900, y2: 831, radii: SQUARE }] },
  // 關掉 AI agent 後只剩右下角入口鈕(圓)
  fabHole: { W: 900, H: 831, holes: [fab(852, 783)] },
  // 入口鈕 + 貼左緣的直角常駐節點 + 中間的圓角卡片(三個洞、高度不同、其中一個碰左緣)
  mixed: { W: 1200, H: 800, holes: [fab(1150, 750), { x1: 0, y1: 120, x2: 200, y2: 400, radii: SQUARE }, { x1: 500, y1: 200, x2: 700, y2: 300, radii: [8, 8, 8, 8] }] },
  // 洞碰上緣(y1 = 0,縫在上緣)
  topHole: { W: 600, H: 400, holes: [{ x1: 100, y1: 0, x2: 300, y2: 60, radii: SQUARE }] },
}

/** evenodd 逐點判斷(弧線以弦近似 —— 取樣點離圓角夠遠,結果不受影響)。 */
function filledAt(clip, px, py) {
  const m = /path\(\s*(?:evenodd\s*,\s*)?["']([^"']*)["']\)/.exec(clip)
  const cmds = tokenizePathData(m[1])
  const rings = []; let ring = null; let x = 0, y = 0
  for (const { cmd, args } of cmds) {
    if (cmd === 'M') { ring = [[args[0], args[1]]]; rings.push(ring); x = args[0]; y = args[1]; continue }
    if (cmd === 'L') { x = args[0]; y = args[1] } else if (cmd === 'H') x = args[0]; else if (cmd === 'V') y = args[0]; else if (cmd === 'A') { x = args[5]; y = args[6] } else if (cmd === 'Z') continue
    ring.push([x, y])
  }
  let crossings = 0
  for (const r of rings) {
    for (let i = 0; i < r.length; i++) {
      const [ax, ay] = r[i], [bx, by] = r[(i + 1) % r.length]
      if ((ay > py) !== (by > py) && px < ax + ((py - ay) * (bx - ax)) / (by - ay)) crossings++
    }
  }
  return crossings % 2 === 1
}

test('判定表:owner 壞掉的形狀與 159 產生器的實際輸出判壞,好的判好(兩面)', () => {
  const bad = {
    '① 外框 + 共用三邊的矩形洞(同方向)': "path(evenodd, 'M0 0H1280V800H0Z M48 0H1280V800H48Z')",
    '④ 同上、洞反方向': "path(evenodd, 'M0 0H1280V800H0Z M48 0V800H1280V0Z')",
    '⑦ 洞不碰外框的兩段直線(沒有結果,照最寬的寫法擋)': "path(evenodd, 'M0 0H1280V800H0Z M64 16H1264V784H64Z')",
    '159 宿主那段讓出(BL-215 evidence 實讀,瀏覽器序列化後)': 'path(evenodd, "M 0 0 H 1406 V 821 H 0 Z M 48 0 H 1006 V 821 H 48 Z")',
    '159 舞台那段整個讓出(BL-219 evidence 實讀)': 'path(evenodd, "M 0 0 H 900 V 831 H 0 Z M 0 0 H 900 V 831 H 0 Z")',
    '沒寫填色規則的兩段直線': "path('M0 0H10V10H0Z M2 2H8V8H2Z')",
  }
  const good = {
    '② 外框 + 圓形洞(弧線)': "path(evenodd, 'M0 0H1280V800H0Z M1232 736A16 16 0 0 1 1248 752A16 16 0 0 1 1232 768A16 16 0 0 1 1216 752A16 16 0 0 1 1232 736Z')",
    '⑤ 一筆畫鑰匙孔(含弧線)': "path('M0 0H1232V800H1184V784A16 16 0 0 0 1200 768A16 16 0 0 0 1184 752A16 16 0 0 0 1168 768A16 16 0 0 0 1184 784V800H0Z')",
    '⑥ polygon 一筆畫': 'polygon(0px 0px, 48px 0px, 48px 800px, 0px 800px)',
    '② inset() 讓出': 'inset(0px 1232px 0px 0px)',
    '單段全直線(縮寬寫成 path)': "path('M0 0H48V800H0Z')",
    '沒有 clip-path': 'none',
  }
  for (const [name, clip] of Object.entries(bad)) assert.equal(straightMultiContour(clip), true, `應判壞:${name}`)
  for (const [name, clip] of Object.entries(good)) assert.equal(straightMultiContour(clip), false, `應判好:${name}`)
  // 對照組:159 產生器對同一組版面的輸出 —— 直角洞與讓出都判壞(判定真的會紅)
  const { hostLeftBar: hb, panelHole: ph, topHole: th } = CASES
  assert.equal(straightMultiContour(legacyYieldClipPath(hb.W, hb.H, hb.stage)), true, '159 讓出')
  assert.equal(straightMultiContour(legacyHolesClipPath(ph.W, ph.H, ph.holes)), true, '159 直角洞(浮層面板)')
  assert.equal(straightMultiContour(legacyHolesClipPath(th.W, th.H, th.holes)), true, '159 直角洞(碰上緣)')
  // 159 只有圓洞時本來就不是全直線(owner 第 ② 格同形狀)—— 判定不誤殺
  assert.equal(straightMultiContour(legacyHolesClipPath(CASES.fabHole.W, CASES.fabHole.H, CASES.fabHole.holes)), false, '159 圓洞')
})

test('新產生器:每一筆輸出都是一筆畫、不被判壞,解析回來的洞 = 輸入(夾進外框後)', () => {
  for (const [name, c] of Object.entries(CASES)) {
    if (!c.holes) continue
    const clip = keyholeClipPath(c.W, c.H, c.holes)
    const shape = clipPathShape(clip)
    assert.equal(shape.kind, 'path', name)
    assert.equal(shape.contours, 1, `${name}:一筆畫 ${clip}`)
    assert.equal(straightMultiContour(clip), false, name)
    assert.equal(shape.fillRule, 'evenodd', name)
    const geo = maskClipGeometry(clip)
    assert.equal(geo.parsed, true, `${name}:解析 ${clip}`)
    assert.equal(geo.format, 'keyhole', name)
    assert.deepEqual(geo.outer, { l: 0, t: 0, r: c.W, b: c.H }, name)
    const want = c.holes.map((h) => ({ l: Math.max(0, h.x1), t: Math.max(0, h.y1), r: Math.min(c.W, h.x2), b: Math.min(c.H, h.y2) }))
      .sort((a, b) => a.t - b.t || a.l - b.l)
    const got = [...geo.holes].sort((a, b) => a.t - b.t || a.l - b.l)
    assert.deepEqual(got, want, `${name}:洞的外接框`)
  }
  // 沒有洞 → none;直角洞蓋住整個外框 → null(呼叫端不畫);外框沒有面積 → none
  assert.equal(keyholeClipPath(900, 831, []), 'none')
  assert.equal(keyholeClipPath(360, 831, [{ x1: -2, y1: 0, x2: 360, y2: 831, radii: SQUARE }]), null)
  assert.equal(keyholeClipPath(0, 831, CASES.fabHole.holes), 'none')
  // 完全在外框外的洞略過(夾完沒有面積)
  assert.equal(keyholeClipPath(900, 831, [{ x1: 950, y1: 0, x2: 1200, y2: 831, radii: SQUARE }]), 'none')
})

test('一筆畫的填色 = 外框扣掉每個洞(洞心不填、洞外填、縫的上下緣填)', () => {
  for (const [name, c] of Object.entries(CASES)) {
    if (!c.holes) continue
    const clip = keyholeClipPath(c.W, c.H, c.holes)
    for (const h of c.holes) {
      const x1 = Math.max(0, h.x1), y1 = Math.max(0, h.y1), x2 = Math.min(c.W, h.x2), y2 = Math.min(c.H, h.y2)
      assert.equal(filledAt(clip, (x1 + x2) / 2, (y1 + y2) / 2), false, `${name}:洞心不填`)
      // 縫在洞的上緣那一條水平線、從左緣到洞的起點:緊貼縫的上下兩點(洞的左側、不在任何洞裡)都要填
      const sx = x1 + h.radii[0]
      for (const dy of [-0.5, 0.5]) {
        const px = sx / 2, py = y1 + dy
        if (py <= 0 || py >= c.H || px <= 0) continue
        if (c.holes.some((o) => px > o.x1 && px < o.x2 && py > o.y1 && py < o.y2)) continue
        assert.equal(filledAt(clip, px, py), true, `${name}:縫旁 (${px}, ${py}) 要填`)
      }
    }
    // 洞以外的取樣點都要填
    for (let gx = 5; gx < c.W; gx += c.W / 9) {
      for (let gy = 5; gy < c.H; gy += c.H / 7) {
        if (c.holes.some((o) => gx > o.x1 - 1 && gx < o.x2 + 1 && gy > o.y1 - 1 && gy < o.y2 + 1)) continue
        assert.equal(filledAt(clip, gx, gy), true, `${name}:(${gx}, ${gy}) 要填`)
      }
    }
  }
})

test('宿主那段讓出:最多四條矩形,互不重疊、不碰舞台、面積 = 宿主 − 舞台', () => {
  const area = (r) => Math.max(0, r.x2 - r.x1) * Math.max(0, r.y2 - r.y1)
  const inter = (a, b) => ({ x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1), x2: Math.min(a.x2, b.x2), y2: Math.min(a.y2, b.y2) })
  const layouts = {
    '左側 App Bar、AI agent 浮層(只有左邊一條)': [900, 831, { x1: 48, y1: 0, x2: 900, y2: 831 }, 1],
    // 並排:舞台扣掉 AI agent 欄 → 左(App Bar)右(AI agent 欄)兩條;右邊那條整條是常駐節點的洞,由呼叫端不畫(見下一題)
    '左側 App Bar、AI agent 並排(左右兩條)': [1406, 821, { x1: 48, y1: 0, x2: 1006, y2: 821 }, 2],
    '上方 App Bar + 下方空白': [1440, 900, { x1: 0, y1: 56, x2: 1440, y2: 860 }, 2],
    '舞台在正中間(四條)': [1200, 800, { x1: 100, y1: 50, x2: 1000, y2: 700 }, 4],
    '舞台在宿主外(整個宿主一條)': [800, 600, { x1: 900, y1: 0, x2: 1200, y2: 600 }, 1],
    '沒有舞台(整個宿主一條)': [800, 600, null, 1],
    '舞台蓋住整個宿主(不畫)': [800, 600, { x1: -1, y1: -1, x2: 801, y2: 601 }, 0],
  }
  for (const [name, [W, H, stage, count]] of Object.entries(layouts)) {
    const strips = yieldStrips(W, H, stage)
    assert.equal(strips.length, count, `${name}:條數`)
    const host = { x1: 0, y1: 0, x2: W, y2: H }
    const stageIn = stage ? inter(stage, host) : null
    const want = W * H - (stageIn ? area(stageIn) : 0)
    assert.ok(Math.abs(strips.reduce((s, r) => s + area(r), 0) - want) < 1e-6, `${name}:面積`)
    for (const s of strips) {
      assert.ok(s.x1 >= 0 && s.y1 >= 0 && s.x2 <= W && s.y2 <= H, `${name}:在宿主內`)
      if (stageIn) assert.equal(area(inter(s, stageIn)), 0, `${name}:不碰舞台`)
      for (const o of strips) if (o !== s) assert.equal(area(inter(s, o)), 0, `${name}:互不重疊`)
    }
  }
  // 並排時右邊那條(AI agent 欄)整條被面板蓋住:那一條的洞 = 整條 → keyholeClipPath 回 null、呼叫端不畫 —— 宿主那段只剩 App Bar 那一條
  const [, right] = yieldStrips(1406, 821, { x1: 48, y1: 0, x2: 1006, y2: 821 })
  const panel = { x1: 1006 - right.x1, y1: 0 - right.y1, x2: 1406 - right.x1, y2: 821 - right.y1, radii: SQUARE }
  assert.equal(keyholeClipPath(right.x2 - right.x1, right.y2 - right.y1, [panel]), null)
  // 對照組:159 的讓出寫法在同一組版面判壞(盒子幾何不產生任何 path)
  assert.equal(straightMultiContour(legacyYieldClipPath(1406, 821, { x1: 48, y1: 0, x2: 1006, y2: 821 })), true)
})

test('解析也認得 159 的多段寫法(閘的對照組會注入它)', () => {
  const geo = maskClipGeometry('path(evenodd, "M 0 0 H 1406 V 821 H 0 Z M 48 0 H 1006 V 821 H 48 Z")')
  assert.equal(geo.parsed, true)
  assert.equal(geo.format, 'multi')
  assert.deepEqual(geo.outer, { l: 0, t: 0, r: 1406, b: 821 })
  assert.deepEqual(geo.holes, [{ l: 48, t: 0, r: 1006, b: 821 }])
  assert.equal(maskClipGeometry('inset(50%)').parsed, false)
  assert.deepEqual(maskClipGeometry('none'), { parsed: true, format: 'none', outer: null, holes: [] })
})
