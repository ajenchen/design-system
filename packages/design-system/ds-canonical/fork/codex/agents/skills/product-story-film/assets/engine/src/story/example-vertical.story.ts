// A second built-in example: the same fictional "Acme" product as a 9:16 (1080×1920) cut, for feeds that play
// vertical video. It shows that the output size is the story's decision (story.output) and that a story with other
// shots needs nothing from the engine but its own file: a title, the AI side panel (a tall part of a wide product
// fills a tall frame at zoom 1), the end card. Not a film anyone approved; the engine plays it only when asked for
// (?story=example-vertical, STORY=example-vertical for the tools). Stories whose name starts with "example" are never
// picked by default.
import { defineStory } from '../core/story.ts'
import type { Cam, Rect } from '../core/camera.ts'
import example from './example.story.ts'

const AI_COMPOSER: Rect = [1048, 665, 384, 137]
const PANEL: Cam = [1240, 405, 1.0] // the AI panel (x 1040–1440) at zoom 1: a full-height column of the product
const ANSWER: Cam = [1240, 330, 1.25]

export default defineStory({
  ...example,
  output: { w: 1080, h: 1920, fps: 60 },
  cutouts: [],
  chapters: { ai: example.chapters.ai },
  shots: [
    { kind: 'type', mood: 'tension', dur: 2.0, title: { eyebrow: '上線倒數', big: '21', unit: '天' } },
    {
      kind: 'take', take: 'story_flow', mood: 'relief', dur: 3.5, transIn: 'bloom',
      card: { text: 'AI', app: 'ai', hold: 1.6, unfold: 0.8, hero: AI_COMPOSER, radius: 12, enter: 'rise' },
      keys: [
        { t: 0, src: 300, cam: PANEL },
        { t: 2.0, src: 420, cam: PANEL },
        { t: 3.5, src: 510, cam: ANSWER },
      ],
    },
    { kind: 'logo', mood: 'relief', dur: 3.0 },
  ],
  sound: {
    sfx: example.sound.sfx,
    music: { key: 'D', sections: [{ type: 'turn', at: 'reveal' }, { type: 'end', at: 'logo' }] },
  },
})
