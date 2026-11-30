// Story film engine with its built-in EXAMPLE story (a fictional "Acme" launch: a promise made in chat gets buried,
// the AI finds it, it becomes a task and lands on the calendar). Pain → stakes → turn → relief, told with the real
// product only. A product's film replaces the story parts (references/edit.md, "換成新故事") and keeps them with the
// film's sources under the product repo's docs/film/<片名>/; this file is the template, not any product's film.
// Every UI pixel is a frame captured from the product (virtual time, 3× scale). Motion rules:
//   • one operation = one continuous take: the camera follows a smooth (monotone cubic) path through keyframes,
//     pacing comes from time-remapping the take, never from cutting it into pieces;
//   • a chapter card holds the real element of the next take, and that element unfolds into the live screen;
//   • the only dissolves are inside a framing that does not change (time passing), and between scenes.
import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { Logo, GradientText } from './ui/primitives.tsx'
import { MessageCircle, Sparkles, ListChecks, CalendarDays } from 'lucide-react'
import { clamp, ease, lerp, prog, spring } from './lib/anim.ts'

import { FPS, W, H, VIEW, KB, planOf, monotone, clampCam, frameCam, camFor, screenOf, lerpRectGeo, lerpRect, intersect, insetOf, type Cam, type Rect, type Scroll, type Key } from './core/camera.ts'
export { FPS }

// Brand in the film. The filmmaker decides whether to change these; a product's defaults live in its own facts file
// (docs/film/product-facts.md in the product repo, see references/product-facts-template.md). The values below
// belong to the example story.
//   name       the wordmark on the end card
//   wordWidth  width of that wordmark in px at 116 px / 700; null measures it in the browser (keep null when the name changes)
//   logo       null = the example's placeholder mark (ui/primitives Logo); a product film sets its own logo file under
//              cap/out, e.g. 'brand/logo.svg'
//   accent     the tagline's accent gradient and the soft halo under the logo: change them with the logo
export const BRAND = {
  name: 'Acme',
  wordWidth: null as number | null,
  tagline: { lead: 'Nothing ', accent: 'slips.' },
  logo: null as string | null,
  accent: { from: '#0891b2', to: '#2563eb', halo: 'rgba(37,99,235,0.22)' },
}
let measuredWord: number | null = null
function wordWidth() {
  if (BRAND.wordWidth !== null) return BRAND.wordWidth
  if (measuredWord === null) {
    const ctx = document.createElement('canvas').getContext('2d')!
    ctx.font = `700 116px ${getComputedStyle(document.body).fontFamily}`
    ctx.letterSpacing = `${-0.045 * 116}px`
    measuredWord = Math.ceil(ctx.measureText(BRAND.name).width)
  }
  return measuredWord
}
function BrandLogo({ size, id }: { size: number; id: string }) {
  return BRAND.logo
    ? <img src={`${ROOT}/${BRAND.logo}`} style={{ width: size, height: size, display: 'block', objectFit: 'contain' }} />
    : <Logo size={size} id={id} />
}
export const ROOT = '/@fs__WORKDIR__/cap/out' // __WORKDIR__ is an absolute path, so this reads /@fs/<abs>/cap/out

export type TakeMeta = { frames: [number, number, number, number][]; marks: Record<string, number> }
export const TAKES = ['story_chat2', 'story_flow'] as const
type TakeName = (typeof TAKES)[number]
type App = 'chat' | 'ai' | 'tasks' | 'calendar'
type Theme = 'dark' | 'light'

const APPS: Record<App, { label: string; Icon: typeof MessageCircle }> = {
  chat: { label: 'Chat', Icon: MessageCircle },
  ai: { label: 'AI agent', Icon: Sparkles },
  tasks: { label: 'Tasks', Icon: ListChecks },
  calendar: { label: 'Calendar', Icon: CalendarDays },
}
// Visual style of everything drawn around the real UI. Decided per film from the product's visual tone and the
// story (references/story.md, "風格"); these values are the example film's. The quality floor (hairline + short soft
// shadow, no glow, no 3D, readable type) holds for any style: change colours and mood here, not those rules.
// Colours given as 'r,g,b' are used with a changing alpha.
export const STYLE = {
  bg: {
    dark: 'radial-gradient(1500px 950px at 50% 38%, #141b2e 0%, #0b0f1a 55%, #06080e 100%)',
    light: 'radial-gradient(1700px 1100px at 50% 30%, #ffffff 0%, #f5f6f8 58%, #eceef2 100%)',
  },
  // modern elevation: a hairline and a short, soft shadow
  elev: {
    light: '0 0 0 1px rgba(16,24,40,0.07), 0 1px 2px rgba(16,24,40,0.05), 0 18px 44px -14px rgba(16,24,40,0.20)',
    dark: '0 0 0 1px rgba(255,255,255,0.09), 0 1px 2px rgba(0,0,0,0.30), 0 22px 50px -18px rgba(0,0,0,0.65)',
  },
  ink: {
    light: { text: '#0b0f19', accent: '#2563eb', accentText: '#1d4ed8', sub: '#475569' },
    dark: { text: '#ffffff', accent: '#67e8f9', accentText: '#a5f3fc', sub: 'rgba(226,232,240,0.82)' },
  },
  liftShadowRgb: '16,24,40',                      // lifted element: hairline + shadow colour
  scrimRgb: { dark: '5,8,16', light: '244,245,248' }, // what dims the rest of the frame under a lift
  cardDot: { from: '#06b6d4', to: '#2563eb' },     // the full stop after a chapter word
  cardField: {                                     // soft light behind the element on a chapter card
    light: 'radial-gradient(closest-side, rgba(56,189,248,0.16), rgba(99,102,241,0.07) 52%, rgba(255,255,255,0) 100%)',
    dark: 'radial-gradient(closest-side, rgba(56,189,248,0.12), rgba(37,99,235,0.06) 55%, rgba(0,0,0,0) 100%)',
  },
  titleSub: 'rgba(226,232,240,0.7)',               // opening title: the small line above the big number
  cjkDisplay: "'Noto Sans TC', Roboto, sans-serif", // opening title: CJK display face
  vignette: 'radial-gradient(1200px 800px at 50% 60%, rgba(6,8,14,0) 0%, rgba(6,8,14,0.85) 100%)',
  connector: '#2563eb',                            // recap: the line that links the products
}
type Ink = { text: string; accent: string; accentText: string; sub: string }
const DARK_BG = STYLE.bg.dark
const LIGHT_BG = STYLE.bg.light
const bgOf = (t: Theme) => (t === 'dark' ? DARK_BG : LIGHT_BG)
const ELEV: Record<Theme, string> = STYLE.elev
const INK: Record<Theme, Ink> = STYLE.ink

/* ───────────────────────── geometry (all measured on the captured frames, CSS px) ───────────────────────── */

const BANNER: Rect = [1064, 543, 360, 147]
const ROOM_PANE: Cam = [904, 600, 1.343]
const COMPOSER: Rect = [424, 756, 960, 38]
const REPLY_BUBBLE: Rect = [583, 675, 801, 45]
const FACTS: Rect[] = [[770.3, 574.2, 329.4, 20], [551, 637, 431, 20]]
const AI_PANEL: Rect = [1040, 0, 400, 810]
const AI_COMPOSER: Rect = [1048, 665, 384, 137]
const AI_FOUND: Rect[] = [[1228, 275.5, 171.3, 19.5], [1076, 296.5, 337.7, 19.5], [1077, 317.5, 108.3, 19.5]]
const AI_PANEL_TOP: Rect = [1041, 0, 399, 330]
const NEW_TASK: Rect = [312, 634, 320, 120]
const DUE_FIELD: Rect = [1006, 458, 266, 44]
const CAL_CARD: Rect = [832, 498, 592, 252]
const CAL_TILE: Rect = [990, 645, 390, 105]
const CAL_CHIP: Rect = [1039.3, 684.3, 184.7, 24]

/* ───────────────────────── shots ───────────────────────── */

type Win = { from: number; to?: number }
type Lift = Win & { rect: Rect; radius: number; scale?: number; flat?: boolean; scrim?: number }
type Emph = Win & { rects: Rect[]; bg: string; within?: Rect; brk?: boolean }
type VO = { id: string; at: number }
type Card = { text: string; app: App; hold: number; unfold: number; hero: Rect; radius: number; enter: 'rise' | 'handoff' }
// the product scrolls its own list between two frames: shared rows above `split` slide by `dy`; the old block below
// exits (slides + fades out), then the settled new block enters (slides + fades in) — never overlapping (no ghosting).
// The take underneath keeps playing in real time, so spinners and other chrome stay continuous.
type ScrollFx = { at: number; dur: number; before: number; after: number; region: Rect; dy: number; split: number; chrome?: Rect }
type TakeShot = {
  kind: 'take'; take: TakeName; theme: Theme; dur: number; keys: Key[]; card?: Card; scrollFx?: ScrollFx
  lifts?: Lift[]; emphs?: Emph[]; cursor?: Win[]; transIn?: 'zoom' | 'bloom'; vo?: VO[]
}
type TypeShot = { kind: 'type'; dur: number; vo?: VO[] }
type FloodShot = { kind: 'flood'; dur: number; vo?: VO[] }
type BuryShot = { kind: 'bury'; dur: number; take: TakeName; src: number; vo?: VO[] }
type RecapShot = { kind: 'recap'; dur: number; vo?: VO[] }
type LogoShot = { kind: 'logo'; dur: number; vo?: VO[] }
type Shot = TakeShot | TypeShot | FloodShot | BuryShot | RecapShot | LogoShot

// story_chat2 marks: bannerIn 0, clickBanner 64, roomOpen 69, compFocus 75, typeStart 185, send 309 (379 frames)
// story_flow marks: ask 183, answered 440, pickProject 458, created 586, revealed 630, openTask 727, duePick 778, dueSet 844
const TALK: TakeShot = {
  kind: 'take', take: 'story_chat2', theme: 'dark', dur: 9.3,
  card: { text: 'Talk', app: 'chat', hold: 1.4, unfold: 0.8, hero: BANNER, radius: 8, enter: 'handoff' },
  keys: [
    { t: 0, src: 52, cam: [1061, 597, 1.9] },
    { t: 0.55, src: 64, cam: [1061, 597, 1.9] },
    { t: 0.68, src: 67, cam: [1061, 597, 1.9], jump: { to: 68, fade: 14 } },
    { t: 0.9, src: 72, cam: [1061, 597, 1.9] },
    { t: 1.7, src: 90, cam: ROOM_PANE },
    { t: 2.3, src: 100, cam: ROOM_PANE },
    { t: 4.6, src: 160, cam: [869, 536, 1.48] },
    { t: 5.4, src: 186, cam: [700, 634, 2.3] },
    { t: 7.5, src: 300, cam: [1060, 634, 2.3] },
    { t: 7.82, src: 308, cam: [1060, 634, 2.3], jump: { to: 311, fade: 10 } },
    { t: 8.0, src: 316, cam: [1060, 634, 2.3] },
    { t: 8.9, src: 360, cam: ROOM_PANE },
    { t: 9.3, src: 378, cam: ROOM_PANE },
  ],
  emphs: [
    { from: 2.3, to: 5.0, bg: '#f5f5f5', rects: FACTS },
    { from: 5.05, to: 7.75, bg: '#ffffff', rects: [COMPOSER] },
  ],
  cursor: [{ from: 0.02, to: 0.75 }],
  vo: [{ id: 'S1', at: 1.6 }, { id: 'S2', at: 2.2 + 5.5 }],
}
const AI: TakeShot = {
  kind: 'take', take: 'story_flow', theme: 'light', dur: 9.76, transIn: 'bloom',
  card: { text: 'AI', app: 'ai', hold: 2.8, unfold: 0.8, hero: AI_COMPOSER, radius: 12, enter: 'rise' },
  // send → thinking play at the product's own speed (the logo spins 0.5 s/turn; the label shimmers)
  keys: [
    { t: 0, src: 165, cam: [1080, 607, 2.0] },
    { t: 0.3, src: 183, cam: [1080, 607, 2.0] },
    { t: 1.25, src: 240, cam: [1140, 0, 2.4] },
    { t: 4.01, src: 406, cam: [1140, 0, 2.4] }, // exactly 1x through the thinking: one source frame per output frame
    { t: 4.31, src: 424, cam: [1140, 0, 2.4] },
    { t: 4.51, src: 436 }, // playback-only key: keeps the slope at 60 fps through 4.31 (the region is drawn by scrollFx here)
    // the answer arrives: the panel's scroll and the camera's move down share one smoothstep (scrollFx below)
    { t: 5.61, src: 438, cam: [1134, 290, 2.35] },
    { t: 7.16, src: 446, cam: [1140, 290, 2.45] },
    { t: 8.06, src: 452, cam: [1089, 612, 2.05] },
    { t: 8.76, src: 458, cam: [1089, 612, 2.05] },
    { t: 9.36, src: 468, cam: [1089, 615, 2.08] },
    { t: 9.76, src: 468, cam: [1089, 615, 2.1] },
  ],
  // the panel header (and its spinning logo) keeps playing at 1x while the list scrolls; the logo stops at source frame 460
  scrollFx: { at: 4.31, dur: 1.3, before: 424, after: 434, region: [1041, 49, 399, 600], dy: 85, split: 185, chrome: [1041, 0, 399, 49] },
  lifts: [{ from: -1e9, rect: AI_PANEL, radius: 0, flat: true }],
  emphs: [{ from: 5.76, to: 7.76, bg: '#ffffff', within: AI_PANEL, rects: AI_FOUND, brk: true }],
  cursor: [{ from: 0, to: 0.5 }, { from: 8.01, to: 9.46 }],
  vo: [{ id: 'T1', at: 0.5 }, { id: 'T2', at: 3.6 + 1.6 }, { id: 'R1', at: 3.6 + 8.16 }],
}
const TASK: TakeShot = {
  kind: 'take', take: 'story_flow', theme: 'light', dur: 7.0, transIn: 'zoom',
  card: { text: 'Task', app: 'tasks', hold: 1.8, unfold: 0.8, hero: NEW_TASK, radius: 10, enter: 'rise' },
  keys: [
    { t: 0, src: 640, cam: [480, 612, 2.05] },
    { t: 1.1, src: 650, cam: [480, 612, 2.1], jump: { to: 712, fade: 12 } },
    { t: 2.1, src: 722, cam: [600, 460, 1.3] },
    { t: 2.5, src: 729, cam: [680, 425, 1.2], jump: { to: 745, fade: 20 } },
    // at zoom 1.0 the whole app fills the frame, so there is no room to pan: the camera comes to rest here
    // (keys that keep moving through a full-frame view get clamped at the edge and jolt)
    { t: 3.3, src: 757, cam: [720, 405, 1.0] },
    { t: 3.38, src: 759, cam: [720, 405, 1.0] },
    { t: 4.3, src: 778, cam: [1080, 560, 2.0] },
    { t: 5.3, src: 846, cam: [1080, 560, 2.0] },
    { t: 5.6, src: 862, cam: [1110, 530, 2.2] },
    { t: 6.5, src: 880, cam: [1134, 480, 2.4] },
    { t: 7.0, src: 884, cam: [1136, 480, 2.45] },
  ],
  lifts: [{ from: 5.75, rect: DUE_FIELD, radius: 10, scale: 1.05 }],
  cursor: [{ from: 1.6, to: 2.75 }, { from: 3.4, to: 5.45 }],
  vo: [{ id: 'R2', at: 2.6 + 4.2 }],
}
const TIME: TakeShot = {
  kind: 'take', take: 'story_flow', theme: 'light', dur: 1.6, transIn: 'zoom',
  card: { text: 'Time', app: 'calendar', hold: 2.3, unfold: 0.9, hero: CAL_CARD, radius: 10, enter: 'rise' },
  keys: [
    { t: 0, src: 1340, cam: [720, 405, 1.0] },
    { t: 1.6, src: 1340, cam: [760, 430, 1.08] },
  ],
  lifts: [{ from: -(2.3 + 0.9) + 0.75, rect: CAL_CHIP, radius: 4, scale: 1.4, scrim: 0.1 }],
  vo: [{ id: 'R4', at: 0.3 }],
}
export const SHOTS: Shot[] = [
  { kind: 'type', dur: 2.0, vo: [{ id: 'H1', at: 0.2 }] },
  { kind: 'flood', dur: 3.4, vo: [{ id: 'H2', at: 0.15 }] },
  TALK,
  { kind: 'bury', dur: 6.4, take: 'story_chat2', src: 378, vo: [{ id: 'P1', at: 0.9 }, { id: 'P2', at: 3.3 }] },
  AI,
  TASK,
  TIME,
  { kind: 'recap', dur: 5.2, vo: [{ id: 'E1', at: 0.3 }] },
  { kind: 'logo', dur: 5.0, vo: [{ id: 'E2', at: 0.35 }] },
]
const shotLen = (s: Shot) => (s.kind === 'take' && s.card ? s.card.hold + s.card.unfold : 0) + s.dur
export const TIMELINE = (() => {
  let acc = 0
  return SHOTS.map((s, i) => {
    const start = Math.round(acc * FPS)
    acc += shotLen(s)
    return { s, i, start, end: Math.round(acc * FPS) }
  })
})()
export const TOTAL_FRAMES = TIMELINE[TIMELINE.length - 1].end
const shotAt = (frame: number) => TIMELINE.find((x) => frame >= x.start && frame < x.end) ?? TIMELINE[TIMELINE.length - 1]

/* ───────────────────────── image cache ───────────────────────── */

const pad = (n: number) => String(n).padStart(5, '0')
const frameUrl = (take: string, f: number) => `${ROOT}/${take}/f${pad(f)}.jpg`
const cache = new Map<string, HTMLImageElement>()
// least-recently-used: every request refreshes an entry, so frames that stay in use for a whole effect
// (e.g. scrollFx's fixed before/after frames) are never evicted by the frames streaming past them
function want(url: string) {
  let img = cache.get(url)
  if (img) {
    cache.delete(url)
    cache.set(url, img)
    return img
  }
  img = new Image()
  img.src = url
  cache.set(url, img)
  const frames = [...cache.keys()].filter((u) => !u.includes('/cutouts/'))
  if (frames.length > 14) cache.delete(frames[0])
  return img
}
const CUTOUTS = ['b_dm', 'b_mention', 'b_approvals', 'b_forward', 'b_all']
export async function preloadCutouts() {
  await Promise.all(CUTOUTS.map((c) => want(`${ROOT}/cutouts/${c}.png`).decode().catch(() => {})))
}
const RECAP_FRAMES: [TakeName, number][] = [['story_chat2', 52], ['story_flow', 300], ['story_flow', 640], ['story_flow', 1340]]
function urlsFor(i: number, local: number, metas: Record<string, TakeMeta>): string[] {
  const s = SHOTS[i]
  if (s.kind === 'take') {
    const H0 = s.card ? s.card.hold + s.card.unfold : 0
    const t = local - H0
    if (t < 0) return [frameUrl(s.take, s.keys[0].src)]
    const st = planOf(s).src(t)
    const out = [frameUrl(s.take, Math.min(metas[s.take].frames.length - 1, st.src))]
    if (st.under !== undefined) out.push(frameUrl(s.take, st.under))
    const fx = s.scrollFx
    if (fx && t >= fx.at && t < fx.at + fx.dur) {
      out.push(frameUrl(s.take, fx.before), frameUrl(s.take, fx.after))
      if (fx.chrome) out.push(frameUrl(s.take, fxChromeSrc(fx, t, metas[s.take].frames.length)))
    }
    return out
  }
  if (s.kind === 'bury') return [frameUrl(s.take, s.src)]
  if (s.kind === 'recap') return RECAP_FRAMES.map(([tk, f]) => frameUrl(tk, f))
  return []
}
function framesFor(frame: number, metas: Record<string, TakeMeta>) {
  const cur = shotAt(frame)
  const local = (frame - cur.start) / FPS
  const out = urlsFor(cur.i, local, metas)
  const s = cur.s
  if (s.kind === 'take' && s.transIn && local < transLen(s) && cur.i > 0) {
    const prev = TIMELINE[cur.i - 1]
    out.push(...urlsFor(prev.i, (prev.end - prev.start - 1) / FPS, metas))
  }
  return out
}
export async function preloadFrame(frame: number, metas: Record<string, TakeMeta>) {
  await Promise.all(framesFor(frame, metas).map((u) => want(u).decode().catch(() => {})))
}
const transLen = (s: TakeShot) => (s.transIn === 'bloom' ? 1.4 : s.transIn === 'zoom' ? 0.55 : 0)

/* ───────────────────────── drawing primitives ───────────────────────── */

type RegionLayer = { src: number; rows: [number, number]; dy: number; alpha: number }
type RegionDraw = { region: Rect; layers: RegionLayer[] }
const fxChromeSrc = (fx: ScrollFx, t: number, n: number) => Math.min(n - 1, fx.before + Math.round((t - fx.at) * FPS))
function UICanvas({ take, src, cam, style, free = false, shift, regionDraws }: { take: string; src: number; cam: Cam; style?: CSSProperties; free?: boolean; shift?: { region: Rect; dy: number }; regionDraws?: RegionDraw[] }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const url = frameUrl(take, src)
  const { cx, cy, halfW, halfH } = frameCam(cam, free)
  useLayoutEffect(() => {
    const c = ref.current
    const img = cache.get(url)
    if (!c || !img || !img.naturalWidth) return
    const ctx = c.getContext('2d')!
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.clearRect(0, 0, W, H)
    const D = img.naturalWidth / VIEW.w
    const sx0 = cx - halfW, sy0 = cy - halfH, sw = 2 * halfW, sh = 2 * halfH
    const ax = Math.max(0, sx0), ay = Math.max(0, sy0), bx = Math.min(VIEW.w, sx0 + sw), by = Math.min(VIEW.h, sy0 + sh)
    if (bx <= ax || by <= ay) return
    const kx = W / sw, ky = H / sh
    ctx.drawImage(img, ax * D, ay * D, (bx - ax) * D, (by - ay) * D, (ax - sx0) * kx, (ay - sy0) * ky, (bx - ax) * kx, (by - ay) * ky)
    if (shift && Math.abs(shift.dy) > 0.01) {
      const [rx, ry, rw, rh] = shift.region
      const X = (rx - sx0) * kx, Y = (ry - sy0) * ky, Wd = rw * kx, Hd = rh * ky
      ctx.save()
      ctx.beginPath(); ctx.rect(X, Y, Wd, Hd); ctx.clip()
      ctx.fillStyle = '#ffffff'; ctx.fillRect(X, Y, Wd, Hd)
      ctx.drawImage(img, rx * D, ry * D, rw * D, rh * D, X, Y + shift.dy * ky, Wd, Hd)
      ctx.restore()
    }
    for (const rd of regionDraws ?? []) {
      const regionDraw = rd
      const [rx, ry, rw, rh] = regionDraw.region
      const X = (rx - sx0) * kx, Y = (ry - sy0) * ky, Wd = rw * kx, Hd = rh * ky
      ctx.save()
      ctx.beginPath(); ctx.rect(X, Y, Wd, Hd); ctx.clip()
      ctx.fillStyle = '#ffffff'; ctx.fillRect(X, Y, Wd, Hd)
      for (const l of regionDraw.layers) {
        const li = cache.get(frameUrl(take, l.src))
        if (!li || !li.naturalWidth || l.alpha <= 0.002) continue
        const [r0, r1] = l.rows
        ctx.globalAlpha = l.alpha
        ctx.drawImage(li, rx * D, r0 * D, rw * D, (r1 - r0) * D, X, (r0 - sy0 + l.dy) * ky, Wd, (r1 - r0) * ky)
      }
      ctx.restore()
    }
  })
  return <canvas ref={ref} width={W} height={H} style={{ position: 'absolute', inset: 0, ...style }} />
}

function BigCursor({ x, y, scale, down, alpha }: { x: number; y: number; scale: number; down: boolean; alpha: number }) {
  const s = scale * (down ? 0.88 : 1)
  return (
    <div style={{ position: 'absolute', left: 0, top: 0, transform: `translate(${x}px, ${y}px) scale(${s})`, transformOrigin: '0 0', zIndex: 8, opacity: alpha }}>
      <svg width="30" height="36" viewBox="0 0 34 40" style={{ transform: 'translate(-4px, -3px)', filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.25))' }}>
        <path d="M4 3 L4 31 L11 24.5 L15.6 35 L20.4 32.9 L15.9 22.6 L25.5 22.6 Z" fill="#111827" stroke="white" strokeWidth="2.2" strokeLinejoin="round" />
      </svg>
    </div>
  )
}

function winAmt(w: Win, t: number, fin = 0.15, fout = 0.15) {
  if (t < w.from) return 0
  let a = w.from <= -1e8 ? 1 : clamp((t - w.from) / fin)
  if (w.to !== undefined) a *= 1 - clamp((t - w.to) / fout)
  return ease.inOut(a)
}
function liftAmt(l: Lift, t: number) {
  if (t < l.from) return 0
  let a = l.from <= -1e8 ? 1 : l.flat ? prog(t, l.from, l.from + 0.3, ease.out) : spring(t - l.from, 0, { stiffness: 150, damping: 21 })
  if (l.to !== undefined) a *= 1 - prog(t, l.to, l.to + 0.35, ease.inOut)
  return a
}
function emphAmt(e: Emph, t: number) {
  if (t < e.from) return 0
  let a = e.from <= -1e8 ? 1 : prog(t, e.from, e.from + 0.45, ease.inOutSoft)
  if (e.to !== undefined) a *= 1 - prog(t, e.to, e.to + 0.35, ease.inOut)
  return a
}

// one rendered moment of a take: the frame, its lifts/emphasis, and the pointer
function UIFrame({ take, src, cam, free = false, t, lifts = [], emphs = [], cursorA = 0, meta, theme, shift, regionDraws }: {
  take: TakeName; src: number; cam: Cam; free?: boolean; t: number; lifts?: Lift[]; emphs?: Emph[]; cursorA?: number; meta?: TakeMeta; theme: Theme; shift?: { region: Rect; dy: number }; regionDraws?: RegionDraw[]
}) {
  const { k, left, top } = frameCam(cam, free)
  let blur = 0
  const layers: ReactNode[] = []
  lifts.forEach((l, i) => {
    const lp = liftAmt(l, t)
    if (lp <= 0.001) return
    const lpc = clamp(lp)
    if (!l.flat) blur = Math.max(blur, 2.5 * lpc)
    const [x, y, w, h] = l.rect
    const sx = left + x * k, sy = top + y * k, sw = w * k, sh = h * k, r = l.radius * k
    const sc = l.flat ? 1 : 1 + ((l.scale ?? 1.06) - 1) * lp
    const ty = l.flat ? 0 : -6 * lp
    const scrim = (l.scrim ?? (theme === 'dark' ? 0.5 : 0.74)) * lpc
    layers.push(<div key={`s${i}`} style={{ position: 'absolute', inset: 0, background: theme === 'dark' && !l.flat ? `rgba(${STYLE.scrimRgb.dark},${scrim.toFixed(3)})` : `rgba(${STYLE.scrimRgb.light},${scrim.toFixed(3)})` }} />)
    layers.push(
      <div key={`l${i}`} style={{ position: 'absolute', inset: 0, transformOrigin: `${sx + sw / 2}px ${sy + sh / 2}px`, transform: `translateY(${ty}px) scale(${sc})` }}>
        <div style={{ position: 'absolute', left: sx, top: sy, width: sw, height: sh, /* @token-registry-ok: 影片合成：浮起元件的圓角跟著鏡頭縮放倍率換算，不是介面元件的圓角 */ borderRadius: r, boxShadow: l.flat
          ? `0 0 0 1px rgba(${STYLE.liftShadowRgb},${(0.08 * lpc).toFixed(3)}), 0 0 36px rgba(${STYLE.liftShadowRgb},${(0.10 * lpc).toFixed(3)})`
          : `0 0 0 1px rgba(${STYLE.liftShadowRgb},${(0.06 * lpc).toFixed(3)}), 0 ${2 * lp}px ${4 * lp}px rgba(${STYLE.liftShadowRgb},${(0.06 * lpc).toFixed(3)}), 0 ${20 * lp}px ${48 * lp}px -${12 * lp}px rgba(${STYLE.liftShadowRgb},${(0.3 * lpc).toFixed(3)})` }} />
        <UICanvas take={take} src={src} cam={cam} free={free} shift={shift} regionDraws={regionDraws} style={{ clipPath: insetOf([sx, sy, sw, sh], r) }} />
      </div>,
    )
  })
  emphs.forEach((e, i) => {
    const ep = emphAmt(e, t)
    if (ep <= 0.001) return
    const holes = e.rects.map(([x, y, w, h]) => {
      const X = left + (x - 3) * k, Y = top + (y - 1) * k, X2 = X + (w + 6) * k, Y2 = Y + (h + 2) * k
      return `M${X.toFixed(1)},${Y.toFixed(1)} H${X2.toFixed(1)} V${Y2.toFixed(1)} H${X.toFixed(1)} Z`
    }).join(' ')
    const [wx, wy, ww, wh] = e.within ?? [-1e4, -1e4, 3e4, 3e4]
    const X0 = Math.max(-10, left + wx * k), Y0 = Math.max(-10, top + wy * k), X1 = Math.min(W + 10, left + (wx + ww) * k), Y1 = Math.min(H + 10, top + (wy + wh) * k)
    layers.push(<div key={`e${i}`} style={{ position: 'absolute', inset: 0, background: e.bg, opacity: 0.8 * ep, clipPath: `path(evenodd, 'M${X0.toFixed(1)},${Y0.toFixed(1)} H${X1.toFixed(1)} V${Y1.toFixed(1)} H${X0.toFixed(1)} Z ${holes}')` }} />)
  })
  let cur: ReactNode = null
  if (cursorA > 0.01 && meta) {
    const [mx, my, down, vis] = meta.frames[Math.min(src, meta.frames.length - 1)]
    if (vis) cur = <BigCursor x={left + mx * k} y={top + my * k} scale={Math.max(1, k / 1.6)} down={down === 1} alpha={cursorA} />
  }
  return (
    <>
      <UICanvas take={take} src={src} cam={cam} free={free} shift={shift} regionDraws={regionDraws} style={blur > 0.01 ? { filter: `blur(${blur.toFixed(2)}px)`, transform: `scale(${(1 - 0.004 * blur).toFixed(4)})` } : undefined} />
      {layers}
      {cur}
    </>
  )
}

/* ───────────────────────── chapter card + unfold ───────────────────────── */

const HERO_C: [number, number] = [1340, 545]
function heroPlacement(r: Rect): Rect {
  const k = Math.min(960 / r[2], 600 / r[3])
  const w = r[2] * k, h = r[3] * k
  return [HERO_C[0] - w / 2, HERO_C[1] - h / 2, w, h]
}
// p = 0: the element sits on the card at q0; p = 1: the live screen at camera camEnd
function unfoldGeo(r: Rect, q0: Rect, camEnd: Cam, p: number) {
  const q1 = screenOf(r, camEnd)
  const q = lerpRectGeo(q0, q1, p)
  const cam = camFor(r, q)
  const img = screenOf([0, 0, VIEW.w, VIEW.h], cam, true)
  const clip = intersect(lerpRect(q, [0, 0, W, H], p), img)
  return { cam, clip, q }
}

function WordBlock({ text, app, theme, a, out }: { text: string; app: App; theme: Theme; a: number; out: number }) {
  const ink = INK[theme]
  const A = APPS[app]
  const eye = clamp(a * 1.4)
  return (
    <div style={{ position: 'absolute', inset: 0, transform: `translateX(${-90 * out}px)`, opacity: clamp(1 - out * 1.8) }}>
      <div style={{ position: 'absolute', left: 168, top: 384, display: 'flex', alignItems: 'center', gap: 16, opacity: eye, transform: `translateY(${(1 - eye) * 14}px)` }}>
        <A.Icon size={42} strokeWidth={2.1} color={ink.accent} />
        <div style={{ /* @token-registry-ok: 影片字卡：App 名稱 42px 是 1080p 影片畫面的字級，DS 介面字級表不涵蓋 */ fontSize: 42, fontWeight: 600, letterSpacing: '-0.01em', color: ink.accentText }}>{A.label}</div>
      </div>
      <div style={{ position: 'absolute', left: 156, top: 444, height: 252, overflow: 'hidden', paddingRight: 40 }}>
        <div style={{ /* @token-registry-ok: 影片字卡：章節大字 236px 是影片標題級字級，DS 介面字級表不涵蓋 */ fontSize: 236, fontWeight: 700, letterSpacing: '-0.055em', color: ink.text, lineHeight: '252px', transform: `translateY(${(1 - a) * 100}%)` }}>
          {text}
          <span style={{ opacity: clamp((a - 0.6) * 2.5) }}><GradientText from={STYLE.cardDot.from} to={STYLE.cardDot.to}>.</GradientText></span>
        </div>
      </div>
    </div>
  )
}

function TakeView({ s, local, metas }: { s: TakeShot; local: number; metas: Record<string, TakeMeta> }) {
  const meta = metas[s.take]
  const plan = planOf(s)
  const H0 = s.card ? s.card.hold : 0, U = s.card ? s.card.unfold : 0
  const t = local - H0 - U
  const common = { take: s.take, t, lifts: s.lifts, emphs: s.emphs, theme: s.theme }
  if (!s.card || t >= 0) {
    const tb = Math.max(0, t)
    const cam = plan.cam(tb)
    const st = plan.src(tb)
    const src = Math.min(meta.frames.length - 1, st.src)
    const cursorA = Math.max(0, ...(s.cursor ?? []).map((w) => winAmt(w, tb)))
    const fx = s.scrollFx
    if (fx && tb >= fx.at && tb < fx.at + fx.dur) {
      const u = clamp((tb - fx.at) / fx.dur), m = u * u * (3 - 2 * u)
      const [, ry, , rh] = fx.region
      const sm = (x: number) => { const c = clamp(x); return c * c * (3 - 2 * c) }
      const regionDraw: RegionDraw = {
        region: fx.region,
        layers: [
          { src: fx.before, rows: [ry, fx.split], dy: -fx.dy * m, alpha: 1 },
          { src: fx.before, rows: [fx.split, ry + rh], dy: -fx.dy * m, alpha: 1 - sm((u - 0.08) / 0.34) },
          { src: fx.after, rows: [fx.split - fx.dy, ry + rh], dy: fx.dy * (1 - m), alpha: sm((u - 0.46) / 0.36) },
        ],
      }
      const draws: RegionDraw[] = [regionDraw]
      if (fx.chrome) draws.push({ region: fx.chrome, layers: [{ src: fxChromeSrc(fx, tb, meta.frames.length), rows: [fx.chrome[1], fx.chrome[1] + fx.chrome[3]], dy: 0, alpha: 1 }] })
      return (
        <div style={{ position: 'absolute', inset: 0, background: bgOf(s.theme) }}>
          <UIFrame {...common} src={src} cam={cam} cursorA={cursorA} meta={meta} regionDraws={draws} />
        </div>
      )
    }
    const sc = st.scroll
    if (sc && sc.split !== undefined && st.under !== undefined) {
      const m = st.move, u = st.u
      const [, ry, , rh] = sc.region
      const sm = (x: number) => { const c = clamp(x); return c * c * (3 - 2 * c) }
      const regionDraw: RegionDraw = {
        region: sc.region,
        layers: [
          { src: st.under, rows: [ry, sc.split], dy: -sc.dy * m, alpha: 1 },
          { src: st.under, rows: [sc.split, ry + rh], dy: -sc.dy * m, alpha: 1 - sm((u - 0.08) / 0.34) },
          { src, rows: [sc.split - sc.dy, ry + rh], dy: sc.dy * (1 - m), alpha: sm((u - 0.46) / 0.36) },
        ],
      }
      return (
        <div style={{ position: 'absolute', inset: 0, background: bgOf(s.theme) }}>
          <UIFrame {...common} src={src} cam={cam} cursorA={cursorA} meta={meta} regionDraws={[regionDraw]} />
        </div>
      )
    }
    return (
      <div style={{ position: 'absolute', inset: 0, background: bgOf(s.theme) }}>
        {st.under !== undefined ? <UIFrame {...common} src={st.under} cam={cam} cursorA={cursorA} meta={meta} shift={st.scroll ? { region: st.scroll.region, dy: -st.scroll.dy * st.move } : undefined} /> : null}
        <div style={{ position: 'absolute', inset: 0, opacity: st.alpha }}>
          <UIFrame {...common} src={src} cam={cam} cursorA={cursorA} meta={meta} shift={st.scroll && st.under !== undefined ? { region: st.scroll.region, dy: st.scroll.dy * (1 - st.move) } : undefined} />
        </div>
      </div>
    )
  }
  const c = s.card
  const q0 = heroPlacement(c.hero)
  const p = t < -U ? 0 : ease.inOutSoft(clamp((t + U) / U))
  const { cam, clip, q } = unfoldGeo(c.hero, q0, plan.cam(0), p)
  const kq = q[2] / c.hero[2]
  const radius = c.radius * kq * (1 - p)
  // card entrance (only while the card holds)
  const word = spring(local, 0.05, { stiffness: 260, damping: 28 })
  const rise = c.enter === 'rise' ? spring(local, 0.12, { stiffness: 150, damping: 22 }) : 1
  const field = s.theme === 'light' ? STYLE.cardField.light : STYLE.cardField.dark
  const hold = clamp(local / Math.max(0.01, H0))
  return (
    <div style={{ position: 'absolute', inset: 0, background: bgOf(s.theme), overflow: 'hidden' }}>
      <div style={{ position: 'absolute', left: HERO_C[0] - 720, top: HERO_C[1] - 540, width: 1440, height: 1080, background: field, opacity: (0.5 + 0.5 * rise) * (1 - p), transform: `scale(${0.95 + 0.05 * rise + 0.03 * hold})` }} />
      <WordBlock text={c.text} app={c.app} theme={s.theme} a={word} out={p} />
      <div style={{ position: 'absolute', inset: 0, transformOrigin: `${q0[0] + q0[2] / 2}px ${q0[1] + q0[3] / 2}px`, transform: `translateY(${(1 - rise) * 44}px) scale(${(0.955 + 0.045 * rise) * (1 + 0.02 * hold * (1 - p))})`, opacity: clamp(rise * 2.2) }}>
        <div style={{ position: 'absolute', left: clip[0], top: clip[1], width: clip[2], height: clip[3], /* @token-registry-ok: 影片轉場：字卡元件展開時，圓角隨鏡頭倍率連續變化到 0 */ borderRadius: radius, boxShadow: ELEV[s.theme], opacity: 1 - p }} />
        <div style={{ position: 'absolute', inset: 0, clipPath: insetOf(clip, radius) }}>
          <UIFrame {...common} src={s.keys[0].src} cam={cam} free meta={meta} />
        </div>
        {c.enter === 'handoff' && local < 0.2 ? (
          <img src={`${ROOT}/cutouts/b_all.png`} style={{ position: 'absolute', left: q0[0], top: q0[1], width: q0[2], height: q0[3], /* @token-registry-ok: 影片轉場：通知卡交接時的圓角依縮放倍率換算，對齊擷取畫面 */ borderRadius: c.radius * kq, opacity: 1 - clamp(local / 0.2) }} />
        ) : null}
      </div>
    </div>
  )
}

/* ───────────────────────── act 1: countdown, flood, burial ───────────────────────── */

function TypeView({ local, dur }: { local: number; dur: number }) {
  const a = prog(local, 0.07, 0.4, ease.out)
  const big = spring(local, 0.14, { stiffness: 190, damping: 24 })
  const unit = spring(local, 0.28, { stiffness: 190, damping: 24 })
  const out = prog(local, dur - 0.16, dur, ease.in)
  return (
    <div style={{ position: 'absolute', inset: 0, background: DARK_BG, display: 'grid', placeItems: 'center' }}>
      <div style={{ textAlign: 'center', transform: `scale(${1 + 0.025 * (local / dur)})`, opacity: 1 - out }}>
        <div style={{ fontFamily: STYLE.cjkDisplay, /* @token-registry-ok: 影片開場：小標 60px 是影片畫面字級，介面字級表不涵蓋 */ fontSize: 60, fontWeight: 500, color: STYLE.titleSub, letterSpacing: '0.16em', opacity: a, transform: `translateY(${(1 - a) * 16}px)` }}>上線倒數</div>
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 20, height: 330, overflow: 'hidden', marginTop: 6 }}>
          <div style={{ /* @token-registry-ok: 影片開場：倒數大數字 330px 是影片標題字級 */ fontSize: 330, fontWeight: 700, letterSpacing: '-0.06em', color: STYLE.ink.dark.text, lineHeight: '330px', transform: `translateY(${(1 - big) * 100}%)` }}>21</div>
          <div style={{ fontFamily: STYLE.cjkDisplay, /* @token-registry-ok: 影片開場：「天」字 120px，與倒數數字是同一組影片排版 */ fontSize: 120, fontWeight: 700, color: STYLE.ink.dark.text, lineHeight: '180px', transform: `translateY(${(1 - unit) * 140}%)` }}>天</div>
        </div>
      </div>
    </div>
  )
}

type Item = { c: string; at: number; x: number; y: number; s: number; r: number; d: number; hero?: boolean }
const FLOOD: Item[] = [
  { c: 'b_dm', at: 0, x: 600, y: 320, s: 1.45, r: -4, d: 0.95 },
  { c: 'b_mention', at: 0.3, x: 1340, y: 290, s: 1.5, r: 3, d: 1 },
  { c: 'b_approvals', at: 0.6, x: 560, y: 780, s: 1.3, r: 2.5, d: 0.9 },
  { c: 'b_forward', at: 0.85, x: 1380, y: 800, s: 1.35, r: -3, d: 0.9 },
  { c: 'b_all', at: 1.1, x: 960, y: 540, s: 2.0, r: 0, d: 1.2, hero: true },
  { c: 'b_mention', at: 1.35, x: 1690, y: 540, s: 0.75, r: 5, d: 0.6 },
  { c: 'b_dm', at: 1.55, x: 230, y: 110, s: 0.7, r: -6, d: 0.55 },
  { c: 'b_approvals', at: 1.75, x: 1720, y: 120, s: 0.7, r: 6, d: 0.55 },
  { c: 'b_forward', at: 1.95, x: 220, y: 960, s: 0.72, r: -5, d: 0.55 },
]
const BANNER_PX: [number, number] = [360, 147]
function FloodView({ local, dur }: { local: number; dur: number }) {
  const camS = lerp(1, 1.06, local / dur)
  const ho = ease.inOutSoft(prog(local, dur - 0.85, dur - 0.05, ease.linear))
  const rush = prog(local, dur - 0.85, dur - 0.3, ease.in)
  const q0 = heroPlacement(BANNER)
  const heroIt = FLOOD.find((x) => x.hero)!
  const nodes = FLOOD.filter((x) => !x.hero).map((it, i) => {
    if (local < it.at) return null
    const sp = spring(local - it.at, 0, { stiffness: 210, damping: 20 })
    const k = KB * it.s
    const [cw, ch] = BANNER_PX
    const drift = local - it.at
    let x = it.x + Math.sin(i * 1.7) * 14 * drift
    let y = it.y - 10 * drift
    const sc = (0.82 + 0.18 * sp) * (1 + rush * (1.2 + it.d))
    x = lerp(x, W / 2 + (x - W / 2) * (1 + rush * 2.2), rush)
    y = lerp(y, H / 2 + (y - H / 2) * (1 + rush * 2.2), rush)
    const far = clamp((0.95 - it.d) / 0.4)
    return (
      <img key={i} src={`${ROOT}/cutouts/${it.c}.png`} style={{
        position: 'absolute', left: 0, top: 0, width: cw * k, height: ch * k, /* @token-registry-ok: 影片合成：湧入的通知卡圓角，是擷取原圖的 8px 乘上縮放倍率 */ borderRadius: 8 * k,
        transform: `translate(${x - (cw * k) / 2}px, ${y - (ch * k) / 2 + (1 - sp) * 60}px) perspective(1600px) rotateY(${((x - W / 2) / W) * -18}deg) rotateX(${((y - H / 2) / H) * 12}deg) rotate(${it.r}deg) scale(${sc})`,
        opacity: clamp(sp * 2) * (1 - rush), filter: `${far > 0.05 ? `blur(${(far * 4).toFixed(1)}px) ` : ''}drop-shadow(0 ${12 * it.d}px ${26 * it.d}px rgba(0,0,0,0.4))`, zIndex: Math.round(it.d * 10),
      }} />
    )
  })
  let hero: ReactNode = null
  if (local >= heroIt.at) {
    const sp = spring(local - heroIt.at, 0, { stiffness: 210, damping: 20 })
    const w = q0[2], h = q0[3]
    const cx = lerp(W / 2, q0[0] + w / 2, ho), cy = lerp(H / 2 + (1 - sp) * 60, q0[1] + h / 2, ho)
    const sc = lerp(0.82 + 0.18 * sp, 1, ho)
    hero = (
      <img src={`${ROOT}/cutouts/b_all.png`} style={{ position: 'absolute', left: cx - w / 2, top: cy - h / 2, width: w, height: h, /* @token-registry-ok: 影片合成：主角通知卡的圓角按擷取原圖比例換算，維持與真實介面一致 */ borderRadius: 8 * (w / BANNER[2]), transform: `scale(${sc})`, opacity: clamp(sp * 2), boxShadow: ELEV.dark, zIndex: 20 }} />
    )
  }
  return (
    <div style={{ position: 'absolute', inset: 0, background: DARK_BG, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', inset: 0, transform: `scale(${camS})`, transformOrigin: '50% 50%' }}>{nodes}</div>
      {hero}
    </div>
  )
}

// The pain: my promise stays in focus while real notifications pile onto it; then everything sinks into the dark.
// No plane is moved, so no edge ever shows: the room defocuses and darkens in place, the pile drifts down and away.
const PILE: { c: string; at: number; x: number; y: number; r: number }[] = [
  { c: 'b_mention', at: 0.8, x: 1250, y: 640, r: -3 },
  { c: 'b_dm', at: 1.05, x: 640, y: 700, r: 2 },
  { c: 'b_approvals', at: 1.3, x: 1450, y: 860, r: 4 },
  { c: 'b_forward', at: 1.5, x: 820, y: 900, r: -2 },
  { c: 'b_mention', at: 1.68, x: 470, y: 860, r: -5 },
  { c: 'b_dm', at: 1.84, x: 1180, y: 900, r: 3 },
  { c: 'b_forward', at: 1.98, x: 960, y: 640, r: -1 },
  { c: 'b_approvals', at: 2.1, x: 1330, y: 780, r: 2 },
  { c: 'b_dm', at: 2.2, x: 700, y: 810, r: -3 },
  { c: 'b_mention', at: 2.3, x: 1560, y: 690, r: 5 },
  { c: 'b_forward', at: 2.38, x: 960, y: 830, r: 0 },
  { c: 'b_approvals', at: 2.45, x: 520, y: 640, r: -4 },
]
const BURY_SINK = 2.9
const buryCam = (() => {
  const ks: [number, Cam][] = [[0, ROOM_PANE], [1.6, [983, 692, 1.6]], [6.4, [983, 700, 1.72]]].map(([t, c]) => [t as number, clampCam(c as Cam)])
  const fx = monotone(ks.map((k) => k[0]), ks.map((k) => k[1][0]))
  const fy = monotone(ks.map((k) => k[0]), ks.map((k) => k[1][1]))
  const fz = monotone(ks.map((k) => k[0]), ks.map((k) => Math.log(k[1][2])))
  return (t: number): Cam => [fx(t), fy(t), Math.exp(fz(t))]
})()
function BuryView({ s, local }: { s: BuryShot; local: number }) {
  const t = local
  const cam = buryCam(t)
  const veil = prog(t, 0, 0.5, ease.inOutSoft)
  const pile = prog(t, 0.8, 2.6, ease.linear)
  const sink = prog(t, BURY_SINK, s.dur - 0.8, ease.inOutSoft)
  const dark = clamp(0.32 * pile + 0.68 * sink)
  const { k, left, top } = frameCam(cam)
  const [bx, by, bw, bh] = REPLY_BUBBLE
  const X = left + (bx - 4) * k, Y = top + (by - 4) * k, X2 = X + (bw + 8) * k, Y2 = Y + (bh + 8) * k
  return (
    <div style={{ position: 'absolute', inset: 0, background: DARK_BG, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', inset: 0, filter: `blur(${(2.2 * pile + 12 * sink).toFixed(2)}px)` }}>
        <UICanvas take={s.take} src={s.src} cam={cam} />
        <div style={{ position: 'absolute', inset: 0, background: '#f7f8fb', opacity: 0.78 * veil, clipPath: `path(evenodd, 'M0,0 H${W} V${H} H0 Z M${X.toFixed(1)},${Y.toFixed(1)} H${X2.toFixed(1)} V${Y2.toFixed(1)} H${X.toFixed(1)} Z')` }} />
      </div>
      <div style={{ position: 'absolute', inset: 0, transform: `translateY(${180 * sink}px) scale(${1 - 0.1 * sink})`, transformOrigin: '50% 80%', filter: sink > 0.01 ? `blur(${(9 * sink).toFixed(2)}px)` : undefined }}>
        {PILE.map((it, i) => {
          if (t < it.at) return null
          const sp = spring(t - it.at, 0, { stiffness: 260, damping: 22 })
          const w = BANNER_PX[0] * 2.0, h = BANNER_PX[1] * 2.0
          return (
            <img key={i} src={`${ROOT}/cutouts/${it.c}.png`} style={{
              position: 'absolute', left: it.x - w / 2, top: it.y - h / 2, width: w, height: h, /* @token-registry-ok: 影片合成：被淹沒段的通知卡放大兩倍，圓角 16px 對應原圖的 8px */ borderRadius: 16,
              transform: `translate(${(1 - sp) * 90}px, ${(1 - sp) * -70}px) rotate(${it.r * sp}deg) scale(${1.08 - 0.08 * sp})`,
              opacity: clamp(sp * 2.5), boxShadow: ELEV.dark,
            }} />
          )
        })}
      </div>
      <div style={{ position: 'absolute', inset: 0, background: STYLE.vignette, opacity: clamp(pile * 0.8 + sink) }} />
      <div style={{ position: 'absolute', inset: 0, background: DARK_BG, opacity: dark }} />
    </div>
  )
}

/* ───────────────────────── payoff: the flow, then the brand ───────────────────────── */

type Tile = { app: App; take: TakeName; src: number; r: Rect; k: number; c: [number, number]; radius: number; emph?: Emph; lift?: Lift }
const TILES: Tile[] = [
  { app: 'chat', take: 'story_chat2', src: 52, r: BANNER, k: 1.55, c: [520, 300], radius: 8 },
  { app: 'ai', take: 'story_flow', src: 300, r: AI_PANEL_TOP, k: 1.1, c: [1400, 300], radius: 12 },
  { app: 'tasks', take: 'story_flow', src: 640, r: NEW_TASK, k: 1.75, c: [520, 790], radius: 10 },
  { app: 'calendar', take: 'story_flow', src: 1340, r: CAL_TILE, k: 1.4, c: [1400, 790], radius: 10 },
]
const tileRect = (tl: Tile): Rect => { const w = tl.r[2] * tl.k, h = tl.r[3] * tl.k; return [tl.c[0] - w / 2, tl.c[1] - h / 2, w, h] }
const TILE_AT = [0.55, 0.9, 1.25]
const RECAP_FOLD = 4.0
function RecapView({ local, metas }: { local: number; metas: Record<string, TakeMeta> }) {
  const ink = INK.light
  const fold = ease.inOutSoft(prog(local, 0, 0.95, ease.linear))
  const conv = prog(local, RECAP_FOLD, RECAP_FOLD + 0.6, ease.inStrong)
  const fadeAll = 1 - prog(local, RECAP_FOLD + 0.3, RECAP_FOLD + 0.55)
  const logo = spring(local - RECAP_FOLD - 0.5, 0, { stiffness: 200, damping: 20 })
  const draw = ease.inOutSoft(prog(local, 1.3, 3.0, ease.linear))
  const rects = TILES.map(tileRect)
  // connector: Chat → AI → Tasks → Calendar
  const [a, b, c, d] = rects
  const path = `M${a[0] + a[2] + 18},${a[1] + a[3] / 2} L${b[0] - 18},${b[1] + b[3] / 2} M${b[0] + b[2] / 2},${b[1] + b[3] + 18} C${b[0] + b[2] / 2},${(b[1] + b[3] + c[1]) / 2 + 40} ${c[0] + c[2] / 2},${(b[1] + b[3] + c[1]) / 2 - 40} ${c[0] + c[2] / 2},${c[1] - 62} M${c[0] + c[2] + 18},${c[1] + c[3] / 2} L${d[0] - 18},${d[1] + d[3] / 2}`
  const L = 3000
  const timeShot = TIME
  const timeCamEnd = planOf(timeShot).cam(timeShot.dur)
  const nodes = TILES.map((tl, i) => {
    const R = rects[i]
    const isCal = i === 3
    const sp = isCal ? 1 : spring(local - TILE_AT[i], 0, { stiffness: 170, damping: 22 })
    if (!isCal && local < TILE_AT[i]) return null
    const cxy: [number, number] = [lerp(R[0] + R[2] / 2, W / 2, conv), lerp(R[1] + R[3] / 2, H / 2, conv)]
    const shrink = 1 - 0.9 * conv
    let clip: Rect, cam: Cam, radius: number, shadowA: number
    if (isCal) {
      const g = unfoldGeo(tl.r, R, timeCamEnd, 1 - fold)
      clip = g.clip; cam = g.cam; radius = tl.radius * (g.q[2] / tl.r[2]) * fold; shadowA = fold
    } else {
      clip = R; cam = camFor(tl.r, R); radius = tl.radius * tl.k; shadowA = 1
    }
    const A = APPS[tl.app]
    const lbl = isCal ? prog(local, 0.7, 1.1, ease.out) : clamp(sp * 1.6)
    return (
      <div key={i} style={{ position: 'absolute', inset: 0, transformOrigin: `${R[0] + R[2] / 2}px ${R[1] + R[3] / 2}px`, transform: `translate(${cxy[0] - (R[0] + R[2] / 2)}px, ${cxy[1] - (R[1] + R[3] / 2) + (1 - sp) * 50}px) scale(${shrink * (0.95 + 0.05 * sp)})`, opacity: clamp(sp * 2.2) * fadeAll }}>
        <div style={{ position: 'absolute', left: R[0], top: R[1] - 52, display: 'flex', alignItems: 'center', gap: 12, opacity: lbl * (1 - conv * 3) }}>
          <A.Icon size={34} strokeWidth={2.1} color={ink.accent} />
          <div style={{ /* @token-registry-ok: 影片回顧：產品名稱 34px 是影片畫面字級，介面字級表不涵蓋 */ fontSize: 34, fontWeight: 600, letterSpacing: '-0.01em', color: ink.text }}>{A.label}</div>
        </div>
        <div style={{ position: 'absolute', left: clip[0], top: clip[1], width: clip[2], height: clip[3], /* @token-registry-ok: 影片回顧：小圖的圓角依縮放倍率換算，與擷取畫面一致 */ borderRadius: radius, boxShadow: ELEV.light, opacity: shadowA }} />
        <div style={{ position: 'absolute', inset: 0, clipPath: insetOf(clip, radius) }}>
          <UIFrame take={tl.take} src={tl.src} cam={cam} free t={100} theme="light" emphs={tl.emph ? [tl.emph] : []} lifts={isCal ? timeShot.lifts : []} meta={metas[tl.take]} />
        </div>
      </div>
    )
  })
  return (
    <div style={{ position: 'absolute', inset: 0, background: LIGHT_BG, overflow: 'hidden' }}>
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0, opacity: fadeAll * (1 - conv) }}>
        <path d={path} fill="none" stroke={STYLE.connector} strokeOpacity={0.55} strokeWidth={3} strokeLinecap="round" strokeDasharray={`${L} ${L}`} strokeDashoffset={L * (1 - draw)} pathLength={L} />
      </svg>
      {nodes}
      {logo > 0.001 ? (
        <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', opacity: clamp(logo * 1.5), transform: `scale(${0.7 + 0.3 * logo})` }}>
          <div style={{ filter: `drop-shadow(0 10px 26px ${BRAND.accent.halo})` }}><BrandLogo size={220} id="recap-logo" /></div>
        </div>
      ) : null}
    </div>
  )
}

function LogoView({ local, dur }: { local: number; dur: number }) {
  const f = local * FPS
  const move = prog(f, 6, 40, ease.inOutSoft)
  const word = prog(f, 14, 48, ease.out)
  const tag = prog(f, 56, 94, ease.out)
  const out = prog(local, dur - 0.55, dur, ease.inOut)
  const size = lerp(220, 124, move)
  const lockupW = 124 + 28 + wordWidth()
  const hx = lerp(W / 2, W / 2 - lockupW / 2 + 62, move)
  const hy = lerp(H / 2, H / 2 - 40, move)
  return (
    <div style={{ position: 'absolute', inset: 0, background: LIGHT_BG }}>
      <div style={{ position: 'absolute', inset: 0, opacity: 1 - out }}>
        <div style={{ position: 'absolute', left: hx - size / 2, top: hy - size / 2, filter: `drop-shadow(0 10px 26px ${BRAND.accent.halo})` }}>
          <BrandLogo size={size} id="end-logo" />
        </div>
        <div style={{ position: 'absolute', left: W / 2 - lockupW / 2 + 124 + 28, top: H / 2 - 40 - 62, height: 124, display: 'flex', alignItems: 'center' }}>
          <div style={{ /* @token-registry-ok: 影片片尾：品牌字 116px 是影片標題字級，介面字級表不涵蓋 */ fontSize: 116, fontWeight: 700, letterSpacing: '-0.045em', color: INK.light.text, lineHeight: 1, transform: `translateX(${(1 - word) * -40}px)`, opacity: word, clipPath: `inset(-20% ${(1 - word) * 100}% -20% 0)` }}>{BRAND.name}</div>
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: H / 2 + 58, textAlign: 'center', /* @token-registry-ok: 影片片尾：tagline 46px 是影片畫面字級，介面字級表不涵蓋 */ fontSize: 46, fontWeight: 500, color: INK.light.sub, letterSpacing: '-0.015em', opacity: tag, transform: `translateY(${(1 - tag) * 14}px)` }}>
          {BRAND.tagline.lead}<GradientText from={BRAND.accent.from} to={BRAND.accent.to}>{BRAND.tagline.accent}</GradientText>
        </div>
      </div>
    </div>
  )
}

/* ───────────────────────── composition ───────────────────────── */

function ShotView({ i, local, metas }: { i: number; local: number; metas: Record<string, TakeMeta> }) {
  const s = SHOTS[i]
  if (s.kind === 'take') return <TakeView s={s} local={local} metas={metas} />
  if (s.kind === 'type') return <TypeView local={local} dur={s.dur} />
  if (s.kind === 'flood') return <FloodView local={local} dur={s.dur} />
  if (s.kind === 'bury') return <BuryView s={s} local={local} />
  if (s.kind === 'recap') return <RecapView local={local} metas={metas} />
  return <LogoView local={local} dur={s.dur} />
}

export function Film({ frame, metas }: { frame: number; metas: Record<string, TakeMeta> }) {
  const cur = shotAt(frame)
  const local = (frame - cur.start) / FPS
  const s = cur.s
  let under: ReactNode = null
  let top: CSSProperties = {}
  if (s.kind === 'take' && s.transIn && cur.i > 0 && local < transLen(s)) {
    const prev = TIMELINE[cur.i - 1]
    const q = local / transLen(s)
    if (s.transIn === 'zoom') {
      const e = ease.inOutSoft(q)
      under = (
        <div style={{ position: 'absolute', inset: 0, transform: `scale(${1 + 0.07 * e})`, filter: `blur(${(7 * e).toFixed(2)}px)`, opacity: 1 - e }}>
          <ShotView i={prev.i} local={(prev.end - prev.start - 1) / FPS} metas={metas} />
        </div>
      )
      top = { opacity: e, transform: `scale(${0.985 + 0.015 * e})` }
    } else {
      const e = ease.inOutSoft(q)
      const r = lerp(0, 2000, e)
      under = <ShotView i={prev.i} local={(prev.end - prev.start - 1) / FPS} metas={metas} />
      const m = `radial-gradient(circle at 50% 50%, #000 ${Math.max(0, r - 700).toFixed(0)}px, transparent ${r.toFixed(0)}px)`
      top = { WebkitMaskImage: m, maskImage: m }
    }
  }
  return (
    <div style={{ position: 'absolute', inset: 0, width: W, height: H, overflow: 'hidden', background: '#000' }}>
      {under}
      <div style={{ position: 'absolute', inset: 0, ...top }}>
        <ShotView i={cur.i} local={local} metas={metas} />
      </div>
    </div>
  )
}

/* ───────────────────────── cues for the score / sound design / narration ───────────────────────── */

export function cutCues(metas: Record<string, TakeMeta>) {
  const out: { t: number; k: string; v?: number | string }[] = []
  const at = (sec: number, k: string, v?: number | string) => out.push({ t: sec, k, v })
  for (const { s, start, end } of TIMELINE) {
    const t0 = start / FPS
    for (const v of s.vo ?? []) at(t0 + v.at, 'vo', v.id)
    if (s.kind === 'type') { at(t0, 'type'); at(end / FPS, 'typeEnd'); continue }
    if (s.kind === 'flood') { FLOOD.forEach((it, i) => at(t0 + it.at, 'notif', i)); at(t0 + s.dur - 0.85, 'rush'); continue }
    if (s.kind === 'bury') {
      PILE.forEach((it, i) => at(t0 + it.at, 'notif', i))
      at(t0, 'buryStart'); at(t0 + BURY_SINK, 'sink'); at(end / FPS, 'buryEnd')
      continue
    }
    if (s.kind === 'recap') {
      at(t0, 'collageClose'); TILE_AT.forEach((a, i) => at(t0 + a, 'notif', i)); at(t0 + RECAP_FOLD, 'suck'); at(t0 + RECAP_FOLD + 0.5, 'hexfill')
      continue
    }
    if (s.kind === 'logo') { at(t0, 'logo'); continue }
    // take
    const H0 = s.card ? s.card.hold + s.card.unfold : 0
    if (s.transIn === 'bloom') at(t0, 'reveal')
    if (s.card) { at(t0, 'word'); at(t0 + H0, 'wordEnd') }
    for (const e of s.emphs ?? []) if (e.brk) { at(t0 + H0 + e.from, 'brk'); at(t0 + H0 + (e.to ?? s.dur), 'unbrk') }
    for (const l of s.lifts ?? []) if (!l.flat && l.from > -1e8) at(t0 + H0 + Math.max(0, l.from), 'glow')
    const meta = metas[s.take]
    const plan = planOf(s)
    const m = meta.marks
    let prevSrc = s.keys[0].src
    let prevDown = 0
    const n = Math.round(s.dur * FPS)
    for (let f = 0; f < n; f++) {
      const tb = f / FPS
      const src = Math.min(meta.frames.length - 1, plan.src(tb).src)
      const cursorA = Math.max(0, ...(s.cursor ?? []).map((w) => winAmt(w, tb)))
      const down = meta.frames[src][2]
      if (down && !prevDown && cursorA > 0.5) at(t0 + H0 + tb, 'click')
      prevDown = down
      const typing = m.typeStart !== undefined && src >= m.typeStart && src < m.send - 6
      if (typing && src !== prevSrc && f % 3 === 0) at(t0 + H0 + tb, 'key')
      for (const [name, mk] of Object.entries(m)) if (src >= mk && prevSrc < mk && name !== 'typeStart' && name !== 'askPerson' && name !== 'compFocus') at(t0 + H0 + tb, name)
      prevSrc = src
    }
  }
  return out.sort((a, b) => a.t - b.t)
}
