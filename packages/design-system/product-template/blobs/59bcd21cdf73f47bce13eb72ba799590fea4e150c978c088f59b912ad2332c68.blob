// Film style: the look of everything drawn around the real UI (backgrounds, chapter cards, titles, lifts, recap).
// The engine has no look of its own and no fallback value: a film declares its style in src/style/<name>.ts,
// chosen with the owner from 2–3 directions with stills before editing starts (references/story.md, "風格"), and
// names it in the film's story file (story.style, video/src/story/<name>.story.ts). Without one the engine stops at boot, and lint.cjs / stills.cjs / cues.cjs /
// render.cjs print why and exit 1. The quality floor (references/quality-bar.md) is not part of a style: it holds
// for every style. Colours written 'r,g,b' are used with a changing alpha.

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

export type FilmStyle = {
  moods: Record<string, MoodStyle>
  liftShadowRgb: string                 // lifted element: hairline + shadow colour
  cardDot: { from: string; to: string } // the full stop after a chapter word
  titleSub: string                      // opening title: the small line above the big words
  cjkDisplay: string                    // opening title: CJK display face
  vignette: string                      // sinking shot (bury): the darkened edges
  connector: string                     // recap: the line that links the products
  // a style that belongs to one film only names that film's takes (the example story's style does), so a film made
  // of other takes cannot keep it by forgetting to name its own
  onlyFor?: { takes: string[] }
}

export const defineStyle = (s: FilmStyle): FilmStyle => s

const DECIDE_FIRST =
  '先定風格再開始：照 references/story.md 第 6 節提 2–3 個差異大的風格方向、各附定格，負責人選定後寫成 ' +
  'video/src/style/<名稱>.ts，再把故事檔（video/src/story/<片名>.story.ts）的 style 改成那個名稱。引擎不帶任何預設的外觀。'

// Everything wrong with the film's style, as messages for the filmmaker; empty when the film can render.
//   name   the style the film names (story.style, or ?style=<name> for a direction's stills)
//   moods  every mood the film's shots play in
//   takes  the film's takes
export function checkStyle(style: FilmStyle | undefined, name: string, moods: readonly string[], takes: readonly string[]): string[] {
  if (!name) return ['這支片還沒指定風格（故事檔的 style 是空的）。', DECIDE_FIRST]
  if (!style) return [`找不到風格「${name}」（video/src/style/${name}.ts）。`, DECIDE_FIRST]
  const out: string[] = []
  const text = (v: unknown, at: string) => {
    if (typeof v !== 'string' || !v.trim()) out.push(`風格「${name}」缺少 ${at}。`)
  }
  text(style.liftShadowRgb, 'liftShadowRgb')
  text(style.cardDot?.from, 'cardDot.from')
  text(style.cardDot?.to, 'cardDot.to')
  text(style.titleSub, 'titleSub')
  text(style.cjkDisplay, 'cjkDisplay')
  text(style.vignette, 'vignette')
  text(style.connector, 'connector')
  const defined: Record<string, MoodStyle> = style.moods && typeof style.moods === 'object' ? style.moods : {}
  for (const [m, v] of Object.entries(defined)) {
    const at = `moods.${m}`
    text(v?.bg, `${at}.bg`)
    text(v?.elev, `${at}.elev`)
    text(v?.cardField, `${at}.cardField`)
    for (const k of ['text', 'accent', 'accentText', 'sub'] as const) text(v?.ink?.[k], `${at}.ink.${k}`)
    text(v?.scrim?.rgb, `${at}.scrim.rgb`)
    text(v?.scrim?.flatRgb, `${at}.scrim.flatRgb`)
    if (typeof v?.scrim?.amount !== 'number' || !Number.isFinite(v.scrim.amount)) out.push(`風格「${name}」缺少 ${at}.scrim.amount（數字）。`)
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
