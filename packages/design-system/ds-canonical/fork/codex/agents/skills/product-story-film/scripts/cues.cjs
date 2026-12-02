const { chromium } = require('playwright');
const fs = require('fs');
const engineReady = require('./engine_ready.cjs');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  await p.goto(`http://localhost:${process.env.PORT || 5190}/?comp=film&variant=${process.env.VARIANT || 2}&frame=0`, { waitUntil: 'networkidle' });
  await engineReady(p, 30000);
  const cues = await p.evaluate(() => window.__cues);
  fs.writeFileSync(process.argv[2], JSON.stringify(cues, null, 1));
  console.log(cues.length, 'cues', 'total', await p.evaluate(() => window.__totalFrames));
  await b.close();
})();
