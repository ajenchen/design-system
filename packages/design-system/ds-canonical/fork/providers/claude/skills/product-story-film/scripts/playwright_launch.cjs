// Launch Chromium for the film tools (capture, lint, stills, cues, render) with the Playwright whose browser is
// actually installed. The one place that decides which Playwright to use (BL-613, 2026-12-17).
//
// Why: the skill folder lives inside the product repo, so a plain require('playwright') there finds the repo's own
// Playwright. On a host whose browsers are preinstalled for another Playwright (a global one on NODE_PATH, with
// PLAYWRIGHT_BROWSERS_PATH pointing at its build), the repo's newer Playwright looks for a browser build that is not
// there and launch fails with "Executable doesn't exist". capture.cjs worked only because init_project.sh copies it
// into the workdir (outside the repo), where require falls through to the global Playwright.
//
// Where it looks, in this order, and the first Playwright that launches wins:
//   1. the workdir: resolved from the current directory (the tools run from the workdir: out/, cap/out are relative)
//   2. the global module folders (NODE_PATH, ~/.node_modules, <prefix>/lib/node)
//   3. this file's own folder (the skill folder in the product repo, or the workdir's cap/ for the copied capture tool)
// A Playwright whose browser is missing ("Executable doesn't exist") is skipped; any other launch error is thrown as
// is. When none launches, the error lists every Playwright tried and why. The same Playwright found twice is tried once.
//
// usage: const browser = await require('./playwright_launch.cjs').launchChromium({ args: [...] })
//   self-test: node scripts/tests/test_playwright_launch.cjs
const path = require('path');
const Module = require('module');

const MISSING_BROWSER = /Executable doesn't exist/;

function playwrightCandidates({ cwd = process.cwd(), here = __dirname, globalPaths = Module.globalPaths, resolve = require.resolve } = {}) {
  const out = [];
  const add = (from, where) => {
    let file;
    try { file = resolve('playwright', { paths: [from] }); } catch { return; }
    if (!out.some((c) => c.file === file)) out.push({ file, where });
  };
  add(cwd, 'workdir');
  for (const dir of globalPaths || []) add(dir, 'global');
  add(here, 'skill');
  return out;
}

let winner = null; // the Playwright that launched last time (render.cjs launches one browser per worker)

async function launchChromium(options, { candidates = playwrightCandidates(), load = require } = {}) {
  const tried = [];
  const won = winner && candidates.find((c) => c.file === winner.file);
  const order = won ? [won, ...candidates.filter((c) => c !== won)] : candidates;
  for (const c of order) {
    const { chromium } = load(c.file);
    try {
      const browser = await chromium.launch(options);
      winner = c;
      return browser;
    } catch (e) {
      const why = String((e && e.message) || e);
      if (!MISSING_BROWSER.test(why)) throw e;
      tried.push(`  ${c.where}: ${path.dirname(c.file)} — ${why.split('\n').find((l) => MISSING_BROWSER.test(l)).trim()}`);
    }
  }
  throw new Error(order.length
    ? `no Playwright here has its Chromium installed; tried:\n${tried.join('\n')}\n` +
      'install the browser for one of them (npx playwright install chromium, run where that Playwright is), ' +
      'or run the tool from a workdir whose Playwright matches the preinstalled browsers'
    : 'Playwright not found from the workdir, the global module folders or the skill folder (npm i playwright)');
}

module.exports = { launchChromium, playwrightCandidates };
