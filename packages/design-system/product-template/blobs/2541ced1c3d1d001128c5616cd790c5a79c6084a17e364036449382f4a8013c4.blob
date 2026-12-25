// Deterministic frame capture: each worker renders a contiguous frame range and pipes JPEGs into ffmpeg.
// usage: node render.cjs <outDir> [workers|auto] [startFrame] [endFrame]
//   workers 'auto' (default): one per CPU core minus one (the engine server needs a core), capped by free memory
//   (~1.5 GB per worker: Chromium + up to 14 decoded 3x frames, the LRU cap in Film.tsx `want()`). The end frame defaults to the film's total, read from the
//   engine page, so TOTAL no longer has to be copied by hand (TOTAL still overrides it).
const { launchChromium } = require('./playwright_launch.cjs'); // the one place that picks the Playwright (BL-613)
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');
const engineReady = require('./engine_ready.cjs');

async function worker(id, from, to, outDir) {
  const browser = await launchChromium({ args: ['--disable-accelerated-2d-canvas', '--disable-gpu'] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://localhost:${process.env.PORT || 5190}/?comp=film&variant=${process.env.VARIANT || 2}&frame=0${engineReady.storyParam()}`, { waitUntil: 'networkidle' });
  await engineReady(page);
  for (let f = 0; f < (await page.evaluate(() => window.__totalFrames)); f += 100000) await page.evaluate((n) => window.__setFrame(n), f);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  const cdp = await page.context().newCDPSession(page);
  const seg = path.join(outDir, `seg_${String(id).padStart(2, '0')}.mp4`);
  const ff = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', '60', '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '12', '-pix_fmt', 'yuv420p', '-threads', '1', seg], { stdio: ['pipe', 'inherit', 'inherit'] });
  const t0 = Date.now();
  for (let f = from; f < to; f++) {
    await page.evaluate((n) => window.__setFrame(n), f);
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 94, optimizeForSpeed: false });
    const buf = Buffer.from(data, 'base64');
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if ((f - from) % 300 === 0) console.log(`[w${id}] ${f - from}/${to - from} ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
  await browser.close();
  if (errs.length) console.log(`[w${id}] page errors:`, [...new Set(errs)].slice(0, 5));
  return seg;
}

(async () => {
  const [outDir, nW = 'auto', s0, e0] = process.argv.slice(2);
  fs.mkdirSync(outDir, { recursive: true });
  let total = +process.env.TOTAL;
  if (!total && !e0) {
    const b = await launchChromium({ args: ['--disable-accelerated-2d-canvas', '--disable-gpu'] });
    const p = await b.newPage();
    await p.goto(`http://localhost:${process.env.PORT || 5190}/?frame=0${engineReady.storyParam()}`, { waitUntil: 'networkidle' });
    await engineReady(p);
    total = await p.evaluate(() => window.__totalFrames);
    await b.close();
  }
  const start = s0 ? +s0 : 0, end = e0 ? +e0 : total;
  const auto = Math.max(1, Math.min(os.cpus().length - 1, Math.floor(os.freemem() / 1.5e9)));
  const n = Math.max(1, Math.min(nW === 'auto' ? auto : +nW, Math.ceil((end - start) / 30)));
  console.log(`rendering frames ${start}-${end} with ${n} worker(s)`);
  const per = Math.ceil((end - start) / n);
  const t0 = Date.now();
  const segs = await Promise.all(Array.from({ length: n }, (_, i) => worker(i, start + i * per, Math.min(end, start + (i + 1) * per), outDir)));
  fs.writeFileSync(path.join(outDir, 'list.txt'), segs.map((s) => `file '${s}'`).join('\n'));
  console.log(`done in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
})();
