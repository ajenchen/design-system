// Film style: the look of everything drawn around the real UI — colours and moods, the type (faces, sizes, weights),
// the chapter card's form and layout, the transitions and the motion's tempo. The engine has no look of its own and
// no fallback value: a film declares its style in src/style/<name>.ts, chosen with the owner from 2–3 directions with
// stills before editing starts (references/story.md, "風格"), and names it in the film's story file (story.style,
// video/src/story/<name>.story.ts). Without one the engine stops at boot, and lint.cjs / stills.cjs / cues.cjs /
// render.cjs print why and exit 1. The quality floor (references/quality-bar.md) is not part of a style: it holds
// for every style. Colours written 'r,g,b' are used with a changing alpha. Pure data and pure functions (no React),
// so node can check a style too (scripts/tests/test_story_engine.mjs).

export type Ink = { text: string; accent: string; accentText: string; sub: string }

// One mood of the story. Shots name the mood they play in (`mood: 'tension'`); how the turn shows on screen is the
// style's choice (light against dark, warm against cool, airy against dense…), not a fixed dark / light pair.
export type MoodStyle = {
  bg: string        // behind the real UI, chapter cards and titles
  elev: string      // a card-sized element sitting on bg: hairline + short soft shadow
  ink: Ink          // words on bg: chapter word, app label and icon, sub lines
  cardField: string // soft light behind the element on a chapter card
  // what dims the rest of the frame under a lift ('r,g,b'): rgb under a lifted element, flatRgb under a pinned
  // panel (a `flat` lift); amount is used when the lift sets no `scrim` of its own
  scrim: { rgb: string; flatRgb: string; amount: number }
}

// A run of words the engine draws. face: the style's `fonts.text` or `fonts.display`; size: px on a 1080 px short
// side (the engine scales it with the output's short side); weight: the CSS font weight; tracking: letter spacing in
// em (0 = the face's own spacing).
export type Words = { face: 'text' | 'display'; size: number; weight: number; tracking: number }
// Big words in a box of their own (they rise into it): leading = the line height and the height of the box, px on a
// 1080 px short side.
export type BigWords = Words & { leading: number }
export type FilmType = {
  chapterLabel: Words   // chapter card: the chapter's name next to its icon (the icon is as big as the words)
  chapterWord: BigWords // chapter card: the big word
  titleEyebrow: Words   // opening title: the small line above the big words
  titleBig: BigWords    // opening title: the big word (e.g. a number)
  titleUnit: BigWords   // opening title: its unit
  recapLabel: Words     // recap: the chapter's name above its tile (the icon is as big as the words)
  brandWord: Words      // end card: the wordmark (story.brand.name)
  tagline: Words        // end card: the tagline
}

// The chapter card's form. layout: 'side' = the words on the left, the element on the right (a frame taller than wide
// has no room beside it and stacks); 'stack' = the words on top, the element centred under them. label / word / dot:
// whether the card shows the chapter's icon and name, the big word, the full stop after it. hero: how much room the
// element may take (1 = the room of the first approved film; the element keeps its own proportions).
export type CardForm = { layout: 'side' | 'stack'; label: boolean; word: boolean; dot: boolean; hero: number }

// A transition into a take shot. The story says where one happens and what it is for (a take's transIn: 'zoom' = a
// change of scene, 'bloom' = the turn, where the music's reveal starts too); the style says how it looks and how long
// it takes. kind: 'zoom' = the last frame scales up, blurs and fades while the new shot settles in; 'bloom' = the new
// shot opens from the centre in a soft radial mask. Both are the two the quality floor allows (quality-bar.md,
// "從上一段轉到字卡，用模糊加淡化，或從中心柔和亮起的遮罩"). dur: seconds.
export type Transition = { kind: 'zoom' | 'bloom'; dur: number }

// The motion's tempo, for every spring the engine draws (the chapter card's word and element, the opening title, the
// flood, the recap tiles and logo, lifts): tempo 1 = the speed of the first approved film, 2 = twice as fast (the same
// shape in half the time); damping 1 = its settle, under 1 = a little more overshoot, over 1 = steadier. Delays and
// every time the story sets (holds, vo, keys) do not change: the story keeps its pacing.
export type Motion = { tempo: number; damping: number }

export type FilmStyle = {
  moods: Record<string, MoodStyle>
  fonts: { text: string; display: string } // CSS font-family lists; the faces are loaded by the film (video/src/styles.css)
  type: FilmType
  card: CardForm
  transitions: { zoom: Transition; bloom: Transition } // keyed by the story's transIn
  motion: Motion
  liftShadowRgb: string                 // lifted element: hairline + shadow colour
  cardDot: { from: string; to: string } // the full stop after a chapter word (needed when card.dot)
  titleSub: string                      // opening title: the colour of the small line above the big words
  vignette: string                      // sinking shot (bury): the darkened edges
  connector: string                     // recap: the line that links the products
  // a style that belongs to one film only names that film's takes (the example story's style does), so a film made
  // of other takes cannot keep it by forgetting to name its own
  onlyFor?: { takes: string[] }
}

export const defineStyle = (s: FilmStyle): FilmStyle => s

/* ───────────────────────── what the engine computes from a style ───────────────────────── */

export type CardLayout = { heroC: [number, number]; heroMax: [number, number]; word: [number, number]; big: [number, number]; field: [number, number] }
// Where the chapter card puts the element and the words, in output px (W × H). 'side' (16:9 and wider): 1920×1080
// positions scaled to the output (1080p: exactly the positions the first approved film used). 'stack', and 'side' in
// a frame taller than wide: the words on top, the element under them, centred. The big word sits one label row
// (the label's size + 18 px, on a 1080 px short side) under the label.
export function cardLayout(style: Pick<FilmStyle, 'card' | 'type'>, W: number, H: number): CardLayout {
  const S = Math.min(W, H) / 1080
  const row = (style.type.chapterLabel.size + 18) * S
  const room = style.card.hero
  if (style.card.layout === 'side' && W >= H) {
    const sx = W / 1920, sy = H / 1080
    return { heroC: [1340 * sx, 545 * sy], heroMax: [960 * sx * room, 600 * sy * room], word: [168 * sx, 384 * sy], big: [156 * sx, 384 * sy + row], field: [1440 * sx, 1080 * sy] }
  }
  return { heroC: [W / 2, H * 0.64], heroMax: [(W - 2 * 90) * room, H * 0.34 * room], word: [90, H * 0.14], big: [78, H * 0.14 + row], field: [W * 1.4, H * 0.62] }
}

// The CSS of a run of words at the output's short side S (1080 px = 1).
export function wordsCss(style: Pick<FilmStyle, 'fonts'>, w: Words, S: number): { fontFamily: string; fontSize: number; fontWeight: number; letterSpacing?: string } {
  return { fontFamily: w.face === 'display' ? style.fonts.display : style.fonts.text, fontSize: w.size * S, fontWeight: w.weight, letterSpacing: w.tracking ? `${w.tracking}em` : undefined }
}

// The transition into a take shot (undefined: it has none), and its length in seconds (0: none).
export const transitionOf = (style: Pick<FilmStyle, 'transitions'>, transIn: 'zoom' | 'bloom' | undefined): Transition | undefined =>
  transIn ? style.transitions[transIn] : undefined
export const transitionLen = (style: Pick<FilmStyle, 'transitions'>, transIn: 'zoom' | 'bloom' | undefined) => transitionOf(style, transIn)?.dur ?? 0

// A spring of the engine at the style's tempo: the same response `tempo` times faster (stiffness × tempo², damping ×
// tempo keeps its shape), and `damping` times its damping.
export function springOf(style: Pick<FilmStyle, 'motion'>, base: { stiffness: number; damping: number }) {
  const { tempo, damping } = style.motion
  return { stiffness: base.stiffness * tempo * tempo, damping: base.damping * tempo * damping }
}

/* ───────────────────────── the boot check ───────────────────────── */

const DECIDE_FIRST =
  '先定風格再開始：照 references/story.md 第 6 節提 2–3 個差異大的風格方向、各附定格，負責人選定後寫成 ' +
  'video/src/style/<名稱>.ts，再把故事檔（video/src/story/<片名>.story.ts）的 style 改成那個名稱。引擎不帶任何預設的外觀。' +
  '欄位與每一欄管什麼：src/core/style.ts、references/edit.md「風格」。'

const TYPE_ROLES = ['chapterLabel', 'chapterWord', 'titleEyebrow', 'titleBig', 'titleUnit', 'recapLabel', 'brandWord', 'tagline'] as const
const BIG_ROLES: ReadonlySet<string> = new Set(['chapterWord', 'titleBig', 'titleUnit'])

// Everything wrong with the film's style, as messages for the filmmaker; empty when the film can render.
//   name   the style the film names (story.style, or ?style=<name> for a direction's stills)
//   moods  every mood the film's shots play in
//   takes  the film's takes
export function checkStyle(style: FilmStyle | undefined, name: string, moods: readonly string[], takes: readonly string[]): string[] {
  if (!name) return ['這支片還沒指定風格（故事檔的 style 是空的）。', DECIDE_FIRST]
  if (!style) return [`找不到風格「${name}」（video/src/style/${name}.ts）。`, DECIDE_FIRST]
  const out: string[] = []
  const missing = (at: string, what: string) => out.push(`風格「${name}」缺少 ${at}（${what}）。`)
  const text = (v: unknown, at: string) => {
    if (typeof v !== 'string' || !v.trim()) missing(at, '文字')
  }
  const num = (v: unknown, at: string, positive = false) => {
    if (typeof v !== 'number' || !Number.isFinite(v) || (positive && v <= 0)) missing(at, positive ? '大於 0 的數字' : '數字')
  }
  const flag = (v: unknown, at: string) => {
    if (typeof v !== 'boolean') missing(at, 'true 或 false')
  }
  const oneOf = (v: unknown, at: string, ok: readonly string[]) => {
    if (typeof v !== 'string' || !ok.includes(v)) missing(at, ok.map((x) => `'${x}'`).join(' 或 '))
  }
  const loose = style as unknown as Record<string, unknown>
  // 2026-12 the style grew from colours to type, card, transitions and motion; a style written before names its
  // display face cjkDisplay
  if (Object.hasOwn(loose, 'cjkDisplay')) out.push(`風格「${name}」還有舊欄位 cjkDisplay：搬到 fonts.display，並補上 fonts.text、type、card、transitions、motion（照 src/style/example.ts 的形狀）。`)

  text(style.liftShadowRgb, 'liftShadowRgb')
  text(style.titleSub, 'titleSub')
  text(style.vignette, 'vignette')
  text(style.connector, 'connector')

  text(style.fonts?.text, 'fonts.text')
  text(style.fonts?.display, 'fonts.display')
  for (const role of TYPE_ROLES) {
    const w = style.type?.[role] as Partial<BigWords> | undefined
    const at = `type.${role}`
    oneOf(w?.face, `${at}.face`, ['text', 'display'])
    num(w?.size, `${at}.size`, true)
    num(w?.weight, `${at}.weight`, true)
    num(w?.tracking, `${at}.tracking`)
    if (BIG_ROLES.has(role)) num(w?.leading, `${at}.leading`, true)
  }

  oneOf(style.card?.layout, 'card.layout', ['side', 'stack'])
  flag(style.card?.label, 'card.label')
  flag(style.card?.word, 'card.word')
  flag(style.card?.dot, 'card.dot')
  num(style.card?.hero, 'card.hero', true)
  if (style.card?.dot !== false) {
    text(style.cardDot?.from, 'cardDot.from')
    text(style.cardDot?.to, 'cardDot.to')
  }

  for (const role of ['zoom', 'bloom'] as const) {
    oneOf(style.transitions?.[role]?.kind, `transitions.${role}.kind`, ['zoom', 'bloom'])
    num(style.transitions?.[role]?.dur, `transitions.${role}.dur`, true)
  }
  num(style.motion?.tempo, 'motion.tempo', true)
  num(style.motion?.damping, 'motion.damping', true)

  const defined: Record<string, MoodStyle> = style.moods && typeof style.moods === 'object' ? style.moods : {}
  for (const [m, v] of Object.entries(defined)) {
    const at = `moods.${m}`
    text(v?.bg, `${at}.bg`)
    text(v?.elev, `${at}.elev`)
    text(v?.cardField, `${at}.cardField`)
    for (const k of ['text', 'accent', 'accentText', 'sub'] as const) text(v?.ink?.[k], `${at}.ink.${k}`)
    text(v?.scrim?.rgb, `${at}.scrim.rgb`)
    text(v?.scrim?.flatRgb, `${at}.scrim.flatRgb`)
    num(v?.scrim?.amount, `${at}.scrim.amount`)
  }
  for (const m of new Set(moods)) {
    if (!Object.hasOwn(defined, m)) out.push(`風格「${name}」沒有定義氛圍「${m}」，但有鏡頭用到它。`)
  }
  const own = style.onlyFor?.takes
  if (own && [...own].sort().join(',') !== [...takes].sort().join(',')) {
    out.push(`風格「${name}」只屬於 take 是 ${own.join('、')} 的那支片（內建範例故事）；這支片的 take 是 ${takes.join('、')}，要用自己的風格。`)
  }
  return out.length ? [...out, DECIDE_FIRST] : []
}
