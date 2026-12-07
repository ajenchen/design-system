// Take for scripts/tests/self_clocked.sh: the layout check every mark runs must not change a frame (BL-216 (7c)).
// index.html with everything on it moving (caret, CSS and SMIL spinners, the rAF marker, the video, the iframe and
// closed shadow root, a smooth scroll), a mark every few frames, some awaited and some not (a take may do either), the
// first one only after 10 frames, so the frames before it show that two runs agree without any check in between.
// self_clocked.sh captures it with the check on (twice), with CAPTURE_LAYOUT=0 (twice), and with a capture.cjs copy whose
// check writes to the page (make_mutant.cjs layout-write); check_self_clocked.py compares the f*.jpg byte for byte (at
// every frame an on / off pair the same; the four the same at every frame but at most one, CI frame 76), except a frame
// where only the video is one frame off (inside the box recorded below; check_self_clocked.py video_frame_off).
module.exports = {
  config: { base: process.env.BASE_URL || 'http://127.0.0.1:5199/', view: { width: 1440, height: 810 } },
  async run(c) {
    await c.goto('index.html', 800);
    const p = c.page;
    // the video's box: the judge excuses a frame only where the video alone is one frame off (its seek lock is +/- 1 frame)
    await c.rect('VIDEO', p.locator('#video'));
    await c.hold(10);
    c.mark('ro_start');
    await c.hold(8);
    const f = await p.locator('#field').boundingBox();
    await c.place(f.x + 40, f.y + f.height / 2);
    c.mark('ro_focus');
    await c.click(3);
    await c.hold(12);
    await c.mark('ro_blink');
    await c.hold(8);
    await c.type('ok', 3);
    c.mark('ro_typed');
    await c.hold(10);
    await p.evaluate(() => document.querySelector('#list').scrollTo({ top: 600 }));
    c.mark('ro_scroll');
    await c.hold(8);
    await c.mark('ro_scrolling');
    await c.hold(16);
    c.mark('ro_end');
    await c.hold(4);
  },
};
