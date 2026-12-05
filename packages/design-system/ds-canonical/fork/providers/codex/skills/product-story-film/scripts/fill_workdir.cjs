// Fill the __WORKDIR__ placeholder of a copied engine folder with the film's workdir path, byte for byte (a sed
// pattern breaks on a path containing its delimiter; `sed -i` without a backup suffix is GNU-only).
// Used by init_project.sh and scripts/tests/golden_prepare.sh.
// usage: node fill_workdir.cjs <engine copy> <workdir>
const fs = require('fs');
const path = require('path');
const [dir, wd] = process.argv.slice(2);
const needle = Buffer.from('__WORKDIR__');
const value = Buffer.from(wd);
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { walk(p); continue; }
    if (!e.isFile()) continue;
    const b = fs.readFileSync(p);
    let i = b.indexOf(needle);
    if (i < 0) continue;
    const parts = [];
    let s = 0;
    while (i >= 0) { parts.push(b.subarray(s, i), value); s = i + needle.length; i = b.indexOf(needle, s); }
    parts.push(b.subarray(s));
    fs.writeFileSync(p, Buffer.concat(parts));
  }
})(dir);
