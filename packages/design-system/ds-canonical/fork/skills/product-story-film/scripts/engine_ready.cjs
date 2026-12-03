// Wait until the engine page has booted. The engine has no look of its own: a film that has not declared its style
// (or names a mood its style does not define) stops at boot with the reason in window.__fatal. Every tool that drives
// the page prints that reason and exits 1, instead of waiting for a timeout that says nothing.
// Then it sizes the page to the story's output (window.__output, from story.output: 1920×1080, 1080×1920, …), so every
// screenshot is exactly one output frame; a page already at that size is left alone.
// usage: await require('./engine_ready.cjs')(page[, timeoutMs])
module.exports = async function engineReady(page, timeout = 60000) {
  await page.waitForFunction(() => window.__ready === true || typeof window.__fatal === 'string', null, { timeout });
  const fatal = await page.evaluate(() => window.__fatal);
  if (typeof fatal === 'string') {
    console.error(fatal);
    process.exit(1);
  }
  const out = await page.evaluate(() => window.__output);
  const vp = page.viewportSize();
  if (out && (!vp || vp.width !== out.w || vp.height !== out.h)) await page.setViewportSize({ width: out.w, height: out.h });
};
// ?story=<name> for the tools: STORY=<name> plays another story file of the same engine (src/story/<name>.story.ts)
module.exports.storyParam = () => (process.env.STORY ? `&story=${encodeURIComponent(process.env.STORY)}` : '');
