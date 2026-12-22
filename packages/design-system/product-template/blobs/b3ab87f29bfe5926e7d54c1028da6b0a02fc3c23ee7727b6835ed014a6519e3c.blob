// Frame-driven animation helpers. Everything is a pure function of time (seconds),
// so any frame can be rendered independently and deterministically.

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const lerp = (a: number, b: number, p: number) => a + (b - a) * p

/** cubic-bezier(x1,y1,x2,y2) → easing function */
export function bezier(x1: number, y1: number, x2: number, y2: number) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by
  const sx = (t: number) => ((ax * t + bx) * t + cx) * t
  const sy = (t: number) => ((ay * t + by) * t + cy) * t
  const dx = (t: number) => (3 * ax * t + 2 * bx) * t + cx
  return (x: number) => {
    if (x <= 0) return 0
    if (x >= 1) return 1
    let t = x
    for (let i = 0; i < 8; i++) {
      const e = sx(t) - x
      const d = dx(t)
      if (Math.abs(e) < 1e-6) break
      if (Math.abs(d) < 1e-6) break
      t -= e / d
    }
    // bisection fallback
    if (Math.abs(sx(t) - x) > 1e-4) {
      let lo = 0, hi = 1
      t = x
      for (let i = 0; i < 30; i++) {
        const v = sx(t)
        if (v < x) lo = t; else hi = t
        t = (lo + hi) / 2
      }
    }
    return sy(t)
  }
}

export const ease = {
  linear: (x: number) => x,
  out: bezier(0.16, 1, 0.3, 1), // expo-like out: snappy arrival
  inOut: bezier(0.65, 0, 0.35, 1),
  inOutSoft: bezier(0.45, 0, 0.25, 1),
  in: bezier(0.55, 0, 0.9, 0.4),
  inStrong: bezier(0.7, 0, 0.84, 0),
}

/** progress 0..1 of t inside [t0, t1], eased */
export function prog(t: number, t0: number, t1: number, e: (x: number) => number = ease.inOut) {
  return e(clamp((t - t0) / (t1 - t0)))
}

export type SpringCfg = { stiffness?: number; damping?: number; mass?: number }
/** Analytic damped spring from 0 → 1 starting at t0 (seconds). Can overshoot. */
export function spring(t: number, t0: number, cfg: SpringCfg = {}) {
  const { stiffness = 170, damping = 22, mass = 1 } = cfg
  const tau = t - t0
  if (tau <= 0) return 0
  const w0 = Math.sqrt(stiffness / mass)
  const zeta = damping / (2 * Math.sqrt(stiffness * mass))
  let x: number
  if (zeta < 1) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta)
    x = Math.exp(-zeta * w0 * tau) * (Math.cos(wd * tau) + ((zeta * w0) / wd) * Math.sin(wd * tau))
  } else if (zeta === 1) {
    x = Math.exp(-w0 * tau) * (1 + w0 * tau)
  } else {
    const r1 = -w0 * (zeta - Math.sqrt(zeta * zeta - 1))
    const r2 = -w0 * (zeta + Math.sqrt(zeta * zeta - 1))
    const c2 = -r1 / (r2 - r1)
    const c1 = 1 - c2
    x = c1 * Math.exp(r1 * tau) + c2 * Math.exp(r2 * tau)
  }
  return 1 - x
}
