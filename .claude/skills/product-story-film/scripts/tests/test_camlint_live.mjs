// Self-test for camlint's live-animation rules (spinner / video / caret on screen while the edit retimes the take).
// Every shot in assets/engine/test/live-takes.json says what it expects: OK_* shots must give no live finding, BAD_*
// shots the listed [level, text] ones. Control: the same BAD_* shots with their `live` data removed must give none
// (the findings come from the capture's live data, not from the retiming alone).
//   node scripts/tests/test_camlint_live.mjs        (Node 23.6+ runs the engine's .ts directly)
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
  for (const [level, text] of s.expect) {
    check(live.some((f) => f.level === level && f.rule.includes(text)), `${s.name}: ${level} "${text}" (${s.about})`, live)
  }
  const blind = lintShot({ ...s, live: [] }).findings.filter(isLive)
  check(blind.length === 0, `${s.name} without live data: no live finding (control)`, blind)
}
console.log(ok ? '\nALL OK' : '\nSOME CHECKS FAILED')
process.exitCode = ok ? 0 : 1
