/**
 * 並存遮罩的畫法判定與命中區解析(閘共用的純函式;2026-12-03 起,2026-12-09 改判準,BL-215)
 *
 * ── 判定:`maskUsesClipPath(clip)` / `maskPaintViolations(elements)` —— 遮罩不得用 clip-path 挖洞 ──
 * 下游 owner 的 Chrome 156 在並存定位框(`z-40` + `translateZ(0)`)裡把並存遮罩的每一種 clip-path 挖洞都畫錯:2026-12-09 DS 探針九格讀回,
 * user 原話逐字「a,b,c,d,e,x都是暗的」—— A 一筆畫(160 起的輸出)、B 去掉零長度線段、C 159 兩段、D 兩段無零長度線段、E polygon 一筆畫全暗;
 * F(mask-image 放射漸層挖洞)、G(入口鈕疊在遮罩上)、Y(沒有遮罩)亮,X(沒有洞)暗 = 對照組成立、儀器有效(逐格結果在待辦總帳
 * governance/backlog/items.json BL-215 的 evidence)。所以遮罩一律用 mask-image 挖洞(`packages/design-system/src/lib/overlay-mask-geometry.ts` `maskShape`):
 *   - `maskUsesClipPath(clip)`:computed `clip-path` 不是 none → 判壞(任何形狀都算:path、polygon、inset() 都在探針或測試頁上暗過或沒驗過);
 *   - `maskPaintViolations(elements)`:頁面上每一個遮罩元素(`[data-coexistence-mask]` 與它底下的每一個元素)—— 有 clip-path → 壞;
 *     有命中層(`svg[data-coexistence-mask-hit]`,= 這一段有洞)卻沒有 mask-image → 壞(洞沒畫出來,入口鈕被蓋暗)。
 * 這是依 owner 證據推出的代理性質(M37):真正要保證的是「在 owner 那台畫對」;DS 的無頭 Chromium 147 把 clip-path 也畫對,量不到。
 * 圓洞的畫法 = 探針 F 格(owner 實機亮),非圓的洞(多層 mask 合成)owner 沒有實機看過 —— 驗收 = owner 在正式站肉眼看入口鈕不再變暗。
 * 2026-12-03 ~ 12-08 的判準「不得是兩段以上、全部只有直線的 path」(`straightMultiContour`)被讀回推翻(一筆畫也暗),已退場。
 * 呼叫端:`scripts/tests/test-overlay-mask-geometry.mjs`(判定表 + 產生器的輸出)、`scripts/gates/browser/dialog-coexistence-invariant.mjs` AS8(頁面上每一個遮罩元素)—— 同一支函式。
 *
 * ── 解析:`maskClipGeometry(shape)` ──
 * 量洞的閘(並存對話框 AS 段、UrlRegistryDemo 的 S8 / S10)要知道「外框多大、洞在哪」。洞的形狀住在命中層的 path(`maskShape` 的 `hitPath`,
 * 2026-12-03 起 clip-path 的同一個一筆畫);接受裸的 path data 或 `path(evenodd, '…')`。認兩種寫法:
 *   一筆畫:`M0 0H{W}V{H}H0` + 每個洞 `V{sy}H{sx}{一圈}H0` + `Z`;
 *   多段(2026-12-03 前的格式,對照組會注入):第一段是外框,其餘每段一個洞。
 * 回傳外接框(圓洞算外接方框);認不出格式時 `parsed: false`(呼叫端當儀器失效,不當成「沒有洞」)。
 */

const PATH_RE = /^\s*path\(\s*(?:(evenodd|nonzero)\s*,\s*)?(["'])([\s\S]*)\2\s*\)\s*$/

/** 把 path 資料拆成 [{ cmd, args }];同一個指令後面接多組參數時照 SVG 規則拆開(M 之後的多組 = L)。 */
export function tokenizePathData(d) {
  const tokens = String(d).match(/[MmLlHhVvAaZzCcSsQqTt]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) ?? []
  const arity = { M: 2, L: 2, H: 1, V: 1, A: 7, Z: 0, C: 6, S: 4, Q: 4, T: 2 }
  const out = []
  let i = 0
  while (i < tokens.length) {
    let cmd = tokens[i]
    if (!/^[A-Za-z]$/.test(cmd)) return null
    i++
    const k = arity[cmd.toUpperCase()]
    if (k === 0) { out.push({ cmd, args: [] }); continue }
    let first = true
    do {
      const args = tokens.slice(i, i + k).map(Number)
      if (args.length < k || args.some((v) => !Number.isFinite(v))) return null
      out.push({ cmd, args })
      i += k
      if (first && cmd === 'M') cmd = 'L'
      if (first && cmd === 'm') cmd = 'l'
      first = false
    } while (i < tokens.length && !/^[A-Za-z]$/.test(tokens[i]))
  }
  return out
}

/**
 * 形狀:{ kind: 'none' | 'path' | 'inset' | 'polygon' | 'other', fillRule, contours, hasCurve }
 * contours = 子路徑數(M / m 的個數);hasCurve = 有弧線或曲線(A / C / S / Q / T)。
 */
export function clipPathShape(clip) {
  const s = String(clip ?? '').trim()
  if (s === '' || s === 'none') return { kind: 'none', fillRule: null, contours: 0, hasCurve: false }
  const m = PATH_RE.exec(s)
  if (!m) {
    const kind = /^inset\(/.test(s) ? 'inset' : /^polygon\(/.test(s) ? 'polygon' : 'other'
    return { kind, fillRule: null, contours: kind === 'polygon' ? 1 : 0, hasCurve: false }
  }
  const cmds = tokenizePathData(m[3])
  if (!cmds) return { kind: 'path', fillRule: m[1] ?? 'nonzero', contours: NaN, hasCurve: false, unparsed: true }
  const contours = cmds.filter((c) => c.cmd === 'M' || c.cmd === 'm').length
  const hasCurve = cmds.some((c) => /[AaCcSsQqTt]/.test(c.cmd))
  return { kind: 'path', fillRule: m[1] ?? 'nonzero', contours, hasCurve }
}

/** 判定:遮罩元素的 computed clip-path 有沒有用上(不是 none / 空字串)—— 有 = 壞(owner Chrome 156 把每一種 clip-path 挖洞都畫錯)。 */
export const maskUsesClipPath = (clip) => clipPathShape(clip).kind !== 'none'

/**
 * 判定(頁面上一組遮罩元素):每一筆 `{ where, clip, maskImage, hasHitLayer }`(`where` 只拿來點名)。
 * @returns 違規清單 `[{ where, why }]`;空 = 通過。
 */
export function maskPaintViolations(elements) {
  const out = []
  for (const e of elements) {
    if (maskUsesClipPath(e.clip)) out.push({ where: e.where, why: `用了 clip-path:${String(e.clip).slice(0, 120)}` })
    const painted = String(e.maskImage ?? 'none').trim()
    if (e.hasHitLayer && (painted === '' || painted === 'none')) out.push({ where: e.where, why: '有洞(命中層在)卻沒有 mask-image:洞沒畫出來' })
  }
  return out
}

/** 走一串絕對座標指令,回傳經過的點(A 只取終點)。遇到相對座標或曲線(遮罩不產生)回 null。 */
function walk(cmds, start) {
  let x = start.x, y = start.y
  const pts = []
  for (const { cmd, args } of cmds) {
    if (cmd === 'M' || cmd === 'L') { x = args[0]; y = args[1] }
    else if (cmd === 'H') x = args[0]
    else if (cmd === 'V') y = args[0]
    else if (cmd === 'A') { x = args[5]; y = args[6] }
    else if (cmd === 'Z') continue
    else return null
    pts.push({ x, y })
  }
  return pts
}
const bbox = (pts) => pts.length
  ? { l: Math.min(...pts.map((p) => p.x)), t: Math.min(...pts.map((p) => p.y)), r: Math.max(...pts.map((p) => p.x)), b: Math.max(...pts.map((p) => p.y)) }
  : null
const near = (a, b) => Math.abs(a - b) < 0.01

/**
 * 外框與洞的外接框(遮罩自己的座標)。`shape` = 命中層的 path data,或 `path(…)` 寫法的 clip-path(對照組、舊讀回)。
 * @returns { parsed, format: 'none' | 'keyhole' | 'multi', outer, holes: [{ l, t, r, b }] }
 */
export function maskClipGeometry(clip) {
  const s = String(clip ?? '').trim()
  if (s === '' || s === 'none') return { parsed: true, format: 'none', outer: null, holes: [] }
  const m = PATH_RE.exec(s)
  // 命中層的 path data 沒有 `path(…)` 外殼:以 M 開頭的裸資料也認
  const cmds = m ? tokenizePathData(m[3]) : /^[Mm]/.test(s) ? tokenizePathData(s) : null
  if (!cmds || cmds.length === 0 || cmds[0].cmd !== 'M') return { parsed: false, format: null, outer: null, holes: [] }
  const starts = cmds.map((c, i) => (c.cmd === 'M' ? i : -1)).filter((i) => i >= 0)
  if (starts.length >= 2) {
    // 多段:第一段外框、其餘每段一個洞
    const subs = starts.map((st, k) => cmds.slice(st, starts[k + 1] ?? cmds.length))
    const boxes = subs.map((sub) => bbox(walk(sub, { x: 0, y: 0 }) ?? []))
    if (boxes.some((b) => !b)) return { parsed: false, format: 'multi', outer: null, holes: [] }
    return { parsed: true, format: 'multi', outer: boxes[0], holes: boxes.slice(1) }
  }
  // 一筆畫:M0 0 H W V H H 0,接著每個洞 V sy H sx …一圈回到 (sx, sy)… H 0,最後 Z
  const [m0, h1, v1, h2] = cmds
  const ok0 = m0 && near(m0.args[0], 0) && near(m0.args[1], 0) && h1?.cmd === 'H' && v1?.cmd === 'V' && h2?.cmd === 'H' && near(h2.args[0], 0)
  if (!ok0) {
    // 沒有洞的單段(例:只有外框)也算認得 —— 外框 = 外接框、沒有洞
    const pts = walk(cmds, { x: 0, y: 0 })
    if (!pts) return { parsed: false, format: null, outer: null, holes: [] }
    return { parsed: true, format: 'single', outer: bbox(pts), holes: [] }
  }
  const W = h1.args[0], H = v1.args[0]
  const holes = []
  let i = 4
  while (i < cmds.length && cmds[i].cmd !== 'Z') {
    const vy = cmds[i], hx = cmds[i + 1]
    if (vy?.cmd !== 'V' || hx?.cmd !== 'H') return { parsed: false, format: 'keyhole', outer: { l: 0, t: 0, r: W, b: H }, holes }
    const sx = hx.args[0], sy = vy.args[0]
    let x = sx, y = sy, j = i + 2
    const pts = [{ x, y }]
    // 一圈:走到回到起點、而且下一個指令是回到左緣的 H 0
    for (; j < cmds.length; j++) {
      const back = near(x, sx) && near(y, sy) && pts.length > 1
      if (back && cmds[j].cmd === 'H' && near(cmds[j].args[0], 0)) break
      const p = walk([cmds[j]], { x, y })
      if (!p || p.length === 0) return { parsed: false, format: 'keyhole', outer: { l: 0, t: 0, r: W, b: H }, holes }
      ;({ x, y } = p[0])
      pts.push({ x, y })
    }
    if (j >= cmds.length) return { parsed: false, format: 'keyhole', outer: { l: 0, t: 0, r: W, b: H }, holes }
    holes.push(bbox(pts))
    i = j + 1
  }
  return { parsed: true, format: 'keyhole', outer: { l: 0, t: 0, r: W, b: H }, holes }
}
