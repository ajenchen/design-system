// camlint: checks every take's camera path and time-remap BEFORE anything is rendered.
// It samples the exact functions the film renders with (core/camera.ts), so a finding here is a finding in
// the film. What it catches, and the owner feedback behind each rule:
//   pan / zoom too fast      "捲一下就跳到下面", "建立任務…都超快"          screen-space speed of the content
//   pop                      "縮放閃了一下", "前後突兀地縮放了一下"          velocity changing too much in one frame
//   edge clamp               a camera pushed past the capture edge stops dead at the wall (a pop) or shows the edge
//   playback too fast        "速度有點太快，看不懂要幹嘛"                     source frames per output frame while acting
//   short / long dissolve    in-place jump fades under 0.2 s read as a cut; over 0.35 s two texts overlap too long
//   stop-and-go              "看起來有點卡頓": two moves in the same direction with a 1-12 frame stop between them,
//                            including the product's scroll followed by the camera (they must share one curve)
//   ghosting                 "有殘影不順暢": a scroll cross-fade without `split` overlays two different texts
//   uneven 1x                "思考動畫瘋癲": playback meant to be 1x must step +1 source frame every frame; near-1x
//                            stretches that repeat or skip frames make spinners and shimmers stutter
//   edge                     only a camera that leaves the capture DURING interpolation is reported; a key written
//                            past the edge (e.g. [1140, 0, 2.4]) is clamped before interpolation and means "pinned"
// Run it on the story: node src/core/camlint.ts <takes.json> [--jumps jumps.json]   (or window.__lint() in the engine page)
import { FPS, KB, clampCam, frameCam, planOf, type Cam, type Key } from './camera.ts'

export type Win = { from: number; to?: number }
export type ScrollFxLite = { at: number; dur: number; dy: number; split?: number; chrome?: unknown }
export type LintShot = { name: string; take?: string; dur: number; keys: Key[]; cursor?: Win[]; scrollFx?: ScrollFxLite }
export type Limits = {
  pan: number          // output px/s of the content under a pan (zoom-corrected)
  zoom: number         // |d ln(zoom)/dt| per second
  pop: number          // largest change of screen speed within one frame, px/s
  speedActing: number  // playback speed (source frames per output frame) while the pointer is shown
  speed: number        // playback speed otherwise
  minFade: number      // frames, shortest in-place dissolve (a local change); a large change needs 12, checked on pixels
  maxFade: number      // frames, longest in-place dissolve of an instant UI change (not a scroll)
  still: number        // px/s under which the picture counts as stopped
  maxStop: number      // frames: a stop up to this long between same-direction moves reads as a stutter
  edge: number         // CSS px the camera may be pushed past the capture edge before it counts
}
// Calibrated on the first owner-approved film (see references/edit.md, "校準"): its worst values sit
// just under these. Raise a limit only with a reason written next to the shot.
export const LIMITS: Limits = { pan: 2200, zoom: 1.5, pop: 280, speedActing: 1.4, speed: 3, minFade: 9, maxFade: 21, still: 60, maxStop: 12, edge: 1 }

export type Finding = { level: 'error' | 'warn'; shot: string; t0: number; t1: number; rule: string; value: number; limit: number }
export type Stats = { shot: string; pan: number; zoom: number; pop: number; speedActing: number; speed: number }

const HALF_DIAG = Math.hypot(1920, 1080) / 2 // a zoom moves the frame edge this far per unit of ln(zoom)

function winAmt(w: Win, t: number) {
  return t >= w.from && (w.to === undefined || t <= w.to)
}

export function lintShot(s: LintShot, lim: Limits = LIMITS): { findings: Finding[]; stats: Stats } {
  const plan = planOf(s)
  const n = Math.round(s.dur * FPS)
  const raw: Cam[] = [], eff: Cam[] = [], src: number[] = [], jumping: boolean[] = [], scrollOff: number[] = []
  for (let f = 0; f <= n; f++) {
    const t = f / FPS
    const c = plan.cam(t)
    raw.push(c)
    eff.push(clampCam(c))
    const st = plan.src(t)
    src.push(st.src)
    jumping.push(st.under !== undefined)
    // where the scrolled content sits relative to its final place (CSS px; 0 when no scroll is running)
    let off = st.scroll && st.under !== undefined ? st.scroll.dy * (1 - st.move) : 0
    const fx = s.scrollFx
    if (fx && t >= fx.at && t < fx.at + fx.dur) { const u = (t - fx.at) / fx.dur; off = fx.dy * (1 - u * u * (3 - 2 * u)) }
    scrollOff.push(off)
  }
  const found: Finding[] = []
  const flag = (level: Finding['level'], rule: string, f0: number, f1: number, value: number, limit: number) => {
    const last = [...found].reverse().find((x) => x.rule === rule && x.shot === s.name)
    if (last && f0 / FPS - last.t1 <= 2 / FPS) {
      last.t1 = f1 / FPS
      last.value = Math.max(last.value, value)
      if (level === 'error') last.level = 'error' // a stretch is as bad as its worst frame
    } else found.push({ level, shot: s.name, t0: f0 / FPS, t1: f1 / FPS, rule, value, limit })
  }
  const stats: Stats = { shot: s.name, pan: 0, zoom: 0, pop: 0, speedActing: 0, speed: 0 }
  let prevV = 0
  for (let f = 0; f < n; f++) {
    const a = eff[f], b = eff[f + 1]
    const k = KB * Math.sqrt(a[2] * b[2])
    const pan = Math.hypot(b[0] - a[0], b[1] - a[1]) * k * FPS
    const zoom = Math.abs(Math.log(b[2] / a[2])) * FPS
    const v = pan + zoom * HALF_DIAG // how fast the picture appears to move at the frame edge
    const pop = f > 0 ? Math.abs(v - prevV) : 0
    prevV = v
    stats.pan = Math.max(stats.pan, pan)
    stats.zoom = Math.max(stats.zoom, zoom)
    stats.pop = Math.max(stats.pop, pop)
    if (pan > lim.pan) flag('error', 'pan too fast', f, f + 1, Math.round(pan), lim.pan)
    if (zoom > lim.zoom) flag('error', 'zoom too fast', f, f + 1, +zoom.toFixed(2), lim.zoom)
    if (pop > lim.pop) flag('error', 'pop (speed changes within one frame)', f, f + 1, Math.round(pop), lim.pop)
    const push = Math.max(Math.abs(raw[f][0] - eff[f][0]), Math.abs(raw[f][1] - eff[f][1]))
    // judged unacceptable once seen (pbf-v8: a 25 px push at zoom 1.2 -> 1.0 read as a jolt): error above 2 px, warn below
    if (push > lim.edge) flag(push > 2 ? 'error' : 'warn', 'camera leaves the capture mid-move and is clamped (stops dead at the edge)', f, f + 1, Math.round(push), lim.edge)
  }
  // stop-and-go: the camera's own motion, and the motion of scrolled content (camera + scroll) while a scroll runs
  const camV: [number, number, number][] = [], regionV: number[] = []
  for (let f = 0; f < n; f++) {
    const a = eff[f], b = eff[f + 1]
    const k = KB * Math.sqrt(a[2] * b[2])
    const vx = -(b[0] - a[0]) * k * FPS, vy = -(b[1] - a[1]) * k * FPS, vz = Math.log(b[2] / a[2]) * FPS * HALF_DIAG
    camV.push([vx, vy, vz])
    regionV.push(vy + (scrollOff[f + 1] - scrollOff[f]) * k * FPS)
  }
  const stops = (vec: number[][], label: string) => {
    const speed = vec.map((v) => Math.hypot(...v))
    const runs: [number, number][] = []
    let start = -1
    speed.forEach((sp, f) => {
      if (sp > lim.still && start < 0) start = f
      if (sp <= lim.still && start >= 0) { runs.push([start, f - 1]); start = -1 }
    })
    if (start >= 0) runs.push([start, speed.length - 1])
    const mean = (a: number, z: number) => {
      const m = [0, 0, 0]
      for (let f = a; f <= z; f++) vec[f].forEach((x, i) => { m[i] += x })
      return m
    }
    for (let i = 1; i < runs.length; i++) {
      const gap = runs[i][0] - runs[i - 1][1] - 1
      if (gap < 1 || gap > lim.maxStop) continue
      const p = mean(Math.max(runs[i - 1][0], runs[i - 1][1] - 5), runs[i - 1][1])
      const q = mean(runs[i][0], Math.min(runs[i][1], runs[i][0] + 5))
      const cos = (p[0] * q[0] + p[1] * q[1] + p[2] * q[2]) / (Math.hypot(...p) * Math.hypot(...q) || 1)
      if (cos > 0.7) found.push({ level: 'error', shot: s.name, t0: (runs[i - 1][1] + 1) / FPS, t1: runs[i][0] / FPS, rule: `stop-and-go (${label}): ${gap} still frame(s) between two moves in the same direction`, value: gap, limit: 0 })
    }
  }
  stops(camV, 'camera')
  if (scrollOff.some((x) => x !== 0)) stops(regionV.map((v) => [0, v, 0]), 'scrolled content: product scroll + camera')

  // a scrollFx draws the scrolled region from two fixed frames while the take underneath keeps playing; if that
  // playback is slow, anything animating outside the region (a spinning logo in the panel header) goes slow-motion
  // unless `chrome` plays that strip at 1x (pbf-v9: 0.18x for 1.3 s)
  const fx = s.scrollFx
  if (fx && !fx.chrome) {
    const a = Math.round(fx.at * FPS), b = Math.min(n, Math.round((fx.at + fx.dur) * FPS))
    const sp = b > a ? (src[b] - src[a]) / (b - a) : 1
    if (sp < 0.9) found.push({ level: 'warn', shot: s.name, t0: fx.at, t1: fx.at + fx.dur, rule: `scrollFx: the take underneath plays at ${sp.toFixed(2)}x; anything still animating outside the region (spinner, shimmer) goes slow-motion — set chrome to keep that strip at 1x`, value: +sp.toFixed(2), limit: 0.9 })
  }

  // uneven 1x: where playback averages ~1x, every step must be exactly +1 (a repeated or skipped source frame shows
  // as a hitch in anything that animates by itself: spinners, shimmering labels, typing carets)
  for (let f = 6; f + 7 <= n; f++) {
    if (jumping.slice(f - 6, f + 8).some(Boolean)) continue
    const avg = (src[f + 7] - src[f - 6]) / 13   // ~1x by intent: 0.95-1.05 (typing at 0.9x is not this case)
    const step = src[f + 1] - src[f]
    if (avg >= 0.95 && avg <= 1.05 && step !== 1) found.push({ level: 'warn', shot: s.name, t0: f / FPS, t1: (f + 1) / FPS, rule: 'uneven 1x playback (a source frame repeats or is skipped): keep near-1x stretches linear with an extra key before the slow-down', value: step, limit: 1 })
  }
  const merged: Finding[] = []
  for (const x of found) {
    const last = merged[merged.length - 1]
    if (last && last.rule === x.rule && last.shot === x.shot && x.t0 - last.t1 <= 0.05) { last.t1 = x.t1; continue }
    merged.push(x)
  }
  found.length = 0
  found.push(...merged)

  // playback speed over a 6-frame window, ignoring the frames of an in-place jump
  for (let f = 0; f + 6 <= n; f++) {
    if (jumping.slice(f, f + 7).some(Boolean) || s.keys.some((k) => k.jump && Math.abs(k.t * FPS - f - 3) <= 4)) continue
    const sp = (src[f + 6] - src[f]) / 6
    const t = (f + 3) / FPS
    const acting = (s.cursor ?? []).some((w) => winAmt(w, t))
    const limit = acting ? lim.speedActing : lim.speed
    if (acting) stats.speedActing = Math.max(stats.speedActing, sp)
    else stats.speed = Math.max(stats.speed, sp)
    if (sp > limit) flag(acting ? 'error' : 'warn', acting ? 'playback too fast while acting' : 'playback fast', f, f + 6, +sp.toFixed(2), limit)
  }
  for (const k of s.keys) {
    if (!k.jump) continue
    const span = { shot: s.name, t0: k.t, t1: k.t + k.jump.fade / FPS }
    if (!k.jump.scroll && k.jump.fade < lim.minFade) found.push({ level: 'warn', ...span, rule: 'in-place dissolve shorter than 0.15 s (reads as a cut)', value: k.jump.fade, limit: lim.minFade })
    if (!k.jump.scroll && k.jump.fade > lim.maxFade) found.push({ level: 'warn', ...span, rule: 'in-place dissolve longer than 0.35 s: two different screens overlap long enough to read as a ghost', value: k.jump.fade, limit: lim.maxFade })
    if (k.jump.scroll) {
      if (k.jump.scroll.split === undefined) found.push({ level: 'warn', ...span, rule: 'scroll without split cross-fades the old and new content while they move: ghosting (殘影) unless both are nearly the same; set split', value: k.jump.scroll.dy, limit: 0 })
      const z = plan.cam(k.t)[2]
      const pxs = Math.abs(k.jump.scroll.dy) * KB * z / (k.jump.fade / FPS)
      if (pxs > lim.pan) found.push({ level: 'error', shot: s.name, t0: k.t, t1: k.t + k.jump.fade / FPS, rule: 'scroll cross-fade moves the content too fast', value: Math.round(pxs), limit: lim.pan })
    }
  }
  return { findings: found, stats }
}

// Every in-place dissolve with the part of the capture in frame when it starts (CSS px), for the pixel check:
// `filmcheck.py jumps` measures how much of that crop changes between the two source frames and holds a local
// change to 9-12 frames and a large one to 12-21 (quality-bar, pbf-v11).
export type JumpInfo = { shot: string; take?: string; t: number; from: number; to: number; fade: number; crop: [number, number, number, number] }
export function jumpList(shots: LintShot[]): JumpInfo[] {
  const out: JumpInfo[] = []
  for (const s of shots) {
    const plan = planOf(s)
    for (const k of s.keys) {
      if (!k.jump || k.jump.scroll) continue
      const { cx, cy, halfW, halfH } = frameCam(plan.cam(k.t))
      out.push({ shot: s.name, take: s.take, t: k.t, from: k.src, to: k.jump.to, fade: k.jump.fade, crop: [cx - halfW, cy - halfH, 2 * halfW, 2 * halfH] })
    }
  }
  return out
}

export function lintAll(shots: LintShot[], lim: Limits = LIMITS) {
  const out = shots.map((s) => lintShot(s, lim))
  return { findings: out.flatMap((o) => o.findings), stats: out.map((o) => o.stats) }
}

export function report(r: ReturnType<typeof lintAll>) {
  const lines = ['shot        pan px/s  zoom /s  pop px/s  speed(acting)  speed']
  for (const s of r.stats) lines.push(`${s.shot.padEnd(10)}  ${String(Math.round(s.pan)).padStart(8)}  ${s.zoom.toFixed(2).padStart(7)}  ${String(Math.round(s.pop)).padStart(8)}  ${s.speedActing.toFixed(2).padStart(13)}  ${s.speed.toFixed(2).padStart(5)}`)
  for (const f of r.findings) lines.push(`${f.level.toUpperCase().padEnd(5)} ${f.shot} ${f.t0.toFixed(2)}-${f.t1.toFixed(2)}s  ${f.rule}: ${f.value} (limit ${f.limit})`)
  const e = r.findings.filter((f) => f.level === 'error').length
  lines.push(`${e ? 'FAIL' : 'PASS'}: ${e} errors, ${r.findings.length - e} warnings`)
  return lines.join('\n')
}

// CLI: node src/core/camlint.ts takes.json   (takes.json = LintShot[]; the engine page also exposes window.__lint())
const argv = (globalThis as { process?: { argv: string[]; exitCode?: number } }).process
if (argv && argv.argv[1] && /camlint\.ts$/.test(argv.argv[1]) && argv.argv[2]) {
  const { readFileSync } = await import('node:fs')
  const shots = JSON.parse(readFileSync(argv.argv[2], 'utf8')) as LintShot[]
  const r = lintAll(shots)
  console.log(report(r))
  const j = argv.argv.indexOf('--jumps')
  if (j > 0 && argv.argv[j + 1]) {
    const { writeFileSync } = await import('node:fs')
    writeFileSync(argv.argv[j + 1], JSON.stringify(jumpList(shots), null, 1))
  }
  argv.exitCode = r.findings.some((f) => f.level === 'error') ? 1 : 0
}
