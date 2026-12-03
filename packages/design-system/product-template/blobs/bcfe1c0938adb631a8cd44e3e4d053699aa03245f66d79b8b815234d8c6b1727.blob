// Take for the red side of scripts/tests/self_clocked.sh: index.html for 2 s, only the rAF marker is measured. Run with
// the mutant capture (make_mutant.cjs raf); check_self_clocked.py must find the page.clock double step and call it red.
module.exports = {
  config: { base: process.env.BASE_URL || 'http://127.0.0.1:5199/', view: { width: 1440, height: 810 } },
  async run(c) {
    await c.goto('index.html', 800);
    await c.rect('RAF_TRACK', c.page.locator('#raf-track'));
    c.mark('start');
    await c.hold(120);
    c.mark('end');
  },
};
