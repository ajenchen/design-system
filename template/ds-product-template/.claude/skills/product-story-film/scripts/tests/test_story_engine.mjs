// Self-test for the engine / story split (core/story.ts, core/cues.ts, story/*.story.ts), without a browser.
//
// @gate-contract
//   保證: 範例故事經過「引擎和故事分開」之後,總格數、cue 清單、camlint 報告、原地淡入淡出清單,跟分開之前的引擎算出來的逐字相同
//         (assets/engine/test/example-story.golden.json,出處寫在檔內);9:16 的範例故事(example-vertical)照它自己的輸出尺寸排得出來,
//         camlint 0 個 FAIL;故事檔是純資料,node 直接讀得到
//   紅: 任一項跟 golden 不同 → 指名哪一項、第一個不同的 cue,exit 1。對照組:把範例故事第一個鏡頭加長 0.1 秒,同一個比對必須判「不同」,
//       否則比對本身失效 → exit 1
//   綠: 範例逐字相同、對照組被抓到、直式故事 0 FAIL → exit 0
//
//   node packages/design-system/ds-canonical/skills/product-story-film/scripts/tests/test_story_engine.mjs <empty scratch dir>
//   (Node 23.6+ runs the engine's .ts directly; needs python3 with Pillow for make_synthetic_takes.py)
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { setOutput, W, H } from '../../assets/engine/src/core/camera.ts'
import { cutCues, lintShots, timeline } from '../../assets/engine/src/core/cues.ts'
import { jumpList, lintAll, report } from '../../assets/engine/src/core/camlint.ts'
import example from '../../assets/engine/src/story/example.story.ts'
import vertical from '../../assets/engine/src/story/example-vertical.story.ts'

const scratch = process.argv[2]
if (!scratch) { console.error('usage: node test_story_engine.mjs <empty scratch dir>'); process.exit(2) }
const capOut = `${scratch}/cap/out`
mkdirSync(capOut, { recursive: true })
execFileSync('python3', ['-I', new URL('./make_synthetic_takes.py', import.meta.url).pathname, capOut], { stdio: 'ignore' })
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

console.log(ok ? 'ALL OK' : 'FAILED')
process.exit(ok ? 0 : 1)
