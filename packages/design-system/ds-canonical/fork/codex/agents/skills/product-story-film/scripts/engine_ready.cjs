// Wait until the engine page has booted. The engine has no look of its own: a film that has not declared its style
// (or names a mood its style does not define) stops at boot with the reason in window.__fatal. Every tool that drives
// the page prints that reason and exits 1, instead of waiting for a timeout that says nothing.
// usage: await require('./engine_ready.cjs')(page[, timeoutMs])
module.exports = async function engineReady(page, timeout = 60000) {
  await page.waitForFunction(() => window.__ready === true || typeof window.__fatal === 'string', null, { timeout });
  const fatal = await page.evaluate(() => window.__fatal);
  if (typeof fatal === 'string') {
    console.error(fatal);
    process.exit(1);
  }
};
