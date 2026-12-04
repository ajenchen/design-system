// The engine's built-in EXAMPLE story: a fictional "Acme" launch. A promise made in chat gets buried, the AI finds it,
// it becomes a task and lands on the calendar. Pain → stakes → turn → relief, told with the real product only.
// It is a template, not any product's film: a product's film is its own file next to this one
// (video/src/story/<name>.story.ts, references/edit.md "換成新故事"), kept with the film's sources under the product
// repo's docs/film/<片名>/. Brand, wordmark and logo here are placeholders; the style (src/style/example.ts) belongs to
// this story only.
import { defineStory, type TakeShot } from '../core/story.ts'
import type { Cam, Rect } from '../core/camera.ts'

/* geometry (all measured on the captured frames, CSS px) */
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

// story_chat2 marks: bannerIn 0, clickBanner 64, roomOpen 69, compFocus 75, typeStart 185, send 309 (379 frames)
// story_flow marks: ask 183, answered 440, pickProject 458, created 586, revealed 630, openTask 727, duePick 778, dueSet 844
const TALK: TakeShot = {
  kind: 'take', take: 'story_chat2', mood: 'tension', dur: 9.3,
  card: { text: 'Talk', app: 'chat', hold: 1.4, unfold: 0.8, hero: BANNER, radius: 8, enter: 'handoff', handoff: 'b_all' },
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
  kind: 'take', take: 'story_flow', mood: 'relief', dur: 9.76, transIn: 'bloom',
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
  kind: 'take', take: 'story_flow', mood: 'relief', dur: 7.0, transIn: 'zoom',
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
  kind: 'take', take: 'story_flow', mood: 'relief', dur: 1.6, transIn: 'zoom',
  card: { text: 'Time', app: 'calendar', hold: 2.3, unfold: 0.9, hero: CAL_CARD, radius: 10, enter: 'rise' },
  keys: [
    { t: 0, src: 1340, cam: [720, 405, 1.0] },
    { t: 1.6, src: 1340, cam: [760, 430, 1.08] },
  ],
  lifts: [{ from: -(2.3 + 0.9) + 0.75, rect: CAL_CHIP, radius: 4, scale: 1.4, scrim: 0.1 }],
  vo: [{ id: 'R4', at: 0.3 }],
}

// the pain (custom view story/custom/bury.tsx): my promise stays in focus while real notifications pile onto it;
// then everything sinks into the dark
const PILE = [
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

export default defineStory({
  brand: {
    name: 'Acme',
    wordWidth: null,
    tagline: { lead: 'Nothing ', accent: 'slips.' },
    logo: null,
    accent: { from: '#0891b2', to: '#2563eb', halo: 'rgba(37,99,235,0.22)' },
  },
  style: 'example',
  output: { w: 1920, h: 1080, fps: 60 },
  capture: { w: 1440, h: 810 },
  takes: ['story_chat2', 'story_flow'],
  cutouts: ['b_dm', 'b_mention', 'b_approvals', 'b_forward', 'b_all'],
  chapters: {
    chat: { label: 'Chat', icon: 'MessageCircle' },
    ai: { label: 'AI agent', icon: 'Sparkles' },
    tasks: { label: 'Tasks', icon: 'ListChecks' },
    calendar: { label: 'Calendar', icon: 'CalendarDays' },
  },
  shots: [
    { kind: 'type', mood: 'tension', dur: 2.0, title: { eyebrow: '上線倒數', big: '21', unit: '天' }, vo: [{ id: 'H1', at: 0.2 }] },
    {
      kind: 'flood', mood: 'tension', dur: 3.4, size: [360, 147], heroRect: BANNER, vo: [{ id: 'H2', at: 0.15 }],
      items: [
        { c: 'b_dm', at: 0, x: 600, y: 320, s: 1.45, r: -4, d: 0.95 },
        { c: 'b_mention', at: 0.3, x: 1340, y: 290, s: 1.5, r: 3, d: 1 },
        { c: 'b_approvals', at: 0.6, x: 560, y: 780, s: 1.3, r: 2.5, d: 0.9 },
        { c: 'b_forward', at: 0.85, x: 1380, y: 800, s: 1.35, r: -3, d: 0.9 },
        { c: 'b_all', at: 1.1, x: 960, y: 540, s: 2.0, r: 0, d: 1.2, hero: true },
        { c: 'b_mention', at: 1.35, x: 1690, y: 540, s: 0.75, r: 5, d: 0.6 },
        { c: 'b_dm', at: 1.55, x: 230, y: 110, s: 0.7, r: -6, d: 0.55 },
        { c: 'b_approvals', at: 1.75, x: 1720, y: 120, s: 0.7, r: 6, d: 0.55 },
        { c: 'b_forward', at: 1.95, x: 220, y: 960, s: 0.72, r: -5, d: 0.55 },
      ],
    },
    TALK,
    {
      kind: 'custom', view: 'bury', mood: 'tension', dur: 6.4, vo: [{ id: 'P1', at: 0.9 }, { id: 'P2', at: 3.3 }],
      frames: [['story_chat2', 378]],
      cues: [...PILE.map((it, i) => ({ at: it.at, k: 'notif', v: i })), { at: 0, k: 'buryStart' }, { at: BURY_SINK, k: 'sink' }, { at: 'end', k: 'buryEnd' }],
      data: { take: 'story_chat2', src: 378, pile: PILE, sinkAt: BURY_SINK, size: [360, 147], bubble: REPLY_BUBBLE, cams: [[0, ROOM_PANE], [1.6, [983, 692, 1.6]], [6.4, [983, 700, 1.72]]] },
    },
    AI,
    TASK,
    TIME,
    {
      kind: 'recap', mood: 'relief', dur: 5.2, fold: 4.0, landing: { tile: 3, shot: 'Time' }, vo: [{ id: 'E1', at: 0.3 }],
      tiles: [
        { app: 'chat', take: 'story_chat2', src: 52, r: BANNER, k: 1.55, c: [520, 300], radius: 8, at: 0.55 },
        { app: 'ai', take: 'story_flow', src: 300, r: AI_PANEL_TOP, k: 1.1, c: [1400, 300], radius: 12, at: 0.9 },
        { app: 'tasks', take: 'story_flow', src: 640, r: NEW_TASK, k: 1.75, c: [520, 790], radius: 10, at: 1.25 },
        { app: 'calendar', take: 'story_flow', src: 1340, r: CAL_TILE, k: 1.4, c: [1400, 790], radius: 10 },
      ],
    },
    { kind: 'logo', mood: 'relief', dur: 5.0, vo: [{ id: 'E2', at: 0.35 }] },
  ],
  cues: { skipMarks: ['typeStart', 'askPerson', 'compFocus'], typing: { from: 'typeStart', to: 'send', stopBefore: 6 } },
  sound: {
    sfx: {
      notif: 'notif', rush: 'rush', click: 'click', key: 'key', send: 'send', ask: 'ask', answered: 'answered', created: 'created',
      glow: 'glow', suck: 'suck', bannerIn: 'bannerIn',
      roomOpen: 'whoosh', openTask: 'whoosh', toTasks: 'whoosh', toCalendar: 'whoosh', sendMessage: 'whoosh', follow: 'whoosh',
      sendPerson: 'sendPerson', dueSet: 'dueSet', type: 'impact',
    },
    music: {
      key: 'D',
      sections: [
        { type: 'tension', from: 'start', to: 'sink', heavyFrom: 'buryStart' },
        { type: 'pile', from: 'buryStart', to: 'sink' },
        { type: 'sink', from: 'sink', to: 'buryEnd' },
        { type: 'turn', at: 'reveal' },
        { type: 'groove', from: 'reveal', to: 'collageClose' },
        { type: 'cards', at: 'reveal' },
        { type: 'swell', from: 'collageClose', to: 'logo' },
        { type: 'end', at: 'logo' },
      ],
    },
  },
})
