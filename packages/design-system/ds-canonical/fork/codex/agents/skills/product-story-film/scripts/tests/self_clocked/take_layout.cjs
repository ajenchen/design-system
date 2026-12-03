// Take for scripts/tests/self_clocked.sh on layout.html: capture.cjs's layout check in a real browser.
// Mark "clean": only the designed cases are on screen (no error allowed). Then the page gets body.broken (each .bad
// element is one defect) and an uncaught error: mark "broken" and the end of the take must name every one of them.
// The take changes the page; the check itself only reads it.
module.exports = {
  config: { base: process.env.BASE_URL || 'http://127.0.0.1:5199/', view: { width: 1440, height: 810 } },
  async run(c) {
    await c.goto('layout.html', 800);
    await c.mark('clean');
    await c.hold(20);
    await c.page.evaluate(() => {
      document.body.classList.add('broken');
      const s = document.createElement('script');
      s.textContent = "throw new Error('layout fixture: an uncaught error')";
      document.head.appendChild(s);
    });
    await c.settle(300);
    await c.mark('broken');
    await c.hold(20);
  },
};
