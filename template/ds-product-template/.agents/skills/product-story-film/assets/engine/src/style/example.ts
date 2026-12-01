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
  liftShadowRgb: '16,24,40',
  cardDot: { from: '#06b6d4', to: '#2563eb' },
  titleSub: 'rgba(226,232,240,0.7)',
  cjkDisplay: "'Noto Sans TC', Roboto, sans-serif",
  vignette: 'radial-gradient(1200px 800px at 50% 60%, rgba(6,8,14,0) 0%, rgba(6,8,14,0.85) 100%)',
  connector: '#2563eb',
})
