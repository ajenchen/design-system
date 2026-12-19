// Render selected timestamps (seconds) to PNGs for review: node stills.cjs out_dir 1.0 5.2 ...
// STORY=<name> renders another story of the same engine (src/story/<name>.story.ts, e.g. example-vertical); the PNGs
// are the story's output size (printed as "output WxH").
// STYLE=<name> renders the same moments in another style file (video/src/style/<name>.ts) without editing the film:
// one run per style direction of the proposal (references/story.md, "風格").
const { launchChromium } = require('./playwright_launch.cjs'); // the one place that picks the Playwright (BL-613)
const engineReady = require('./engine_ready.cjs');
(async () => {
  const [out, ...ts] = process.argv.slice(2);
  const b = await launchChromium({ args: ['--disable-accelerated-2d-canvas', '--disable-gpu'] });
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  const style = process.env.STYLE ? `&style=${encodeURIComponent(process.env.STYLE)}` : '';
  await p.goto(`http://localhost:${process.env.PORT || 5190}/?comp=film&variant=${process.env.VARIANT || 2}&frame=0${style}${engineReady.storyParam()}`, { waitUntil: 'networkidle' });
  await engineReady(p);
  const output = await p.evaluate(() => window.__output);
  if (output) console.log(`output ${output.w}x${output.h}`); // the story's frame size (golden_engine.sh checks the PNGs against it)
  // warm fonts/images across the whole film
  const total = await p.evaluate(() => window.__totalFrames);
  for (let f = 0; f < 0; f += 20) await p.evaluate((n) => window.__setFrame(n), f);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(300);
  for (const s of ts) {
    const f = Math.round(parseFloat(s) * 60);
    await p.evaluate((n) => window.__setFrame(n), f);
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await p.screenshot({ path: `${out}/t${String(s).padStart(5, '0')}.png` });
  }
  if (errs.length) console.log('ERRORS:\n' + [...new Set(errs)].slice(0, 10).join('\n'));
  await b.close();
})();
