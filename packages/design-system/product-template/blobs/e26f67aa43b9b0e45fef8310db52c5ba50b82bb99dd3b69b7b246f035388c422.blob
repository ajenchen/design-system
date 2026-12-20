// The built-in example story's own style (the fictional "Acme" launch; it keeps the look of the first owner-approved
// film). It belongs to the example story only (onlyFor): a new film does not start from these values. It decides
// its own style with the owner from 2–3 directions with stills (references/story.md, "風格") and writes it as its
// own file next to this one. Fields: core/style.ts.
import { defineStyle } from '../core/style.ts'

export default defineStyle({
  onlyFor: { takes: ['story_chat2', 'story_flow'] },
  moods: {
    // before the turn: the pain plays in the dark
    tension: {
      bg: 'radial-gradient(1500px 950px at 50% 38%, #141b2e 0%, #0b0f1a 55%, #06080e 100%)',
      elev: '0 0 0 1px rgba(255,255,255,0.09), 0 1px 2px rgba(0,0,0,0.30), 0 22px 50px -18px rgba(0,0,0,0.65)',
      ink: { text: '#ffffff', accent: '#67e8f9', accentText: '#a5f3fc', sub: 'rgba(226,232,240,0.82)' },
      cardField: 'radial-gradient(closest-side, rgba(56,189,248,0.12), rgba(37,99,235,0.06) 55%, rgba(0,0,0,0) 100%)',
      scrim: { rgb: '5,8,16', flatRgb: '244,245,248', amount: 0.5 },
    },
    // after the turn: the relief opens up on an off-white field
    relief: {
      bg: 'radial-gradient(1700px 1100px at 50% 30%, #ffffff 0%, #f5f6f8 58%, #eceef2 100%)',
      elev: '0 0 0 1px rgba(16,24,40,0.07), 0 1px 2px rgba(16,24,40,0.05), 0 18px 44px -14px rgba(16,24,40,0.20)',
      ink: { text: '#0b0f19', accent: '#2563eb', accentText: '#1d4ed8', sub: '#475569' },
      cardField: 'radial-gradient(closest-side, rgba(56,189,248,0.16), rgba(99,102,241,0.07) 52%, rgba(255,255,255,0) 100%)',
      scrim: { rgb: '244,245,248', flatRgb: '244,245,248', amount: 0.74 },
    },
  },
  // type: the product's face for the words, a CJK display face for the opening title's eyebrow and unit (text is the
  // engine's styles.css --font-sans, so the first approved film's words render as before)
  fonts: { text: "Roboto, 'Noto Sans TC', 'Noto Color Emoji', sans-serif", display: "'Noto Sans TC', Roboto, sans-serif" },
  type: {
    chapterLabel: { face: 'text', size: 42, weight: 600, tracking: -0.01 },
    chapterWord: { face: 'text', size: 236, weight: 700, tracking: -0.055, leading: 252 },
    titleEyebrow: { face: 'display', size: 60, weight: 500, tracking: 0.16 },
    titleBig: { face: 'text', size: 330, weight: 700, tracking: -0.06, leading: 330 },
    titleUnit: { face: 'display', size: 120, weight: 700, tracking: 0, leading: 180 },
    recapLabel: { face: 'text', size: 34, weight: 600, tracking: -0.01 },
    brandWord: { face: 'text', size: 116, weight: 700, tracking: -0.045 },
    tagline: { face: 'text', size: 46, weight: 500, tracking: -0.015 },
  },
  // a full-frame chapter card: icon and name, the big word and its full stop beside the real element
  card: { layout: 'side', label: true, word: true, dot: true, hero: 1 },
  // a change of scene blurs and fades the last frame; the turn opens from the centre
  transitions: { zoom: { kind: 'zoom', dur: 0.55 }, bloom: { kind: 'bloom', dur: 1.4 } },
  motion: { tempo: 1, damping: 1 },
  liftShadowRgb: '16,24,40',
  cardDot: { from: '#06b6d4', to: '#2563eb' },
  titleSub: 'rgba(226,232,240,0.7)',
  vignette: 'radial-gradient(1200px 800px at 50% 60%, rgba(6,8,14,0) 0%, rgba(6,8,14,0.85) 100%)',
  connector: '#2563eb',
})
