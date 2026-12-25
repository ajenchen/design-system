// Deterministic capture of the REAL product (the scratch copy's dev server).
// Time is virtual: Playwright's clock drives Date/timers, and every frame this tool puts on the same virtual time
// everything the product animates by itself (references/capture.md, section 4):
//   - Web Animations (CSS transitions, keyframes, WAAPI), also inside shadow roots and iframes; scroll-driven ones
//     are left alone (they follow the scroll position). Each one keeps the product's own intent: a pause
//     (Animation.pause() or animation-play-state: paused) holds it where it is, reverse() / a new playbackRate /
//     a seek carry on from that moment (animClock below) instead of jumping
//   - SVG SMIL timelines
//   - requestAnimationFrame: exactly once per output frame (canvas, Lottie, JS-driven motion)
//   - the text caret: the browser's own blink is switched off (CSS caret-animation: manual) and replayed as a
//     500 ms on / 500 ms off Web Animation that restarts on focus, typing and selection changes, like Chromium's
//   - smooth scrolling (scroll-behavior: smooth, scrollTo/scrollBy/scrollIntoView with behavior 'smooth'):
//     replayed on virtual time with Chromium's programmatic curve
//   - playing <video>/<audio>: held at playbackRate 0 and seeked to the virtual time every frame, from where it
//     started playing (seeking needs a server that answers range requests; most dev servers do, `python3 -m
//     http.server` does not, and there the video stays on one frame)
// What still runs on real time (animated GIF/APNG/WebP/AVIF, SVG in <img>/CSS, indeterminate <progress>) is printed
// as SELF-CLOCKED and listed in meta.json `selfClocked`; check those takes with `filmcheck.py cadence`. Images are
// found from network responses and, for data: / blob: URLs (Playwright sends no response event for them), from the
// img / SVG image sources, inline styles and readable style sheets of the page.
// meta.json also gets `t` (virtual ms of every frame) and `live` (where a looping animation or a blinking caret is on
// screen, per source frame) for camlint's live-animation rules.
// usage: node capture.cjs <take name in ./takes | path/to/take.cjs> <outRoot>
// A take may export `config` = { base, locale, timezone, time, view }; env BASE_URL / LOCALE / TZ_ID override it.
// PROBE=1 captures at 1x for a quick look. SELF_CLOCK_FIX=0 turns the rAF, caret, smooth-scroll, media, iframe
// and shadow-root locks off (the pre-2026-12 capture): only for the control run of scripts/tests/self_clocked.sh.
// Every mark and the end of the take also run a read-only layout check (layoutFacts / judgeLayout below): text running
// out of its box or cut off, texts on top of each other, broken images, an empty screen, the page's own errors, into
// meta.json `layout`; list it with `filmcheck.py layout` (references/capture.md, "產品的錯"). CAPTURE_LAYOUT=0 skips
// it (meta.layout.off; filmcheck layout then exits 2, not checked): only to prove the check does not change a frame
// (capture the same take with and without it, compare the frames).
// The pure helpers (animClock, frameClock, hookAnimations, syncAnimationTime, legacyAnimationTime, inlineImageUrls,
// animatedImage) are exported for scripts/tests/test_capture_selfclock.cjs, judgeLayout for
// scripts/tests/test_layout_check.cjs; requiring this file does not capture.
const fs = require('fs');
const path = require('path');

const FPS = 60;
const DPR = process.env.PROBE ? 1 : 3;
const FIX = process.env.SELF_CLOCK_FIX !== '0';
const LAYOUT = process.env.CAPTURE_LAYOUT !== '0';
// Chromium's caret: visible for one interval, hidden for the next, restarted on every selection change.
// third_party/blink/renderer/core/layout/layout_theme.h `caret_blink_interval_ = base::Milliseconds(500)`;
// editing/frame_caret.cc StartBlinkCaret / CaretBlinkTimerFired; editing/frame_selection.cc StopCaretBlinkTimer
const CARET_BLINK_MS = 500;

// ── Pure helpers. They run in the page (pageSide gets them as source text, so they may not use anything from this
//    file's scope) and in Node (scripts/tests/test_capture_selfclock.cjs).

// Virtual-time clock of Web Animations. Each animation is anchored at the virtual time the product last set its time,
// speed or pause; from there it runs at the product's speed, or stays where it is while the product holds it. Anchoring
// on every change is what keeps it continuous: reverse() at 283 ms goes back from 283, not from the end; a new speed
// goes on from where it is, not from where it would be had it always run at that speed.
function animClock() {
  const st = new WeakMap();
  // t < t0: a cutout taken between frames looks at an animation that starts with the next one
  const timeAt = (s, t) => (s.held || !s.rate || t < s.t0 ? s.c0 : s.c0 + (t - s.t0) * s.rate);
  return {
    timeAt,
    get: (a) => st.get(a),
    ensure(a, t, init) {
      let s = st.get(a);
      if (!s) { s = { t0: t, c0: init.ct, rate: init.rate, held: !!init.held, js: false }; st.set(a, s); }
      return s;
    },
    // the product changed the animation at virtual time t: carry on from where the clock is, with the new values
    reanchor(a, t, patch) {
      const s = st.get(a);
      if (!s) return;
      s.c0 = timeAt(s, t);
      s.t0 = t;
      Object.assign(s, patch);
    },
    drop(a) { st.delete(a); },
  };
}

// From which virtual time a change the product makes counts: the frame being prepared, not the moment of the call. What
// the product does in a callback Chromium dispatches on real time (ResizeObserver, IntersectionObserver, scroll,
// animationend, a queued task) lands before the next page.clock.runFor, somewhere inside it, or while the frame is
// shot. At the moment of the call that was up to a frame of difference between two captures of the same take
// (2026-12-22, a marker play()ed from a ResizeObserver, 8 captures: 2.6 px or 0 at frame 5, 2.6 px apart to the end).
// It is also when Chromium starts it: play() is pending until the next frame (Web Animations "pending animation event").
//   synced(t)  the page was put on frame time t: until next() a call counts from t
//   next(ms)   that frame is on disk and the next one is ms away: a call counts from there, however late it lands
//   caretAt()  the caret restarts on the action's own time, which is the time of the last frame; inside runFor on at()
function frameClock(now) {
  let last = null, frameAt = -Infinity;
  const at = () => Math.max(frameAt, now());
  return {
    at,
    caretAt: () => (now() === last ? last : at()),
    synced(t) { last = frameAt = t; },
    next(ms) { frameAt = now() + ms; },
  };
}

// Wraps the Animation methods the product may call, so the clock learns what it did and at which virtual time. The
// capture's own calls go through the returned originals. A jump the original call makes to the current time (play()
// rewinding a finished animation, reverse() at an end) counts as a seek; otherwise the clock's own position is kept.
function hookAnimations(proto, clock, now) {
  const O = {
    pause: proto.pause, play: proto.play, reverse: proto.reverse, finish: proto.finish, cancel: proto.cancel,
    updatePlaybackRate: proto.updatePlaybackRate,
    ct: Object.getOwnPropertyDescriptor(proto, 'currentTime'), pr: Object.getOwnPropertyDescriptor(proto, 'playbackRate'),
  };
  const ctOf = (a) => { const v = O.ct.get.call(a); return v === null || v === undefined ? 0 : +v; };
  const touch = (a) => clock.ensure(a, now(), { ct: ctOf(a), rate: O.pr.get.call(a), held: false });
  const seek = (a, before) => { const after = ctOf(a); return after !== before ? { c0: after } : {}; };
  proto.pause = function () { touch(this); clock.reanchor(this, now(), { held: true, js: true }); return O.pause.call(this); };
  proto.play = function () {
    touch(this);
    const t = now(), before = ctOf(this), r = O.play.call(this);
    clock.reanchor(this, t, { held: false, js: true, ...seek(this, before) });
    return r;
  };
  // The new speed is minus the speed the clock runs it at, not playbackRate read back after the call: Chromium keeps
  // reverse()'s rate pending (Web Animations "pending playback rate"; the getter returns the old rate until the next
  // frame, HeadlessChrome 147 checked 2026-12-04), so reading it back kept a reversed marker going forward.
  proto.reverse = function () {
    const s = touch(this);
    const t = now(), before = ctOf(this), rate = -s.rate, r = O.reverse.call(this);
    clock.reanchor(this, t, { held: false, js: true, rate, ...seek(this, before) });
    return r;
  };
  if (O.updatePlaybackRate) {
    proto.updatePlaybackRate = function (rate) { touch(this); clock.reanchor(this, now(), { rate: +rate }); return O.updatePlaybackRate.call(this, rate); };
  }
  proto.finish = function () { touch(this); const r = O.finish.call(this); clock.reanchor(this, now(), { c0: ctOf(this) }); return r; };
  proto.cancel = function () { clock.drop(this); return O.cancel.call(this); };
  Object.defineProperty(proto, 'currentTime', {
    ...O.ct,
    set(v) { touch(this); O.ct.set.call(this, v); if (v !== null && v !== undefined) clock.reanchor(this, now(), { c0: +v }); },
  });
  Object.defineProperty(proto, 'playbackRate', {
    ...O.pr,
    set(v) { touch(this); clock.reanchor(this, now(), { rate: +v }); O.pr.set.call(this, v); },
  });
  return O;
}

// One frame of one animation: put it where its clock says at virtual time t. cssHeld(a) is true / false from the
// computed animation-play-state of a CSS animation (null for others); once the product called play() / pause() the
// style no longer applies (CSS Animations 2), as in the browser.
function syncAnimationTime(a, t, clock, O, cssHeld) {
  const s = clock.ensure(a, t, { ct: 0, rate: O.pr.get.call(a), held: false });
  const css = cssHeld(a);
  if (css !== null && !s.js && css !== s.held) clock.reanchor(a, t, { held: css });
  try { O.pause.call(a); } catch (e) {}
  const timing = a.effect && a.effect.getComputedTiming ? a.effect.getComputedTiming() : null;
  const end = timing ? timing.endTime : Infinity;
  const ct = clock.timeAt(s, t);
  try {
    if (s.rate > 0 && isFinite(end) && ct >= end) { O.ct.set.call(a, end); O.finish.call(a); }
    else if (s.rate < 0 && ct <= 0) { O.ct.set.call(a, 0); O.finish.call(a); }
    else O.ct.set.call(a, ct);
  } catch (e) {}
  return timing;
}

// The pre-2026-12 rule, kept as the SELF_CLOCK_FIX=0 control: anchored where first seen, always 1x, never held.
function legacyAnimationTime(a, t, starts) {
  let s = starts.get(a);
  if (s === undefined) { s = t; starts.set(a, s); }
  try { a.pause(); } catch (e) {}
  const timing = a.effect && a.effect.getComputedTiming ? a.effect.getComputedTiming() : null;
  const end = timing ? timing.endTime : Infinity;
  const ct = t - s;
  if (isFinite(end) && ct >= end) { try { a.currentTime = end; a.finish(); } catch (e) {} }
  else { try { a.currentTime = ct; } catch (e) {} }
  return timing;
}

// data: and blob: image URLs among img / SVG image sources and CSS text (inline styles, style sheet rules).
function inlineImageUrls(sources, cssTexts) {
  const out = new Set();
  const inline = /^(data:image\/|blob:)/i;
  for (const u of sources) if (typeof u === 'string' && inline.test(u)) out.add(u);
  const re = /url\(\s*(?:"((?:data:image\/|blob:)[^"]*)"|'((?:data:image\/|blob:)[^']*)'|((?:data:image\/|blob:)[^)\s'"]*))\s*\)/gi;
  for (const css of cssTexts) for (const m of String(css || '').matchAll(re)) out.add(m[1] || m[2] || m[3]);
  return [...out];
}

// An image the browser animates by itself, on real time: GIF / APNG / WebP / AVIF with more than one frame, or an
// SVG loaded as an image that carries SMIL or CSS animation. b: the bytes (Uint8Array; a Node Buffer is one).
// Returns its kind, or null.
function animatedImage(b, type) {
  const str = (s, e) => { let o = ''; for (let i = s; i < Math.min(e, b.length); i++) o += String.fromCharCode(b[i]); return o; };
  const u32 = (p) => b[p] * 16777216 + (b[p + 1] << 16) + (b[p + 2] << 8) + b[p + 3];
  if (b.length >= 13 && str(0, 4) === 'GIF8') {
    let p = 13, n = 0;
    if (b[10] & 0x80) p += 3 * (1 << ((b[10] & 7) + 1));
    const skip = () => { while (p < b.length) { const l = b[p++]; if (!l) return; p += l; } };
    while (p < b.length) {
      const c = b[p++];
      if (c === 0x2c) {
        if (++n > 1) return 'GIF';
        const f = b[p + 8];
        p += 9;
        if (f & 0x80) p += 3 * (1 << ((f & 7) + 1));
        p++;
        skip();
      } else if (c === 0x21) { p++; skip(); } else break;
    }
    return null;
  }
  if (b.length >= 8 && u32(0) === 0x89504e47) {
    for (let p = 8; p + 8 <= b.length;) {
      const len = u32(p), t = str(p + 4, p + 8);
      if (t === 'acTL') return 'APNG';
      if (t === 'IDAT') return null;
      p += 12 + len;
    }
    return null;
  }
  if (b.length >= 21 && str(0, 4) === 'RIFF' && str(8, 16) === 'WEBPVP8X') return b[20] & 0x02 ? 'WebP' : null;
  if (b.length >= 12 && str(4, 12) === 'ftypavis') return 'AVIF';
  if (/svg/.test(type || '') || str(0, 512).includes('<svg')) {
    return /<(animate|animateTransform|animateMotion|set)[\s>/]|@keyframes|animation\s*:/.test(new TextDecoder().decode(b)) ? 'SVG' : null;
  }
  return null;
}

// Runs in every document (main frame and iframes) before the product's own scripts. lib: the pure helpers above.
function pageSide({ fix, blinkMs }, lib) {
  if (window.__syncAnims) return;
  const P = 1000 / 60;
  const now = () => performance.now(); // looked up on each call: page.clock may install after this script
  const animStart = new WeakMap(); // the SELF_CLOCK_FIX=0 rule
  const clock = lib.animClock();
  const frameTime = lib.frameClock(now);
  window.__nextFrame = frameTime.next;
  const AO = fix && window.Animation ? lib.hookAnimations(Animation.prototype, clock, frameTime.at) : null;
  const cssHeld = (a) => {
    if (!window.CSSAnimation || !(a instanceof CSSAnimation) || !a.effect || !a.effect.target) return null;
    try {
      const cs = getComputedStyle(a.effect.target, a.effect.pseudoElement || null);
      const names = cs.animationName.split(',').map((x) => x.trim());
      const states = cs.animationPlayState.split(',').map((x) => x.trim());
      const i = names.indexOf(a.animationName);
      return i < 0 ? null : states[i % states.length] === 'paused';
    } catch (e) { return null; }
  };
  const svgStart = new WeakMap();
  const notes = new Set();
  let roots = [];
  // where each <video>/<audio> last stood while paused = where it starts playing from. Read while paused, so exact:
  // at the 'play' event an autoplaying video has already moved on real time (HeadlessChrome 147, 2026-12-04: 0.000000
  // at loadedmetadata … canplaythrough, 0.000094-0.000312 at play). Media events do not bubble or leave a shadow root:
  // listened for in the capture phase of the document and of every shadow root; play() itself is hooked because a
  // seek right before it has not fired 'seeked' yet. play() on an ended medium first seeks to its earliest possible
  // position (HTML, the play() steps: "If the playback has ended and the direction of playback is forwards, seek to
  // the media element's earliest possible position"), so a replay starts there, not at the end it stands on.
  const pausedAt = new WeakMap();
  const onMedia = (e) => { const v = e.target; if (v instanceof HTMLMediaElement && v.paused) pausedAt.set(v, v.currentTime); };
  const MEDIA_EVENTS = ['loadedmetadata', 'loadeddata', 'canplay', 'canplaythrough', 'seeked', 'pause', 'emptied'];
  const playsFrom = (v) => (v.ended ? (v.seekable.length ? v.seekable.start(0) : 0) : v.currentTime); // ended = forwards
  if (fix) {
    for (const k of MEDIA_EVENTS) document.addEventListener(k, onMedia, true);
    const mediaPlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { if (this.paused) pausedAt.set(this, playsFrom(this)); return mediaPlay.apply(this, arguments); };
    // document.getAnimations() does not reach into shadow trees: keep every shadow root, open or closed
    const attach = Element.prototype.attachShadow;
    Element.prototype.attachShadow = function (init) {
      const r = attach.call(this, init);
      roots.push(r);
      for (const k of MEDIA_EVENTS) r.addEventListener(k, onMedia, true);
      return r;
    };
  }
  const visibleRect = (el) => {
    if (!el || !el.isConnected) return null;
    if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return null;
    const b = el.getBoundingClientRect();
    if (b.width < 1 || b.height < 1 || b.right <= 0 || b.bottom <= 0 || b.left >= innerWidth || b.top >= innerHeight) return null;
    return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)];
  };

  // ── requestAnimationFrame: once per output frame (60 Hz) instead of page.clock's 16 ms grid, which gives a rAF
  //    animation one double step every 24 frames
  let rafQ = new Map(), rafId = 1e9, rafLast = -Infinity, rafArmed = false, pwCaf = null;
  const rafFlush = (t) => {
    rafLast = t;
    const q = rafQ;
    rafQ = new Map();
    for (const cb of q.values()) { try { cb(t); } catch (e) { setTimeout(() => { throw e; }, 0); } }
  };
  const rafArm = () => {
    if (rafArmed || !rafQ.size) return;
    rafArmed = true;
    setTimeout(rafTick, Math.max(0, rafLast + P - now()));
  };
  const rafTick = () => {
    rafArmed = false;
    const t = now();
    if (rafQ.size && t - rafLast >= P - 0.5) rafFlush(t); // a frame of virtual time passed without a capture frame
    rafArm();
  };
  const ownRaf = function requestAnimationFrame(cb) { const id = ++rafId; rafQ.set(id, cb); rafArm(); return id; };
  const ownCaf = function cancelAnimationFrame(id) { if (!rafQ.delete(id) && pwCaf) pwCaf(id); };
  const rafInstall = () => {
    if (!fix || window.requestAnimationFrame === ownRaf) return;
    const caf = window.cancelAnimationFrame;
    pwCaf = caf ? (id) => caf.call(window, id) : null;
    window.requestAnimationFrame = ownRaf;
    window.cancelAnimationFrame = ownCaf;
  };
  rafInstall();

  // ── caret
  const caretSupported = !!(window.CSS && CSS.supports && CSS.supports('caret-animation', 'manual'));
  let caretSheet = null;
  if (fix && caretSupported) {
    try { caretSheet = new CSSStyleSheet(); caretSheet.replaceSync('* { caret-animation: manual !important; }'); } catch (e) { caretSheet = null; }
  }
  const ensureCaretSheet = () => {
    if (!caretSheet) return;
    try { if (!document.adoptedStyleSheets.includes(caretSheet)) document.adoptedStyleSheets = [...document.adoptedStyleSheets, caretSheet]; } catch (e) {}
  };
  ensureCaretSheet();
  const TEXT_TYPES = new Set(['', 'text', 'search', 'url', 'tel', 'email', 'password', 'number']);
  const deepActive = () => {
    let a = document.activeElement;
    while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement;
    return a;
  };
  const caretHost = () => { // the element whose caret is showing, or null (no focus, read-only, a range selected)
    const a = deepActive();
    if (!a) return null;
    if (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && TEXT_TYPES.has((a.getAttribute('type') || '').toLowerCase()))) {
      if (a.readOnly || a.disabled) return null;
      // email and number inputs read null for both (HTML: selectionStart does not apply): whether a range is selected
      // there is read from the document selection, 'Range' while it is and 'Caret' once collapsed (HeadlessChrome,
      // 2026-12-18, for select(), Shift+Arrow and select-all; isCollapsed reads true either way). null === null took
      // every selection there for none and reported a blinking caret over the selected text
      if (a.selectionStart === null) {
        const root = a.getRootNode();
        const sel = (root.getSelection && root.getSelection()) || document.getSelection();
        return sel && sel.type === 'Range' ? null : a;
      }
      return a.selectionStart === a.selectionEnd ? a : null;
    }
    if (a.isContentEditable) {
      const root = a.getRootNode();
      const sel = (root.getSelection && root.getSelection()) || document.getSelection();
      return sel && sel.rangeCount && sel.isCollapsed ? a : null;
    }
    return null;
  };
  // where the caret stands: its element and the collapsed selection in it (Chromium restarts the blink on every change).
  // email and number inputs do not expose it (HTML: selectionStart does not apply to them and reads null): their value
  // stands in (a value set from script moves the caret), and an action that can move the caret there restarts it
  // (caretPoll(true): a press, a key that moves the caret)
  const caretPlace = (el) => {
    if (!el) return null;
    if (!el.isContentEditable) return el.selectionStart === null ? [el, 'value', el.value] : [el, null, el.selectionStart];
    const root = el.getRootNode();
    const sel = (root.getSelection && root.getSelection()) || document.getSelection();
    return sel && sel.rangeCount ? [el, sel.focusNode, sel.focusOffset] : [el, null, -1];
  };
  const samePlace = (a, b) => a === b || (!!a && !!b && a[0] === b[0] && a[1] === b[1] && a[2] === b[2]);
  let caretAnim = null, caretEl = null, caretT0 = 0, caretAt = null;
  const caretRestart = () => {
    if (!caretSheet) return;
    const el = caretHost();
    caretAt = caretPlace(el);
    if (caretAnim) { try { caretAnim.cancel(); } catch (e) {} caretAnim = null; }
    caretEl = el;
    if (!el) return;
    const on = getComputedStyle(el).caretColor || 'auto';
    try {
      caretAnim = el.animate(
        [{ caretColor: on, offset: 0 }, { caretColor: on, offset: 0.5 }, { caretColor: 'transparent', offset: 0.5 }, { caretColor: 'transparent', offset: 1 }],
        { duration: 2 * blinkMs, iterations: Infinity },
      );
      caretT0 = frameTime.caretAt();
      clock.ensure(caretAnim, caretT0, { ct: 0, rate: 1, held: false }); // it starts at the event, not the next frame
    } catch (e) { caretAnim = null; }
  };
  const caretRect = (el) => {
    if (el.isContentEditable) {
      const sel = document.getSelection();
      if (sel && sel.rangeCount) {
        const b = sel.getRangeAt(0).getBoundingClientRect();
        if (b.height >= 1) return [Math.round(b.left) - 1, Math.round(b.top), 3, Math.round(b.height)];
      }
    }
    return visibleRect(el);
  };
  // The moment the blink restarts is the virtual time of what moved the caret, never the moment Chromium happens to
  // dispatch an event about it. focusin / focusout / input are dispatched inside the action itself (a key, a click, the
  // product's focus()): restarted after the event, on its virtual time (a 0 ms page.clock timer runs before the next
  // frame). selectionchange and select are not listened to: Chromium queues them as tasks of their own, run on real time
  // either before the next page.clock.runFor or inside it, where the clock yields to the event loop after each timer and
  // gives a 0 ms timer made there +1 ms. take_layout_readonly.cjs types its last key exactly 500 ms (30 frames) before
  // frame 76, so that 1 ms decided, run by run, whether the caret was on there (CI run 50126798998: on in two captures,
  // off in two; locally a few ms of real-time wait between the key and the next frame flips it the same way). A change
  // no such event reports (an arrow key, a click inside the focused field, the product moving the selection) is found
  // by caretPoll comparing where the caret stands: capture.cjs calls it right after each of its input actions, on that
  // action's virtual time, and every frame runs it (the product's own moves restart at the next frame: on virtual time,
  // at most one frame after Chromium). In an email or number input, where the caret position cannot be read, the
  // capture's press (down) and keys that move the caret (arrows, Home, End, PageUp, PageDown) restart it on their
  // virtual time (moved), and a value the product sets restarts it at the next frame; the product moving the caret
  // there without changing the value is not seen. scripts/tests/self_clocked.sh holds it to that: the caret goes off
  // exactly 30 frames after the action, also with a selectionchange sent 5 ms after the last key, and after ArrowLeft
  // in a text and in an email input.
  const caretPoll = (moved) => {
    if (!caretSheet) return;
    const place = caretPlace(caretHost());
    if (!samePlace(place, caretAt) || (caretEl && !caretAnim) || (moved && place && place[1] === 'value')) caretRestart();
  };
  window.__caretPoll = caretPoll;
  if (caretSheet) {
    const later = () => setTimeout(caretRestart, 0);
    for (const type of ['focusin', 'focusout', 'input']) document.addEventListener(type, later, true);
  }

  // ── smooth scrolling on virtual time: the scroll is done instantly to learn where it ends, put back, then
  //    replayed with Chromium's programmatic curve (cc/animation/scroll_offset_animation_curve.cc kDeltaBased:
  //    sqrt(|delta| px) / 60 s, at most cc/base/features.cc max_animation_duration 1500 ms; cubic-bezier(0.4, 0, 0, 1))
  const scrolls = new Map();
  const bezier = (x1, y1, x2, y2) => {
    const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    const sx = (u) => ((ax * u + bx) * u + cx) * u, sy = (u) => ((ay * u + by) * u + cy) * u;
    return (x) => {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      let lo = 0, hi = 1, u = x;
      for (let i = 0; i < 50; i++) { const v = sx(u); if (Math.abs(v - x) < 1e-7) break; if (v < x) lo = u; else hi = u; u = (lo + hi) / 2; }
      return sy(u);
    };
  };
  const scrollEase = bezier(0.4, 0, 0, 1);
  const EP = Element.prototype;
  const O = {
    scrollTo: EP.scrollTo, scroll: EP.scroll, scrollBy: EP.scrollBy, scrollIntoView: EP.scrollIntoView,
    wScrollTo: window.scrollTo, wScroll: window.scroll, wScrollBy: window.scrollBy,
    top: Object.getOwnPropertyDescriptor(EP, 'scrollTop'), left: Object.getOwnPropertyDescriptor(EP, 'scrollLeft'),
  };
  const rootBox = () => document.scrollingElement || document.documentElement;
  const getXY = (b) => [O.left.get.call(b), O.top.get.call(b)];
  const setXY = (b, x, y) => O.scrollTo.call(b, { left: x, top: y, behavior: 'instant' });
  const cssSmooth = (b) => { try { return getComputedStyle(b).scrollBehavior === 'smooth'; } catch (e) { return false; } };
  const isSmooth = (b, behavior) => behavior === 'smooth' || ((behavior === undefined || behavior === 'auto') && cssSmooth(b));
  let scrollDriven = false;
  const stepScrolls = (t) => {
    for (const [b, s] of scrolls) {
      const p = s.dur > 0 ? Math.min(1, Math.max(0, t - s.t0) / s.dur) : 1;
      const e = scrollEase(p);
      setXY(b, s.x0 + (s.x1 - s.x0) * e, s.y0 + (s.y1 - s.y0) * e);
      if (p >= 1) scrolls.delete(b);
    }
    if (scrolls.size && !scrollDriven) { scrollDriven = true; requestAnimationFrame(() => { scrollDriven = false; stepScrolls(now()); }); }
  };
  const animateScroll = (boxes, perform, behavior) => {
    const before = boxes.map((b) => [b, getXY(b)]);
    for (const b of boxes) scrolls.delete(b); // a new scroll replaces one in flight, starting from where it is
    perform();
    const t = frameTime.at();
    for (const [b, [x0, y0]] of before) {
      const [x1, y1] = getXY(b);
      if ((x1 === x0 && y1 === y0) || !isSmooth(b, behavior)) continue;
      setXY(b, x0, y0);
      const d = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
      scrolls.set(b, { x0, y0, x1, y1, t0: t, dur: (Math.min(Math.sqrt(d), 90) / 60) * 1000 });
    }
    stepScrolls(t);
  };
  if (fix) {
    const optsOf = (args) => (args.length && typeof args[0] === 'object' && args[0] ? args[0] : null);
    // onWindow: window.scrollTo() etc. scroll the root box, and a bare `scrollTo()` call has no `this`
    const wrapTo = (orig, onWindow) => function (...args) {
      const self = onWindow ? window : this;
      const box = onWindow ? rootBox() : this;
      const o = optsOf(args);
      const behavior = o ? o.behavior : undefined;
      if (!(box instanceof Element) || !isSmooth(box, behavior)) { if (box) scrolls.delete(box); return orig.apply(self, args); }
      const instant = o ? { ...o, behavior: 'instant' } : args.length >= 2 ? { left: args[0], top: args[1], behavior: 'instant' } : null;
      if (!instant) return orig.apply(self, args);
      try { animateScroll([box], () => orig.call(self, instant), behavior); } catch (e) { return orig.apply(self, args); }
    };
    EP.scrollTo = wrapTo(O.scrollTo, false);
    EP.scroll = wrapTo(O.scroll, false);
    EP.scrollBy = wrapTo(O.scrollBy, false);
    window.scrollTo = wrapTo(O.wScrollTo, true);
    window.scroll = wrapTo(O.wScroll, true);
    window.scrollBy = wrapTo(O.wScrollBy, true);
    for (const [key, side] of [['scrollTop', 'top'], ['scrollLeft', 'left']]) {
      const desc = O[side];
      Object.defineProperty(EP, key, {
        ...desc,
        set(v) {
          if (!isSmooth(this, undefined)) { scrolls.delete(this); return desc.set.call(this, v); }
          try { animateScroll([this], () => O.scrollTo.call(this, { [side]: v, behavior: 'instant' }), undefined); } catch (e) { desc.set.call(this, v); }
        },
      });
    }
    EP.scrollIntoView = function (arg) {
      const behavior = arg && typeof arg === 'object' ? arg.behavior : undefined;
      if (behavior === 'instant') return O.scrollIntoView.call(this, arg);
      const boxes = [];
      for (let n = this.parentElement || (this.parentNode && this.parentNode.host); n; n = n.parentElement || (n.parentNode && n.parentNode.host)) boxes.push(n);
      if (!boxes.includes(rootBox())) boxes.push(rootBox());
      if (!boxes.some((b) => isSmooth(b, behavior))) { for (const b of boxes) scrolls.delete(b); return O.scrollIntoView.call(this, arg); }
      const instant = arg && typeof arg === 'object' ? { ...arg, behavior: 'instant' } : { block: arg === false ? 'end' : 'start', inline: 'nearest', behavior: 'instant' };
      try { animateScroll(boxes, () => O.scrollIntoView.call(this, instant), behavior); } catch (e) { return O.scrollIntoView.call(this, arg); }
    };
  }

  // ── <video>/<audio>: playbackRate 0 (so `paused` stays false and the product sees no pause), seeked every frame
  const media = new WeakMap();
  const syncMedia = (t, scopes, out) => {
    const pending = [];
    for (const scope of scopes) {
      for (const v of scope.querySelectorAll('video, audio')) {
        try {
          let s = media.get(v);
          if (s && (v.paused || v.ended)) { v.playbackRate = s.rate; media.delete(v); continue; } // the product paused it
          if (!s) {
            if (v.paused || v.ended || v.readyState < 1 || !v.playbackRate) continue;
            // on from where it started playing, at the first frame it is seen playing: what it played on real time
            // before that (an autoplay during page load and networkidle) is no virtual time and differs run to run
            // (2026-12-04: currentTime here was ~0.5 s, so two captures of one take flipped the video a frame apart)
            const from = pausedAt.get(v);
            s = { t0: t, m0: from === undefined ? v.currentTime : from, rate: v.playbackRate };
            media.set(v, s);
            v.playbackRate = 0;
          } else if (v.playbackRate !== 0) { // the product changed the speed: go on from here at the new one
            s.m0 += ((t - s.t0) / 1000) * s.rate;
            s.t0 = t;
            s.rate = v.playbackRate;
            v.playbackRate = 0;
          }
          let target = s.m0 + ((t - s.t0) / 1000) * s.rate;
          const d = v.duration;
          if (isFinite(d) && d > 0) {
            if (v.loop) target = ((target % d) + d) % d;
            else if (target >= d) { media.delete(v); v.playbackRate = s.rate; v.currentTime = d; continue; }
          }
          if (Math.abs(v.currentTime - target) > 0.0005) {
            pending.push(new Promise((res) => v.addEventListener('seeked', () => res(), { once: true })));
            v.currentTime = target;
          }
          if (v.tagName === 'VIDEO') { const r = visibleRect(v); if (r) out.live.push({ k: 'loop', r }); }
        } catch (e) {}
      }
    }
    return pending;
  };

  const syncAnimation = (a, t, out) => {
    if (fix && a.timeline !== document.timeline) return; // scroll-/view-driven: it follows the scroll position
    const timing = AO ? lib.syncAnimationTime(a, t, clock, AO, cssHeld) : lib.legacyAnimationTime(a, t, animStart);
    const held = AO && clock.get(a) && (clock.get(a).held || !clock.get(a).rate);
    if (a !== caretAnim && !held && timing && timing.iterations === Infinity && a.effect.target) {
      const r = visibleRect(a.effect.target);
      if (r) out.live.push({ k: 'loop', r });
    }
  };
  // SVG (SMIL) animations run on each <svg>'s own document timeline, which follows wall-clock time and is NOT
  // covered by getAnimations(): pause it and drive it from the virtual clock, or spinners advance by however long
  // each screenshot happened to take.
  const syncSvg = (svg, t, out) => {
    if (svg.ownerSVGElement) return;
    if (!svg.querySelector('animate, animateTransform, animateMotion, set')) return;
    let s = svgStart.get(svg);
    if (s === undefined) {
      // anchored at 0 where first seen, like a Web Animation (syncAnimationTime: ct 0 at first sight). Not the svg's
      // own getCurrentTime(): that is wall-clock time since its timeline began, so two captures of the same take started
      // the spinner at different angles (2026-12-04: readonly-on / readonly-on2 differed in the SMIL spinner)
      try { svg.pauseAnimations(); } catch (e) {}
      s = t;
      svgStart.set(svg, s);
    }
    try { svg.setCurrentTime((t - s) / 1000); } catch (e) {}
    if (svg.querySelector('[repeatCount="indefinite"], [repeatDur="indefinite"]')) { const r = visibleRect(svg); if (r) out.live.push({ k: 'loop', r }); }
  };

  // data: / blob: images: Playwright reports no network response for them, so look in the page (every 30th sync,
  // and once more at the end of the take) and judge the bytes here
  const imageSeen = new Set(), imageChecks = [];
  let scans = 0;
  const scanInlineImages = (scopes) => {
    const srcs = [], css = [];
    for (const scope of scopes) {
      for (const el of scope.querySelectorAll('img')) srcs.push(el.currentSrc || el.src);
      for (const el of scope.querySelectorAll('image')) srcs.push(el.getAttribute('href') || el.getAttribute('xlink:href'));
      for (const el of scope.querySelectorAll('[style*="url("]')) css.push(el.getAttribute('style'));
      for (const sheet of [...(scope.styleSheets || []), ...(scope.adoptedStyleSheets || [])]) {
        try { for (const r of sheet.cssRules) css.push(r.cssText); } catch (e) {} // a cross-origin sheet cannot be read
      }
    }
    for (const u of lib.inlineImageUrls(srcs, css)) {
      if (imageSeen.has(u)) continue;
      imageSeen.add(u);
      imageChecks.push(fetch(u).then((r) => Promise.all([r.arrayBuffer(), r.headers.get('content-type') || ''])).then(([buf, type]) => {
        const k = lib.animatedImage(new Uint8Array(buf), type || (u.startsWith('data:') ? u.slice(5, u.search(/[;,]/)) : ''));
        if (k) notes.add(`animated ${k} image ${u.slice(0, 48)}${u.length > 48 ? '…' : ''} (inline ${u.slice(0, 5) === 'blob:' ? 'blob:' : 'data:'} URL)`);
      }).catch(() => {}));
    }
  };
  window.__flushImageChecks = () => {
    if (fix) scanInlineImages([document, ...roots]);
    return Promise.all(imageChecks).then(() => [...notes]);
  };

  window.__syncAnims = () => {
    const t = now();
    frameTime.synced(t);
    const out = { t, live: [], notes: [] };
    if (fix && scans++ % 30 === 0) scanInlineImages([document, ...roots]);
    if (fix) {
      rafInstall();
      ensureCaretSheet();
      if (rafQ.size && t - rafLast >= P / 2) rafFlush(t);
      rafArm();
      if (scrolls.size) stepScrolls(t);
      caretPoll(); // a change no event reported (above)
      roots = roots.filter((r) => r.host && r.host.isConnected);
    }
    const scopes = [document, ...roots];
    for (const scope of scopes) {
      for (const a of scope.getAnimations()) syncAnimation(a, t, out);
      for (const svg of scope.querySelectorAll('svg')) syncSvg(svg, t, out);
    }
    if (caretAnim && caretEl) { const r = caretRect(caretEl); if (r) out.live.push({ k: 'caret', r, t0: caretT0 }); }
    const pending = fix ? syncMedia(t, scopes, out) : [];
    if (document.querySelector('progress:indeterminate')) notes.add('indeterminate <progress> (the browser animates it on real time)');
    out.notes = [...notes];
    return pending.length ? Promise.all(pending).then(() => out) : out;
  };
}

// ── Layout check (references/capture.md, "產品的錯"): what a viewer would see as broken in the product, read from the
//    DOM at every mark and at the end of the take, written to meta.json `layout`; `filmcheck.py layout` lists it.
//    Read only: it reads styles and rectangles (no DOM write, no clock step), so the frames are the same with or
//    without it. Two parts, so the judgement can be tested without a browser (scripts/tests/test_layout_check.cjs):
//      layoutFacts   runs in the page: every visible text run and image in the viewport, with the elements above them
//      judgeLayout   pure: turns the facts into findings (error / note)
//    The criteria are the design system's own gauges (they cannot be imported: this file is copied into the film's
//    workdir, outside the repo):
//      - text must not reach past the nearest ancestor that clips it, 0.5 px tolerance; a hidden overflow is as broken
//        as a visible one (the viewer cannot read it either) — scripts/gates/browser/overflow-indicator-containment.mjs
//      - an image that finished loading with no pixels (naturalWidth 0, not SVG) is broken —
//        scripts/lib/launch-browser.mjs waitForImages
//    Not looked at: text inside iframes and closed shadow roots, CSS background images, text drawn on a canvas.
const LAYOUT_TOLERANCE_PX = 0.5; // overflow-indicator-containment.mjs
const LAYOUT_MAX_TEXTS = 4000;

function layoutFacts(maxTexts) {
  const vw = innerWidth, vh = innerHeight;
  const els = [], ids = new Map(), texts = [], images = [];
  const R = (r) => [Math.round(r.left * 10) / 10, Math.round(r.top * 10) / 10, Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10];
  const inView = (r) => r.width > 0 && r.height > 0 && r.right > 0 && r.bottom > 0 && r.left < vw && r.top < vh;
  const parentOf = (el) => {
    if (el.parentElement) return el.parentElement;
    const root = el.getRootNode();
    return root && root.host ? root.host : null;
  };
  const name = (el) => {
    let s = el.tagName.toLowerCase();
    if (el.id) return `${s}#${el.id}`;
    const tid = el.getAttribute('data-testid');
    if (tid) return `${s}[data-testid="${tid}"]`;
    const cls = typeof el.className === 'string' ? el.className.trim().split(/\s+/)[0] : '';
    return cls ? `${s}.${cls}` : s;
  };
  const id = (el) => {
    if (ids.has(el)) return ids.get(el);
    const p = parentOf(el);
    const pid = p ? id(p) : -1;
    const s = getComputedStyle(el);
    const inline = s.display === 'inline' || s.display === 'contents';
    const r = el.getBoundingClientRect();
    const left = r.left + el.clientLeft, top = r.top + el.clientTop;
    const e = {
      n: name(el), p: pid, d: s.display, pos: s.position,
      tf: s.transform !== 'none' || s.perspective !== 'none' || s.filter !== 'none' || /transform|filter/.test(s.willChange) || /paint|strict|content/.test(s.contain),
      ox: inline ? 'visible' : s.overflowX, oy: inline ? 'visible' : s.overflowY,
      to: s.textOverflow, lc: s.webkitLineClamp || 'none', a: +s.opacity, v: s.visibility,
      cl: (s.clip && s.clip !== 'auto') || (s.clipPath && s.clipPath !== 'none'),
      r: R(r), b: inline ? R(r) : [Math.round(left * 10) / 10, Math.round(top * 10) / 10, el.clientWidth, el.clientHeight],
    };
    ids.set(el, els.length);
    els.push(e);
    return els.length - 1;
  };
  const roots = [document];
  for (let i = 0; i < roots.length; i++) for (const el of roots[i].querySelectorAll('*')) if (el.shadowRoot) roots.push(el.shadowRoot);
  let capped = false, media = 0;
  const range = document.createRange();
  for (const root of roots) {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let t = walk.nextNode(); t; t = walk.nextNode()) {
      if (!t.data.trim()) continue;
      const parent = t.parentElement;
      if (!parent || parent.closest('script,style,noscript,template,textarea,select,option,svg,title')) continue;
      range.selectNodeContents(t);
      const b = range.getBoundingClientRect();
      if (!inView(b)) continue;
      if (texts.length >= maxTexts) { capped = true; break; }
      const lines = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0).map(R);
      texts.push({ e: id(parent), s: t.data.trim().replace(/\s+/g, ' ').slice(0, 40), b: R(b), lines });
    }
    for (const img of root.querySelectorAll('img')) {
      const r = img.getBoundingClientRect();
      if (!inView(r)) continue;
      images.push({ e: id(img), src: (img.currentSrc || img.src || '').slice(0, 160), complete: img.complete, nw: img.naturalWidth, r: R(r) });
    }
    for (const m of root.querySelectorAll('svg,canvas,video')) if (inView(m.getBoundingClientRect())) media++;
  }
  range.detach();
  return { vw, vh, els, texts, images, media, capped };
}

function judgeLayout(facts, { pageErrors = [], consoleErrors = [] } = {}) {
  const TOL = LAYOUT_TOLERANCE_PX;
  const { els } = facts;
  const out = [];
  const alpha = new Map();
  const opacity = (i) => {
    if (i < 0) return 1;
    if (!alpha.has(i)) alpha.set(i, (els[i].d === 'none' ? 0 : els[i].a) * opacity(els[i].p));
    return alpha.get(i);
  };
  const visible = (i) => els[i].v === 'visible' && opacity(i) >= 0.05;
  const containerOf = (i) => { while (i >= 0 && (els[i].d === 'inline' || els[i].d === 'contents')) i = els[i].p; return i; };
  const scrolls = (o) => o === 'auto' || o === 'scroll';
  const clips = (o) => o !== 'visible';
  const right = (r) => r[0] + r[2], bottom = (r) => r[1] + r[3];
  // how far a rectangle reaches past a box, per side; and how much of each line stays inside the box vertically
  const pastX = (r, box) => Math.max(right(r) - right(box), box[0] - r[0]);
  const insideX = (r, box) => Math.min(right(r), right(box)) - Math.max(r[0], box[0]);
  const lineIn = (l, box) => Math.max(0, Math.min(bottom(l), bottom(box)) - Math.max(l[1], box[1])) / l[3];
  // a line counts as cut when less than 60 % of its height is inside: a tight line-height (1.0 under a font whose
  // ascent + descent is ~1.45 em) leaves ~69 % of the glyph box inside and is not a cut
  const LINE_IN = 0.6;
  const what = (t, i) => `${els[i].n} "${t.s}"`;
  // the ancestors whose overflow can hide a container's content, nearest first (steps 2 and 3 share it). An absolutely
  // positioned box escapes the overflow of the static ancestors below its containing block; a fixed one escapes them
  // all (unless an ancestor is transformed: then that ancestor is its containing block)
  const clipAncestors = (c) => {
    const out = [];
    if (els[c].pos === 'fixed') return out;
    let needCB = els[c].pos === 'absolute';
    for (let a = els[c].p; a >= 0; a = els[a].p) {
      const e = els[a];
      const positioned = e.pos !== 'static' || e.tf;
      if (needCB && !positioned) continue;
      if (clips(e.ox) || clips(e.oy)) out.push(a);
      if (e.pos === 'fixed' && !e.tf) break;
      needCB = e.pos === 'absolute' ? true : positioned ? false : needCB;
    }
    return out;
  };
  // what of a text's lines the viewer can see: each line cut to its own box and to every ancestor that clips it
  // (hidden, clip, or a scrolling one: rows scrolled out of a list are not on screen), per clipping axis
  const seenLines = (t, c) => {
    const boxes = [c, ...clipAncestors(c)].filter((i) => clips(els[i].ox) || clips(els[i].oy));
    const out = [];
    for (const l of t.lines) {
      let x0 = l[0], y0 = l[1], x1 = right(l), y1 = bottom(l);
      for (const i of boxes) {
        const b = els[i].b;
        if (clips(els[i].ox)) { x0 = Math.max(x0, b[0]); x1 = Math.min(x1, right(b)); }
        if (clips(els[i].oy)) { y0 = Math.max(y0, b[1]); y1 = Math.min(y1, bottom(b)); }
      }
      if (x1 > x0 && y1 > y0) out.push([x0, y0, x1 - x0, y1 - y0]);
    }
    return out;
  };
  const add = (level, kind, w, r, detail) => out.push({ level, kind, what: w, r, ...(detail ? { detail } : {}) });

  const shown = [];
  for (const t of facts.texts) {
    const c = containerOf(t.e);
    if (c < 0 || !visible(t.e) || !visible(c)) continue;
    shown.push({ t, c });
    const box = els[c].b;
    if (box[2] <= 2 || box[3] <= 2) continue; // visually hidden (a screen-reader label in a 1 px box)
    let hidden = false;
    for (let a = c; a >= 0 && !hidden; a = els[a].p) if (els[a].cl) hidden = true;
    if (hidden) continue; // clip / clip-path: the product cuts it on purpose
    // 1. its own box
    const own = [];
    if (pastX(t.b, box) > TOL) own.push(['x', els[c].ox, `${pastX(t.b, box).toFixed(1)} px past its box`]);
    const outLines = t.lines.filter((l) => lineIn(l, box) < LINE_IN).length;
    if (outLines) own.push(['y', els[c].oy, `${outLines} of ${t.lines.length} line(s) outside its box`]);
    let reported = false;
    for (const [axis, o, detail] of own) {
      if (scrolls(o)) continue;
      const ellipsis = axis === 'x' ? clips(o) && els[c].to === 'ellipsis' : clips(o) && els[c].lc !== 'none';
      if (ellipsis) add('note', 'ellipsis', what(t, c), t.b, `truncated with an ellipsis (${detail})`);
      else if (clips(o)) add('error', 'cut', what(t, c), t.b, `cut off by its own box, no ellipsis: ${detail}`);
      else add('error', 'spill', what(t, c), t.b, `runs out of its box: ${detail}`);
      reported = true;
      break;
    }
    if (reported || own.some(([, o]) => scrolls(o))) continue;
    // 2. the ancestors that clip it (clipAncestors); content of a scrolling ancestor is meant to be scrolled to.
    for (const a of clipAncestors(c)) {
      const e = els[a];
      if (scrolls(e.ox) || scrolls(e.oy)) break;
      const vis = t.lines.reduce((s, l) => s + lineIn(l, e.b), 0);
      const inX = insideX(t.b, e.b);
      if (!(vis > 0 && inX > 0)) break; // wholly outside: hidden on purpose (an off-screen slide)
      const cutX = clips(e.ox) && pastX(t.b, e.b) > TOL; // partly inside: cut
      const cutY = clips(e.oy) && t.lines.some((l) => lineIn(l, e.b) < LINE_IN);
      if (cutX || cutY) {
        add('error', 'clipped', what(t, c), t.b, `cut off by ${e.n}${cutX ? `: ${pastX(t.b, e.b).toFixed(1)} px past it` : ': a line outside it'}`);
        break;
      }
    }
  }

  // 3. texts on top of each other, within the same layer (a popover, a menu, a sticky header or a badge is its own
  //    layer: lying over the page is what it is for), counting only what the viewer sees of each line (seenLines: an
  //    ellipsis cut by its cell, or a row scrolled under a list's edge, is not on top of the text next to it)
  const layerOf = (i) => { for (let a = i; a >= 0; a = els[a].p) if (['absolute', 'fixed', 'sticky'].includes(els[a].pos)) return a; return -1; };
  const items = shown.map(({ t, c }) => {
    const lines = seenLines(t, c);
    const top = lines.length ? Math.min(...lines.map((l) => l[1])) : 0, end = lines.length ? Math.max(...lines.map(bottom)) : 0;
    return { t, c, lines, top, end, layer: layerOf(c) };
  }).filter((x) => x.lines.length).sort((x, y) => x.top - y.top);
  for (let i = 0; i < items.length; i++) {
    const A = items[i];
    for (let j = i + 1; j < items.length && items[j].top < A.end; j++) {
      const B = items[j];
      if (A.layer !== B.layer) continue;
      const hit = A.lines.some((la) => B.lines.some((lb) => {
        const ix = Math.min(right(la), right(lb)) - Math.max(la[0], lb[0]);
        const iy = Math.min(bottom(la), bottom(lb)) - Math.max(la[1], lb[1]);
        return ix > 4 && iy > 0.5 * Math.min(la[3], lb[3]) && ix * iy > 0.3 * Math.min(la[2] * la[3], lb[2] * lb[3]);
      }));
      if (hit) add('error', 'overlap', `${what(A.t, A.c)} × ${what(B.t, B.c)}`, A.t.b, 'texts on top of each other');
    }
  }

  // 4. images; 5. an empty screen; 6. the page's own errors
  let pics = 0;
  for (const im of facts.images) {
    if (!visible(im.e)) continue;
    pics++;
    const svg = /^data:image\/svg|\.svg([?#]|$)/i.test(im.src);
    if (im.complete && im.nw === 0 && !svg && im.src) add('error', 'image', `${els[im.e].n} ${im.src}`, im.r, 'broken image: finished loading with no pixels');
    else if (!im.complete) add('note', 'loading', `${els[im.e].n} ${im.src}`, im.r, 'image still loading');
  }
  if (!shown.length && !pics && !facts.media) add('error', 'blank', 'the page', [0, 0, facts.vw, facts.vh], 'nothing on screen: no text, image or graphic in view');
  for (const m of [...new Set(pageErrors)]) add('error', 'exception', m.slice(0, 200), null, 'uncaught error in the page');
  for (const m of [...new Set(consoleErrors)].slice(0, 5)) add('note', 'console', m.slice(0, 200), null, 'console error');
  return out;
}

async function main() {
  const { launchChromium } = require('./playwright_launch.cjs'); // the one place that picks the Playwright; init_project.sh copies it next to this file (BL-613)
  const [takeArg, outRoot] = process.argv.slice(2);
  const takePath = fs.existsSync(takeArg) ? path.resolve(takeArg) : path.resolve(__dirname, 'takes', takeArg + '.cjs');
  const name = path.basename(takePath, '.cjs');
  const take = require(takePath);
  const cfg = {
    base: 'http://localhost:5181/', locale: 'en-US', timezone: 'Asia/Taipei', time: '2026-11-29T09:20:00+08:00',
    view: { width: 1440, height: 810 }, ...(take.config || {}),
  };
  if (process.env.BASE_URL) cfg.base = process.env.BASE_URL;
  if (process.env.LOCALE) cfg.locale = process.env.LOCALE;
  if (process.env.TZ_ID) cfg.timezone = process.env.TZ_ID;
  const VIEW = cfg.view;
  const dir = path.join(outRoot, name);
  fs.rmSync(dir, { recursive: true, force: true }); // never mix frames from an earlier run
  fs.mkdirSync(dir, { recursive: true });
  const browser = await launchChromium();
  const context = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 1, timezoneId: cfg.timezone, locale: cfg.locale });
  const t0 = new Date(take.time || cfg.time);
  // freeze: from the first document on, time only moves when we advance it (no wall-clock leakage). Paused before any
  // page exists, with no install() first: Playwright replays its clock log into every new document and adds the real
  // milliseconds between install() and pauseAt() to performance.now() (clockSource.js: an unpaused stretch of the log
  // advances ticks by its wall-clock length), so two captures of the same take gave rAF timestamps a few ms apart
  // (2026-12-04: readonly-on / -on2 rAF marker 1.5 px apart in every frame); and with a page open, a pauseAt() more than
  // 50 ms after install() threw "Cannot fast-forward to the past" on a loaded machine. Date starts at t0 + 50 as before;
  // performance.timeOrigin is now t0 + 50 (was t0), so timeOrigin + performance.now() equals Date.now().
  await context.clock.pauseAt(new Date(t0.getTime() + 50));
  const page = await context.newPage();
  const errs = [], consoleErrs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') consoleErrs.push(m.text()); });
  if (FIX && !(await page.evaluate(() => !!(window.CSS && CSS.supports('caret-animation', 'manual'))))) {
    // without it the caret keeps the browser's own real-time blink and flickers at random in the film
    console.error(`ERROR: this Chromium (${browser.version()}) does not support CSS caret-animation (Chrome 140+); the caret cannot be put on virtual time. Update Playwright's Chromium.`);
    await browser.close();
    process.exit(1);
  }
  const lib = `{ ${[animClock, frameClock, hookAnimations, syncAnimationTime, legacyAnimationTime, inlineImageUrls, animatedImage].map((f) => `${f.name}: ${f}`).join(', ')} }`;
  await page.addInitScript({ content: `(${pageSide})(${JSON.stringify({ fix: FIX, blinkMs: CARET_BLINK_MS })}, ${lib});` });
  const cdp = await context.newCDPSession(page);

  let frame = 0;
  let mouse = { x: VIEW.width * 0.92, y: VIEW.height * 0.95, down: false, visible: false };
  const meta = { name, fps: FPS, dpr: DPR, view: VIEW, config: cfg, capture: { selfClockFix: FIX }, frames: [], t: [], live: [], selfClocked: [], marks: {}, rects: {},
    layout: { checks: [], findings: [], failed: [], ...(LAYOUT ? {} : { off: true }) } };
  let carry = 0;

  // the layout check (layoutFacts / judgeLayout above): started at once, so it sees the page as it is at the mark even
  // when the take does not await it; a check that cannot run is recorded as failed (not seen ≠ fine)
  const layoutRuns = [];
  let errsSeen = 0, consoleSeen = 0;
  function checkLayout(at) {
    if (!LAYOUT) return Promise.resolve();
    const f = frame;
    const pageErrors = errs.slice(errsSeen), consoleErrors = consoleErrs.slice(consoleSeen);
    errsSeen = errs.length; consoleSeen = consoleErrs.length;
    const run = page.evaluate(layoutFacts, LAYOUT_MAX_TEXTS).then((facts) => {
      meta.layout.checks.push({ at, frame: f, texts: facts.texts.length, images: facts.images.length, ...(facts.capped ? { capped: LAYOUT_MAX_TEXTS } : {}) });
      for (const x of judgeLayout(facts, { pageErrors, consoleErrors })) meta.layout.findings.push({ at, frame: f, ...x });
    }, (e) => { meta.layout.failed.push({ at, frame: f, why: String((e && e.message) || e).split('\n')[0].slice(0, 200) }); });
    layoutRuns.push(run);
    return run;
  }

  // things that run on real time and cannot be locked: printed once, kept in meta.json
  const seen = new Map();
  const note = (what) => {
    if (seen.has(what)) return;
    seen.set(what, frame);
    console.warn(`SELF-CLOCKED (runs on real time, not locked): ${what} — from source frame ${frame}; check this take with filmcheck.py cadence`);
  };
  const imageChecks = [];
  page.on('response', (r) => {
    if (r.request().resourceType() !== 'image') return;
    imageChecks.push(r.body().then((b) => { const k = animatedImage(b, r.headers()['content-type'] || ''); if (k) note(`animated ${k} image ${r.url().slice(0, 160)}`); }).catch(() => {}));
  });

  // put every frame (main and iframes) on the current virtual time; returns the main frame's time and what is live
  async function syncAll() {
    const main = page.mainFrame();
    const res = await Promise.all(page.frames().map(async (f) => {
      if (!FIX && f !== main) return null;
      let timer;
      const timeout = new Promise((ok) => { timer = setTimeout(() => ok('timeout'), 5000); });
      try {
        const r = await Promise.race([f.evaluate(() => (window.__syncAnims ? window.__syncAnims() : null)), timeout]);
        if (r === 'timeout') { console.warn(`WARNING: frame ${frame}: a video in ${f.url().slice(0, 120)} did not finish seeking within 5 s`); return null; }
        if (r && f !== main && r.live.length) {
          const el = await f.frameElement();
          const b = el && (await el.boundingBox());
          r.live = b ? r.live.map((x) => ({ ...x, r: [x.r[0] + Math.round(b.x), x.r[1] + Math.round(b.y), x.r[2], x.r[3]] })) : [];
        }
        return r && { ...r, main: f === main };
      } catch (e) {
        return null; // a frame navigating or detached right now
      } finally { clearTimeout(timer); }
    }));
    const out = { t: null, live: [] };
    for (const r of res) {
      if (!r) continue;
      if (r.main) out.t = r.t;
      out.live.push(...r.live);
      for (const n of r.notes) note(n);
    }
    return out;
  }

  // the frame just taken is done: what the product does from here on counts from the next one (frameClock)
  const nextFrame = (ms) => (FIX ? Promise.all(page.frames().map((f) => f.evaluate((n) => window.__nextFrame && window.__nextFrame(n), ms).catch(() => {}))) : null);
  const advance = async (ms) => { await nextFrame(ms); await page.clock.runFor(ms); return syncAll(); };
  const frameMs = () => Math.floor(carry + 1000 / FPS);

  let timeBase = null;
  const liveOpen = new Map();
  function trackLive(items) {
    const here = new Set();
    for (const it of items) {
      const t0 = it.t0 === undefined ? undefined : Math.round((it.t0 - timeBase) * 100) / 100;
      const key = `${it.k}|${it.r.join(',')}|${t0 === undefined ? '' : t0}`;
      if (here.has(key)) continue;
      here.add(key);
      const o = liveOpen.get(key);
      if (o) o.b = frame;
      else liveOpen.set(key, { k: it.k, a: frame, b: frame, r: it.r, ...(t0 === undefined ? {} : { t0 }) });
    }
    for (const [key, o] of liveOpen) if (!here.has(key)) { meta.live.push(o); liveOpen.delete(key); }
  }

  async function shoot() {
    // advance virtual time by exactly one frame (16.666… ms), keeping integer ms steps in sync
    carry += 1000 / FPS;
    const step = Math.floor(carry);
    carry -= step;
    await page.clock.runFor(step);
    const s = await syncAll();
    if (timeBase === null) timeBase = s.t ?? 0;
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 90, clip: { x: 0, y: 0, width: VIEW.width, height: VIEW.height, scale: DPR } });
    fs.writeFileSync(path.join(dir, `f${String(frame).padStart(5, '0')}.jpg`), Buffer.from(data, 'base64'));
    meta.frames.push([Math.round(mouse.x * 10) / 10, Math.round(mouse.y * 10) / 10, mouse.down ? 1 : 0, mouse.visible ? 1 : 0]);
    meta.t.push(s.t === null ? null : Math.round((s.t - timeBase) * 100) / 100);
    trackLive(s.live);
    frame++;
    await nextFrame(frameMs());
  }

  // right after each input action, on its virtual time: where the caret went (pageSide caretPoll; not from the
  // selectionchange event, which Chromium dispatches on real time). moved: the action can move the caret (a press, a key
  // in CARET_KEYS), which counts where its position cannot be read (email and number inputs)
  const CARET_KEYS = /(^|\+)(ArrowLeft|ArrowRight|ArrowUp|ArrowDown|Home|End|PageUp|PageDown)$/;
  const caretPoll = (moved = false) => (FIX ? Promise.all(page.frames().map((f) => f.evaluate((m) => window.__caretPoll && window.__caretPoll(m), moved).catch(() => {}))) : null);
  const ease = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
  const ctx = {
    page, VIEW,
    async goto(hash, settleMs = 1500) {
      await page.goto(cfg.base + hash, { waitUntil: 'domcontentloaded' });
      await page.waitForLoadState('networkidle');
      // let the app boot on virtual time (no frames recorded)
      for (let i = 0; i < settleMs / 100; i++) await advance(100);
      await nextFrame(frameMs());
      await page.evaluate(() => document.fonts.ready);
    },
    async settle(ms) { for (let i = 0; i < ms / 50; i++) await advance(50); await nextFrame(frameMs()); },
    // a mark also runs the layout check (await it to be sure it has finished; it is read only either way)
    mark(k) { meta.marks[k] = frame; return checkLayout(k); },
    async hold(n) { for (let i = 0; i < n; i++) await shoot(); },
    showCursor(v = true) { mouse.visible = v; },
    async place(x, y) { mouse.x = x; mouse.y = y; await page.mouse.move(x, y); await caretPoll(); },
    // The drawn cursor travels smoothly; the real pointer stays put and lands on the target only at the end, so
    // nothing it passes over gets hovered (no reaction toolbars, no row highlights). Use this by default.
    // At the start the real pointer is parked outside the page, so the element it rested on loses its hover as
    // the drawn cursor leaves it (pass { park: false } to keep that hover, e.g. an open menu that closes on leave).
    async glide(x, y, n, e = ease, { park = true } = {}) {
      const x0 = mouse.x, y0 = mouse.y;
      if (park) await page.mouse.move(-20, -20);
      for (let i = 1; i <= n; i++) {
        const u = e(i / n);
        mouse.x = x0 + (x - x0) * u; mouse.y = y0 + (y - y0) * u;
        if (i === n) { await page.mouse.move(x, y); await caretPoll(); }
        await shoot();
      }
    },
    // The real pointer follows the path and hovers everything it crosses. Use only when that hover is the point
    // (e.g. resting on an avatar to open its profile card).
    async moveTo(x, y, n, e = ease) {
      const x0 = mouse.x, y0 = mouse.y;
      for (let i = 1; i <= n; i++) {
        const u = e(i / n);
        mouse.x = x0 + (x - x0) * u; mouse.y = y0 + (y - y0) * u;
        await page.mouse.move(mouse.x, mouse.y);
        await caretPoll();
        await shoot();
      }
    },
    async down() { mouse.down = true; await page.mouse.down(); await caretPoll(true); },
    async up() { mouse.down = false; await page.mouse.up(); await caretPoll(); },
    async click(holdFrames = 6) { await ctx.down(); await ctx.hold(3); await ctx.up(); await ctx.hold(holdFrames); },
    async type(text, framesPerChar = 3) {
      for (const ch of text) { await page.keyboard.type(ch); await caretPoll(); await ctx.hold(framesPerChar); }
    },
    async press(key) { await page.keyboard.press(key); await caretPoll(CARET_KEYS.test(key)); },
    // element cut-out at capture scale (PNG), for collage / graphic use in the edit
    async cutout(cname, box, radius = 0) {
      await syncAll();
      const cdir = path.join(outRoot, 'cutouts');
      fs.mkdirSync(cdir, { recursive: true });
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', clip: { x: box.x, y: box.y, width: box.width, height: box.height, scale: DPR } });
      fs.writeFileSync(path.join(cdir, cname + '.png'), Buffer.from(data, 'base64'));
      await nextFrame(frameMs());
      const idx = path.join(cdir, 'index.json');
      const all = fs.existsSync(idx) ? JSON.parse(fs.readFileSync(idx, 'utf8')) : {};
      all[cname] = { w: box.width, h: box.height, radius };
      fs.writeFileSync(idx, JSON.stringify(all, null, 1));
    },
    async box(locator) { return await locator.boundingBox(); },
    // Record an element's rectangle (CSS px) at the current frame, by name, into meta.rects. The edit uses these
    // instead of measuring pixels: exact, and re-measured on every re-capture.
    async rect(rname, target) {
      const b = typeof target.boundingBox === 'function' ? await target.boundingBox() : target;
      if (!b) throw new Error(`rect ${rname}: element not visible`);
      meta.rects[rname] = { frame, x: +b.x.toFixed(1), y: +b.y.toFixed(1), w: +b.width.toFixed(1), h: +b.height.toFixed(1) };
      return meta.rects[rname];
    },
    // Staging: CSS applied to the real product before recording, to hide what the story does not need
    // (badges, unrelated panes, floating buttons). The UI stays real; only clutter goes.
    async stage(css) { await page.addStyleTag({ content: css }); await ctx.settle(100); },
  };

  await take.run(ctx);
  await checkLayout('end');
  await Promise.all(layoutRuns);
  const byFrame = (a, b) => a.frame - b.frame;
  meta.layout.checks.sort(byFrame); meta.layout.findings.sort(byFrame); meta.layout.failed.sort(byFrame);
  await Promise.all(imageChecks);
  for (const f of page.frames()) { // data: / blob: images the page found but had not judged yet
    const found = await f.evaluate(() => (window.__flushImageChecks ? window.__flushImageChecks() : [])).catch(() => []);
    for (const n of found) note(n);
  }
  for (const o of liveOpen.values()) meta.live.push(o);
  meta.live.sort((a, b) => a.a - b.a || a.b - b.b);
  meta.selfClocked = [...seen].map(([what, at]) => ({ what, frame: at }));
  fs.writeFileSync(path.join(dir, 'meta.json'), JSON.stringify(meta));
  const lay = meta.layout, layErr = lay.findings.filter((x) => x.level === 'error').length;
  console.log(`${name}: ${frame} frames`, errs.length ? `errors: ${[...new Set(errs)].slice(0, 3).join(' | ')}` : '',
    `\n${name}: layout check at ${lay.checks.length} moment(s): ${layErr} error(s), ${lay.findings.length - layErr} note(s)` +
      `${lay.failed.length ? `, ${lay.failed.length} could not run` : ''} — filmcheck.py layout lists them`,
    seen.size ? `\n${name}: ${seen.size} SELF-CLOCKED item(s) not on virtual time (meta.json selfClocked) — run filmcheck.py cadence on this take` : '');
  await browser.close();
}
module.exports = { animClock, frameClock, hookAnimations, syncAnimationTime, legacyAnimationTime, inlineImageUrls, animatedImage, layoutFacts, judgeLayout, LAYOUT_TOLERANCE_PX };
if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
