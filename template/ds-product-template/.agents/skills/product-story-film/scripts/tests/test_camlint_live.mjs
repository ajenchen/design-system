// Self-test for camlint's live-animation rules (spinner / video / caret on screen while the edit retimes the take), and
// for the shots it was written to catch (assets/engine/test/known-bad.json).
//
// @gate-contract
//   保證: 剪輯讓畫面上的轉圈、影片或閃爍的游標停住、倒退、跳格、快轉、被 scrollFx 捲動區畫成定格時,camlint 報 error;
//         游標照它的閃爍週期判(同一張原始格停滿一整段 30 格才算停住,每段亮暗要 30 ± 4 格);一次停住只報一筆
//   紅: assets/engine/test/live-takes.json 的 BAD_* / WARN_* 每支列了該出現的 [等級, 規則字, 最多幾筆];少一筆、等級不對、
//       多於上限、或出現 expectNot 列的,指名該支並 exit 1。對照組:同一批 BAD_* 拿掉 `live`(capture 的資料)後必須一筆都不報
//       known-bad.json 每支(以前真的出過問題的鏡頭)少了下面 KNOWN_BAD 列的 [等級, 規則字],或有一支沒列在 KNOWN_BAD,也 exit 1
//   綠: OK_* 一筆 live 規則都不報(只在 1 倍速時出現、在取景外停住、在 scrollFx.chrome 裡照 1 倍速播),其餘照預期 → exit 0
//
//   node packages/design-system/ds-canonical/skills/product-story-film/scripts/tests/test_camlint_live.mjs
//   (Node 23.6+ runs the engine's .ts directly)
import { readFileSync } from 'node:fs'
import { lintShot } from '../../assets/engine/src/core/camlint.ts'

const shots = JSON.parse(readFileSync(new URL('../../assets/engine/test/live-takes.json', import.meta.url), 'utf8'))
const isLive = (f) => /live animation|blinking caret|caret blink/.test(f.rule)
let ok = true
const check = (cond, msg, detail = []) => {
  console.log(`${cond ? '  ok  ' : '  FAIL'} ${msg}`)
  if (!cond) { ok = false; for (const d of detail) console.log(`         ${d.level} ${d.t0.toFixed(2)}-${d.t1.toFixed(2)}s ${d.rule}: ${d.value}`) }
}
for (const s of shots) {
  const live = lintShot(s).findings.filter(isLive)
  if (!s.expect.length) { check(live.length === 0, `${s.name}: no live finding (${s.about})`, live); continue }
  for (const [level, text, most] of s.expect) {
    const hits = live.filter((f) => f.level === level && f.rule.includes(text))
    check(hits.length > 0 && (most === undefined || hits.length <= most),
      `${s.name}: ${level} "${text}"${most === undefined ? '' : ` (at most ${most})`} (${s.about})`, live)
  }
  for (const [level, text] of s.expectNot || []) {
    check(!live.some((f) => f.level === level && f.rule.includes(text)), `${s.name}: no ${level} "${text}"`, live)
  }
  const blind = lintShot({ ...s, live: [] }).findings.filter(isLive)
  check(blind.length === 0, `${s.name} without live data: no live finding (control)`, blind)
}

// what each past mistake must be reported as; two of them are warnings only (edit.md, 「camlint」)
const KNOWN_BAD = {
  WHIP: [['error', 'pop'], ['error', 'pan too fast']],
  ZOOMPOP: [['error', 'pop'], ['error', 'zoom too fast']],
  RUSHED: [['error', 'playback too fast while acting']],
  SCROLLSNAP: [['error', 'scroll cross-fade moves the content too fast'], ['warn', 'scroll without split']],
  AI_BEFORE_24: [['error', 'stop-and-go'], ['warn', 'scroll without split']],
  AI_V25_SPED_UP: [['warn', 'playback fast']],
  SCROLLFX_THEN_STOP: [['error', 'stop-and-go']],
  TASK_BEFORE_V8: [['error', 'camera leaves the capture mid-move']],
  AI_V8_NO_CHROME: [['warn', 'the take underneath plays at'], ['warn', 'uneven 1x playback']],
}
const bad = JSON.parse(readFileSync(new URL('../../assets/engine/test/known-bad.json', import.meta.url), 'utf8'))
const names = bad.map((s) => s.name).sort(), listed = Object.keys(KNOWN_BAD).sort()
check(names.join() === listed.join(), `known-bad: every shot has its expected findings here (${names.length})`)
for (const s of bad) {
  const found = lintShot(s).findings
  for (const [level, text] of KNOWN_BAD[s.name] ?? []) check(found.some((f) => f.level === level && f.rule.includes(text)), `${s.name}: ${level} "${text}"`, found)
  // control: the same shot held still at 1x, without its scroll, has none of its findings (the rules read the shot, not its name)
  const cam = s.keys.find((k) => k.cam).cam, src = s.keys[0].src
  const still = lintShot({ name: s.name, dur: s.dur, keys: [{ t: 0, src, cam }, { t: s.dur, src: src + s.dur * 60, cam }] }).findings
  const same = still.filter((f) => (KNOWN_BAD[s.name] ?? []).some(([level, text]) => f.level === level && f.rule.includes(text)))
  check(same.length === 0, `${s.name} held still at 1x: none of these (control)`, same)
}
console.log(ok ? '\nALL OK' : '\nSOME CHECKS FAILED')
process.exitCode = ok ? 0 : 1
