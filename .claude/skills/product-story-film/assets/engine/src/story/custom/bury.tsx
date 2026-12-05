// A view only the example story has (its "被淹沒" shot): my promise stays in focus while real notifications pile onto
// it; then everything sinks into the dark. No plane is moved, so no edge ever shows: the room defocuses and darkens in
// place, the pile drifts down and away. The story's custom shot carries everything it draws (`data`); its cues
// (notif per card, buryStart / sink / buryEnd) are in the story file, so node can compute them too.
// A film may have one or two views like this (references/edit.md, "故事檔：引擎和故事分開"); keep them few.
import { clamp, ease, prog, spring } from '../../lib/anim.ts'
import { H, W, clampCam, frameCam, monotone, type Cam, type Rect } from '../../core/camera.ts'
import { UICanvas, cutoutUrl, look, moodOf, type CustomViewProps } from '../../Film.tsx'

type Bury = {
  take: string; src: number; sinkAt: number; size: [number, number]; bubble: Rect; cams: [number, Cam][]
  pile: { c: string; at: number; x: number; y: number; r: number }[]
}
const camPaths = new WeakMap<object, (t: number) => Cam>()
function camPath(d: Bury) {
  let p = camPaths.get(d)
  if (p) return p
  const ks: [number, Cam][] = d.cams.map(([t, c]) => [t, clampCam(c)])
  const fx = monotone(ks.map((k) => k[0]), ks.map((k) => k[1][0]))
  const fy = monotone(ks.map((k) => k[0]), ks.map((k) => k[1][1]))
  const fz = monotone(ks.map((k) => k[0]), ks.map((k) => Math.log(k[1][2])))
  p = (t: number): Cam => [fx(t), fy(t), Math.exp(fz(t))]
  camPaths.set(d, p)
  return p
}

export default function BuryView({ s, local }: CustomViewProps) {
  const d = s.data as unknown as Bury
  const t = local, M = moodOf(s.mood)
  const cam = camPath(d)(t)
  const veil = prog(t, 0, 0.5, ease.inOutSoft)
  const pile = prog(t, 0.8, 2.6, ease.linear)
  const sink = prog(t, d.sinkAt, s.dur - 0.8, ease.inOutSoft)
  const dark = clamp(0.32 * pile + 0.68 * sink)
  const { k, left, top } = frameCam(cam)
  const [bx, by, bw, bh] = d.bubble
  const X = left + (bx - 4) * k, Y = top + (by - 4) * k, X2 = X + (bw + 8) * k, Y2 = Y + (bh + 8) * k
  return (
    <div style={{ position: 'absolute', inset: 0, background: M.bg, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', inset: 0, filter: `blur(${(2.2 * pile + 12 * sink).toFixed(2)}px)` }}>
        <UICanvas take={d.take} src={d.src} cam={cam} />
        <div style={{ position: 'absolute', inset: 0, background: '#f7f8fb', opacity: 0.78 * veil, clipPath: `path(evenodd, 'M0,0 H${W} V${H} H0 Z M${X.toFixed(1)},${Y.toFixed(1)} H${X2.toFixed(1)} V${Y2.toFixed(1)} H${X.toFixed(1)} Z')` }} />
      </div>
      <div style={{ position: 'absolute', inset: 0, transform: `translateY(${180 * sink}px) scale(${1 - 0.1 * sink})`, transformOrigin: '50% 80%', filter: sink > 0.01 ? `blur(${(9 * sink).toFixed(2)}px)` : undefined }}>
        {d.pile.map((it, i) => {
          if (t < it.at) return null
          const sp = spring(t - it.at, 0, { stiffness: 260, damping: 22 })
          const w = d.size[0] * 2.0, h = d.size[1] * 2.0
          return (
            <img key={i} src={cutoutUrl(it.c)} style={{
              position: 'absolute', left: it.x - w / 2, top: it.y - h / 2, width: w, height: h, /* @token-registry-ok: 影片合成：被淹沒段的通知卡放大兩倍，圓角 16px 對應原圖的 8px */ borderRadius: 16,
              transform: `translate(${(1 - sp) * 90}px, ${(1 - sp) * -70}px) rotate(${it.r * sp}deg) scale(${1.08 - 0.08 * sp})`,
              opacity: clamp(sp * 2.5), boxShadow: M.elev,
            }} />
          )
        })}
      </div>
      <div style={{ position: 'absolute', inset: 0, background: look().vignette, opacity: clamp(pile * 0.8 + sink) }} />
      <div style={{ position: 'absolute', inset: 0, background: M.bg, opacity: dark }} />
    </div>
  )
}
