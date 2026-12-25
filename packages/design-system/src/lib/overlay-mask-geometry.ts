/**
 * @internal 並存遮罩的幾何(純函式;2026-12-03 起,2026-12-09 改畫法,BL-215)—— `CoexistenceMask` 兩段(舞台那段、宿主那段)的形狀只從這裡算。
 *
 * ── 為什麼有這一支 ────────────────────────────────────────────────────
 * 下游 owner 的 Chrome 156(Mac 與 Windows)把並存遮罩的 `clip-path` 畫錯,DS CI 的 Chromium 147 與 DS 這台的 Chrome 158 都畫對 ——
 * 無頭像素閘在結構上量不到這一類,修法只能照 owner 實機讀回定。兩次讀回(逐格結果記在待辦總帳 `governance/backlog/items.json` BL-215 的 evidence):
 *   1. 2026-12-03 下游測試頁七格:宿主那段「外框 + 共用三邊的矩形洞、兩段都只有直線」的 path 畫錯 → 宿主那段改成**盒子幾何**(`yieldStrips`,
 *      舞台盒子以外最多四條矩形),挖洞改一筆畫的 path(當時 owner 看 ⑤ ⑥ 格是亮的)。
 *   2. 2026-12-09 DS 探針九格(AppShell 展示 test-only「遮罩挖洞畫法對照探針」,定修法後已拿掉;A–E 原文留在 scripts/tests/test-overlay-mask-geometry.mjs 判定表;格子照 Tasks 詳情讀回的原尺寸、並存定位框 `z-40` + `translateZ(0)`),
 *      user 原話逐字「a,b,c,d,e,x都是暗的」:A 一筆畫(160 起的輸出)、B 去掉零長度線段、C 159 兩段、D 兩段無零長度線段、E polygon 一筆畫 ——
 *      **每一種 clip-path 挖洞都畫錯**;F(`mask-image` 放射漸層挖洞)、G(入口鈕疊在遮罩上)與對照組 Y 亮,X(沒有洞)暗 = 儀器有效。
 *   所以挖洞**不再用 clip-path**,改用 F 的做法 —— `mask-image`(`maskShape`):
 *   - 圓洞(入口鈕回家時)= 一層放射漸層,洞裡透明、洞外不透明(= F 格逐字同形:邊緣 1px 過渡);
 *   - 其他洞(圓角矩形、膠囊、直角)= 「整張不透明」減去「洞的聯集」:洞拆成互相重疊的矩形(中央十字、四條邊帶)加每個圓角一個實心圓,
 *     重疊而不是相接 —— 相接的拼法在非整數 DPR(1.25 / 1.5)接縫會漏一條亮線(2026-12-09 DS 本機實測),重疊的在 DPR 1 / 1.25 / 1.5 / 2、
 *     小數座標下與原 clip-path 的差別只在洞的邊緣反鋸齒。
 *   命中區不跟著 mask 走(CSS mask 不裁命中區,Chromium 147 實測:圓心點下去仍是遮罩):遮罩本身改 `pointer-events: none`,
 *   命中由遮罩裡一張不畫任何像素的 `<svg>` 接(`hitPath`:外框與所有洞連成一筆畫的 evenodd path,= 2026-12-03 起 clip-path 的形狀)——
 *   點在洞外落在遮罩上(AI agent 浮層遮罩接住指標、點了關面板),點在洞裡穿過遮罩到常駐節點,與改之前一樣。
 *   宿主那段讓出照舊用盒子幾何(讀回 1 的修法,與挖洞無關)。
 * 守門:`scripts/lib/clip-path-shape.mjs` `maskUsesClipPath`(遮罩不得用 clip-path 挖洞)由 `scripts/tests/test-overlay-mask-geometry.mjs`(本檔輸出 × 判定表、
 * 畫法對真實形狀逐點)與 `scripts/gates/browser/dialog-coexistence-invariant.mjs` AS8(頁面上每一個遮罩元素的 computed clip-path 與 mask-image)共用。
 * 這是依 owner 證據推出的代理性質(M37):真正要保證的是「在 owner 那台畫對」。圓洞的畫法 = F 格,owner 實機看過是亮的;
 * 非圓的洞(入口鈕貼邊的半膠囊、模擬瀏覽器工具列的上圓角)用的多層 mask 合成 owner 沒有實機看過 —— 驗收 = owner 在正式站肉眼看入口鈕不再變暗(BL-215)。
 * 已知限制:標準 `mask-image` / `mask-composite` 要 Chrome 120 / Safari 15.4 / Firefox 53 以上;更舊的瀏覽器遮罩整張蓋上(洞不見,命中區照舊對)。DS 沒有宣告支援的瀏覽器範圍。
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

/** 遮罩元素的 `mask-*` 樣式(值都是逗號分隔的多層清單,第一層在最上面)。 */
export interface MaskPaint {
  maskImage: string
  maskPosition: string
  maskSize: string
  maskRepeat: string
  maskComposite: string
}

/**
 * 一段遮罩的形狀:
 * - `plain`:沒有洞,整塊照畫、照接指標;
 * - `covered`:某個直角洞蓋住整個盒子,一個遮罩像素都沒有(呼叫端不畫、不接指標);
 * - `holes`:`paint` 畫出挖了洞的遮罩,`hitPath` 是命中區(外框與所有洞的一筆畫,evenodd;座標同盒子)。
 */
export type MaskShape =
  | { kind: 'plain' }
  | { kind: 'covered' }
  | { kind: 'holes'; hitPath: string; paint: MaskPaint }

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
 * 走到原地的邊不寫(2026-12-08:整圓、膠囊被圓角吃掉的邊是零長度線段)。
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
 * 命中區的 path data(SVG `d`,填色規則 evenodd):**一筆畫**。外框順時針畫到左下角,接著沿左緣往上,到每個洞的高度時沿一條**水平的零寬縫**
 * 進到洞的起點、繞洞一圈、沿同一條縫回到左緣,最後閉合回左上角。縫是同一條水平線段來回各走一次,不佔面積;洞依起點高度由下往上排。
 */
function keyholePathData(width: number, height: number, holes: readonly MaskHole[]): string {
  const rings = holes.map(holeRing).sort((a, b) => b.sy - a.sy)
  let d = `M0 0H${n(width)}V${n(height)}H0`
  for (const ring of rings) d += `V${n(ring.sy)}H${n(ring.sx)}${ring.d}H0`
  return `${d}Z`
}

const isCircle = (h: MaskHole) => {
  const w = h.x2 - h.x1
  return Math.abs(w - (h.y2 - h.y1)) < 0.01 && h.radii.every((r) => Math.abs(r - w / 2) < 0.01)
}

interface Layer { image: string; position: string; size: string; composite: 'add' | 'subtract' | 'intersect' }
const FULL = { position: '0px 0px', size: '100% 100%' } as const
const SOLID = 'linear-gradient(#000 0 0)'

/**
 * 挖了洞的遮罩的 `mask-*` 樣式(遮罩像素 = mask 不透明的地方)。由上而下:
 *   圓洞各一層(放射漸層,洞裡透明;`intersect` = 跟下面的結果取交集)→ 整張不透明一層(`subtract` = 減去下面的)→ 非圓洞的拼塊(`add` = 聯集)。
 * 最底那一層的合成方式一律 `add`(底下沒有東西可合成)。只有一個圓洞時 = 一層放射漸層(BL-215 探針 F 格同形)。
 * 漸層邊緣 1px 過渡(半徑 ±0.5px),與 clip-path 的反鋸齒同寬。
 */
function holePaint(holes: readonly MaskHole[]): MaskPaint {
  const circles: Layer[] = []
  const pieces: Layer[] = []
  const seen = new Set<string>()
  const piece = (image: string, position: string, size: string) => {
    const key = `${image}|${position}|${size}`
    if (!seen.has(key)) { seen.add(key); pieces.push({ image, position, size, composite: 'add' }) }
  }
  const rect = (x1: number, y1: number, x2: number, y2: number) => {
    if (x2 > x1 && y2 > y1) piece(SOLID, `${n(x1)}px ${n(y1)}px`, `${n(x2 - x1)}px ${n(y2 - y1)}px`)
  }
  const disc = (r: number, cx: number, cy: number) => {
    if (r > 0) piece(`radial-gradient(circle at ${n(cx)}px ${n(cy)}px, #000 ${n(Math.max(0, r - 0.5))}px, transparent ${n(r + 0.5)}px)`, FULL.position, FULL.size)
  }
  for (const h of holes) {
    if (isCircle(h)) {
      const r = (h.x2 - h.x1) / 2
      circles.push({ image: `radial-gradient(circle at ${n(h.x1 + r)}px ${n(h.y1 + r)}px, transparent ${n(Math.max(0, r - 0.5))}px, #000 ${n(r + 0.5)}px)`, ...FULL, composite: 'intersect' })
      continue
    }
    const [tl, tr, br, bl] = h.radii
    const mt = Math.max(tl, tr), mb = Math.max(bl, br), ml = Math.max(tl, bl), mr = Math.max(tr, br)
    // 互相重疊的矩形(不相接,接縫才不會在非整數 DPR 漏亮線):中央十字兩條 + 四條貼邊帶(各自避開兩端的圓角)。
    // 十字在面積上被貼邊帶與圓角蓋滿,留著是為了蓋住貼邊帶互相相接的那條線(膠囊:上下兩條剛好在中線相接)
    // —— 拿掉它逐點仍對、接縫會漏(`scripts/tests/test-overlay-mask-geometry.mjs` 接縫檢查)
    rect(h.x1 + ml, h.y1, h.x2 - mr, h.y2)
    rect(h.x1, h.y1 + mt, h.x2, h.y2 - mb)
    rect(h.x1 + tl, h.y1, h.x2 - tr, h.y2 - mb)
    rect(h.x1 + bl, h.y1 + mt, h.x2 - br, h.y2)
    rect(h.x1, h.y1 + tl, h.x2 - mr, h.y2 - bl)
    rect(h.x1 + ml, h.y1 + tr, h.x2, h.y2 - br)
    // 每個圓角一個實心圓(圓心在圓角的圓心;整個圓都在洞裡)
    disc(tl, h.x1 + tl, h.y1 + tl)
    disc(tr, h.x2 - tr, h.y1 + tr)
    disc(br, h.x2 - br, h.y2 - br)
    disc(bl, h.x1 + bl, h.y2 - bl)
  }
  const layers: Layer[] = [...circles]
  if (pieces.length > 0) layers.push({ image: SOLID, ...FULL, composite: 'subtract' }, ...pieces)
  layers[layers.length - 1] = { ...layers[layers.length - 1], composite: 'add' }
  return {
    maskImage: layers.map((l) => l.image).join(', '),
    maskPosition: layers.map((l) => l.position).join(', '),
    maskSize: layers.map((l) => l.size).join(', '),
    maskRepeat: layers.map(() => 'no-repeat').join(', '),
    maskComposite: layers.map((l) => l.composite).join(', '),
  }
}

/** 點在不在洞裡(含邊;圓角外的角落不算) */
function holeContains(h: MaskHole, x: number, y: number): boolean {
  const e = 0.01
  if (x < h.x1 - e || x > h.x2 + e || y < h.y1 - e || y > h.y2 + e) return false
  const [tl, tr, br, bl] = h.radii
  const outside = (r: number, cx: number, cy: number, corner: boolean) => corner && Math.hypot(x - cx, y - cy) > r + e
  return !(outside(tl, h.x1 + tl, h.y1 + tl, x < h.x1 + tl && y < h.y1 + tl) || outside(tr, h.x2 - tr, h.y1 + tr, x > h.x2 - tr && y < h.y1 + tr)
    || outside(br, h.x2 - br, h.y2 - br, x > h.x2 - br && y > h.y2 - br) || outside(bl, h.x1 + bl, h.y2 - bl, x < h.x1 + bl && y > h.y2 - bl))
}

/** 每個角的弧上五點(直角 = 角本身)。洞都是凸的,角都在另一個洞裡 → 整塊都在 */
function cornerPoints(h: MaskHole): [number, number][] {
  const [tl, tr, br, bl] = h.radii
  const corners = [[tl, h.x1 + tl, h.y1 + tl, 180], [tr, h.x2 - tr, h.y1 + tr, 270], [br, h.x2 - br, h.y2 - br, 0], [bl, h.x1 + bl, h.y2 - bl, 90]]
  return corners.flatMap(([r, cx, cy, from]) => [0, 22.5, 45, 67.5, 90].map((step): [number, number] => {
    const a = ((from + step) * Math.PI) / 180
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)]
  }))
}

/**
 * 整個落在另一個洞裡的洞拿掉:命中區是 evenodd,洞疊洞會互相抵消,中間那塊又接到指標
 *(AI 入口鈕的標誌畫在按鈕底下、不是按鈕的子元素,標誌的洞在鈕的洞裡 → 點鈕正中央落在遮罩上)。一樣大的留第一個。
 */
function withoutInnerHoles(holes: readonly MaskHole[]): MaskHole[] {
  const inside = (a: MaskHole, b: MaskHole) => cornerPoints(a).every(([x, y]) => holeContains(b, x, y))
  return holes.filter((a, i) => !holes.some((b, j) => i !== j && inside(a, b) && (!inside(b, a) || j < i)))
}

/**
 * 一段遮罩(盒子 0, 0, width, height)替這些洞挖洞後的形狀。洞夾進外框;夾完沒有面積的、整個落在別的洞裡的略過。
 * @returns 沒有洞(或外框沒有面積)→ `plain`;某個直角洞蓋住整個外框 → `covered`;其餘 → `holes`(畫法 + 命中區)。
 */
export function maskShape(width: number, height: number, holes: readonly MaskHole[]): MaskShape {
  if (!(width > 0 && height > 0)) return { kind: 'plain' }
  const clamped = withoutInnerHoles(holes.map((h) => clampHole(width, height, h)).filter((h): h is MaskHole => !!h))
  if (clamped.length === 0) return { kind: 'plain' }
  if (clamped.some((h) => h.x1 <= 0 && h.y1 <= 0 && h.x2 >= width && h.y2 >= height && h.radii.every((r) => r === 0))) return { kind: 'covered' }
  return { kind: 'holes', hitPath: keyholePathData(width, height, clamped), paint: holePaint(clamped) }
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
