// Take for scripts/tests/self_clocked.sh on index.html: focus the field and let the caret blink, type, let it blink
// again, move the caret with ArrowLeft in the field and in an email input, select all in the email input and collapse it with ArrowRight, then two smooth scrolls (CSS scroll-behavior, then scrollIntoView({ behavior: 'smooth' })). The spinners,
// the rAF marker, the video and the iframe / shadow-root animations run the whole time.
const RECTS = [['FIELD', '#field'], ['EMAIL', '#email'], ['CSS_SPIN', '#css-spin'], ['SMIL_SPIN', '#smil-spin'], ['RAF_TRACK', '#raf-track'],
  ['LIST', '#list'], ['VIDEO', '#video'], ['IFRAME', '#frame'], ['SHADOW', '#shadow-host'],
  ['WAAPI_TRACK', '#waapi-track'], ['CSS_TRACK', '#css-track']];

module.exports = {
  config: { base: process.env.BASE_URL || 'http://127.0.0.1:5199/', view: { width: 1440, height: 810 } },
  async run(c) {
    await c.goto('index.html', 800);
    const p = c.page;
    for (const [name, sel] of RECTS) await c.rect(name, p.locator(sel));
    c.mark('start');
    await c.hold(20);
    const f = await p.locator('#field').boundingBox();
    await c.place(f.x + 40, f.y + f.height / 2);
    c.mark('focus');
    await c.click(3);
    await c.hold(150);
    c.mark('blinkA_end');
    await c.type('hell', 3);
    // the last key, right after frame lastKey - 1: the caret must go off exactly 30 frames (500 ms) after it, also with a
    // selectionchange arriving 5 ms of virtual time after the key, as Chromium's own does when it runs late (Chromium
    // queues it as a task on real time; check_self_clocked.py judge, capture.cjs caretPoll)
    c.mark('lastKey');
    await p.evaluate(() => setTimeout(() => document.dispatchEvent(new Event('selectionchange')), 5));
    await c.type('o', 3);
    c.mark('typed');
    await c.hold(150);
    c.mark('blinkB_end');
    // a key that moves the caret and changes neither focus nor text: the blink restarts on the key (off exactly 30
    // frames after it) — in the text field, where capture.cjs reads where the caret stands, and in an email input,
    // where it cannot (selectionStart is null; check_self_clocked.py judge, capture.cjs caretPoll)
    c.mark('arrowText');
    await c.press('ArrowLeft');
    await c.hold(40);
    c.mark('arrowText_end');
    const e = await p.locator('#email').boundingBox();
    await c.place(e.x + 60, e.y + e.height / 2);
    await c.click(3);
    await c.hold(9);
    c.mark('arrowEmail');
    await c.press('ArrowLeft');
    await c.hold(40);
    c.mark('arrowEmail_end');
    // a range selected in the email input: Chromium draws no caret and capture.cjs must report none (meta live) until
    // ArrowRight collapses it, then the blink restarts on that key (selectionStart is null there, so capture.cjs reads
    // the document selection; check_self_clocked.py judge, capture.cjs caretHost)
    c.mark('selEmail');
    await c.press('ControlOrMeta+a');
    await c.hold(40);
    c.mark('collapseEmail');
    await c.press('ArrowRight');
    await c.hold(40);
    c.mark('collapseEmail_end');
    await p.evaluate(() => document.querySelector('#list').scrollTo({ top: 600 }));
    c.mark('scroll1');
    await c.hold(60);
    await p.evaluate(() => document.querySelector('#row2').scrollIntoView({ behavior: 'smooth', block: 'start' }));
    c.mark('scroll2');
    await c.hold(60);
    // the product steers its own animations: reverse(), then 2x; a CSS pause and release
    c.mark('wa_start');
    await c.hold(40);
    await p.evaluate(() => { window.__demo.reverse(); window.__demo.hold(true); });
    c.mark('wa_reverse');
    await c.hold(40);
    await p.evaluate(() => { window.__demo.speed(2); window.__demo.hold(false); });
    c.mark('wa_speed');
    await c.hold(40);
    c.mark('end');
  },
};
