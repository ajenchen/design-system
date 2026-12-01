// Take for scripts/tests/self_clocked.sh on limits.html: an animated GIF and an indeterminate <progress>, which the
// browser animates on real time. capture.cjs must report both as SELF-CLOCKED; filmcheck cadence must see the GIF.
module.exports = {
  config: { base: process.env.BASE_URL || 'http://127.0.0.1:5199/', view: { width: 1440, height: 810 } },
  async run(c) {
    await c.goto('limits.html', 800);
    await c.rect('GIF', c.page.locator('#gif'));
    await c.rect('PROGRESS', c.page.locator('#prog'));
    c.mark('start');
    await c.hold(150);
    c.mark('end');
  },
};
