// Camera, framing and take-time maths: pure functions of time, shared by the film and by camlint.
// Moved verbatim out of Film.tsx so the same code both renders and is checked.
import { clamp, ease, lerp } from '../lib/anim.ts'

// The output size, frame rate and capture viewport come from the story (core/story.ts `output`, `capture`): Film.tsx
// calls setOutput() once, before anything is laid out. The defaults are the 1080p / 60 fps / 1440×810 the example
// story declares. These are live bindings: every module reads the current value.
export let FPS = 60
export let W = 1920
export let H = 1080
export let VIEW = { w: 1440, h: 810 } // capture viewport in CSS px (takes are captured at 3x)
// output px per capture CSS px at zoom 1: the capture viewport covers the frame. For a 16:9 frame over a 16:9 capture
// both ratios are the same number (1920 / 1440 = 1080 / 810), so this is the old W / VIEW.w exactly; for 9:16 the
// height decides, and zoom 1 shows a full-height column of the product
export let KB = W / VIEW.w
export function setOutput(output: { w: number; h: number; fps: number }, capture: { w: number; h: number }) {
  W = output.w
  H = output.h
  FPS = output.fps
  VIEW = { w: capture.w, h: capture.h }
  KB = Math.max(W / VIEW.w, H / VIEW.h)
}

export type Cam = [number, number, number] // centre x, centre y (CSS px of the capture), zoom
export type Rect = [number, number, number, number]
// split: rows above it are common to both frames (taken from the old one and only moved); below it the old content
// leaves before the new one arrives, so two different texts never overlap (no ghosting)
export type Scroll = { region: Rect; dy: number; split?: number }
// a key may carry only `src` (retimes playback) — the camera path is interpolated through the keys that have `cam`
export type Key = { t: number; src: number; cam?: Cam; jump?: { to: number; fade: number; scroll?: Scroll } }
// Where something animates by itself in a take, from capture.cjs (meta.json `live`): source frames a..b, the element's
// rect (CSS px), and for a caret t0 = the virtual ms of its last restart (meta.json `t` holds the virtual ms of every
// source frame). camlint's live-animation rules read it.
export type LiveSpan = { k: 'loop' | 'caret'; a: number; b: number; r: Rect; t0?: number }

/* ───────────────────────── interpolation ───────────────────────── */

// monotone cubic (Fritsch–Carlson): C1, no overshoot, flat at holds and at both ends
export function monotone(xs: number[], ys: number[]) {
  const n = xs.length
  if (n === 1) return () => ys[0]
  const d: number[] = []
  const m = new Array(n).fill(0)
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]))
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b
    if (s > 9) { const k = 3 / Math.sqrt(s); m[i] = k * a * d[i]; m[i + 1] = k * b * d[i] }
  }
  return (x: number) => {
    if (x <= xs[0]) return ys[0]
    if (x >= xs[n - 1]) return ys[n - 1]
    let i = 0
    while (x > xs[i + 1]) i++
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1]
  }
}

export function clampCam(c: Cam): Cam {
  const k = KB * c[2]
  const hw = W / k / 2, hh = H / k / 2
  return [clamp(c[0], hw, VIEW.w - hw), clamp(c[1], hh, VIEW.h - hh), c[2]]
}
export function frameCam(cam: Cam, free = false) {
  const c = free ? cam : clampCam(cam)
  const k = KB * c[2]
  return { cx: c[0], cy: c[1], k, halfW: W / k / 2, halfH: H / k / 2, left: W / 2 - c[0] * k, top: H / 2 - c[1] * k }
}
// camera that shows CSS rect r exactly in screen rect q (aspect follows r)
export function camFor(r: Rect, q: Rect): Cam {
  const k = q[2] / r[2]
  return [r[0] + r[2] / 2 - (q[0] + q[2] / 2 - W / 2) / k, r[1] + r[3] / 2 - (q[1] + q[3] / 2 - H / 2) / k, k / KB]
}
export function screenOf(r: Rect, cam: Cam, free = false): Rect {
  const { k, left, top } = frameCam(cam, free)
  return [left + r[0] * k, top + r[1] * k, r[2] * k, r[3] * k]
}
// geometric interpolation of a rect (centre linear, size log-linear): reads as a natural zoom
export function lerpRectGeo(a: Rect, b: Rect, p: number): Rect {
  const w = a[2] * Math.pow(b[2] / a[2], p), h = a[3] * Math.pow(b[3] / a[3], p)
  const cx = lerp(a[0] + a[2] / 2, b[0] + b[2] / 2, p), cy = lerp(a[1] + a[3] / 2, b[1] + b[3] / 2, p)
  return [cx - w / 2, cy - h / 2, w, h]
}
export const lerpRect = (a: Rect, b: Rect, p: number): Rect => [lerp(a[0], b[0], p), lerp(a[1], b[1], p), lerp(a[2], b[2], p), lerp(a[3], b[3], p)]
export function intersect(a: Rect, b: Rect): Rect {
  const x0 = Math.max(a[0], b[0]), y0 = Math.max(a[1], b[1]), x1 = Math.min(a[0] + a[2], b[0] + b[2]), y1 = Math.min(a[1] + a[3], b[1] + b[3])
  return [x0, y0, Math.max(0, x1 - x0), Math.max(0, y1 - y0)]
}
export const insetOf = (r: Rect, radius: number) => `inset(${r[1].toFixed(1)}px ${(W - r[0] - r[2]).toFixed(1)}px ${(H - r[1] - r[3]).toFixed(1)}px ${r[0].toFixed(1)}px round ${radius.toFixed(1)}px)`

export type Plan = { cam: (t: number) => Cam; src: (t: number) => { src: number; under?: number; alpha: number; move: number; u: number; scroll?: Scroll } }
const plans = new WeakMap<object, Plan>()
export function planOf(s: { keys: Key[] }): Plan {
  let p = plans.get(s)
  if (p) return p
  const keys = s.keys
  const camKeys = keys.filter((k) => k.cam).map((k) => ({ t: k.t, cam: clampCam(k.cam!) }))
  const ts = camKeys.map((k) => k.t)
  const fx = monotone(ts, camKeys.map((k) => k.cam[0]))
  const fy = monotone(ts, camKeys.map((k) => k.cam[1]))
  const fz = monotone(ts, camKeys.map((k) => Math.log(k.cam[2])))
  // source time: runs split at jumps
  type Run = { t0: number; t1: number; f: (t: number) => number; jumpAt?: number; jumpFrom?: number; fade?: number; scroll?: Scroll }
  const runs: Run[] = []
  let rt: number[] = [], rs: number[] = []
  let pending: { from: number; fade: number; scroll?: Scroll } | undefined
  keys.forEach((k, i) => {
    rt.push(k.t); rs.push(k.src)
    if (k.jump || i === keys.length - 1) {
      const run: Run = { t0: rt[0], t1: k.t, f: monotone(rt, rs) }
      if (pending) { run.jumpAt = rt[0]; run.jumpFrom = pending.from; run.fade = pending.fade; run.scroll = pending.scroll }
      runs.push(run)
      if (k.jump) { pending = { from: k.src, fade: k.jump.fade, scroll: k.jump.scroll }; rt = [k.t]; rs = [k.jump.to] }
    }
  })
  p = {
    cam: (t) => [fx(t), fy(t), Math.exp(fz(t))],
    src: (t) => {
      const run = runs.find((r) => t < r.t1) ?? runs[runs.length - 1]
      const src = Math.round(run.f(t))
      if (run.jumpAt !== undefined && t < run.jumpAt + (run.fade ?? 0) / FPS) {
        const u = clamp((t - run.jumpAt) / ((run.fade ?? 1) / FPS))
        // with a scroll, both layers travel over the whole transition; the content swap happens in its middle 40%
        const alpha = run.scroll ? ease.inOut(clamp((u - 0.3) / 0.4)) : ease.inOut(u)
        // a scroll moves on the same smoothstep a two-key camera move follows, so both add up to one motion
        const move = run.scroll ? u * u * (3 - 2 * u) : ease.inOut(u)
        return { src, under: run.jumpFrom, alpha, move, u, scroll: run.scroll }
      }
      return { src, alpha: 1, move: 1, u: 1 }
    },
  }
  plans.set(s, p)
  return p
}

