// The story film engine: it plays a story (video/src/story/<name>.story.ts, data only; core/story.ts) over frames
// captured from the product. The engine, the camera maths (core/camera.ts) and the checks (core/camlint.ts) are the
// same for every film; a film changes its story file, its style file (src/style/), its take scripts and its
// narration, nothing here (references/edit.md, "換成新故事"). Built in: an EXAMPLE story (story/example.story.ts).
// Every UI pixel is a frame captured from the product (virtual time, 3× scale). Motion rules:
//   • one operation = one continuous take: the camera follows a smooth (monotone cubic) path through keyframes,
//     pacing comes from time-remapping the take, never from cutting it into pieces;
//   • a chapter card holds the real element of the next take, and that element unfolds into the live screen;
//   • the only dissolves are inside a framing that does not change (time passing), and between scenes.
import { useLayoutEffect, useRef, type ComponentType, type CSSProperties, type ReactNode } from 'react'
import { Logo, GradientText } from './ui/primitives.tsx'
import { icons } from 'lucide-react'
import { clamp, ease, lerp, prog, spring } from './lib/anim.ts'

import { dominantColor } from './core/background.ts'
import { FPS, W, H, VIEW, KB, setOutput, planOf, frameCam, camFor, screenOf, lerpRectGeo, lerpRect, intersect, insetOf, type Cam, type Rect } from './core/camera.ts'
import { cardLayout as cardLayoutOf, checkStyle, springOf, transitionLen, transitionOf, wordsCss, type FilmStyle, type MoodStyle, type Words } from './core/style.ts'
import { timeline, winAmt, cutCues as storyCues, lintShots as storyLintShots, FLOOD_RUSH, type TakeMeta } from './core/cues.ts'
import type { CustomShot, Emph, FloodShot, Lift, RecapShot, RecapTile, ScrollFx, Shot, Story, TakeShot, TypeShot } from './core/story.ts'
export { FPS }
export type { TakeMeta }

// Which story plays: ?story=<name> (stills.cjs / render.cjs / cues.cjs / lint.cjs: STORY=<name>); otherwise the film's
// own story, the one *.story.ts in src/story/ whose name does not start with "example"; with none, the example. With
// more than one of its own (the film and its style-comparison story) nothing plays until one is named: never the
// example by accident.
const STORIES = import.meta.glob<Story>('./story/*.story.ts', { eager: true, import: 'default' })
const storyName = (path: string) => path.slice('./story/'.length, -'.story.ts'.length)
const OWN_STORIES = Object.keys(STORIES).map(storyName).filter((n) => !n.startsWith('example'))
export const STORY_NAME = new URLSearchParams(location.search).get('story') || (OWN_STORIES.length === 1 ? OWN_STORIES[0] : OWN_STORIES.length ? '' : 'example')
const STORY_OR_NONE: Story | undefined = STORIES[`./story/${STORY_NAME}.story.ts`]
export function storyProblems(): string[] {
  if (STORY_OR_NONE) {
    // the takes are captured at 60 and the tools count 60 frames a second (stills.cjs, render.cjs, clip.sh, filmcheck.py)
    const fps: number = STORY_OR_NONE.output.fps
    return fps === 60 ? [] : [`故事「${STORY_NAME}」的 output.fps 是 ${fps}：只支援 60（擷取、定格、算圖、混音和驗收都以每秒 60 格計）。`]
  }
  const all = Object.keys(STORIES).map(storyName)
  if (!STORY_NAME) return [`這支片的故事不只一個（${OWN_STORIES.join('、')}），用 ?story=<名稱>（工具用 STORY=<名稱>）指定要播哪一個。`]
  return [`找不到故事「${STORY_NAME}」：src/story/ 裡有 ${all.join('、') || '（沒有任何故事）'}。` + (OWN_STORIES.length > 1 ? `這支片的故事不只一個（${OWN_STORIES.join('、')}），用 ?story=<名稱>（工具用 STORY=<名稱>）指定。` : '')]
}
// main.tsx refuses to boot on storyProblems(); until then the module still has to load, so it falls back to any story
const STORY: Story = STORY_OR_NONE ?? Object.values(STORIES)[0]
// the output size and frame rate come from the story; set before anything below is laid out
setOutput(STORY.output, STORY.capture)
export const OUTPUT = STORY.output

// Brand in the film (story.brand): the filmmaker decides whether to change it; a product's defaults live in its own
// facts file (docs/film/product-facts.md in the product repo, see references/product-facts-template.md).
//   name       the wordmark on the end card
//   wordWidth  width of that wordmark in px, set in the style's type.brandWord on a 1080 px short side; null measures it in
//              the browser (keep null when the name or the style's brandWord changes)
//   logo       null = the example's placeholder mark (ui/primitives Logo); a product film sets its own logo file under
//              cap/out, e.g. 'brand/logo.svg'
//   accent     the tagline's accent gradient and the soft halo under the logo: change them with the logo
export const BRAND = STORY.brand
let measuredWord: number | null = null
function wordWidth() {
  const S = typeScale()
  if (BRAND.wordWidth !== null) return BRAND.wordWidth * S
  if (measuredWord === null) {
    const w = look().type.brandWord, css = wordsCss(look(), w, S)
    const ctx = document.createElement('canvas').getContext('2d')!
    ctx.font = `${css.fontWeight} ${css.fontSize}px ${css.fontFamily}`
    ctx.letterSpacing = `${w.tracking * w.size * S}px`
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

export const TAKES = STORY.takes
// The style this film plays in (story.style): a file under src/style/, chosen with the owner from 2–3 directions with
// stills before editing starts (references/story.md, "風格"). 'example' is the example story's own style.
export const FILM_STYLE: string = STORY.style

// a chapter (story.chapters): its label and its lucide-react icon, shown on the chapter card and on the recap
type IconType = (typeof icons)[keyof typeof icons]
function chapterOf(app: string): { label: string; Icon: IconType } {
  const c = STORY.chapters[app]
  return { label: c.label, Icon: icons[c.icon as keyof typeof icons] }
}

// Everything drawn around the real UI takes its look from the film's style (core/style.ts); the engine has no look
// of its own and no fallback. ?style=<name> renders another style file over the same story, for the 2–3 directions
// of a proposal (stills.cjs: STYLE=<name>). main.tsx refuses to boot until styleProblems() is empty.
type MoodName = string // a mood defined by the film's style (`moods` in its style file)
const STYLES = import.meta.glob<FilmStyle>('./style/*.ts', { eager: true, import: 'default' })
const STYLE_NAME = new URLSearchParams(location.search).get('style') || FILM_STYLE
const STYLE: FilmStyle | undefined = STYLES[`./style/${STYLE_NAME}.ts`]
export function styleProblems(): string[] {
  return checkStyle(STYLE, STYLE_NAME, SHOTS.map((s) => s.mood), TAKES)
}
// only read while rendering, after boot has checked the style: every mood a shot names is defined
export const look = (): FilmStyle => STYLE!
export const moodOf = (m: MoodName): MoodStyle => STYLE!.moods[m]
// a spring of the engine at the style's tempo (core/style.ts springOf); the base values are the first approved film's
const springAt = (base: { stiffness: number; damping: number }) => springOf(look(), base)
// the CSS of one of the style's runs of words at this output (core/style.ts wordsCss)
const wordsAt = (w: Words) => wordsCss(look(), w, typeScale())

// Views only one film has (story/custom/<view>.tsx, default export): a custom shot names its view
export type CustomViewProps = { s: CustomShot; local: number; metas: Record<string, TakeMeta> }
const CUSTOM = import.meta.glob<ComponentType<CustomViewProps>>('./story/custom/*.tsx', { eager: true, import: 'default' })
export function customProblems(): string[] {
  return SHOTS.flatMap((s) => (s.kind === 'custom' && !CUSTOM[`./story/custom/${s.view}.tsx`] ? [`故事的客製鏡頭「${s.view}」沒有對應的 src/story/custom/${s.view}.tsx。`] : []))
}

/* ───────────────────────── shots ───────────────────────── */

export const SHOTS: Shot[] = STORY.shots
export const TIMELINE = timeline(STORY)
export const TOTAL_FRAMES = TIMELINE[TIMELINE.length - 1].end
const shotAt = (frame: number) => TIMELINE.find((x) => frame >= x.start && frame < x.end) ?? TIMELINE[TIMELINE.length - 1]
const shotByName = (name: string) => SHOTS.find((s): s is TakeShot => s.kind === 'take' && s.card?.text === name)

/* ───────────────────────── image cache ───────────────────────── */

const pad = (n: number) => String(n).padStart(5, '0')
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
export const frameUrl = (take: string, f: number) => `${ROOT}/${take}/f${pad(f)}.jpg`
export const cutoutUrl = (c: string) => `${ROOT}/cutouts/${c}.png`
export async function preloadCutouts() {
  await Promise.all(STORY.cutouts.map((c) => want(cutoutUrl(c)).decode().catch(() => {})))
}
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
  if (s.kind === 'custom') return (s.frames ?? []).map(([tk, f]) => frameUrl(tk, f))
  if (s.kind === 'recap') return s.tiles.map((tl) => frameUrl(tl.take, tl.src))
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
// how long the transition into a take shot lasts: the style decides (core/style.ts transitions), the story says where
const transLen = (s: TakeShot) => transitionLen(look(), s.transIn)

/* ───────────────────────── drawing primitives ───────────────────────── */

type RegionLayer = { src: number; rows: [number, number]; dy: number; alpha: number }
type RegionDraw = { region: Rect; layers: RegionLayer[] }
const fxChromeSrc = (fx: ScrollFx, t: number, n: number) => Math.min(n - 1, fx.before + Math.round((t - fx.at) * FPS))
// the background of a region of a captured frame (core/background.ts), read from 64×64 of its own pixels
const regionBgs = new Map<string, string>()
function regionBg(img: HTMLImageElement, url: string, [rx, ry, rw, rh]: Rect, D: number) {
  const key = `${url}|${rx},${ry},${rw},${rh}`
  let bg = regionBgs.get(key)
  if (bg === undefined) {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const x = c.getContext('2d', { willReadFrequently: true })!
    x.imageSmoothingEnabled = false
    x.drawImage(img, rx * D, ry * D, rw * D, rh * D, 0, 0, 64, 64)
    bg = dominantColor(x.getImageData(0, 0, 64, 64).data)
    regionBgs.set(key, bg)
  }
  return bg
}
export function UICanvas({ take, src, cam, style, free = false, shift, regionDraws }: { take: string; src: number; cam: Cam; style?: CSSProperties; free?: boolean; shift?: { region: Rect; dy: number }; regionDraws?: RegionDraw[] }) {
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
      ctx.fillStyle = regionBg(img, url, shift.region, D); ctx.fillRect(X, Y, Wd, Hd)
      ctx.drawImage(img, rx * D, ry * D, rw * D, rh * D, X, Y + shift.dy * ky, Wd, Hd)
      ctx.restore()
    }
    for (const rd of regionDraws ?? []) {
      const regionDraw = rd
      const [rx, ry, rw, rh] = regionDraw.region
      const X = (rx - sx0) * kx, Y = (ry - sy0) * ky, Wd = rw * kx, Hd = rh * ky
      ctx.save()
      ctx.beginPath(); ctx.rect(X, Y, Wd, Hd); ctx.clip()
      const bgUrl = frameUrl(take, regionDraw.layers[0].src), bgImg = cache.get(bgUrl)
      ctx.fillStyle = bgImg?.naturalWidth ? regionBg(bgImg, bgUrl, regionDraw.region, D) : regionBg(img, url, regionDraw.region, D)
      ctx.fillRect(X, Y, Wd, Hd)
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

function liftAmt(l: Lift, t: number) {
  if (t < l.from) return 0
  let a = l.from <= -1e8 ? 1 : l.flat ? prog(t, l.from, l.from + 0.3, ease.out) : spring(t - l.from, 0, springAt({ stiffness: 150, damping: 21 }))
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
export function UIFrame({ take, src, cam, free = false, t, lifts = [], emphs = [], cursorA = 0, meta, mood, shift, regionDraws }: {
  take: string; src: number; cam: Cam; free?: boolean; t: number; lifts?: Lift[]; emphs?: Emph[]; cursorA?: number; meta?: TakeMeta; mood: MoodName; shift?: { region: Rect; dy: number }; regionDraws?: RegionDraw[]
}) {
  const { k, left, top } = frameCam(cam, free), { scrim: SCRIM } = moodOf(mood), SHADOW = look().liftShadowRgb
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
    const scrim = (l.scrim ?? SCRIM.amount) * lpc
    layers.push(<div key={`s${i}`} style={{ position: 'absolute', inset: 0, background: `rgba(${l.flat ? SCRIM.flatRgb : SCRIM.rgb},${scrim.toFixed(3)})` }} />)
    layers.push(
      <div key={`l${i}`} style={{ position: 'absolute', inset: 0, transformOrigin: `${sx + sw / 2}px ${sy + sh / 2}px`, transform: `translateY(${ty}px) scale(${sc})` }}>
        <div style={{ position: 'absolute', left: sx, top: sy, width: sw, height: sh, /* @token-registry-ok: 影片合成：浮起元件的圓角跟著鏡頭縮放倍率換算，不是介面元件的圓角 */ borderRadius: r, boxShadow: l.flat
          ? `0 0 0 1px rgba(${SHADOW},${(0.08 * lpc).toFixed(3)}), 0 0 36px rgba(${SHADOW},${(0.10 * lpc).toFixed(3)})`
          : `0 0 0 1px rgba(${SHADOW},${(0.06 * lpc).toFixed(3)}), 0 ${2 * lp}px ${4 * lp}px rgba(${SHADOW},${(0.06 * lpc).toFixed(3)}), 0 ${20 * lp}px ${48 * lp}px -${12 * lp}px rgba(${SHADOW},${(0.3 * lpc).toFixed(3)})` }} />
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

// Where the card puts the element and the words: the style's card.layout (core/style.ts cardLayout). Type sizes follow
// the short side (1080 = 1).
const cardLayout = () => cardLayoutOf(look(), W, H)
function typeScale() { return Math.min(W, H) / 1080 }
function heroPlacement(r: Rect): Rect {
  const { heroC, heroMax } = cardLayout()
  const k = Math.min(heroMax[0] / r[2], heroMax[1] / r[3])
  const w = r[2] * k, h = r[3] * k
  return [heroC[0] - w / 2, heroC[1] - h / 2, w, h]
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

// the card's words, as the style's card form shows them: the chapter's icon and name, the big word, its full stop
function WordBlock({ text, app, mood, a, out }: { text: string; app: string; mood: MoodName; a: number; out: number }) {
  const { ink } = moodOf(mood), { cardDot, card, type } = look()
  const A = chapterOf(app)
  const eye = clamp(a * 1.4)
  const { word, big } = cardLayout(), S = typeScale()
  const label = wordsAt(type.chapterLabel), bigWord = wordsAt(type.chapterWord), leading = type.chapterWord.leading * S
  return (
    <div style={{ position: 'absolute', inset: 0, transform: `translateX(${-90 * out}px)`, opacity: clamp(1 - out * 1.8) }}>
      {card.label ? (
        <div style={{ position: 'absolute', left: word[0], top: word[1], display: 'flex', alignItems: 'center', gap: 16 * S, opacity: eye, transform: `translateY(${(1 - eye) * 14}px)` }}>
          <A.Icon size={label.fontSize} strokeWidth={2.1} color={ink.accent} />
          <div style={{ ...label, /* @token-registry-ok: 影片字卡：App 名稱的字級來自這支片的風格檔，是 1080p 影片畫面的字級，DS 介面字級表不涵蓋 */ fontSize: label.fontSize, color: ink.accentText }}>{A.label}</div>
        </div>
      ) : null}
      {card.word ? (
        <div style={{ position: 'absolute', left: big[0], top: big[1], height: leading, overflow: 'hidden', paddingRight: 40 * S }}>
          <div style={{ ...bigWord, /* @token-registry-ok: 影片字卡：章節大字的字級來自這支片的風格檔，是影片標題級字級，DS 介面字級表不涵蓋 */ fontSize: bigWord.fontSize, color: ink.text, lineHeight: `${leading}px`, transform: `translateY(${(1 - a) * 100}%)` }}>
            {text}
            {card.dot ? <span style={{ opacity: clamp((a - 0.6) * 2.5) }}><GradientText from={cardDot.from} to={cardDot.to}>.</GradientText></span> : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}

function TakeView({ s, local, metas }: { s: TakeShot; local: number; metas: Record<string, TakeMeta> }) {
  const meta = metas[s.take], M = moodOf(s.mood)
  const plan = planOf(s)
  const H0 = s.card ? s.card.hold : 0, U = s.card ? s.card.unfold : 0
  const t = local - H0 - U
  const common = { take: s.take, t, lifts: s.lifts, emphs: s.emphs, mood: s.mood }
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
        <div style={{ position: 'absolute', inset: 0, background: M.bg }}>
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
        <div style={{ position: 'absolute', inset: 0, background: M.bg }}>
          <UIFrame {...common} src={src} cam={cam} cursorA={cursorA} meta={meta} regionDraws={[regionDraw]} />
        </div>
      )
    }
    return (
      <div style={{ position: 'absolute', inset: 0, background: M.bg }}>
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
  const word = spring(local, 0.05, springAt({ stiffness: 260, damping: 28 }))
  const rise = c.enter === 'rise' ? spring(local, 0.12, springAt({ stiffness: 150, damping: 22 })) : 1
  const field = M.cardField
  const hold = clamp(local / Math.max(0.01, H0))
  const L = cardLayout()
  return (
    <div style={{ position: 'absolute', inset: 0, background: M.bg, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', left: L.heroC[0] - L.field[0] / 2, top: L.heroC[1] - L.field[1] / 2, width: L.field[0], height: L.field[1], background: field, opacity: (0.5 + 0.5 * rise) * (1 - p), transform: `scale(${0.95 + 0.05 * rise + 0.03 * hold})` }} />
      <WordBlock text={c.text} app={c.app} mood={s.mood} a={word} out={p} />
      <div style={{ position: 'absolute', inset: 0, transformOrigin: `${q0[0] + q0[2] / 2}px ${q0[1] + q0[3] / 2}px`, transform: `translateY(${(1 - rise) * 44}px) scale(${(0.955 + 0.045 * rise) * (1 + 0.02 * hold * (1 - p))})`, opacity: clamp(rise * 2.2) }}>
        <div style={{ position: 'absolute', left: clip[0], top: clip[1], width: clip[2], height: clip[3], /* @token-registry-ok: 影片轉場：字卡元件展開時，圓角隨鏡頭倍率連續變化到 0 */ borderRadius: radius, boxShadow: M.elev, opacity: 1 - p }} />
        <div style={{ position: 'absolute', inset: 0, clipPath: insetOf(clip, radius) }}>
          <UIFrame {...common} src={s.keys[0].src} cam={cam} free meta={meta} />
        </div>
        {c.enter === 'handoff' && c.handoff && local < 0.2 ? (
          <img src={cutoutUrl(c.handoff)} style={{ position: 'absolute', left: q0[0], top: q0[1], width: q0[2], height: q0[3], /* @token-registry-ok: 影片轉場：通知卡交接時的圓角依縮放倍率換算，對齊擷取畫面 */ borderRadius: c.radius * kq, opacity: 1 - clamp(local / 0.2) }} />
        ) : null}
      </div>
    </div>
  )
}

/* ───────────────────────── title, flood ───────────────────────── */

function TypeView({ s, local }: { s: TypeShot; local: number }) {
  const { mood, dur, title } = s
  const M = moodOf(mood), { titleSub, type } = look(), a = prog(local, 0.07, 0.4, ease.out)
  const big = spring(local, 0.14, springAt({ stiffness: 190, damping: 24 }))
  const unit = spring(local, 0.28, springAt({ stiffness: 190, damping: 24 }))
  const out = prog(local, dur - 0.16, dur, ease.in)
  const S = typeScale()
  const eyebrow = wordsAt(type.titleEyebrow), bigWords = wordsAt(type.titleBig), unitWords = wordsAt(type.titleUnit)
  return (
    <div style={{ position: 'absolute', inset: 0, background: M.bg, display: 'grid', placeItems: 'center' }}>
      <div style={{ textAlign: 'center', transform: `scale(${1 + 0.025 * (local / dur)})`, opacity: 1 - out }}>
        <div style={{ ...eyebrow, /* @token-registry-ok: 影片開場：小標的字級來自這支片的風格檔，是影片畫面字級，介面字級表不涵蓋 */ fontSize: eyebrow.fontSize, color: titleSub, opacity: a, transform: `translateY(${(1 - a) * 16}px)` }}>{title.eyebrow}</div>
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 20 * S, height: type.titleBig.leading * S, overflow: 'hidden', marginTop: 6 * S }}>
          <div style={{ ...bigWords, /* @token-registry-ok: 影片開場：倒數大數字的字級來自這支片的風格檔，是影片標題字級 */ fontSize: bigWords.fontSize, color: M.ink.text, lineHeight: `${type.titleBig.leading * S}px`, transform: `translateY(${(1 - big) * 100}%)` }}>{title.big}</div>
          {title.unit ? <div style={{ ...unitWords, /* @token-registry-ok: 影片開場：單位字的字級來自這支片的風格檔，與倒數數字是同一組影片排版 */ fontSize: unitWords.fontSize, color: M.ink.text, lineHeight: `${type.titleUnit.leading * S}px`, transform: `translateY(${(1 - unit) * 140}%)` }}>{title.unit}</div> : null}
        </div>
      </div>
    </div>
  )
}

function FloodView({ s, local }: { s: FloodShot; local: number }) {
  const { mood, dur, items } = s
  const M = moodOf(mood), camS = lerp(1, 1.06, local / dur)
  const ho = ease.inOutSoft(prog(local, dur - FLOOD_RUSH, dur - 0.05, ease.linear))
  const rush = prog(local, dur - FLOOD_RUSH, dur - 0.3, ease.in)
  const q0 = heroPlacement(s.heroRect)
  const heroIt = items.find((x) => x.hero)
  const nodes = items.filter((x) => !x.hero).map((it, i) => {
    if (local < it.at) return null
    const sp = spring(local - it.at, 0, springAt({ stiffness: 210, damping: 20 }))
    const k = KB * it.s
    const [cw, ch] = s.size
    const drift = local - it.at
    let x = it.x + Math.sin(i * 1.7) * 14 * drift
    let y = it.y - 10 * drift
    const sc = (0.82 + 0.18 * sp) * (1 + rush * (1.2 + it.d))
    x = lerp(x, W / 2 + (x - W / 2) * (1 + rush * 2.2), rush)
    y = lerp(y, H / 2 + (y - H / 2) * (1 + rush * 2.2), rush)
    const far = clamp((0.95 - it.d) / 0.4)
    return (
      <img key={i} src={cutoutUrl(it.c)} style={{
        position: 'absolute', left: 0, top: 0, width: cw * k, height: ch * k, /* @token-registry-ok: 影片合成：湧入的通知卡圓角，是擷取原圖的 8px 乘上縮放倍率 */ borderRadius: 8 * k,
        transform: `translate(${x - (cw * k) / 2}px, ${y - (ch * k) / 2 + (1 - sp) * 60}px) perspective(1600px) rotateY(${((x - W / 2) / W) * -18}deg) rotateX(${((y - H / 2) / H) * 12}deg) rotate(${it.r}deg) scale(${sc})`,
        opacity: clamp(sp * 2) * (1 - rush), filter: `${far > 0.05 ? `blur(${(far * 4).toFixed(1)}px) ` : ''}drop-shadow(0 ${12 * it.d}px ${26 * it.d}px rgba(0,0,0,0.4))`, zIndex: Math.round(it.d * 10),
      }} />
    )
  })
  let hero: ReactNode = null
  if (heroIt && local >= heroIt.at) {
    const sp = spring(local - heroIt.at, 0, springAt({ stiffness: 210, damping: 20 }))
    const w = q0[2], h = q0[3]
    const cx = lerp(W / 2, q0[0] + w / 2, ho), cy = lerp(H / 2 + (1 - sp) * 60, q0[1] + h / 2, ho)
    const sc = lerp(0.82 + 0.18 * sp, 1, ho)
    hero = (
      <img src={cutoutUrl(heroIt.c)} style={{ position: 'absolute', left: cx - w / 2, top: cy - h / 2, width: w, height: h, /* @token-registry-ok: 影片合成：主角通知卡的圓角按擷取原圖比例換算，維持與真實介面一致 */ borderRadius: 8 * (w / s.heroRect[2]), transform: `scale(${sc})`, opacity: clamp(sp * 2), boxShadow: M.elev, zIndex: 20 }} />
    )
  }
  return (
    <div style={{ position: 'absolute', inset: 0, background: M.bg, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', inset: 0, transform: `scale(${camS})`, transformOrigin: '50% 50%' }}>{nodes}</div>
      {hero}
    </div>
  )
}

/* ───────────────────────── payoff: the recap, then the brand ───────────────────────── */

const tileRect = (tl: RecapTile): Rect => { const w = tl.r[2] * tl.k, h = tl.r[3] * tl.k; return [tl.c[0] - w / 2, tl.c[1] - h / 2, w, h] }
// the connector joins the tiles in story order: side by side → a straight line between the facing edges; on the next
// row → an S-curve from the bottom of one to just above the next one's label
function connectorPath(rects: Rect[]) {
  const parts: string[] = []
  for (let i = 0; i + 1 < rects.length; i++) {
    const a = rects[i], b = rects[i + 1]
    const sameRow = Math.abs(a[1] + a[3] / 2 - (b[1] + b[3] / 2)) < Math.min(a[3], b[3]) / 2
    if (sameRow && b[0] >= a[0]) parts.push(`M${a[0] + a[2] + 18},${a[1] + a[3] / 2} L${b[0] - 18},${b[1] + b[3] / 2}`)
    else if (sameRow) parts.push(`M${a[0] - 18},${a[1] + a[3] / 2} L${b[0] + b[2] + 18},${b[1] + b[3] / 2}`)
    else parts.push(`M${a[0] + a[2] / 2},${a[1] + a[3] + 18} C${a[0] + a[2] / 2},${(a[1] + a[3] + b[1]) / 2 + 40} ${b[0] + b[2] / 2},${(a[1] + a[3] + b[1]) / 2 - 40} ${b[0] + b[2] / 2},${b[1] - 62}`)
  }
  return parts.join(' ')
}
function RecapView({ s, local, metas }: { s: RecapShot; local: number; metas: Record<string, TakeMeta> }) {
  const { mood, tiles, fold: FOLD } = s
  const M = moodOf(mood), { ink } = M, recapLabel = wordsAt(look().type.recapLabel)
  const fold = ease.inOutSoft(prog(local, 0, 0.95, ease.linear))
  const conv = prog(local, FOLD, FOLD + 0.6, ease.inStrong)
  const fadeAll = 1 - prog(local, FOLD + 0.3, FOLD + 0.55)
  const logo = spring(local - FOLD - 0.5, 0, springAt({ stiffness: 200, damping: 20 }))
  const draw = ease.inOutSoft(prog(local, 1.3, 3.0, ease.linear))
  const rects = tiles.map(tileRect)
  const path = connectorPath(rects)
  const L = 3000
  // the landing tile unfolds back from the end of the shot it names (the last chapter, still on screen)
  const landShot = s.landing ? shotByName(s.landing.shot) : undefined
  const landCamEnd = landShot ? planOf(landShot).cam(landShot.dur) : undefined
  const S = typeScale()
  const nodes = tiles.map((tl, i) => {
    const R = rects[i]
    const isLanding = !!landShot && i === s.landing!.tile
    const timeAt = tl.at ?? 0
    const sp = isLanding ? 1 : spring(local - timeAt, 0, springAt({ stiffness: 170, damping: 22 }))
    if (!isLanding && local < timeAt) return null
    const cxy: [number, number] = [lerp(R[0] + R[2] / 2, W / 2, conv), lerp(R[1] + R[3] / 2, H / 2, conv)]
    const shrink = 1 - 0.9 * conv
    let clip: Rect, cam: Cam, radius: number, shadowA: number
    if (isLanding) {
      const g = unfoldGeo(tl.r, R, landCamEnd!, 1 - fold)
      clip = g.clip; cam = g.cam; radius = tl.radius * (g.q[2] / tl.r[2]) * fold; shadowA = fold
    } else {
      clip = R; cam = camFor(tl.r, R); radius = tl.radius * tl.k; shadowA = 1
    }
    const A = chapterOf(tl.app)
    const lbl = isLanding ? prog(local, 0.7, 1.1, ease.out) : clamp(sp * 1.6)
    return (
      <div key={i} style={{ position: 'absolute', inset: 0, transformOrigin: `${R[0] + R[2] / 2}px ${R[1] + R[3] / 2}px`, transform: `translate(${cxy[0] - (R[0] + R[2] / 2)}px, ${cxy[1] - (R[1] + R[3] / 2) + (1 - sp) * 50}px) scale(${shrink * (0.95 + 0.05 * sp)})`, opacity: clamp(sp * 2.2) * fadeAll }}>
        <div style={{ position: 'absolute', left: R[0], top: R[1] - 52 * S, display: 'flex', alignItems: 'center', gap: 12 * S, opacity: lbl * (1 - conv * 3) }}>
          <A.Icon size={recapLabel.fontSize} strokeWidth={2.1} color={ink.accent} />
          <div style={{ ...recapLabel, /* @token-registry-ok: 影片回顧：產品名稱的字級來自這支片的風格檔，是影片畫面字級，介面字級表不涵蓋 */ fontSize: recapLabel.fontSize, color: ink.text }}>{A.label}</div>
        </div>
        <div style={{ position: 'absolute', left: clip[0], top: clip[1], width: clip[2], height: clip[3], /* @token-registry-ok: 影片回顧：小圖的圓角依縮放倍率換算，與擷取畫面一致 */ borderRadius: radius, boxShadow: M.elev, opacity: shadowA }} />
        <div style={{ position: 'absolute', inset: 0, clipPath: insetOf(clip, radius) }}>
          <UIFrame take={tl.take} src={tl.src} cam={cam} free t={100} mood={mood} emphs={tl.emph ? [tl.emph] : []} lifts={isLanding ? landShot!.lifts : []} meta={metas[tl.take]} />
        </div>
      </div>
    )
  })
  return (
    <div style={{ position: 'absolute', inset: 0, background: M.bg, overflow: 'hidden' }}>
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0, opacity: fadeAll * (1 - conv) }}>
        <path d={path} fill="none" stroke={look().connector} strokeOpacity={0.55} strokeWidth={3} strokeLinecap="round" strokeDasharray={`${L} ${L}`} strokeDashoffset={L * (1 - draw)} pathLength={L} />
      </svg>
      {nodes}
      {logo > 0.001 ? (
        <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', opacity: clamp(logo * 1.5), transform: `scale(${0.7 + 0.3 * logo})` }}>
          <div style={{ filter: `drop-shadow(0 ${10 * S}px ${26 * S}px ${BRAND.accent.halo})` }}><BrandLogo size={220 * S} id="recap-logo" /></div>
        </div>
      ) : null}
    </div>
  )
}

// the end card: logo, wordmark and tagline. Its sizes follow the output's short side like every other card (1080 = 1).
function LogoView({ mood, local, dur }: { mood: MoodName; local: number; dur: number }) {
  const M = moodOf(mood), f = local * FPS, S = typeScale(), { type } = look()
  const brandWord = wordsAt(type.brandWord), tagline = wordsAt(type.tagline)
  const move = prog(f, 6, 40, ease.inOutSoft)
  const word = prog(f, 14, 48, ease.out)
  const tag = prog(f, 56, 94, ease.out)
  const out = prog(local, dur - 0.55, dur, ease.inOut)
  const size = lerp(220 * S, 124 * S, move)
  const mark = 124 * S, gap = 28 * S
  const lockupW = mark + gap + wordWidth()
  const hx = lerp(W / 2, W / 2 - lockupW / 2 + 62 * S, move)
  const hy = lerp(H / 2, H / 2 - 40 * S, move)
  return (
    <div style={{ position: 'absolute', inset: 0, background: M.bg }}>
      <div style={{ position: 'absolute', inset: 0, opacity: 1 - out }}>
        <div style={{ position: 'absolute', left: hx - size / 2, top: hy - size / 2, filter: `drop-shadow(0 ${10 * S}px ${26 * S}px ${BRAND.accent.halo})` }}>
          <BrandLogo size={size} id="end-logo" />
        </div>
        <div style={{ position: 'absolute', left: W / 2 - lockupW / 2 + mark + gap, top: H / 2 - 40 * S - 62 * S, height: mark, display: 'flex', alignItems: 'center' }}>
          <div style={{ ...brandWord, /* @token-registry-ok: 影片片尾：品牌字的字級來自這支片的風格檔，是影片標題字級，介面字級表不涵蓋 */ fontSize: brandWord.fontSize, color: M.ink.text, lineHeight: 1, transform: `translateX(${(1 - word) * -40 * S}px)`, opacity: word, /* 字距是負的時候，盒子比最後一個字母窄：露到底時右邊要多留一個字距 */ clipPath: `inset(-20% calc(${(1 - word) * 100}% - ${word * Math.max(0, -look().type.brandWord.tracking)}em) -20% 0)` }}>{BRAND.name}</div>
        </div>
        <div style={{ ...tagline, position: 'absolute', left: 0, right: 0, top: H / 2 + 58 * S, textAlign: 'center', /* @token-registry-ok: 影片片尾：tagline 的字級來自這支片的風格檔，是影片畫面字級，介面字級表不涵蓋 */ fontSize: tagline.fontSize, color: M.ink.sub, opacity: tag, transform: `translateY(${(1 - tag) * 14 * S}px)` }}>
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
  if (s.kind === 'type') return <TypeView s={s} local={local} />
  if (s.kind === 'flood') return <FloodView s={s} local={local} />
  if (s.kind === 'custom') { const View = CUSTOM[`./story/custom/${s.view}.tsx`]; return <View s={s} local={local} metas={metas} /> }
  if (s.kind === 'recap') return <RecapView s={s} local={local} metas={metas} />
  return <LogoView mood={s.mood} local={local} dur={s.dur} />
}

export function Film({ frame, metas }: { frame: number; metas: Record<string, TakeMeta> }) {
  const cur = shotAt(frame)
  const local = (frame - cur.start) / FPS
  const s = cur.s
  let under: ReactNode = null
  let top: CSSProperties = {}
  // the transition into a take shot: the story's transIn says where and what for, the style how it looks and how long
  const tr = s.kind === 'take' ? transitionOf(look(), s.transIn) : undefined
  if (tr && cur.i > 0 && local < tr.dur) {
    const prev = TIMELINE[cur.i - 1]
    const q = local / tr.dur
    if (tr.kind === 'zoom') {
      const e = ease.inOutSoft(q)
      // the last frame stays opaque and the new shot fades in over it: fading both let the black behind them through
      // (a quarter darker halfway, on a background that is the same before and after)
      under = (
        <div style={{ position: 'absolute', inset: 0, transform: `scale(${1 + 0.07 * e})`, filter: `blur(${(7 * e).toFixed(2)}px)` }}>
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

/* ───────────────────────── cues and lint: core/cues.ts, over this story ───────────────────────── */

export const cutCues = (metas: Record<string, TakeMeta>) => storyCues(STORY, metas)
export const lintShots = (metas: Record<string, TakeMeta>) => storyLintShots(STORY, metas)
// what score.py arranges the music and the sound effects by (cues.cjs writes it next to the cue list as sound.json)
export const SOUND = STORY.sound
