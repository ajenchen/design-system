// A film's story, as data: what the engine (Film.tsx) plays and what cutCues (core/cues.ts) reads. One file per film,
// video/src/story/<name>.story.ts (references/edit.md, "換成新故事"): the engine, the camera maths and the checks do not
// change from film to film. Pure data and pure functions only (no React), so node can read a story too
// (scripts/tests/test_story_engine.mjs computes the cue list and the camera lint without a browser).
import type { Cam, Key, Rect } from './camera.ts'

export type Win = { from: number; to?: number }
export type Lift = Win & { rect: Rect; radius: number; scale?: number; flat?: boolean; scrim?: number }
export type Emph = Win & { rects: Rect[]; bg: string; within?: Rect; brk?: boolean }
export type VO = { id: string; at: number }
// a chapter card: the chapter's name and icon (story.chapters), the big word, and the real element of the next take
// that unfolds into the live screen. enter 'handoff' starts from a cutout image already on screen (the flood's hero).
export type Card = { text: string; app: string; hold: number; unfold: number; hero: Rect; radius: number; enter: 'rise' | 'handoff'; handoff?: string }
// the product scrolls its own list between two frames: shared rows above `split` slide by `dy`; the old block below
// exits (slides + fades out), then the settled new block enters (slides + fades in) — never overlapping (no ghosting).
// The take underneath keeps playing in real time, so spinners and other chrome stay continuous.
export type ScrollFx = { at: number; dur: number; before: number; after: number; region: Rect; dy: number; split: number; chrome?: Rect }
// transIn says where a transition is and what it is for (zoom: a change of scene; bloom: the turn, where the music
// turns too); how it looks and how long it takes is the style's (core/style.ts `transitions`)
export type TakeShot = {
  kind: 'take'; take: string; mood: string; dur: number; keys: Key[]; card?: Card; scrollFx?: ScrollFx
  lifts?: Lift[]; emphs?: Emph[]; cursor?: Win[]; transIn?: 'zoom' | 'bloom'; vo?: VO[]
}
// a title on the film's own ground: an eyebrow line, then a big word and its unit rising in
export type TypeShot = { kind: 'type'; mood: string; dur: number; title: { eyebrow: string; big: string; unit?: string }; vo?: VO[] }
// cutouts of the real UI (cap/out/cutouts/<c>.png, size `size` CSS px) springing in at output-px positions; the one
// marked hero settles where the next card's hero sits (`heroRect`: that element's rect in its take)
export type FloodItem = { c: string; at: number; x: number; y: number; s: number; r: number; d: number; hero?: boolean }
export type FloodShot = { kind: 'flood'; mood: string; dur: number; items: FloodItem[]; size: [number, number]; heroRect: Rect; vo?: VO[] }
// the recap: one tile per chapter (a frame of its take, cropped to `r`, scaled by `k`, centred at `c` in output px),
// joined in order by a connector; `landing` is the tile that unfolds back from the end of the shot it names (by the
// shot's card text), the others spring in at `at`
export type RecapTile = { app: string; take: string; src: number; r: Rect; k: number; c: [number, number]; radius: number; at?: number; emph?: Emph }
export type RecapShot = { kind: 'recap'; mood: string; dur: number; tiles: RecapTile[]; landing?: { tile: number; shot: string }; fold: number; vo?: VO[] }
export type LogoShot = { kind: 'logo'; mood: string; dur: number; vo?: VO[] }
// a view only this film has (video/src/story/custom/<view>.tsx). `frames` lists the take frames it draws (preloaded),
// `cues` what it tells the sound ({ at: seconds into the shot or 'end', k, v }); `data` is its own.
export type CustomCue = { at: number | 'end'; k: string; v?: number | string }
export type CustomShot = { kind: 'custom'; view: string; mood: string; dur: number; frames?: [string, number][]; cues?: CustomCue[]; data?: Record<string, unknown>; vo?: VO[] }
export type Shot = TakeShot | TypeShot | FloodShot | RecapShot | LogoShot | CustomShot

export type Brand = {
  name: string // the wordmark on the end card
  wordWidth: number | null // width of that wordmark in px at the style's type.brandWord on a 1080 short side; null measures it in the browser
  tagline: { lead: string; accent: string }
  logo: string | null // null = the example's placeholder mark; a product film names its logo file under cap/out
  accent: { from: string; to: string; halo: string } // tagline gradient and the halo under the logo
}
export type Chapter = { label: string; icon: string } // icon: a lucide-react icon name

// Sound, read by scripts/score.py (cues.cjs writes it next to the cue list as sound.json):
//   sfx    mark or cue name → sound effect name (scripts/audio_cut2.py build_sfx, scripts/score.py EXTRA)
//   music  key (transposes the whole score), and the sections in order, each starting at a cue ('start' = 0 s);
//          beats: only for a cut locked to a 120 BPM beat (scripts/audio_cut2.py): the beat map, in beats; keys left
//          out keep audio_cut2's defaults
export type MusicSection = { type: string; from?: string; to?: string; heavyFrom?: string; at?: string }
export type BeatMap = {
  dur?: number; drop?: number; groove?: [number, number][]; stops?: number[]; build?: [number, number]
  montage?: [number, number]; swell?: number; logo?: number
}
export type Sound = { sfx: Record<string, string>; music: { key: string; sections: MusicSection[]; beats?: BeatMap } }

export type Story = {
  brand: Brand
  style: string // the style file under src/style/ this film plays in (references/story.md, "風格")
  output: { w: number; h: number; fps: number }
  capture: { w: number; h: number } // the capture viewport of the takes, CSS px
  takes: readonly string[]
  cutouts: readonly string[] // cap/out/cutouts/<name>.png, preloaded
  chapters: Record<string, Chapter>
  shots: Shot[]
  // cutCues: marks that are not sound events, and the span where the product is being typed into (a key click every
  // 3 output frames while the source frame changes, up to `stopBefore` frames before `to`)
  cues: { skipMarks: string[]; typing?: { from: string; to: string; stopBefore: number } }
  sound: Sound
}

export const defineStory = (s: Story): Story => s

// the cue a shot is known by in a recap's `landing` and in lint reports
export const shotName = (s: Shot, i: number) => (s.kind === 'take' && s.card ? s.card.text : `${s.kind}${i}`)

export type { Cam, Key, Rect }
