// The film's timeline and its cue list, from the story alone (pure: node computes the same list,
// scripts/tests/test_story_engine.mjs). The cue list tells the score, the sound design and the narration where things
// happen: shot boundaries, chapter cards, transitions, clicks, typing and every mark of the takes.
import { clamp, ease } from '../lib/anim.ts'
import { FPS, planOf, type LiveSpan } from './camera.ts'
import type { Shot, Story, Win } from './story.ts'

export type TakeMeta = { frames: [number, number, number, number][]; marks: Record<string, number>; t?: (number | null)[]; live?: LiveSpan[] } // t, live: capture.cjs
export type Cue = { t: number; k: string; v?: number | string }

export const shotLen = (s: Shot) => (s.kind === 'take' && s.card ? s.card.hold + s.card.unfold : 0) + s.dur
export function timeline(story: Story) {
  let acc = 0
  return story.shots.map((s, i) => {
    const start = Math.round(acc * FPS)
    acc += shotLen(s)
    return { s, i, start, end: Math.round(acc * FPS) }
  })
}

export function winAmt(w: Win, t: number, fin = 0.15, fout = 0.15) {
  if (t < w.from) return 0
  let a = w.from <= -1e8 ? 1 : clamp((t - w.from) / fin)
  if (w.to !== undefined) a *= 1 - clamp((t - w.to) / fout)
  return ease.inOut(a)
}

// the flood's rush (everything flies out to the next card) starts this long before the shot ends; FloodView draws it
export const FLOOD_RUSH = 0.85

export function cutCues(story: Story, metas: Record<string, TakeMeta>) {
  const out: Cue[] = []
  const at = (sec: number, k: string, v?: number | string) => out.push({ t: sec, k, v })
  const skip = new Set(story.cues.skipMarks)
  const typing = story.cues.typing
  for (const { s, start, end } of timeline(story)) {
    const t0 = start / FPS
    for (const v of s.vo ?? []) at(t0 + v.at, 'vo', v.id)
    if (s.kind === 'type') { at(t0, 'type'); at(end / FPS, 'typeEnd'); continue }
    if (s.kind === 'flood') { s.items.forEach((it, i) => at(t0 + it.at, 'notif', i)); at(t0 + s.dur - FLOOD_RUSH, 'rush'); continue }
    if (s.kind === 'custom') {
      for (const c of s.cues ?? []) at(c.at === 'end' ? end / FPS : t0 + c.at, c.k, c.v)
      continue
    }
    if (s.kind === 'recap') {
      at(t0, 'collageClose')
      let n = 0
      for (const tl of s.tiles) if (tl.at !== undefined) at(t0 + tl.at, 'notif', n++)
      at(t0 + s.fold, 'suck'); at(t0 + s.fold + 0.5, 'hexfill')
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
      const typed = typing !== undefined && m[typing.from] !== undefined && src >= m[typing.from] && src < m[typing.to] - typing.stopBefore
      if (typed && src !== prevSrc && f % 3 === 0) at(t0 + H0 + tb, 'key')
      for (const [name, mk] of Object.entries(m)) if (src >= mk && prevSrc < mk && !skip.has(name)) at(t0 + H0 + tb, name)
      prevSrc = src
    }
  }
  return out.sort((a, b) => a.t - b.t)
}

// what camlint checks: every take shot, with the capture's `live` spans and frame times
export function lintShots(story: Story, metas: Record<string, TakeMeta>) {
  return story.shots.flatMap((s, i) => (s.kind === 'take' ? [{
    name: s.card?.text ?? `take${i}`, take: s.take, dur: s.dur, keys: s.keys, cursor: s.cursor, scrollFx: s.scrollFx,
    live: metas[s.take].live, time: metas[s.take].t, card: s.card ? { hero: s.card.hero, hold: s.card.hold, unfold: s.card.unfold } : undefined,
  }] : []))
}
