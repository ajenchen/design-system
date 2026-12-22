// Self-test for the engine / story split (core/story.ts, core/cues.ts, story/*.story.ts), without a browser.
//
// @gate-contract
//   保證: 範例故事經過「引擎和故事分開」之後,總格數、cue 清單、camlint 報告、原地淡入淡出清單,跟分開之前的引擎算出來的逐字相同
//         (assets/engine/test/example-story.golden.json,出處寫在檔內);9:16 的範例故事(example-vertical)照它自己的輸出尺寸排得出來,
//         camlint 0 個 FAIL;故事檔是純資料,node 直接讀得到
//         風格契約(BL-216,core/style.ts):範例風格通過開機檢查;每一個必填欄位缺了,開機檢查都指名那一欄;範例風格算出的字卡版面 /
//         轉場長度 / 彈簧跟原本寫死的值相同;每一個風格欄位改一個值,引擎畫出來的畫面(React 伺服器端算出的畫面結構與 inline style)
//         至少有一格不同 —— 風格檔真的管得到字型、字級、字卡、轉場、動態,不是寫了沒人讀
//   紅: 任一項跟 golden 不同 → 指名哪一項、第一個不同的 cue,exit 1。對照組:把範例故事第一個鏡頭加長 0.1 秒,同一個比對必須判「不同」,
//       否則比對本身失效 → exit 1。風格:缺欄位沒被指名、某個欄位改了畫面卻沒變(指名那一欄)、範例風格畫兩次不同(比對不穩)→ exit 1;
//       repo 的 vite / react 載不到 → 判不了,也是 exit 1(量不到不算過)
//   綠: 範例逐字相同、對照組被抓到、直式故事 0 FAIL、風格契約每一欄兩面都成立 → exit 0
//
//   node packages/design-system/ds-canonical/skills/product-story-film/scripts/tests/test_story_engine.mjs <empty scratch dir>
//   (Node 23.6+ runs the engine's .ts directly; needs python3 with Pillow for make_synthetic_takes.py, and the repo's
//   node_modules (vite, react, react-dom, lucide-react) for the style render)
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import { setOutput, W, H } from '../../assets/engine/src/core/camera.ts'
import { cutCues, lintShots, timeline } from '../../assets/engine/src/core/cues.ts'
import { jumpList, lintAll, report } from '../../assets/engine/src/core/camlint.ts'
import example from '../../assets/engine/src/story/example.story.ts'
import vertical from '../../assets/engine/src/story/example-vertical.story.ts'
import exampleStyle from '../../assets/engine/src/style/example.ts'
import { dominantColor } from '../../assets/engine/src/core/background.ts'
import { cardLayout, checkStyle, springOf, transitionLen } from '../../assets/engine/src/core/style.ts'

const scratch = process.argv[2]
if (!scratch) { console.error('usage: node test_story_engine.mjs <empty scratch dir>'); process.exit(2) }
const capOut = `${scratch}/cap/out`
mkdirSync(capOut, { recursive: true })
execFileSync('python3', ['-I', fileURLToPath(new URL('./make_synthetic_takes.py', import.meta.url)), capOut], { stdio: 'ignore' })
const metas = Object.fromEntries(example.takes.map((t) => [t, JSON.parse(readFileSync(`${capOut}/${t}/meta.json`, 'utf8'))]))
const golden = JSON.parse(readFileSync(new URL('../../assets/engine/test/example-story.golden.json', import.meta.url), 'utf8'))

function compute(story) {
  setOutput(story.output, story.capture)
  const tl = timeline(story)
  const shots = lintShots(story, metas)
  // through JSON, as cues.cjs writes them (a cue without a value has no `v`)
  return JSON.parse(JSON.stringify({ total: tl[tl.length - 1].end, cues: cutCues(story, metas), lint: report(lintAll(shots)), jumps: jumpList(shots) }))
}
function differences(got) {
  const out = []
  for (const k of ['total', 'cues', 'lint', 'jumps']) {
    if (isDeepStrictEqual(got[k], golden[k])) continue
    if (k === 'cues') {
      const i = got.cues.findIndex((c, j) => !isDeepStrictEqual(c, golden.cues[j]))
      out.push(`cues: ${got.cues.length} vs ${golden.cues.length}; first different #${i}: ${JSON.stringify(got.cues[i])} vs ${JSON.stringify(golden.cues[i])}`)
    } else out.push(`${k} differs`)
  }
  return out
}

let ok = true
const check = (cond, msg, detail = []) => {
  console.log(`${cond ? '  ok  ' : '  FAIL'} ${msg}`)
  if (!cond) { ok = false; for (const d of detail) console.log(`         ${d}`) }
}

const ex = compute(example)
const d = differences(ex)
check(d.length === 0, `example story = the engine before the split: ${ex.total} frames, ${ex.cues.length} cues, the camlint report and ${ex.jumps.length} dissolves identical`, d)

// control: the same comparison must see a 0.1 s change in the first shot
const longer = { ...example, shots: [{ ...example.shots[0], dur: example.shots[0].dur + 0.1 }, ...example.shots.slice(1)] }
check(differences(compute(longer)).length > 0, 'control: the first shot 0.1 s longer is reported as different (the comparison can fail)')

const v = compute(vertical)
check(W === 1080 && H === 1920, `example-vertical plays at its own output: ${W}×${H}`)
const fails = v.lint.split('\n').filter((l) => /^FAIL/.test(l))
check(fails.length === 0, `example-vertical: camlint has no FAIL (${v.total} frames, ${v.cues.length} cues)`, fails)
check(['type', 'reveal', 'word', 'wordEnd', 'logo'].every((k) => v.cues.some((c) => c.k === k)), 'example-vertical: its cues carry the title, the turn, the chapter card and the end card')

/* ───────── the style contract (BL-216): what a style file decides, and that the engine reads every field ───────── */

const clone = (o) => structuredClone(o)
const get = (o, path) => path.split('.').reduce((v, k) => v?.[k], o)
function set(o, path, v) {
  const ks = path.split('.'), last = ks.pop()
  const at = ks.reduce((x, k) => x[k], o)
  if (v === undefined) delete at[last]; else at[last] = v
  return o
}

// the colour under a scroll (core/background.ts): the most common one, not the average and not white
const px = (...runs) => runs.flatMap(([n, c]) => Array(n).fill([...c, 255])).flat()
check(dominantColor(px([10, [24, 24, 27]], [6, [250, 250, 250]])) === 'rgb(24, 24, 27)' && dominantColor(px([3, [0, 0, 0]], [9, [255, 255, 255]])) === 'rgb(255, 255, 255)',
  'background: a dark region with light text gives the dark colour, a white one gives white')

const moods = example.shots.map((s) => s.mood)
check(checkStyle(exampleStyle, 'example', moods, example.takes).length === 0, 'style: the example style passes the boot check')

const ROLES = ['chapterLabel', 'chapterWord', 'titleEyebrow', 'titleBig', 'titleUnit', 'recapLabel', 'brandWord', 'tagline']
const REQUIRED = [
  'fonts.text', 'fonts.display',
  ...ROLES.flatMap((r) => ['face', 'size', 'weight', 'tracking'].map((k) => `type.${r}.${k}`)),
  'type.chapterWord.leading', 'type.titleBig.leading', 'type.titleUnit.leading',
  'card.layout', 'card.label', 'card.word', 'card.dot', 'card.hero', 'cardDot.from', 'cardDot.to',
  'transitions.zoom.kind', 'transitions.zoom.dur', 'transitions.bloom.kind', 'transitions.bloom.dur',
  'motion.tempo', 'motion.damping',
  'liftShadowRgb', 'titleSub', 'vignette', 'connector',
]
// every field of the contract is in this list: the example style has every field (it passes the boot check), so its
// leaves are the contract; a field added to the style without a line here (and a probe below) turns this red
const leaves = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? leaves(v, `${p}${k}.`) : [`${p}${k}`]))
const contract = leaves(exampleStyle).filter((path) => !path.startsWith('moods.') && !path.startsWith('onlyFor.'))
const notListed = contract.filter((path) => !REQUIRED.includes(path)), notInStyle = REQUIRED.filter((path) => !contract.includes(path))
check(notListed.length + notInStyle.length === 0, `style: the required list = the fields of the example style (${contract.length})`, [...notListed.map((p) => `in the style, not in REQUIRED: ${p}`), ...notInStyle.map((p) => `in REQUIRED, not in the style: ${p}`)])
const unnamed = REQUIRED.filter((path) => !checkStyle(set(clone(exampleStyle), path, undefined), 'probe', moods, example.takes).some((m) => m.includes(` ${path}（`)))
check(unnamed.length === 0, `style: each of the ${REQUIRED.length} required fields, taken out, stops the boot and is named`, unnamed.map((p) => `not named when missing: ${p}`))
const wrong = [['card.layout', 'grid'], ['transitions.zoom.kind', 'wipe'], ['type.titleBig.face', 'serif'], ['motion.tempo', 0], ['card.hero', -1], ['card.word', 'yes']]
  .filter(([path, v]) => !checkStyle(set(clone(exampleStyle), path, v), 'probe', moods, example.takes).some((m) => m.includes(` ${path}（`)))
check(wrong.length === 0, 'style: a value the engine cannot draw (an unknown layout or transition, a face that is not text / display, a tempo of 0, a negative room, a word that is not true / false) is named', wrong.map(([p]) => `not named: ${p}`))
const noDot = set(set(set(clone(exampleStyle), 'card.dot', false), 'cardDot.from', undefined), 'cardDot.to', undefined)
check(checkStyle(noDot, 'probe', moods, example.takes).length === 0, 'style: with card.dot off, cardDot is not needed')
const old = Object.assign(clone(exampleStyle), { cjkDisplay: "'Noto Sans TC', sans-serif" })
check(checkStyle(old, 'probe', moods, example.takes).some((m) => m.includes('cjkDisplay') && m.includes('fonts.display')), 'style: a style written before 2026-12 (cjkDisplay) is told to move it to fonts.display')

// the example style reproduces what the engine had written in: the card's positions, the transitions' lengths, the springs
check(isDeepStrictEqual(cardLayout(exampleStyle, 1920, 1080), { heroC: [1340, 545], heroMax: [960, 600], word: [168, 384], big: [156, 444], field: [1440, 1080] })
  && isDeepStrictEqual(cardLayout(exampleStyle, 1080, 1920), { heroC: [540, 1920 * 0.64], heroMax: [900, 1920 * 0.34], word: [90, 1920 * 0.14], big: [78, 1920 * 0.14 + 60], field: [1080 * 1.4, 1920 * 0.62] }),
'style: the example card layout = the positions the engine had written in (16:9 beside, 9:16 stacked)')
check(transitionLen(exampleStyle, 'zoom') === 0.55 && transitionLen(exampleStyle, 'bloom') === 1.4 && transitionLen(exampleStyle, undefined) === 0
  && isDeepStrictEqual(springOf(exampleStyle, { stiffness: 260, damping: 28 }), { stiffness: 260, damping: 28 }),
'style: the example transitions (0.55 s / 1.4 s) and springs (tempo 1, damping 1) = the values the engine had written in')

// Every field reaches the picture: render the example story with the engine through React's server renderer (vite
// SSR, the repo's node_modules), once per probe style that changes one field, and compare with the example style's
// render. The canvas pixels are not drawn on the server (they do not read the style); everything the style decides is
// in the markup. Control: the example style rendered twice is identical (the comparison is stable).
const PROBES = [
  ['fonts.text', 'Georgia, serif'], ['fonts.display', 'Georgia, serif'],
  ...ROLES.flatMap((r) => [[`type.${r}.size`, get(exampleStyle, `type.${r}.size`) + 8], [`type.${r}.weight`, 400],
    [`type.${r}.tracking`, get(exampleStyle, `type.${r}.tracking`) + 0.02], [`type.${r}.face`, get(exampleStyle, `type.${r}.face`) === 'text' ? 'display' : 'text']]),
  ['type.chapterWord.leading', 280], ['type.titleBig.leading', 360], ['type.titleUnit.leading', 200],
  ['card.layout', 'stack'], ['card.label', false], ['card.word', false], ['card.dot', false], ['card.hero', 0.8],
  ['transitions.zoom.kind', 'bloom'], ['transitions.zoom.dur', 0.8], ['transitions.bloom.kind', 'zoom'], ['transitions.bloom.dur', 1.0],
  ['motion.tempo', 1.3], ['motion.damping', 0.8],
  ['cardDot.from', '#ff0000'], ['cardDot.to', '#ff0000'], ['titleSub', '#ff0000'], ['connector', '#ff0000'], ['liftShadowRgb', '255,0,0'], ['vignette', 'none'],
]
const unprobed = REQUIRED.filter((path) => !PROBES.some(([p]) => p === path))
check(unprobed.length === 0, `style render: every required field has a probe (${PROBES.length})`, unprobed.map((p) => `no probe: ${p}`))
const req = createRequire(import.meta.url)
let vite, React, server
try {
  vite = await import(req.resolve('vite'))
  React = req('react')
  req.resolve('react-dom/server'); req.resolve('lucide-react')
} catch (e) {
  check(false, `style render: the repo's vite / react / lucide-react cannot be loaded, so the render check cannot run (${e.message.split('\n')[0]})`)
}
if (vite) {
  const { renderToStaticMarkup } = req('react-dom/server')
  const work = `${scratch}/engine`
  cpSync(fileURLToPath(new URL('../../assets/engine/src', import.meta.url)), `${work}/src`, { recursive: true })
  // the repo's node_modules, as golden_prepare.sh GOLDEN_DEPS does
  symlinkSync(dirname(dirname(req.resolve('react/package.json'))), `${work}/node_modules`)
  PROBES.forEach(([path, v], i) => writeFileSync(`${work}/src/style/probe${i}.ts`,
    `import base from './example.ts'\nconst s = structuredClone(base)\nconst ks = ${JSON.stringify(path.split('.'))}\nks.slice(0, -1).reduce((x, k) => x[k], s)[ks[ks.length - 1]] = ${JSON.stringify(v)}\nexport default s\n`))
  // the browser APIs the engine touches while rendering: a canvas that measures by the font string (the end card's
  // wordmark), and the query string that picks the style
  globalThis.document = { createElement: () => ({ getContext: () => ({ font: '', letterSpacing: '', measureText(t) { return { width: 200 + createHash('sha1').update(`${this.font}|${this.letterSpacing}|${t}`).digest()[0] } } }) }) }
  globalThis.Image = class { decode() { return Promise.resolve() } }
  const errorLog = console.error
  console.error = (m, ...a) => { if (!String(m).includes('useLayoutEffect does nothing on the server')) errorLog(m, ...a) }
  // the example story at another frame rate, and at twice its size
  const storyProbe = (name, output) => writeFileSync(`${work}/src/story/example-${name}.story.ts`,
    `import base from './example.story.ts'\nexport default { ...base, output: ${JSON.stringify(output)} }\n`)
  storyProbe('fps30', { w: 1920, h: 1080, fps: 30 })
  storyProbe('x2', { w: 3840, h: 2160, fps: 60 })
  server = await vite.createServer({ root: work, configFile: false, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, watch: null }, esbuild: { jsx: 'automatic' }, optimizeDeps: { noDiscovery: true, include: [] } })
  try {
    const EVERY = 3
    const render = async (style) => {
      globalThis.location = { search: `?style=${style}` }
      server.moduleGraph.invalidateAll()
      const F = await server.ssrLoadModule('/src/Film.tsx')
      const problems = [...F.storyProblems(), ...F.styleProblems(), ...F.customProblems()]
      if (problems.length) return { problems }
      const frames = []
      for (let f = 0; f < F.TOTAL_FRAMES; f += EVERY) frames.push(createHash('sha1').update(renderToStaticMarkup(React.createElement(F.Film, { frame: f, metas }))).digest('hex'))
      return { frames }
    }
    const base = await render('example'), again = await render('example')
    check(!base.problems && base.frames.length > 1000 && isDeepStrictEqual(base.frames, again.frames), `style render: the example style rendered twice is identical (${base.frames?.length ?? 0} frames, one in ${EVERY})`, base.problems ?? [])
    const unread = []
    for (const [i, [path]] of PROBES.entries()) {
      const r = await render(`probe${i}`)
      const n = r.frames ? r.frames.filter((h, j) => h !== base.frames[j]).length : 0
      if (r.problems || n === 0) unread.push(`${path}: ${r.problems ? `boot check: ${r.problems[0]}` : 'changed, and no frame changed'}`)
    }
    check(unread.length === 0, `style render: each of the ${PROBES.length} style fields, changed alone, changes the picture (the engine reads it)`, unread)

    const story = async (name) => {
      globalThis.location = { search: `?story=${name}` }
      server.moduleGraph.invalidateAll()
      return server.ssrLoadModule('/src/Film.tsx')
    }
    const fps30 = (await story('example-fps30')).storyProblems(), fps60 = (await story('example')).storyProblems()
    check(fps30.length === 1 && fps30[0].includes('output.fps 是 30') && fps60.length === 0, 'story: output.fps 30 stops the boot and is named; 60 (control) passes', [...fps30, ...fps60])

    // the recap's closing logo and its shadow follow the output's short side like the end card that takes over from it
    const recapLogo = async (name) => {
      const F = await story(name)
      const f = F.TIMELINE.find((x) => x.s.kind === 'recap').end - 1
      const html = renderToStaticMarkup(React.createElement(F.Film, { frame: f, metas }))
      return html.match(/drop-shadow\(0 ([\d.]+)px ([\d.]+)px [^"]*"><svg[^>]* width="([\d.]+)"/)?.slice(1).map(Number)
    }
    const at1 = await recapLogo('example'), at2 = await recapLogo('example-x2')
    check(isDeepStrictEqual(at1, [10, 26, 220]) && isDeepStrictEqual(at2, [20, 52, 440]), `recap logo: shadow and size ${at1} at 1080, twice that at 2160 (${at2})`)
  } finally {
    await server.close()
    console.error = errorLog
  }
}

console.log(ok ? 'ALL OK' : 'FAILED')
process.exit(ok ? 0 : 1)
