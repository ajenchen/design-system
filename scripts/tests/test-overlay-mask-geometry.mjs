#!/usr/bin/env node
/**
 * @implements packages/design-system/src/components/Dialog/dialog.spec.md#並存 「**遮罩不得用 clip-path 挖洞**(2026-12-09,BL-215):洞用 `mask-image` 畫(圓洞一層放射漸層;圓角矩形、膠囊、直角的洞拼成多層 mask)」
 * @implements packages/design-system/src/components/Dialog/dialog.spec.md#並存 「命中區由遮罩裡一張不畫像素的 `<svg>` 接(外框與所有洞連成一筆畫的 evenodd path;遮罩本身不接指標)」
 * @gate-contract
 *   保證: 並存遮罩(`lib/overlay-coexistence.ts` `CoexistenceMask`)的形狀只從 `lib/overlay-mask-geometry.ts` `maskShape` 算,而且
 *         (1) 判定 `maskUsesClipPath` / `maskPaintViolations`(scripts/lib/clip-path-shape.mjs,頁面閘 AS8 同一支)的判定表兩面成立:
 *             owner 2026-12-09 讀回全暗的探針 A–E 五種 clip-path、0.1.0-beta.159 / 161 產生器的實際輸出、`inset(50%)` → 判壞;沒有 clip-path → 判好;
 *             有洞卻沒有 mask-image → 判壞;
 *         (2) 畫法(mask-* 多層合成,照 CSS Masking 的合成規則逐點算)= 「外框扣掉每個洞」的真實形狀(洞 = 圓角矩形逐點判斷,離洞邊 1.2px 以外的取樣點):
 *             洞裡透明、洞外不透明;單一圓洞 = 一層放射漸層、與探針 F 格同形(owner 實機亮的那一格);
 *             非圓洞的拼塊只「重疊」不「相接」(每塊的邊落在洞裡的地方都被另一塊往內蓋過 0.6px;相接的接縫在非整數 DPR 漏亮線,逐點 alpha 算不出來);
 *         (3) 命中區(`hitPath`,evenodd、弧線細分後逐點算)= 外框扣掉每個洞,而且逐字等於 0.1.0-beta.161 的一筆畫 clip-path(命中照舊);
 *             整個落在另一個洞裡的洞不另外算(evenodd 會抵消,中間那塊又接到指標;2026-12-25);
 *         (4) 宿主那段讓出舞台 = 最多四條矩形,互不重疊、不碰舞台、面積 = 宿主 − 舞台;整條被常駐節點蓋住的那一條 = `covered`。
 *   紅: 對照組 —— 161 的產生器(本檔逐字留存的 `legacyKeyhole161`)與 159 的讓出寫法對同一組輸入的輸出必須被判壞;
 *       畫法的突變(拿掉最底一層、`subtract` 改 `add`、圓洞的 `intersect` 改 `add`、最底一層改 `intersect`、圓洞漸層顛倒)與命中區突變必須被逐點比對抓到、
 *       膠囊拿掉中央直條(上下兩條在中線相接)必須被接縫檢查抓到(比對真的會紅;產生器六條矩形、四個圓角任拿掉一個,本機改產生器實跑各紅,2026-12-09);
 *       新產生器任何一筆輸出被判壞、畫法或命中區與真實形狀不符、命中區與 161 不同、四條矩形面積或重疊不對 → 該題失敗、exit 1。
 *   綠: node --test 全過。純運算,不開瀏覽器、不讀時間。
 *   不涵蓋: 頁面上真的畫成什麼 —— scripts/gates/browser/dialog-coexistence-invariant.mjs AS 段量像素、AS8 讀每一個遮罩元素的 computed clip-path 與 mask-image(同一支判定);
 *           owner 的 Chrome 156 畫不畫得對,無頭瀏覽器量不到,驗收以 owner 實機讀回為準(BL-215)。
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { maskUsesClipPath, maskPaintViolations, maskClipGeometry, tokenizePathData } from '../lib/clip-path-shape.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
// 載入:原始碼 → esbuild → 固定檔名(scripts/.gate-bundles/README.md:治理 harness 的來源審查只准 import('<字面字串>');每次執行先覆寫,不會測到舊的)
const bundle = await build({
  entryPoints: [join(ROOT, 'packages/design-system/src/lib/overlay-mask-geometry.ts')],
  bundle: true, format: 'esm', platform: 'node', target: 'node22', write: false, logLevel: 'silent',
})
assert.equal(bundle.outputFiles.length, 1)
mkdirSync(join(ROOT, 'scripts/.gate-bundles'), { recursive: true })
writeFileSync(join(ROOT, 'scripts/.gate-bundles/overlay-mask-geometry.mjs'), bundle.outputFiles[0].text)
const { maskShape, yieldStrips } = await import('../.gate-bundles/overlay-mask-geometry.mjs')

const n = (v) => Math.round(v * 100) / 100
/** 夾進外框、圓角收斂(CSS corner-overlap)—— 真實形狀的基準,與產生器各寫一份(同一份就驗不出產生器夾錯)。 */
function clamp(W, H, hole) {
  const x1 = Math.max(0, hole.x1), y1 = Math.max(0, hole.y1), x2 = Math.min(W, hole.x2), y2 = Math.min(H, hole.y2)
  if (!(x2 > x1 && y2 > y1)) return null
  const w = x2 - x1, h = y2 - y1
  let radii = hole.radii.map((r) => Math.max(0, Math.min(r, w / 2, h / 2)))
  const f = Math.min(1, w / ((radii[0] + radii[1]) || 1), w / ((radii[2] + radii[3]) || 1), h / ((radii[0] + radii[3]) || 1), h / ((radii[1] + radii[2]) || 1))
  if (f < 1) radii = radii.map((r) => r * f)
  return { x1, y1, x2, y2, radii }
}

// ── 0.1.0-beta.161 的一筆畫 clip-path(逐字留存,只當對照組;lib/overlay-mask-geometry.ts 2026-12-08 版 keyholeClipPath + holeRing)──
function legacyKeyhole161(width, height, holes) {
  if (!(width > 0 && height > 0)) return 'none'
  const clamped = holes.map((h) => clamp(width, height, h)).filter(Boolean)
  if (clamped.length === 0) return 'none'
  if (clamped.some((h) => h.x1 <= 0 && h.y1 <= 0 && h.x2 >= width && h.y2 >= height && h.radii.every((r) => r === 0))) return null
  const holeRing = (h) => {
    const [tl, tr, br, bl] = h.radii
    let x = n(h.x1 + tl), y = n(h.y1), d = ''
    const toX = (v) => { if (n(v) !== x) { x = n(v); d += `H${x}` } }
    const toY = (v) => { if (n(v) !== y) { y = n(v); d += `V${y}` } }
    const arc = (r, ax, ay) => { if (r > 0) { x = n(ax); y = n(ay); d += `A${n(r)} ${n(r)} 0 0 1 ${x} ${y}` } }
    toX(h.x2 - tr); arc(tr, h.x2, h.y1 + tr)
    toY(h.y2 - br); arc(br, h.x2 - br, h.y2)
    toX(h.x1 + bl); arc(bl, h.x1, h.y2 - bl)
    toY(h.y1 + tl); arc(tl, h.x1 + tl, h.y1)
    return { sx: h.x1 + tl, sy: h.y1, d }
  }
  const rings = clamped.map(holeRing).sort((a, b) => b.sy - a.sy)
  let d = `M0 0H${n(width)}V${n(height)}H0`
  for (const ring of rings) d += `V${n(ring.sy)}H${n(ring.sx)}${ring.d}H0`
  return `path(evenodd, '${d}Z')`
}
// ── 0.1.0-beta.159 的讓出寫法(逐字留存,只當對照組)──
const legacyYieldClipPath = (W, H, { x1, y1, x2, y2 }) => `path(evenodd, 'M0 0H${W}V${H}H0ZM${n(x1)} ${n(y1)}H${n(x2)}V${n(y2)}H${n(x1)}Z')`

// ── 版面情境(數字取自 BL-215 / BL-219 evidence 的實量;另加小數座標與不對稱圓角)──
const SQUARE = [0, 0, 0, 0]
const fab = (cx, cy) => ({ x1: cx - 20, y1: cy - 20, x2: cx + 20, y2: cy + 20, radii: [20, 20, 20, 20] })
const CASES = {
  // 浮層的 AI agent 面板(直角)貼著舞台右、上、下三邊:AI agent 遮罩舞台那段、並存對話框舞台那段在浮層時的洞
  panelHole: { W: 900, H: 831, holes: [{ x1: 540, y1: 0, x2: 900, y2: 831, radii: SQUARE }] },
  // 關掉 AI agent 後只剩右下角入口鈕(圓)
  fabHole: { W: 900, H: 831, holes: [fab(852, 783)] },
  // owner 讀回那一組(2026-12-08:舞台那段 1392×900、入口鈕在 (1336, 844) 40×40)
  ownerFab: { W: 1392, H: 900, holes: [fab(1356, 864)] },
  // 入口鈕貼邊(Dock:左半圓、右邊直角,rounded-l-full)+ 模擬瀏覽器工具列(上圓角 rounded-t-md)
  dockAndToolbar: { W: 1200, H: 800, holes: [{ x1: 1172, y1: 400.5, x2: 1200, y2: 428.5, radii: [14, 0, 0, 14] }, { x1: 0, y1: 0, x2: 1200, y2: 40, radii: [6, 6, 0, 0] }] },
  // 入口鈕 + 貼左緣的直角常駐節點 + 中間的圓角卡片(三個洞、高度不同、其中一個碰左緣)
  mixed: { W: 1200, H: 800, holes: [fab(1150, 750), { x1: 0, y1: 120, x2: 200, y2: 400, radii: SQUARE }, { x1: 500, y1: 200, x2: 700, y2: 300, radii: [8, 8, 8, 8] }] },
  // 洞碰上緣、四角圓角都不一樣、小數座標
  oddCorners: { W: 600, H: 400, holes: [{ x1: 100.3, y1: 0, x2: 300.6, y2: 60.25, radii: [12, 4, 0, 20] }, { x1: 350.5, y1: 150.5, x2: 411, y2: 211, radii: [30.25, 30.25, 30.25, 30.25] }] },
  // 四角都不一樣、左右上下互相錯開(六條矩形各有只有它蓋得到的地方)
  asymmetric: { W: 400, H: 300, holes: [{ x1: 50.2, y1: 40.6, x2: 250.2, y2: 160.6, radii: [24, 6, 16, 2] }, { x1: 280, y1: 180, x2: 380, y2: 260, radii: [3, 18, 5, 22] }] },
  // 對角兩個大圓角(上下 / 左右兩個最大圓角加起來超過邊長:四條貼邊帶中間留一塊,只有中央十字蓋得到)
  diagonalBig: { W: 600, H: 400, holes: [{ x1: 100, y1: 100, x2: 300, y2: 140, radii: [30, 8, 30, 8] }, { x1: 400, y1: 100, x2: 440, y2: 300, radii: [30, 8, 30, 8] }] },
  // 膠囊(寬 200、高 40、圓角 20)
  pill: { W: 800, H: 600, holes: [{ x1: 100, y1: 100, x2: 300, y2: 140, radii: [20, 20, 20, 20] }] },
  // 兩個圓洞(intersect 疊兩層)+ 洞超出外框(夾進來之後不再是圓)
  twoFabsClamped: { W: 500, H: 300, holes: [fab(100, 100), fab(300, 100), fab(490, 290)] },
}

// owner 2026-12-09 讀回全暗的探針格(lib 檔頭;格子原文 = 已拿掉的 components/AppShell/_mask-paint-probe.tsx 逐字常數,留在這裡當判定表)
const PROBE_DARK = {
  'A 一筆畫(160 起的輸出,owner 讀回原文)': 'path(evenodd, "M 0 0 H 1392 V 900 H 0 V 844 H 1356 H 1356 A 20 20 0 0 1 1376 864 V 864 A 20 20 0 0 1 1356 884 H 1356 A 20 20 0 0 1 1336 864 V 864 A 20 20 0 0 1 1356 844 H 0 Z")',
  'B 同 A、去掉零長度線段(161 的輸出)': 'path(evenodd, "M 0 0 H 1392 V 900 H 0 V 844 H 1356 A 20 20 0 0 1 1376 864 A 20 20 0 0 1 1356 884 A 20 20 0 0 1 1336 864 A 20 20 0 0 1 1356 844 H 0 Z")',
  'C 159 寫法:外框 + 圓洞兩段': 'path(evenodd, "M 0 0 H 1392 V 900 H 0 Z M 1356 844 H 1356 A 20 20 0 0 1 1376 864 V 864 A 20 20 0 0 1 1356 884 H 1356 A 20 20 0 0 1 1336 864 V 864 A 20 20 0 0 1 1356 844 Z")',
  'D 外框 + 圓洞兩段,沒有零長度線段': 'path(evenodd, "M 0 0 H 1392 V 900 H 0 Z M 1356 844 A 20 20 0 0 1 1376 864 A 20 20 0 0 1 1356 884 A 20 20 0 0 1 1336 864 A 20 20 0 0 1 1356 844 Z")',
  'E polygon 一筆畫(節錄:同一種寫法)': 'polygon(evenodd, 0px 0px, 1392px 0px, 1392px 900px, 0px 900px, 0px 844px, 1356px 844px, 1376px 864px, 1356px 884px, 1336px 864px, 1356px 844px, 0px 844px)',
}

// ── 畫法的逐點計算(CSS Masking:每層的 alpha 由下往上合成,最底一層合成到空的目的地)──
/** 逗號切開多層清單(括號裡的逗號不切)。 */
function splitLayers(v) {
  const out = []; let depth = 0, cur = ''
  for (const ch of String(v)) {
    if (ch === '(') depth++
    if (ch === ')') depth--
    if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = ''; continue }
    cur += ch
  }
  if (cur.trim()) out.push(cur.trim())
  return out
}
const STOP_ALPHA = { transparent: 0, '#000': 1 }
function layerAlpha(layer, W, H, px, py) {
  const [x, y] = layer.position.split(/\s+/).map(parseFloat)
  const [w, h] = layer.size === '100% 100%' ? [W, H] : layer.size.split(/\s+/).map(parseFloat)
  if (layer.repeat !== 'no-repeat') throw new Error(`認不得的 mask-repeat:${layer.repeat}`)
  if (!(px >= x && px < x + w && py >= y && py < y + h)) return 0
  if (layer.image === 'linear-gradient(#000 0 0)') return 1
  const m = /^radial-gradient\(circle at ([\d.]+)px ([\d.]+)px, (transparent|#000) ([\d.]+)px, (transparent|#000) ([\d.]+)px\)$/.exec(layer.image)
  if (!m) throw new Error(`認不得的 mask-image 層:${layer.image}`)
  const d = Math.hypot(px - x - Number(m[1]), py - y - Number(m[2]))
  const [a0, s0, a1, s1] = [STOP_ALPHA[m[3]], Number(m[4]), STOP_ALPHA[m[5]], Number(m[6])]
  if (d <= s0) return a0
  if (d >= s1) return a1
  return a0 + ((a1 - a0) * (d - s0)) / (s1 - s0)
}
const COMPOSITE = { add: (s, d) => s + d - s * d, subtract: (s, d) => s * (1 - d), intersect: (s, d) => s * d, exclude: (s, d) => s + d - 2 * s * d }
function paintLayers(paint) {
  const cols = ['maskImage', 'maskPosition', 'maskSize', 'maskRepeat', 'maskComposite'].map((k) => splitLayers(paint[k]))
  assert.ok(cols.every((c) => c.length === cols[0].length), `各屬性層數要一樣:${cols.map((c) => c.length)}`)
  return cols[0].map((image, i) => ({ image, position: cols[1][i], size: cols[2][i], repeat: cols[3][i], composite: cols[4][i] }))
}
function maskAlphaAt(paint, W, H, px, py) {
  const layers = paintLayers(paint)
  let dst = 0
  for (let i = layers.length - 1; i >= 0; i--) {
    const op = COMPOSITE[layers[i].composite]
    if (!op) throw new Error(`認不得的 mask-composite:${layers[i].composite}`)
    dst = op(layerAlpha(layers[i], W, H, px, py), dst)
  }
  return dst
}

// ── 命中區的逐點計算(evenodd;弧線細分成 32 段)──
function flattenPath(d) {
  const cmds = tokenizePathData(d)
  assert.ok(cmds, `命中區 path 解析失敗:${d}`)
  const rings = []; let ring = null, x = 0, y = 0
  for (const { cmd, args } of cmds) {
    if (cmd === 'M') { ring = [[args[0], args[1]]]; rings.push(ring); x = args[0]; y = args[1]; continue }
    if (cmd === 'Z') continue
    if (cmd === 'H') x = args[0]
    else if (cmd === 'V') y = args[0]
    else if (cmd === 'L') { x = args[0]; y = args[1] }
    else if (cmd === 'A') {
      const [r, , , large, sweep, ex, ey] = args
      assert.equal(large, 0); assert.equal(sweep, 1)
      const mx = (x + ex) / 2, my = (y + ey) / 2, dd = Math.hypot(ex - x, ey - y)
      const hh = Math.sqrt(Math.max(0, r * r - (dd / 2) ** 2))
      const ux = -(ey - y) / dd, uy = (ex - x) / dd
      // 畫面座標(y 向下)順時針 = 角度遞增:圓心取「起點到終點角度遞增不超過半圈」那一個
      const cands = [[mx + hh * ux, my + hh * uy], [mx - hh * ux, my - hh * uy]]
      const [cx, cy] = cands.find(([cx, cy]) => ((x - cx) * (ey - cy) - (y - cy) * (ex - cx)) > 0) ?? cands[0]
      let a0 = Math.atan2(y - cy, x - cx), a1 = Math.atan2(ey - cy, ex - cx)
      while (a1 <= a0) a1 += Math.PI * 2
      for (let k = 1; k <= 32; k++) { const a = a0 + ((a1 - a0) * k) / 32; ring.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]) }
      x = ex; y = ey; continue
    } else throw new Error(`命中區出現認不得的指令 ${cmd}`)
    ring.push([x, y])
  }
  return rings
}
function filledEvenOdd(rings, px, py) {
  let crossings = 0
  for (const r of rings) {
    for (let i = 0; i < r.length; i++) {
      const [ax, ay] = r[i], [bx, by] = r[(i + 1) % r.length]
      if ((ay > py) !== (by > py) && px < ax + ((py - ay) * (bx - ax)) / (by - ay)) crossings++
    }
  }
  return crossings % 2 === 1
}

// ── 真實形狀:點在不在某個洞(圓角矩形)裡 ──
function inHole(h, px, py) {
  if (!(px >= h.x1 && px <= h.x2 && py >= h.y1 && py <= h.y2)) return false
  const [tl, tr, br, bl] = h.radii
  const corners = [[h.x1 + tl, h.y1 + tl, tl, px < h.x1 + tl && py < h.y1 + tl], [h.x2 - tr, h.y1 + tr, tr, px > h.x2 - tr && py < h.y1 + tr],
    [h.x2 - br, h.y2 - br, br, px > h.x2 - br && py > h.y2 - br], [h.x1 + bl, h.y2 - bl, bl, px < h.x1 + bl && py > h.y2 - bl]]
  return corners.every(([cx, cy, r, inCorner]) => !inCorner || Math.hypot(px - cx, py - cy) <= r)
}
const inAnyHole = (holes, px, py) => holes.some((h) => inHole(h, px, py))
/** 離任何一個洞的邊 1.2px 以內(反鋸齒帶、漸層過渡帶)—— 這些點不比。 */
const nearHoleEdge = (holes, px, py) => [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2], [0.85, 0.85], [-0.85, 0.85], [0.85, -0.85], [-0.85, -0.85], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]]
  .some(([dx, dy]) => inAnyHole(holes, px + dx, py + dy) !== inAnyHole(holes, px, py))

/** 逐點比對一段遮罩的畫法與命中區 vs 真實形狀;回傳不符的取樣點(空 = 全對)。取樣點避開整數座標,含洞邊附近的密集點。 */
function mismatches(W, H, holes, shape) {
  const real = holes.map((h) => clamp(W, H, h)).filter(Boolean)
  const rings = flattenPath(shape.hitPath)
  const pts = []
  for (let gx = 0.37; gx < W; gx += W / 61) for (let gy = 0.41; gy < H; gy += H / 47) pts.push([gx, gy])
  for (const h of real) {
    // 洞的外接框外擴 6px 裡的密集點(圓角、邊帶、十字的交界都在這裡)
    for (let k = 0; k < 400; k++) pts.push([h.x1 - 6 + ((h.x2 - h.x1 + 12) * ((k * 37) % 400)) / 400 + 0.13, h.y1 - 6 + ((h.y2 - h.y1 + 12) * k) / 400 + 0.07])
    // 每個圓角那一塊方格(外擴 3px)8×8 點:只有圓角那一層蓋得到的地方在這裡
    const [tl, tr, br, bl] = h.radii
    for (const [cx, cy, r] of [[h.x1, h.y1, tl], [h.x2 - tr, h.y1, tr], [h.x2 - br, h.y2 - br, br], [h.x1, h.y2 - bl, bl]]) {
      if (r <= 0) continue
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) pts.push([cx - 3 + ((r + 6) * (i + 0.5)) / 8, cy - 3 + ((r + 6) * (j + 0.5)) / 8])
    }
  }
  const bad = []
  for (const [px, py] of pts) {
    if (px <= 0 || py <= 0 || px >= W || py >= H || nearHoleEdge(real, px, py)) continue
    const hole = inAnyHole(real, px, py)
    const alpha = maskAlphaAt(shape.paint, W, H, px, py)
    if (Math.abs(alpha - (hole ? 0 : 1)) > 1e-6) bad.push({ px: n(px), py: n(py), what: '畫法', hole, alpha: n(alpha) })
    if (filledEvenOdd(rings, px, py) === hole) bad.push({ px: n(px), py: n(py), what: '命中區', hole })
    if (bad.length >= 5) break
  }
  return bad
}

/**
 * 拼塊之間不得「相接」、只得「重疊」:每一塊拼塊(矩形的四條邊、圓角實心圓的圓周)落在洞裡面(離洞邊 1.2px 以外)的地方,
 * 一定要有另一塊把它整個蓋住(往內至少 0.6px,蓋過漸層的 ±0.5px 過渡帶)。相接的接縫在非整數 DPR 會各自反鋸齒、漏一條亮線
 * (2026-12-09 DS 本機實測:相接的拼法在 DPR 1.25 / 1.5 漏線,重疊的不漏)—— 逐點的 alpha 算不出接縫,所以另驗這一條。
 * @returns 沒被蓋住的接縫點(空 = 全部重疊)
 */
function seams(W, H, holes, shape) {
  const real = holes.map((h) => clamp(W, H, h)).filter(Boolean)
  const pieces = paintLayers(shape.paint).filter((l) => l.composite === 'add' && !(l.image === 'linear-gradient(#000 0 0)' && l.size === '100% 100%')).map((l) => {
    if (l.image === 'linear-gradient(#000 0 0)') {
      const [x, y] = l.position.split(/\s+/).map(parseFloat), [w, h] = l.size.split(/\s+/).map(parseFloat)
      return { kind: 'rect', x1: x, y1: y, x2: x + w, y2: y + h }
    }
    const m = /circle at ([\d.]+)px ([\d.]+)px, #000 ([\d.]+)px, transparent ([\d.]+)px/.exec(l.image)
    return m ? { kind: 'disc', cx: Number(m[1]), cy: Number(m[2]), r: (Number(m[3]) + Number(m[4])) / 2 } : null
  }).filter(Boolean)
  const coveredDeep = (p, px, py) => (p.kind === 'rect'
    ? Math.min(px - p.x1, p.x2 - px, py - p.y1, p.y2 - py) >= 0.6
    : p.r - 0.5 - Math.hypot(px - p.cx, py - p.cy) >= 0.6)
  const edgePoints = (p) => {
    const pts = []
    if (p.kind === 'rect') {
      for (let t = 0; t <= 1; t += 1 / 64) {
        const x = p.x1 + (p.x2 - p.x1) * t, y = p.y1 + (p.y2 - p.y1) * t
        pts.push([x, p.y1], [x, p.y2], [p.x1, y], [p.x2, y])
      }
    } else for (let k = 0; k < 64; k++) pts.push([p.cx + p.r * Math.cos((k * Math.PI) / 32), p.cy + p.r * Math.sin((k * Math.PI) / 32)])
    return pts
  }
  const bad = []
  for (const p of pieces) {
    for (const [px, py] of edgePoints(p)) {
      if (px <= 0 || py <= 0 || px >= W || py >= H || !inAnyHole(real, px, py) || nearHoleEdge(real, px, py)) continue
      if (!pieces.some((o) => o !== p && coveredDeep(o, px, py))) { bad.push({ px: n(px), py: n(py), piece: p.kind }); if (bad.length >= 5) return bad }
    }
  }
  return bad
}

test('判定表:owner 讀回全暗的 clip-path 與 159 / 161 產生器的輸出判壞,沒有 clip-path 判好(兩面)', () => {
  for (const [name, clip] of Object.entries(PROBE_DARK)) assert.equal(maskUsesClipPath(clip), true, `應判壞:${name}`)
  const bad = {
    '159 宿主那段讓出(BL-215 evidence 實讀)': 'path(evenodd, "M 0 0 H 1406 V 821 H 0 Z M 48 0 H 1006 V 821 H 48 Z")',
    '161 整塊被蓋住時的舞台那段': 'inset(50%)',
    'inset() 讓出(測試頁 ②,沒有在並存定位框裡驗過)': 'inset(0px 1232px 0px 0px)',
    '沒寫填色規則的單段': "path('M0 0H48V800H0Z')",
    'circle()': 'circle(20px at 1356px 864px)',
  }
  for (const [name, clip] of Object.entries(bad)) assert.equal(maskUsesClipPath(clip), true, `應判壞:${name}`)
  for (const clip of ['none', '', ' none ', undefined, null]) assert.equal(maskUsesClipPath(clip), false, `應判好:${JSON.stringify(clip)}`)
  // 對照組:161 / 159 產生器對同一組版面的輸出 —— 每一筆都判壞(判定真的會紅)
  for (const [name, c] of Object.entries(CASES)) {
    const old = legacyKeyhole161(c.W, c.H, c.holes)
    assert.ok(old !== 'none' && old !== null, `161:${name} 應有洞`)
    assert.equal(maskUsesClipPath(old), true, `161:${name}`)
  }
  assert.equal(maskUsesClipPath(legacyYieldClipPath(1406, 821, { x1: 48, y1: 0, x2: 1006, y2: 821 })), true, '159 讓出')
})

test('頁面判定 maskPaintViolations:有 clip-path、或有洞卻沒有 mask-image → 壞;新寫法與沒有洞的遮罩 → 好(兩面)', () => {
  const o = CASES.ownerFab
  const now = maskShape(o.W, o.H, o.holes)
  const cases = [
    [{ where: '161 舞台那段', clip: legacyKeyhole161(o.W, o.H, o.holes), maskImage: 'none', hasHitLayer: false }, 1],
    [{ where: '161 整塊被蓋住', clip: 'inset(50%)', maskImage: 'none', hasHitLayer: false }, 1],
    [{ where: '有命中層、沒有 mask-image(洞沒畫)', clip: 'none', maskImage: 'none', hasHitLayer: true }, 1],
    [{ where: '同時用 clip-path 與 mask-image', clip: PROBE_DARK['B 同 A、去掉零長度線段(161 的輸出)'], maskImage: now.paint.maskImage, hasHitLayer: true }, 1],
    [{ where: '新寫法', clip: 'none', maskImage: now.paint.maskImage, hasHitLayer: true }, 0],
    [{ where: '沒有洞的遮罩', clip: 'none', maskImage: 'none', hasHitLayer: false }, 0],
    [{ where: '命中層(svg)本身', clip: 'none', maskImage: 'none', hasHitLayer: false }, 0],
  ]
  for (const [e, count] of cases) assert.equal(maskPaintViolations([e]).length, count, e.where)
  assert.equal(maskPaintViolations(cases.map(([e]) => e)).length, 4, '整組一起判:四筆壞')
})

test('新產生器:有洞 = mask-image 畫法 + 命中區;畫法與命中區逐點 = 外框扣掉每個洞(圓角矩形真實形狀)', () => {
  for (const [name, c] of Object.entries(CASES)) {
    const shape = maskShape(c.W, c.H, c.holes)
    assert.equal(shape.kind, 'holes', name)
    assert.deepEqual(maskPaintViolations([{ where: name, clip: 'none', maskImage: shape.paint.maskImage, hasHitLayer: true }]), [], name)
    assert.deepEqual(mismatches(c.W, c.H, c.holes, shape), [], `${name}:逐點`)
    assert.deepEqual(seams(c.W, c.H, c.holes, shape), [], `${name}:拼塊只重疊、不相接`)
    // 命中區解析得出外框與洞(網址註冊表 S8 / S10、並存對話框 AS 段讀它)
    const geo = maskClipGeometry(shape.hitPath)
    assert.equal(geo.parsed, true, `${name}:解析 ${shape.hitPath}`)
    assert.equal(geo.format, 'keyhole', name)
    assert.deepEqual(geo.outer, { l: 0, t: 0, r: c.W, b: c.H }, name)
    const want = c.holes.map((h) => clamp(c.W, c.H, h)).filter(Boolean).map((h) => ({ l: h.x1, t: h.y1, r: h.x2, b: h.y2 }))
    const key = (b) => `${n(b.t)},${n(b.l)},${n(b.r)},${n(b.b)}`
    assert.deepEqual(geo.holes.map(key).sort(), want.map(key).sort(), `${name}:洞的外接框`)
  }
})

test('命中區照舊:hitPath 逐字 = 0.1.0-beta.161 一筆畫 clip-path 的 path data', () => {
  for (const [name, c] of Object.entries(CASES)) {
    assert.equal(`path(evenodd, '${maskShape(c.W, c.H, c.holes).hitPath}')`, legacyKeyhole161(c.W, c.H, c.holes), name)
  }
})

test('單一圓洞 = 一層放射漸層,與探針 F 格同形(owner 2026-12-09 實機亮的那一格)', () => {
  const o = CASES.ownerFab
  const { paint } = maskShape(o.W, o.H, o.holes)
  // 探針 F 格原文:radial-gradient(circle at 1356px 864px, transparent 19.5px, black 20.5px)(black 與 #000 同色)
  assert.deepEqual(paint, {
    maskImage: 'radial-gradient(circle at 1356px 864px, transparent 19.5px, #000 20.5px)',
    maskPosition: '0px 0px', maskSize: '100% 100%', maskRepeat: 'no-repeat', maskComposite: 'add',
  })
})

test('逐點比對會紅:畫法與命中區的突變一定被抓到(對照組)', () => {
  const c = CASES.mixed
  const shape = maskShape(c.W, c.H, c.holes)
  const layers = paintLayers(shape.paint)
  const join = (ls) => ({
    maskImage: ls.map((l) => l.image).join(', '), maskPosition: ls.map((l) => l.position).join(', '), maskSize: ls.map((l) => l.size).join(', '),
    maskRepeat: ls.map((l) => l.repeat).join(', '), maskComposite: ls.map((l) => l.composite).join(', '),
  })
  const flip = (image) => image.replace('transparent', '#tmp').replace('#000', 'transparent').replace('#tmp', '#000')
  const mutants = {
    '拿掉最底一層(一塊拼塊)': layers.slice(0, -1),
    '減去整張改成聯集(subtract → add)': layers.map((l) => (l.composite === 'subtract' ? { ...l, composite: 'add' } : l)),
    '圓洞改成聯集(intersect → add)': layers.map((l) => (l.composite === 'intersect' ? { ...l, composite: 'add' } : l)),
    '最底一層改 intersect(合成到空的目的地 = 整段消失)': layers.map((l, i) => (i === layers.length - 1 ? { ...l, composite: 'intersect' } : l)),
    '圓洞的漸層顛倒(洞裡不透明)': layers.map((l) => (l.composite === 'intersect' ? { ...l, image: flip(l.image) } : l)),
  }
  for (const [name, ls] of Object.entries(mutants)) {
    assert.ok(mismatches(c.W, c.H, c.holes, { ...shape, paint: join(ls) }).length > 0, `突變沒被抓到:${name}`)
  }
  // 命中區突變:換成沒有洞的外框 → 洞裡也命中 → 被抓到
  assert.ok(mismatches(c.W, c.H, c.holes, { ...shape, hitPath: `M0 0H${c.W}V${c.H}H0Z` }).length > 0, '命中區突變沒被抓到')
  assert.deepEqual(mismatches(c.W, c.H, c.holes, shape), [], '原樣仍全對')
  // 接縫突變:膠囊拿掉中央十字(上下兩條貼邊帶剛好在中線相接)→ 逐點 alpha 仍全對,但接縫檢查要抓到
  const p = CASES.pill, pill = maskShape(p.W, p.H, p.holes)
  const pillLayers = paintLayers(pill.paint)
  const noCross = pillLayers.filter((l, i) => !(i === pillLayers.findIndex((x) => x.composite === 'add' && x.size !== '100% 100%')))
  assert.deepEqual(mismatches(p.W, p.H, p.holes, { ...pill, paint: join(noCross) }), [], '拿掉一塊重疊用的矩形,逐點仍對(逐點量不到接縫)')
  assert.ok(seams(p.W, p.H, p.holes, { ...pill, paint: join(noCross) }).length > 0, '接縫突變沒被抓到:膠囊拿掉中央直條')
  assert.deepEqual(seams(p.W, p.H, p.holes, pill), [], '膠囊原樣沒有接縫')
})

test('整個落在別的洞裡的洞不另外算:命中區是 evenodd,洞疊洞會抵消(AI 入口鈕的標誌在鈕裡)', () => {
  const logo = (x, y, half) => ({ x1: x - half, y1: y - half, x2: x + half, y2: y + half, radii: SQUARE })
  const home = fab(1387, 847), dock = { x1: 1378, y1: 500, x2: 1406, y2: 528, radii: [14, 0, 0, 14] }
  for (const [name, outer, inner] of [['在家的圓鈕', home, logo(1387, 847, 12)], ['貼邊的半圓鈕', dock, logo(1392, 514, 8)], ['圓鈕裡的圓', home, { ...logo(1387, 847, 18), radii: [18, 18, 18, 18] }], ['一模一樣的兩個', home, home]]) {
    assert.deepEqual(maskShape(1406, 900, [outer, inner]), maskShape(1406, 900, [outer]), name)
    assert.deepEqual(maskShape(1406, 900, [inner, outer]), maskShape(1406, 900, [outer]), `${name}:順序反過來`)
  }
  // 角露在圓外的方塊、分開的兩個洞:照舊各算各的
  assert.equal(maskClipGeometry(maskShape(1406, 900, [home, logo(1387, 847, 18)]).hitPath).holes.length, 2)
  assert.equal(maskClipGeometry(maskShape(1406, 900, [home, dock]).hitPath).holes.length, 2)
})

test('沒有洞 / 外框沒有面積 / 洞在外框外 → plain;直角洞蓋住整個外框 → covered', () => {
  assert.deepEqual(maskShape(900, 831, []), { kind: 'plain' })
  assert.deepEqual(maskShape(0, 831, CASES.fabHole.holes), { kind: 'plain' })
  assert.deepEqual(maskShape(900, 831, [{ x1: 950, y1: 0, x2: 1200, y2: 831, radii: SQUARE }]), { kind: 'plain' })
  assert.deepEqual(maskShape(360, 831, [{ x1: -2, y1: 0, x2: 360, y2: 831, radii: SQUARE }]), { kind: 'covered' })
  // 圓角洞蓋住整個外框:四個角還有遮罩像素 → 不是 covered
  assert.equal(maskShape(40, 40, [fab(20, 20)]).kind, 'holes')
})

test('宿主那段讓出:最多四條矩形,互不重疊、不碰舞台、面積 = 宿主 − 舞台', () => {
  const area = (r) => Math.max(0, r.x2 - r.x1) * Math.max(0, r.y2 - r.y1)
  const inter = (a, b) => ({ x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1), x2: Math.min(a.x2, b.x2), y2: Math.min(a.y2, b.y2) })
  const layouts = {
    '左側 App Bar、AI agent 浮層(只有左邊一條)': [900, 831, { x1: 48, y1: 0, x2: 900, y2: 831 }, 1],
    // 並排:舞台扣掉 AI agent 欄 → 左(App Bar)右(AI agent 欄)兩條;右邊那條整條是常駐節點的洞,由呼叫端不畫(見下方)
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
  // 並排時右邊那條(AI agent 欄)整條被面板蓋住:那一條 = covered、呼叫端不畫 —— 宿主那段只剩 App Bar 那一條
  const [, right] = yieldStrips(1406, 821, { x1: 48, y1: 0, x2: 1006, y2: 821 })
  const panel = { x1: 1006 - right.x1, y1: 0 - right.y1, x2: 1406 - right.x1, y2: 821 - right.y1, radii: SQUARE }
  assert.deepEqual(maskShape(right.x2 - right.x1, right.y2 - right.y1, [panel]), { kind: 'covered' })
})

test('解析也認得 159 的多段寫法與 path() 外殼(閘的對照組會注入它)', () => {
  const geo = maskClipGeometry('path(evenodd, "M 0 0 H 1406 V 821 H 0 Z M 48 0 H 1006 V 821 H 48 Z")')
  assert.equal(geo.parsed, true)
  assert.equal(geo.format, 'multi')
  assert.deepEqual(geo.outer, { l: 0, t: 0, r: 1406, b: 821 })
  assert.deepEqual(geo.holes, [{ l: 48, t: 0, r: 1006, b: 821 }])
  const o = CASES.ownerFab
  assert.deepEqual(maskClipGeometry(maskShape(o.W, o.H, o.holes).hitPath), maskClipGeometry(legacyKeyhole161(o.W, o.H, o.holes)), '裸 path data 與 path() 外殼解析相同')
  assert.equal(maskClipGeometry('inset(50%)').parsed, false)
  assert.deepEqual(maskClipGeometry('none'), { parsed: true, format: 'none', outer: null, holes: [] })
})
