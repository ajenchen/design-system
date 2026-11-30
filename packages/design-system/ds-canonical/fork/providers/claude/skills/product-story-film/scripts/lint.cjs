// Camera / time-remap lint of the story loaded in the running engine (PORT, default 5190). Exit code 1 on errors.
// usage: node lint.cjs [--jumps jumps.json]
//   --jumps also writes every in-place dissolve with its crop, for: python3 filmcheck.py jumps jumps.json cap/out
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--disable-accelerated-2d-canvas', '--disable-gpu'] });
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  await p.goto(`http://localhost:${process.env.PORT || 5190}/?frame=0`, { waitUntil: 'networkidle' });
  await p.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
  const out = await p.evaluate(() => window.__lint());
  console.log(out);
  const j = process.argv.indexOf('--jumps');
  if (j > 0 && process.argv[j + 1]) {
    fs.writeFileSync(process.argv[j + 1], JSON.stringify(await p.evaluate(() => window.__jumps()), null, 1));
    console.log('jumps ->', process.argv[j + 1]);
  }
  await b.close();
  process.exitCode = /^FAIL/m.test(out) ? 1 : 0;
})();
