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

/** 夾進外框,每個圓角最多是寬、高的一半(所以相鄰兩角相加不會大於那一邊,css-backgrounds-3 §5.5 corner-overlap 的等比縮用不到)。 */
function clampHole(width: number, height: number, hole: MaskHole): MaskHole | null {
  const box = clampRect(width, height, hole)
  if (!box) return null
  const max = Math.min(box.x2 - box.x1, box.y2 - box.y1) / 2
  return { ...box, radii: hole.radii.map((r) => Math.max(0, Math.min(r, max))) as [number, number, number, number] }
}
const hasArea = (r: MaskRect) => r.x2 > r.x1 && r.y2 > r.y1
/** 夾進外框的部分;整塊在外面 → null */
function clampRect(width: number, height: number, r: MaskRect): MaskRect | null {
  const box = { x1: Math.max(0, r.x1), y1: Math.max(0, r.y1), x2: Math.min(width, r.x2), y2: Math.min(height, r.y2) }
  return hasArea(box) ? box : null
}

/**
 * 洞自己的一圈:沿左緣直走到洞上緣的高度、橫走到上緣的起點,順時針繞回起點(直角就是 H/V 四段,圓角在轉角插弧線),再沿原縫回到左緣。
 * 走到原地的邊不寫(2026-12-08:整圓、膠囊被圓角吃掉的邊是零長度線段)。
 */
function holeRing({ x1, y1, x2, y2, radii: [tl, tr, br, bl] }: MaskHole): string {
  let at = [n(x1 + tl), n(y1)], d = `V${at[1]}H${at[0]}`
  /** 一條邊(0 = 橫、1 = 直)走到 `to`,再轉一個半徑 `r` 的角落在 (ax, ay) */
  const leg = (axis: 0 | 1, to: number, r: number, ax: number, ay: number) => {
    if (n(to) !== at[axis]) d += 'HV'[axis] + (at[axis] = n(to))
    if (r > 0) d += `A${n(r)} ${n(r)} 0 0 1 ${(at = [n(ax), n(ay)]).join(' ')}`
  }
  leg(0, x2 - tr, tr, x2, y1 + tr)
  leg(1, y2 - br, br, x2 - br, y2)
  leg(0, x1 + bl, bl, x1, y2 - bl)
  leg(1, y1 + tl, tl, x1 + tl, y1)
  return `${d}H0`
}

/**
 * 命中區的 path data(SVG `d`,填色規則 evenodd):**一筆畫**。外框順時針畫到左下角,接著沿左緣往上,到每個洞的高度時沿一條**水平的零寬縫**
 * 進到洞的起點、繞洞一圈、沿同一條縫回到左緣,最後閉合回左上角。縫是同一條水平線段來回各走一次,不佔面積;洞依起點高度由下往上排。
 */
function keyholePathData(width: number, height: number, holes: readonly MaskHole[]): string {
  return `M0 0H${n(width)}V${n(height)}H0${[...holes].sort((a, b) => b.y1 - a.y1).map(holeRing).join('')}Z`
}

/** 好幾塊合成一筆畫(同一個方向 + nonzero = 聯集):重疊的地方只上一次色。沒有一塊有面積 → 空字串 */
export function coverPath(width: number, height: number, boxes: readonly MaskHole[]): string {
  const rings = boxes.flatMap((box) => clampHole(width, height, box) ?? []).map(holeRing).join('')
  return rings && `M0 0${rings}Z`
}

/** 一層 mask:圖、位置、大小、重複、合成(順序 = `MaskPaint` 的五個欄位);沒給位置大小 = 整張 */
type Layer = [image: string, position: string, size: string, repeat: string, composite: string]
const layer = (image: string, composite = 'add', position = '0px 0px', size = '100% 100%'): Layer => [image, position, size, 'no-repeat', composite]
const SOLID = 'linear-gradient(#000 0 0)'

/** 圓洞:`r` 以內 `inner`、以外 `outer`,邊緣 1px 過渡 */
const radial = (r: number, cx: number, cy: number, inner: string, outer: string) =>
  `radial-gradient(circle at ${n(cx)}px ${n(cy)}px, ${inner} ${n(Math.max(0, r - 0.5))}px, ${outer} ${n(r + 0.5)}px)`

/**
 * 挖了洞的遮罩的 `mask-*` 樣式(遮罩像素 = mask 不透明的地方)。由上而下:
 *   圓洞各一層(放射漸層,洞裡透明;`intersect` = 跟下面的結果取交集)→ 整張不透明一層(`subtract` = 減去下面的)→ 非圓洞的拼塊(`add` = 聯集)。
 * 最底那一層的合成方式一律 `add`(底下沒有東西可合成)。只有一個圓洞時 = 一層放射漸層(BL-215 探針 F 格同形)。
 * 漸層邊緣 1px 過渡(半徑 ±0.5px),與 clip-path 的反鋸齒同寬。
 */
function holePaint(holes: readonly MaskHole[]): MaskPaint {
  const layers: Layer[] = []
  const pieces = new Map<string, Layer>() // 一樣的拼塊只留一塊(順序 = 第一次出現)
  const piece = (...of: Parameters<typeof layer>) => pieces.set(of.join(), layer(...of))
  const rect = (x1: number, y1: number, x2: number, y2: number) => {
    if (x2 > x1 && y2 > y1) piece(SOLID, 'add', `${n(x1)}px ${n(y1)}px`, `${n(x2 - x1)}px ${n(y2 - y1)}px`)
  }
  const disc = (r: number, cx: number, cy: number) => {
    if (r > 0) piece(radial(r, cx, cy, '#000', 'transparent'))
  }
  for (const { x1, y1, x2, y2, radii } of holes) {
    const w = x2 - x1, half = w / 2
    if (Math.abs(w - (y2 - y1)) < 0.01 && radii.every((r) => Math.abs(r - half) < 0.01)) {
      layers.push(layer(radial(half, x1 + half, y1 + half, 'transparent', '#000'), 'intersect'))
      continue
    }
    const [tl, tr, br, bl] = radii
    const mt = Math.max(tl, tr), mb = Math.max(bl, br), ml = Math.max(tl, bl), mr = Math.max(tr, br)
    // 互相重疊的矩形(不相接,接縫才不會在非整數 DPR 漏亮線):中央十字兩條 + 四條貼邊帶(各自避開兩端的圓角)。
    // 十字在面積上被貼邊帶與圓角蓋滿,留著是為了蓋住貼邊帶互相相接的那條線(膠囊:上下兩條剛好在中線相接)
    // —— 拿掉它逐點仍對、接縫會漏(`scripts/tests/test-overlay-mask-geometry.mjs` 接縫檢查)
    rect(x1 + ml, y1, x2 - mr, y2)
    rect(x1, y1 + mt, x2, y2 - mb)
    rect(x1 + tl, y1, x2 - tr, y2 - mb)
    rect(x1 + bl, y1 + mt, x2 - br, y2)
    rect(x1, y1 + tl, x2 - mr, y2 - bl)
    rect(x1 + ml, y1 + tr, x2, y2 - br)
    // 每個圓角一個實心圓(圓心在圓角的圓心;整個圓都在洞裡)
    disc(tl, x1 + tl, y1 + tl)
    disc(tr, x2 - tr, y1 + tr)
    disc(br, x2 - br, y2 - br)
    disc(bl, x1 + bl, y2 - bl)
  }
  if (pieces.size) layers.push(layer(SOLID, 'subtract'), ...pieces.values())
  layers[layers.length - 1][4] = 'add'
  const [maskImage, maskPosition, maskSize, maskRepeat, maskComposite] = [0, 1, 2, 3, 4].map((i) => layers.map((l) => l[i]).join(', '))
  return { maskImage, maskPosition, maskSize, maskRepeat, maskComposite }
}

/**
 * 一段遮罩(盒子 0, 0, width, height)替這些洞挖洞後的形狀。洞夾進外框;夾完沒有面積的略過。
 * @returns 沒有洞(或外框沒有面積)→ `plain`;某個直角洞蓋住整個外框 → `covered`;其餘 → `holes`(畫法 + 命中區)。
 */
export function maskShape(width: number, height: number, holes: readonly MaskHole[]): MaskShape {
  const clamped = holes.flatMap((h) => clampHole(width, height, h) ?? []) // 外框沒有面積時每個洞都夾成 null
  if (!clamped.length) return { kind: 'plain' }
  if (clamped.some((h) => h.x1 <= 0 && h.y1 <= 0 && h.x2 >= width && h.y2 >= height && !h.radii.some(Boolean))) return { kind: 'covered' }
  return { kind: 'holes', hitPath: keyholePathData(width, height, clamped), paint: holePaint(clamped) }
}

/**
 * 宿主那段讓出舞台:宿主盒子(0, 0, width, height)扣掉舞台盒子之後的範圍,拆成最多四條矩形 ——
 * 上(全寬)、下(全寬)、左(舞台那幾列)、右(舞台那幾列)。舞台不在宿主裡(或沒有舞台)→ 整個宿主一條。
 * 常見情形(平台 App Bar 在 AppShell 左側、舞台貼齊宿主上下右緣)只有左邊一條。
 */
export function yieldStrips(width: number, height: number, stage?: MaskRect | null): MaskRect[] {
  // 舞台不在宿主裡:當成舞台在最底下、零高,「上」那一條就是整個宿主
  const { x1, y1, x2, y2 } = (stage && clampRect(width, height, stage)) || { x1: 0, y1: height, x2: width, y2: height }
  return [
    { x1: 0, y1: 0, x2: width, y2: y1 },
    { x1: 0, y1: y2, x2: width, y2: height },
    { x1: 0, y1, x2: x1, y2 },
    { x1: x2, y1, x2: width, y2 },
  ].filter(hasArea)
}
