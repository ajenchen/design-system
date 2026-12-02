// Take for scripts/tests/self_clocked.sh on limits.html: an animated GIF (from the server, as data: and as blob:) and
// an indeterminate <progress>, which the browser animates on real time. capture.cjs must report all of them as
// SELF-CLOCKED; filmcheck cadence must see the GIFs. With SELF_CLOCK_FIX=0 (the control) the data: / blob: ones are not
// looked for, so they must be missing there.
module.exports = {
  config: { base: process.env.BASE_URL || 'http://127.0.0.1:5199/', view: { width: 1440, height: 810 } },
  async run(c) {
    await c.goto('limits.html', 800);
    await c.rect('GIF', c.page.locator('#gif'));
    await c.rect('PROGRESS', c.page.locator('#prog'));
    await c.rect('GIF_DATA', c.page.locator('#gif-data'));
    await c.rect('GIF_BLOB', c.page.locator('#gif-blob'));
    c.mark('start');
    await c.hold(150);
    c.mark('end');
  },
};
