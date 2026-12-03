// The red side of scripts/tests/self_clocked.sh: a copy of capture.cjs with exactly one lock taken out, so the same
// judge (check_self_clocked.py) must turn red on that one animation. The shipped capture.cjs is never touched.
//
//   raf   the requestAnimationFrame lock: rAF falls back to Playwright's page.clock, which fires on a 16 ms grid, so a
//         rAF-driven animation takes one double step every 24 frames. That is decided by virtual time alone, not by
//         how fast the machine is, so the mutant is red on every machine (M32: a control that does not depend on speed).
//
// usage: node make_mutant.cjs <capture.cjs> <out.cjs> raf
// exit: 0 written; 2 the patch did not match exactly once (capture.cjs changed: update the patch here, do not skip it)
const fs = require('fs');

const PATCHES = {
  raf: {
    find: 'if (!fix || window.requestAnimationFrame === ownRaf) return;',
    put: 'if (true || window.requestAnimationFrame === ownRaf) return; // MUTANT (self_clocked.sh): rAF lock removed',
  },
};

const [src, out, lock] = process.argv.slice(2);
const p = PATCHES[lock];
if (!src || !out || !p) {
  console.error(`usage: node make_mutant.cjs <capture.cjs> <out.cjs> <${Object.keys(PATCHES).join('|')}>`);
  process.exit(2);
}
const text = fs.readFileSync(src, 'utf8');
const n = text.split(p.find).length - 1;
if (n !== 1) {
  console.error(`MUTANT NOT MADE: "${p.find}" occurs ${n} times in ${src} (want exactly 1); update PATCHES.${lock} to the new code`);
  process.exit(2);
}
fs.writeFileSync(out, text.replace(p.find, p.put));
console.log(`mutant ${lock}: ${out}`);
