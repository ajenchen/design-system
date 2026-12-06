/**
 * 並存遮罩 clip-path 的形狀判定與解析(閘共用的純函式;2026-12-03,BL-215)
 *
 * ── 判定:`straightMultiContour(clip)` ──
 * 下游 owner 的 Chrome 156 畫不對「兩段以上、全部只有直線」的 `clip-path: path()`(外框 + 矩形洞;owner 實機測試頁第 ① ④ 格暗,
 * 逐格結果記在待辦總帳 governance/backlog/items.json BL-215 的 evidence);
 * 一筆畫(⑤ 含弧線、⑥ polygon 全直線)、外框 + 圓形洞(② 有弧線)、inset()、盒子都畫對。
 * 遮罩產生的每一個 clip-path 都不得是這種形狀 —— 這是依 owner 證據推出的代理性質(M37:真正要保證的是「在 156 上畫對」,
 * DS 的無頭 Chromium 147 畫得對,量不到;驗收以 owner 實機讀回為準,BL-215 suggestion (4))。
 * 第 ⑦ 格(洞不碰外框任何一邊的兩段直線)沒有結果(owner 已升版),所以不收窄成「共用邊」,照最寬的寫法擋。
 * 呼叫端:`scripts/test-overlay-mask-geometry.mjs`(判定表 + 產生器 `lib/overlay-mask-geometry.ts` 的輸出)、
 * `scripts/dialog-coexistence-invariant.mjs` AS8(頁面上每一個遮罩元素的 computed clip-path)—— 同一支函式。
 *
 * ── 解析:`maskClipGeometry(clip)` ──
 * 量洞的閘(並存對話框 AS 段、網址註冊表 S8 / S10)要知道「外框多大、洞在哪」。認兩種寫法:
 *   一筆畫(`overlay-mask-geometry.ts` `keyholeClipPath` 的格式):`M0 0H{W}V{H}H0` + 每個洞 `V{sy}H{sx}{一圈}H0` + `Z`;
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
 * 形狀:{ kind: 'none' | 'path' | 'inset' | 'polygon' | 'other', fillRule, contours, hasCurve, straightMultiContour }
 * contours = 子路徑數(M / m 的個數);hasCurve = 有弧線或曲線(A / C / S / Q / T)。
 */
export function clipPathShape(clip) {
  const s = String(clip ?? '').trim()
  if (s === '' || s === 'none') return { kind: 'none', fillRule: null, contours: 0, hasCurve: false, straightMultiContour: false }
  const m = PATH_RE.exec(s)
  if (!m) {
    const kind = /^inset\(/.test(s) ? 'inset' : /^polygon\(/.test(s) ? 'polygon' : 'other'
    return { kind, fillRule: null, contours: kind === 'polygon' ? 1 : 0, hasCurve: false, straightMultiContour: false }
  }
  const cmds = tokenizePathData(m[3])
  if (!cmds) return { kind: 'path', fillRule: m[1] ?? 'nonzero', contours: NaN, hasCurve: false, straightMultiContour: false, unparsed: true }
  const contours = cmds.filter((c) => c.cmd === 'M' || c.cmd === 'm').length
  const hasCurve = cmds.some((c) => /[AaCcSsQqTt]/.test(c.cmd))
  return { kind: 'path', fillRule: m[1] ?? 'nonzero', contours, hasCurve, straightMultiContour: contours >= 2 && !hasCurve }
}

/** 判定:這個 clip-path 是不是「兩段以上、全部只有直線」的 path(owner Chrome 156 畫不對的那一種)。 */
export const straightMultiContour = (clip) => clipPathShape(clip).straightMultiContour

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
 * 外框與洞的外接框(遮罩自己的座標)。
 * @returns { parsed, format: 'none' | 'keyhole' | 'multi', outer, holes: [{ l, t, r, b }] }
 */
export function maskClipGeometry(clip) {
  const s = String(clip ?? '').trim()
  if (s === '' || s === 'none') return { parsed: true, format: 'none', outer: null, holes: [] }
  const m = PATH_RE.exec(s)
  const cmds = m ? tokenizePathData(m[3]) : null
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
