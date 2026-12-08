/**
 * @internal 並存遮罩的幾何(純函式;2026-12-03,BL-215)—— `CoexistenceMask` 兩段(舞台那段、宿主那段)的形狀只從這裡算。
 *
 * ── 為什麼有這一支 ────────────────────────────────────────────────────
 * 下游 owner 的 Chrome 156(Mac 與 Windows)畫不對「外框 + 矩形洞、兩段都只有直線」的 `clip-path: path()`:宿主那段讓出舞台用的正是這種寫法
 * (外框 + 共用上 / 右 / 下三邊的矩形洞),畫面上整張蓋上來 —— 對話框、AI agent、App Bar 一起被蓋。owner 實機最小重現(下游測試頁七格,
 * 逐格結果記在待辦總帳 `governance/backlog/items.json` BL-215 的 evidence):
 *   壞:① 兩段直線 path(evenodd,外框 + 共用三邊的洞)、④ 同上、洞反方向;
 *   好:② inset() 讓出 + 外框加圓形洞(弧線)、③ 縮寬(盒子)、⑤ 一筆畫鑰匙孔 path(含弧線)、⑥ polygon 一筆畫鑰匙孔(全直線)。
 * DS CI 的 Chromium 147 與 DS 這台的 Chrome 158 都畫對 —— 無頭像素閘在結構上量不到這一類,所以改成**只用 owner 實機證明畫得對的兩種形狀**:
 *   1. 宿主那段讓出舞台 = **盒子幾何**(`yieldStrips`:舞台盒子以外最多四條矩形,= 第 ③ 格「縮寬」),不再用 clip-path 讓出;
 *   2. 替常駐節點挖洞 = **一筆畫**(`keyholeClipPath`:外框與所有洞連成一圈,= 第 ⑤ ⑥ 格),不再「外框一段、每個洞各一段」。
 *   第 ⑦ 格(洞不碰外框任何一邊的兩段直線)owner 已升版、無法再測,所以不賭「只有共用邊才壞」,直角洞也一筆畫。
 * 守門:`scripts/lib/clip-path-shape.mjs` 的判定(遮罩產生的 clip-path 不得是「兩段以上、全部只有直線」的 path)由
 * `scripts/test-overlay-mask-geometry.mjs`(本檔輸出 × 判定表)與 `scripts/dialog-coexistence-invariant.mjs` AS8(頁面上每一個遮罩元素的 computed clip-path)共用。
 * 這是依 owner 證據推出的代理性質(M37):真正要保證的是「在 156 上畫對」,驗收 = owner 實機讀回(BL-215 suggestion (4))。
 */

/** 盒子座標(以遮罩元素自己的盒子左上為原點)。 */
export interface MaskRect {
  x1: number
  y1: number
  x2: number
  y2: number
}

/** 洞 = 常駐節點的可視形狀:盒子 + 四角圓角半徑(左上、右上、右下、左下)。 */
export interface MaskHole extends MaskRect {
  radii: readonly [number, number, number, number]
}

const n = (v: number) => Math.round(v * 100) / 100

/** 夾進外框、圓角依 CSS 規則收斂(單角不超過短邊一半;相鄰兩角相加超過邊長時等比縮,css-backgrounds-3 §5.5 corner-overlap)。 */
function clampHole(width: number, height: number, hole: MaskHole): MaskHole | null {
  const x1 = Math.max(0, hole.x1), y1 = Math.max(0, hole.y1)
  const x2 = Math.min(width, hole.x2), y2 = Math.min(height, hole.y2)
  if (!(x2 > x1 && y2 > y1)) return null
  const w = x2 - x1, h = y2 - y1
  let radii = hole.radii.map((r) => Math.max(0, Math.min(r, w / 2, h / 2))) as [number, number, number, number]
  const f = Math.min(1, w / ((radii[0] + radii[1]) || 1), w / ((radii[2] + radii[3]) || 1), h / ((radii[0] + radii[3]) || 1), h / ((radii[1] + radii[2]) || 1))
  if (f < 1) radii = radii.map((r) => r * f) as [number, number, number, number]
  return { x1, y1, x2, y2, radii }
}

/**
 * 洞自己的一圈,從上緣的起點出發、順時針繞回起點(直角就是 H/V 四段,圓角在轉角插弧線)。回傳起點與路徑片段。
 * **走到原地的邊不寫**(2026-12-08,BL-215):圓角吃掉整條邊時(整圓、膠囊),那條邊的 H / V 是零長度線段 —— 0.1.0-beta.160 / 161 照寫,
 * owner 讀回的舞台那段就是「`H 1356 H 1356 A … V 864 V 864 A …`」,入口鈕在 owner 的 Chrome 156 上是暗的;owner 在 156 上看過畫對的形狀
 * (下游測試頁 ② ⑤ ⑥)都沒有零長度線段。拿掉後形狀與填色不變(`scripts/test-overlay-mask-geometry.mjs` 與 160 的輸出逐點比對);
 * 156 上是否因此畫對,待 owner 看探針(AppShell 展示 test-only「遮罩挖洞畫法對照探針」B 格)讀回。縫(`V sy` `H sx` 進、`H 0` 出)不在這裡,照舊。
 */
function holeRing(h: MaskHole): { sx: number; sy: number; d: string } {
  const [tl, tr, br, bl] = h.radii
  let x = n(h.x1 + tl), y = n(h.y1), d = ''
  const toX = (v: number) => { if (n(v) !== x) { x = n(v); d += `H${x}` } }
  const toY = (v: number) => { if (n(v) !== y) { y = n(v); d += `V${y}` } }
  const arc = (r: number, ax: number, ay: number) => { if (r > 0) { x = n(ax); y = n(ay); d += `A${n(r)} ${n(r)} 0 0 1 ${x} ${y}` } }
  toX(h.x2 - tr); arc(tr, h.x2, h.y1 + tr)
  toY(h.y2 - br); arc(br, h.x2 - br, h.y2)
  toX(h.x1 + bl); arc(bl, h.x1, h.y2 - bl)
  toY(h.y1 + tl); arc(tl, h.x1 + tl, h.y1)
  return { sx: h.x1 + tl, sy: h.y1, d }
}

/**
 * 挖洞的 clip-path:**一筆畫**(單一子路徑)。外框順時針畫到左下角,接著沿左緣往上,到每個洞的高度時沿一條**水平的零寬縫**進到洞的起點、
 * 繞洞一圈、沿同一條縫回到左緣,最後閉合回左上角。縫是同一條水平線段來回各走一次:掃描線填色不計水平邊,縫不留任何像素;
 * 填色規則 evenodd,洞的方向不影響結果(與 2026-12-03 前「每個洞各一段」的畫面相同)。
 * - 洞依起點高度由下往上排(沿左緣只往上走,外框左緣不重畫);同高的洞順序不影響。
 * - 洞夾進外框;夾完沒有面積的略過。
 * @returns 沒有洞(或外框沒有面積)→ `'none'`;某個直角洞蓋住整個外框(沒有任何遮罩像素)→ `null`(呼叫端不畫這一段);其餘 → `path(evenodd, '…')`。
 */
export function keyholeClipPath(width: number, height: number, holes: readonly MaskHole[]): string | null {
  if (!(width > 0 && height > 0)) return 'none'
  const clamped = holes.map((h) => clampHole(width, height, h)).filter((h): h is MaskHole => !!h)
  if (clamped.length === 0) return 'none'
  if (clamped.some((h) => h.x1 <= 0 && h.y1 <= 0 && h.x2 >= width && h.y2 >= height && h.radii.every((r) => r === 0))) return null
  const rings = clamped.map(holeRing).sort((a, b) => b.sy - a.sy)
  const W = n(width), H = n(height)
  let d = `M0 0H${W}V${H}H0`
  for (const ring of rings) d += `V${n(ring.sy)}H${n(ring.sx)}${ring.d}H0`
  return `path(evenodd, '${d}Z')`
}

/**
 * 宿主那段讓出舞台:宿主盒子(0, 0, width, height)扣掉舞台盒子之後的範圍,拆成最多四條矩形 ——
 * 上(全寬)、下(全寬)、左(舞台那幾列)、右(舞台那幾列)。舞台不在宿主裡(或沒有舞台)→ 整個宿主一條。
 * 常見情形(平台 App Bar 在 AppShell 左側、舞台貼齊宿主上下右緣)只有左邊一條。
 */
export function yieldStrips(width: number, height: number, stage: MaskRect | null): MaskRect[] {
  if (!(width > 0 && height > 0)) return []
  const x1 = stage ? Math.max(0, stage.x1) : 0, y1 = stage ? Math.max(0, stage.y1) : 0
  const x2 = stage ? Math.min(width, stage.x2) : 0, y2 = stage ? Math.min(height, stage.y2) : 0
  if (!stage || !(x2 > x1 && y2 > y1)) return [{ x1: 0, y1: 0, x2: width, y2: height }]
  const strips: MaskRect[] = [
    { x1: 0, y1: 0, x2: width, y2: y1 },
    { x1: 0, y1: y2, x2: width, y2: height },
    { x1: 0, y1, x2: x1, y2 },
    { x1: x2, y1, x2: width, y2 },
  ]
  return strips.filter((s) => s.x2 > s.x1 && s.y2 > s.y1)
}
