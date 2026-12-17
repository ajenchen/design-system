// Self-test for playwright_launch.cjs (BL-613), without a browser: stub Playwright packages in a throwaway folder.
//
// The fixture is the host that broke in the workspace product (2026-12-16): the product repo has its own, newer
// Playwright whose browser build is not installed ("Executable doesn't exist"), and the preinstalled browsers belong to
// a global Playwright on NODE_PATH. The five film tools are copied into the repo's skill folder and run from a workdir
// outside the repo, the way the docs run them.
//
// 守的規則:SKILL.md「Preconditions」工具那一條(宣告在 .github/workflows/ci.yml 檔頭,跑這支的那一步)。
// @gate-contract
//   保證: 影片技能每一支會開瀏覽器的工具(capture / cues / lint / render / stills)都經 playwright_launch.cjs 開 Chromium,
//         在「repo 的 Playwright 沒裝瀏覽器、全域的有裝」時開到全域那一份;一般主機(只有 repo 的、瀏覽器有裝)照樣開 repo 的;
//         瀏覽器缺以外的錯照原樣丟出;都開不起來時錯誤訊息列出每一份試過的 Playwright。
//   紅: 任一支工具開不到全域那一份、或它的突變版(啟動那行換回 require('playwright'))沒有重現「Executable doesn't exist」
//       (= 對照組失效)、或工具裡還有直接 require('playwright')、或其他三種情況不照上面 → 逐項印 FAIL、exit 1
//   綠: 全部照預期 → PASS、exit 0
//
//   node packages/design-system/ds-canonical/skills/product-story-film/scripts/tests/test_playwright_launch.cjs
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const SCRIPTS = path.resolve(__dirname, '..');
const TOOLS = ['capture.cjs', 'cues.cjs', 'lint.cjs', 'render.cjs', 'stills.cjs'];
const MISSING = "browserType.launch: Executable doesn't exist at /opt/pw-browsers/chromium_headless_shell-1255/chrome-linux/headless_shell";
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'pw-launch-'));
let ok = true;
const fail = (m) => { console.log(`FAIL: ${m}`); ok = false; };
const pass = (m) => console.log(`ok: ${m}`);

// a stub Playwright: launch either rejects like a missing browser build, rejects with another error, or returns a
// browser whose first use throws a marker (proof the launch went through that copy)
function stub(dir, mode, mark) {
  const pkg = path.join(dir, 'node_modules', 'playwright');
  fs.mkdirSync(pkg, { recursive: true });
  fs.writeFileSync(path.join(pkg, 'package.json'), JSON.stringify({ name: 'playwright', version: '0.0.0', main: 'index.js' }));
  const body = {
    missing: `async () => { throw new Error(${JSON.stringify(MISSING + '\n╔══ Looks like Playwright was just installed or updated. ══╗')}); }`,
    other: `async () => { throw new Error('browserType.launch: Target page, context or browser has been closed'); }`,
    ok: `async (o) => { const boom = async () => { throw new Error('FIXTURE-LAUNCHED ${mark}'); }; return { newPage: boom, newContext: boom, close: async () => {} }; }`,
  }[mode];
  fs.writeFileSync(path.join(pkg, 'index.js'), `exports.chromium = { launch: ${body} };\n`);
  return path.join(dir, 'node_modules');
}

// a product repo with its skill folder, holding the real tools (or their mutants), plus a workdir outside it
function host(name, repoMode, globalMode, workdirMode = 'missing') {
  const root = path.join(T, name);
  const repo = path.join(root, 'repo');
  stub(repo, repoMode, 'repo');
  const skill = path.join(repo, 'skill-mirror', 'product-story-film', 'scripts') // the skill folder inside the product repo;
  fs.mkdirSync(path.join(skill, 'takes'), { recursive: true });
  for (const f of [...TOOLS, 'playwright_launch.cjs', 'engine_ready.cjs']) fs.copyFileSync(path.join(SCRIPTS, f), path.join(skill, f));
  fs.writeFileSync(path.join(skill, 'takes', 'probe.cjs'), 'module.exports = async () => {};\n');
  // the workdir gets a Playwright whose browser is missing too: it stops Node's upward search, so a node_modules that
  // happens to sit above the test's temp folder on this machine cannot leak in, and it proves a workdir copy without
  // its browser is skipped
  const wd = path.join(root, 'wd');
  fs.mkdirSync(path.join(wd, 'out'), { recursive: true });
  stub(wd, workdirMode, 'workdir');
  const globalModules = globalMode ? stub(path.join(root, 'global'), globalMode, 'global') : '';
  return { repo, skill, wd, globalModules };
}
const ARGS = { 'capture.cjs': ['probe', 'out'], 'cues.cjs': ['out/cues.json'], 'lint.cjs': [], 'render.cjs': ['out/r'], 'stills.cjs': ['out/stills', '1.0'] };
const run = (h, tool, dir = h.skill) => {
  const env = { ...process.env, PORT: '1', NODE_PATH: h.globalModules };
  delete env.PLAYWRIGHT_BROWSERS_PATH;
  const r = spawnSync(process.execPath, [path.join(dir, tool), ...ARGS[tool]], { cwd: h.wd, env, encoding: 'utf8', timeout: 30000 });
  return `${r.stdout}\n${r.stderr}`.split('\n').filter((l) => !/failed to copy trust settings/.test(l)).join('\n'); // sandbox noise
};

// 0. no tool requires Playwright by itself any more; every one goes through the shared launcher
for (const f of TOOLS) {
  const s = fs.readFileSync(path.join(SCRIPTS, f), 'utf8');
  if (/require\(['"]playwright['"]\)/.test(s)) fail(`${f} still requires Playwright by itself`);
  else if (!s.includes("require('./playwright_launch.cjs')")) fail(`${f} does not launch through playwright_launch.cjs`);
  else pass(`${f} launches through playwright_launch.cjs`);
}

// 1. the host that broke: repo Playwright without its browser, global one with it
const broke = host('broke', 'missing', 'ok');
const mutants = path.join(T, 'mutants');
fs.mkdirSync(mutants);
for (const f of TOOLS) {
  const out = run(broke, f);
  if (out.includes('FIXTURE-LAUNCHED global')) pass(`${f} from the skill folder launches the global Playwright`);
  else fail(`${f} did not launch the global Playwright:\n${out.slice(0, 600)}`);
  // control: the same tool with the launch line put back to require('playwright') must fail the way the product did
  const src = fs.readFileSync(path.join(broke.skill, f), 'utf8');
  const mutant = src.split("require('./playwright_launch.cjs')").join("({ launchChromium: (o) => require('playwright').chromium.launch(o) })");
  if (mutant === src) { fail(`${f}: control could not be built (launcher line not found)`); continue; }
  fs.writeFileSync(path.join(broke.skill, `mutant-${f}`), mutant);
  ARGS[`mutant-${f}`] = ARGS[f];
  const mo = run(broke, `mutant-${f}`);
  if (mo.includes("Executable doesn't exist") && !mo.includes('FIXTURE-LAUNCHED')) pass(`${f} control (plain require) fails with the missing browser, as in the product`);
  else fail(`${f} control did not reproduce the missing browser (the fixture proves nothing):\n${mo.slice(0, 600)}`);
}

// 2. an ordinary host: only the repo's Playwright, its browser installed -> the repo's
const plain = host('plain', 'ok', null);
const po = run(plain, 'lint.cjs');
if (po.includes('FIXTURE-LAUNCHED repo')) pass('a host with only the repo Playwright launches it');
else fail(`ordinary host did not launch the repo Playwright:\n${po.slice(0, 600)}`);

// 3. an error that is not a missing browser is thrown as is, not skipped (the first candidate, the workdir, has it)
const other = host('other', 'ok', 'ok', 'other');
const oo = run(other, 'lint.cjs');
if (oo.includes('Target page, context or browser has been closed') && !oo.includes('FIXTURE-LAUNCHED')) pass('another launch error is thrown as is');
else fail(`another launch error was swallowed or skipped:\n${oo.slice(0, 600)}`);

// 4. no Playwright has its browser -> the error names every one tried
const none = host('none', 'missing', 'missing');
const no = run(none, 'lint.cjs');
if (/no Playwright here has its Chromium installed/.test(no) && /workdir: /.test(no) && /global: /.test(no) && /skill: /.test(no)) pass('with no browser anywhere the error lists every Playwright tried');
else fail(`the all-missing error does not list what was tried:\n${no.slice(0, 600)}`);

// 5. the copied capture tool in the workdir (init_project.sh puts it in cap/ with the launcher) finds the global one
const cap = path.join(broke.wd, 'cap');
fs.mkdirSync(path.join(cap, 'takes'), { recursive: true });
for (const f of ['capture.cjs', 'playwright_launch.cjs']) fs.copyFileSync(path.join(SCRIPTS, f), path.join(cap, f));
fs.writeFileSync(path.join(cap, 'takes', 'probe.cjs'), 'module.exports = async () => {};\n');
const co = run(broke, 'capture.cjs', cap);
if (co.includes('FIXTURE-LAUNCHED global')) pass('the workdir copy of capture.cjs launches the global Playwright');
else fail(`the workdir copy of capture.cjs did not launch:\n${co.slice(0, 600)}`);

if (ok) { fs.rmSync(T, { recursive: true, force: true }); console.log('PASS: every film tool launches the Playwright whose browser is installed'); }
else { console.log(`kept for inspection: ${T}`); process.exit(1); }
