// Deterministic capture of the REAL product (the scratch copy's dev server).
// Time is virtual: Playwright's clock drives Date/timers/rAF, every Web Animation (CSS transitions, keyframes,
// WAAPI) and every SVG SMIL timeline is paused and seeked to the same virtual time each frame. Anything else with
// its own clock (Lottie, canvas, video) must be checked frame by frame after capture (references/capture.md).
// usage: node capture.cjs <take name in ./takes | path/to/take.cjs> <outRoot>
// A take may export `config` = { base, locale, timezone, time, view }; env BASE_URL / LOCALE / TZ_ID override it.
// PROBE=1 captures at 1x for a quick look.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const FPS = 60;
const DPR = process.env.PROBE ? 1 : 3;

const SYNC = `
  window.__animStart = new WeakMap();
  window.__svgStart = new WeakMap();
  window.__syncAnims = () => {
    const now = performance.now();
    for (const a of document.getAnimations()) {
      let s = window.__animStart.get(a);
      if (s === undefined) { s = now; window.__animStart.set(a, s); }
      try { a.pause(); } catch (e) {}
      const end = a.effect && a.effect.getComputedTiming ? a.effect.getComputedTiming().endTime : Infinity;
      const ct = now - s;
      if (isFinite(end) && ct >= end) { try { a.currentTime = end; a.finish(); } catch (e) {} }
      else { try { a.currentTime = ct; } catch (e) {} }
    }
    // SVG (SMIL) animations run on each <svg>'s own document timeline, which follows wall-clock time and is NOT
    // covered by getAnimations(): pause it and drive it from the virtual clock, or spinners advance by however long
    // each screenshot happened to take.
    for (const svg of document.querySelectorAll('svg')) {
      if (svg.ownerSVGElement) continue;
      if (!svg.querySelector('animate, animateTransform, animateMotion, set')) continue;
      let s = window.__svgStart.get(svg);
      if (s === undefined) {
        try { svg.pauseAnimations(); } catch (e) {}
        s = now - (svg.getCurrentTime ? svg.getCurrentTime() * 1000 : 0);
        window.__svgStart.set(svg, s);
      }
      try { svg.setCurrentTime((now - s) / 1000); } catch (e) {}
    }
  };
`;

async function main() {
  const [takeArg, outRoot] = process.argv.slice(2);
  const takePath = fs.existsSync(takeArg) ? path.resolve(takeArg) : path.resolve(__dirname, 'takes', takeArg + '.cjs');
  const name = path.basename(takePath, '.cjs');
  const take = require(takePath);
  const cfg = {
    base: 'http://localhost:5181/', locale: 'en-US', timezone: 'Asia/Taipei', time: '2026-11-29T09:20:00+08:00',
    view: { width: 1440, height: 810 }, ...(take.config || {}),
  };
  if (process.env.BASE_URL) cfg.base = process.env.BASE_URL;
  if (process.env.LOCALE) cfg.locale = process.env.LOCALE;
  if (process.env.TZ_ID) cfg.timezone = process.env.TZ_ID;
  const VIEW = cfg.view;
  const dir = path.join(outRoot, name);
  fs.rmSync(dir, { recursive: true, force: true }); // never mix frames from an earlier run
  fs.mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 1, timezoneId: cfg.timezone, locale: cfg.locale });
  const page = await context.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  const t0 = new Date(take.time || cfg.time);
  await page.clock.install({ time: t0 });
  // freeze: from here on, time only moves when we advance it (no wall-clock leakage)
  await page.clock.pauseAt(new Date(t0.getTime() + 50));
  await page.addInitScript(SYNC);
  const cdp = await context.newCDPSession(page);

  let frame = 0;
  let mouse = { x: VIEW.width * 0.92, y: VIEW.height * 0.95, down: false, visible: false };
  const meta = { name, fps: FPS, dpr: DPR, view: VIEW, config: cfg, frames: [], marks: {}, rects: {} };
  let carry = 0;

  async function shoot() {
    // advance virtual time by exactly one frame (16.666… ms), keeping integer ms steps in sync
    carry += 1000 / FPS;
    const step = Math.floor(carry);
    carry -= step;
    await page.clock.runFor(step);
    await page.evaluate(() => window.__syncAnims && window.__syncAnims());
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 90, clip: { x: 0, y: 0, width: VIEW.width, height: VIEW.height, scale: DPR } });
    fs.writeFileSync(path.join(dir, `f${String(frame).padStart(5, '0')}.jpg`), Buffer.from(data, 'base64'));
    meta.frames.push([Math.round(mouse.x * 10) / 10, Math.round(mouse.y * 10) / 10, mouse.down ? 1 : 0, mouse.visible ? 1 : 0]);
    frame++;
  }

  const ease = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
  const ctx = {
    page, VIEW,
    async goto(hash, settleMs = 1500) {
      await page.goto(cfg.base + hash, { waitUntil: 'domcontentloaded' });
      await page.waitForLoadState('networkidle');
      // let the app boot on virtual time (no frames recorded)
      for (let i = 0; i < settleMs / 100; i++) { await page.clock.runFor(100); await page.evaluate(() => window.__syncAnims && window.__syncAnims()); }
      await page.evaluate(() => document.fonts.ready);
    },
    async settle(ms) { for (let i = 0; i < ms / 50; i++) { await page.clock.runFor(50); await page.evaluate(() => window.__syncAnims && window.__syncAnims()); } },
    mark(k) { meta.marks[k] = frame; },
    async hold(n) { for (let i = 0; i < n; i++) await shoot(); },
    showCursor(v = true) { mouse.visible = v; },
    async place(x, y) { mouse.x = x; mouse.y = y; await page.mouse.move(x, y); },
    // The drawn cursor travels smoothly; the real pointer stays put and lands on the target only at the end, so
    // nothing it passes over gets hovered (no reaction toolbars, no row highlights). Use this by default.
    // At the start the real pointer is parked outside the page, so the element it rested on loses its hover as
    // the drawn cursor leaves it (pass { park: false } to keep that hover, e.g. an open menu that closes on leave).
    async glide(x, y, n, e = ease, { park = true } = {}) {
      const x0 = mouse.x, y0 = mouse.y;
      if (park) await page.mouse.move(-20, -20);
      for (let i = 1; i <= n; i++) {
        const u = e(i / n);
        mouse.x = x0 + (x - x0) * u; mouse.y = y0 + (y - y0) * u;
        if (i === n) await page.mouse.move(x, y);
        await shoot();
      }
    },
    // The real pointer follows the path and hovers everything it crosses. Use only when that hover is the point
    // (e.g. resting on an avatar to open its profile card).
    async moveTo(x, y, n, e = ease) {
      const x0 = mouse.x, y0 = mouse.y;
      for (let i = 1; i <= n; i++) {
        const u = e(i / n);
        mouse.x = x0 + (x - x0) * u; mouse.y = y0 + (y - y0) * u;
        await page.mouse.move(mouse.x, mouse.y);
        await shoot();
      }
    },
    async down() { mouse.down = true; await page.mouse.down(); },
    async up() { mouse.down = false; await page.mouse.up(); },
    async click(holdFrames = 6) { await ctx.down(); await ctx.hold(3); await ctx.up(); await ctx.hold(holdFrames); },
    async type(text, framesPerChar = 3) {
      for (const ch of text) { await page.keyboard.type(ch); await ctx.hold(framesPerChar); }
    },
    async press(key) { await page.keyboard.press(key); },
    // element cut-out at capture scale (PNG), for collage / graphic use in the edit
    async cutout(cname, box, radius = 0) {
      await page.evaluate(() => window.__syncAnims && window.__syncAnims());
      const cdir = path.join(outRoot, 'cutouts');
      fs.mkdirSync(cdir, { recursive: true });
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', clip: { x: box.x, y: box.y, width: box.width, height: box.height, scale: DPR } });
      fs.writeFileSync(path.join(cdir, cname + '.png'), Buffer.from(data, 'base64'));
      const idx = path.join(cdir, 'index.json');
      const all = fs.existsSync(idx) ? JSON.parse(fs.readFileSync(idx, 'utf8')) : {};
      all[cname] = { w: box.width, h: box.height, radius };
      fs.writeFileSync(idx, JSON.stringify(all, null, 1));
    },
    async box(locator) { return await locator.boundingBox(); },
    // Record an element's rectangle (CSS px) at the current frame, by name, into meta.rects. The edit uses these
    // instead of measuring pixels: exact, and re-measured on every re-capture.
    async rect(rname, target) {
      const b = typeof target.boundingBox === 'function' ? await target.boundingBox() : target;
      if (!b) throw new Error(`rect ${rname}: element not visible`);
      meta.rects[rname] = { frame, x: +b.x.toFixed(1), y: +b.y.toFixed(1), w: +b.width.toFixed(1), h: +b.height.toFixed(1) };
      return meta.rects[rname];
    },
    // Staging: CSS applied to the real product before recording, to hide what the story does not need
    // (badges, unrelated panes, floating buttons). The UI stays real; only clutter goes.
    async stage(css) { await page.addStyleTag({ content: css }); await ctx.settle(100); },
  };

  await take.run(ctx);
  fs.writeFileSync(path.join(dir, 'meta.json'), JSON.stringify(meta));
  console.log(`${name}: ${frame} frames`, errs.length ? `errors: ${[...new Set(errs)].slice(0, 3).join(' | ')}` : '');
  await browser.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
