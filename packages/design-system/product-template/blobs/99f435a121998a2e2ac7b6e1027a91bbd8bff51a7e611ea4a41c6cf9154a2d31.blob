/**
 * Self-test for capture.cjs's pure helpers, without a browser (CI: verify-static).
 *
 * @gate-contract
 *   保證: 擷取工具把每個 Web Animation 放在虛擬時間上時,照產品自己的意思走:reverse()、改速度(playbackRate /
 *         updatePlaybackRate)、seek、pause() / play()、animation-play-state: paused 都從那一刻接著走或停在原處,
 *         不會跳回、跳格;產品在瀏覽器照真實時間派發的回呼裡改動畫,落在這一格的哪個時刻都從同一格算起(frameClock);
 *         data: / blob: 圖片的網址抓得到、動態圖判得出來
 *   紅: 同一組情境換成修正前的兩種規則(SELF_CLOCK_FIX=0 的舊規則 legacyAnimationTime,與 3d2abe10 只認當下
 *       playbackRate 的規則)必須每個「產品改了東西」的情境都和預期對不上 —— 例如第 290 ms reverse() 後下一格是
 *       700(預期 280)、第 290 ms 改兩倍速後是 600(預期 310);對不上的情境逐一指名,本檔 exit 1 只在現行規則錯時;
 *       起點改回「被呼叫那一刻」(2026-12-22 前的規則)時,同一個回呼早到晚到要拍出不同的位置,拍得一樣 = 量具失效
 *   綠: 現行規則(animClock + hookAnimations + syncAnimationTime,capture.cjs 在頁面裡用的同一份)每一格都等於
 *       預期(誤差 0.01 ms);沒改動的等速動畫與無限循環的轉圈,新舊規則都對(對照組本身沒壞)
 *
 *   node packages/design-system/ds-canonical/skills/product-story-film/scripts/tests/test_capture_selfclock.cjs
 * Animations are a fake with the WAAPI behaviour the helpers rely on: setting playbackRate keeps the current time;
 * play() rewinds a finished animation; reverse() negates the rate and plays; finish() jumps to the end.
 * reverse() and updatePlaybackRate() leave the new rate pending, as Chromium does (Web Animations "pending playback
 * rate": the playbackRate getter returns the old rate until the pending task runs; HeadlessChrome 147, 2026-12-04:
 * 1 right after reverse() and after pause(), -1 two frames later). The fake applies it at the next pause(), which the
 * capture calls on every frame. Before 2026-12-04 the fake negated the rate at once, so a capture that read the rate
 * back after reverse() passed here and kept the reversed marker going forward in Chromium.
 */
const assert = require('node:assert/strict');
const path = require('node:path');
const lib = require(path.join(__dirname, '..', 'capture.cjs'));

const F = 1000 / 60;
let failed = 0;
const check = (ok, msg, detail = '') => {
  console.log(`${ok ? '  ok  ' : '  FAIL'} ${msg}`);
  if (!ok) { failed++; if (detail) console.log(`         ${detail}`); }
};

function makeFake() {
  const timeline = {};
  return class FakeAnimation {
    constructor({ duration = 1000, iterations = 1 } = {}) {
      this._ct = 0;
      this._rate = 1;
      this._end = duration * iterations;
      this.cssPaused = null;
      this.timeline = timeline;
      this.effect = { getComputedTiming: () => ({ endTime: this._end, iterations }), target: null };
    }
    get currentTime() { return this._ct; }
    set currentTime(v) { this._ct = v; }
    get playbackRate() { return this._rate; }
    set playbackRate(v) { this._rate = v; this._pending = undefined; }
    _eff() { return this._pending === undefined ? this._rate : this._pending; }
    _apply() { if (this._pending !== undefined) { this._rate = this._pending; this._pending = undefined; } }
    _rewind() { const r = this._eff(); if (r > 0 && this._ct >= this._end) this._ct = 0; else if (r < 0 && this._ct <= 0) this._ct = this._end; }
    pause() { this._apply(); }
    play() { this._rewind(); }
    reverse() { this._pending = -this._eff(); this._rewind(); }
    updatePlaybackRate(r) { this._pending = r; }
    finish() { this._apply(); this._ct = this._rate > 0 ? this._end : 0; }
    cancel() {}
  };
}

// 3d2abe10 capture.cjs syncAnimation (fix path): started where first seen, current playbackRate applied from there,
// product pauses overridden. Kept here only as a control.
function f1Rule(a, t, starts) {
  let s = starts.get(a);
  if (s === undefined) { s = t; starts.set(a, s); }
  a.pause();
  const end = a.effect.getComputedTiming().endTime;
  const rate = a.playbackRate;
  if (rate === 1) {
    const ct = t - s;
    if (isFinite(end) && ct >= end) { a.currentTime = end; a.finish(); } else a.currentTime = ct;
  } else if (rate) {
    const ct = rate > 0 ? (t - s) * rate : (isFinite(end) ? end : 0) + (t - s) * rate;
    if (isFinite(end) && (rate > 0 ? ct >= end : ct <= 0)) a.finish(); else a.currentTime = ct;
  }
}

function simulate(rule, sc) {
  const Fake = makeFake();
  let now = 0;
  const clock = lib.animClock();
  const O = rule === 'current' ? lib.hookAnimations(Fake.prototype, clock, () => now) : null;
  const starts = new WeakMap();
  const a = new Fake(sc.anim);
  const got = [];
  let prev = -1;
  for (let k = 0; k <= sc.frames; k++) {
    const t = k * F;
    for (const ev of sc.events || []) if (ev.at > prev && ev.at <= t) { now = ev.at; ev.do(a); }
    now = t;
    if (rule === 'current') lib.syncAnimationTime(a, t, clock, O, (x) => x.cssPaused);
    else if (rule === 'legacy') lib.legacyAnimationTime(a, t, starts);
    else f1Rule(a, t, starts);
    got.push([t, a._ct]);
    prev = t;
  }
  return got;
}

const clampTo = (lo, hi) => (v) => Math.min(hi, Math.max(lo, v));
const SCENARIOS = [
  { name: 'unchanged, 1 s once', intent: false, frames: 70, expect: (t) => Math.min(1000, t) },
  { name: 'spinner, 1 s, looping', intent: false, anim: { iterations: Infinity }, frames: 90, expect: (t) => t },
  { name: 'reverse() at 290 ms', intent: true, frames: 40, events: [{ at: 290, do: (a) => a.reverse() }],
    expect: (t) => (t <= 290 ? t : clampTo(0, 1000)(290 - (t - 290))) },
  { name: 'updatePlaybackRate(2) at 290 ms', intent: true, frames: 50, events: [{ at: 290, do: (a) => a.updatePlaybackRate(2) }],
    expect: (t) => (t <= 290 ? t : Math.min(1000, 290 + 2 * (t - 290))) },
  { name: 'playbackRate 0 at 150 ms, back to 1 at 500 ms', intent: true, frames: 50,
    events: [{ at: 150, do: (a) => { a.playbackRate = 0; } }, { at: 500, do: (a) => { a.playbackRate = 1; } }],
    expect: (t) => (t <= 150 ? t : t <= 500 ? 150 : 150 + (t - 500)) },
  { name: 'pause() at 200 ms, play() at 600 ms', intent: true, frames: 50,
    events: [{ at: 200, do: (a) => a.pause() }, { at: 600, do: (a) => a.play() }],
    expect: (t) => (t <= 200 ? t : t <= 600 ? 200 : 200 + (t - 600)) },
  { name: 'animation-play-state: paused at 301 ms, running at 701 ms (seen on the next frame)', intent: true, frames: 55,
    events: [{ at: 301, do: (a) => { a.cssPaused = true; } }, { at: 701, do: (a) => { a.cssPaused = false; } }],
    expect: (t) => (t < 19 * F ? t : t <= 43 * F ? 19 * F : 19 * F + (t - 43 * F)) },
  { name: 'currentTime = 100 at 400 ms', intent: true, frames: 40, events: [{ at: 400, do: (a) => { a.currentTime = 100; } }],
    expect: (t) => (t < 400 ? t : 100 + (t - 400)) }, // 400 ms is a frame time: the seek lands before that frame
  { name: 'play() at 1200 ms replays a finished animation', intent: true, frames: 85, events: [{ at: 1200, do: (a) => a.play() }],
    expect: (t) => (t <= 1000 ? t : t < 1200 ? 1000 : t - 1200) },
];

function firstMiss(got, expect) {
  for (const [t, v] of got) if (Math.abs(v - expect(t)) > 0.01) return { t, v, want: expect(t) };
  return null;
}

console.log('Web Animation clock (current rule = what capture.cjs runs in the page)');
for (const sc of SCENARIOS) {
  const miss = firstMiss(simulate('current', sc), sc.expect);
  check(!miss, `current: ${sc.name}`, miss ? `at ${miss.t.toFixed(2)} ms: ${miss.v.toFixed(2)}, want ${miss.want.toFixed(2)}` : '');
}
console.log('controls (rules before this fix): every scenario where the product changed something must come out wrong');
for (const rule of ['legacy', 'f1-3d2abe10']) {
  for (const sc of SCENARIOS) {
    const miss = firstMiss(simulate(rule, sc), sc.expect);
    if (sc.intent) check(!!miss, `${rule}: ${sc.name} is caught`, miss ? '' : 'the old rule matched: this scenario cannot tell the fix apart');
    else check(!miss, `${rule}: ${sc.name} still right (the control itself works)`, miss ? `at ${miss.t.toFixed(2)} ms: ${miss.v.toFixed(2)}` : '');
    if (miss && sc.intent) console.log(`         ${rule} at ${miss.t.toFixed(2)} ms shows ${miss.v.toFixed(2)}, want ${miss.want.toFixed(2)}`);
  }
}

// The same callback, landing at a different moment of the same frame each time (Chromium dispatches it on real time).
// `lands`: what is already on the clock when it runs. Positions of a paused marker it play()s, on the 6 frames after.
console.log('a change made in a callback the browser dispatches on real time counts from the same frame however late it lands');
const LANDINGS = {
  'queued by an action between two frames': ['before runFor', 'after its first timer (+1 ms)', 'in the middle of it (+9 ms)'],
  'from a layout change a timer made inside runFor (ResizeObserver, scroll …)': ['in the middle of it (+9 ms)', 'while the frame is shot'],
};
function playedAt(landing, atCall) {
  const Fake = makeFake();
  let now = 1000;
  const clock = lib.animClock(), frames = lib.frameClock(() => now);
  const O = lib.hookAnimations(Fake.prototype, clock, atCall ? () => now : frames.at);
  const a = new Fake();
  a.pause();
  const got = [];
  frames.synced(now);
  for (let k = 0; k < 7; k++) {
    const step = k % 3 ? 17 : 16;
    frames.next(step);
    for (const [name, ms] of [['before runFor', 0], ['after its first timer (+1 ms)', 1], ['in the middle of it (+9 ms)', 9]]) {
      if (k === 0 && landing === name) { now += ms; a.play(); now -= ms; }
    }
    now += step;
    frames.synced(now);
    lib.syncAnimationTime(a, now, clock, O, () => null);
    got.push(a._ct);
    if (k === 0 && landing === 'while the frame is shot') a.play();
  }
  return got.join(' ');
}
for (const [what, landings] of Object.entries(LANDINGS)) {
  const seen = (atCall) => landings.map((l) => playedAt(l, atCall));
  const cur = seen(false), old = seen(true);
  check(new Set(cur).size === 1 && !/^0( 0)*$/.test(cur[0]), `current: ${what}: one result`, cur.join(' | '));
  check(new Set(old).size === landings.length, `at the call (rule before 2026-12-22): ${what}: every landing differs`, old.join(' | '));
}
{
  let now = 500;
  const f = lib.frameClock(() => now);
  f.synced(500); f.next(17);
  const onAction = f.caretAt();
  now = 509;
  check(onAction === 500 && f.caretAt() === 517, 'caret: restarts on the action\'s own time, inside runFor on the frame', `${onAction} ${f.caretAt()}`);
  const clock = lib.animClock(), a = {};
  clock.ensure(a, 517, { ct: 40, rate: 1, held: false });
  check(clock.timeAt(clock.get(a), 500) === 40, 'a cutout before the frame an animation starts on shows its first position');
}

console.log('images the browser animates by itself (data: / blob: are found in the page, judged by these bytes)');
const B64 = {
  gif1: 'R0lGODdhAgACAIEAAP8AAAAAAAAAAAAAACwAAAAAAgACAAAIBgABCAQQEAA7',
  gif2: 'R0lGODlhAgACAIEAAP8AAAAAAAAAAAAAACH/C05FVFNDQVBFMi4wAwEAAAAh+QQAMgAAACwAAAAAAgACAAAIBgABCAQQEAAh+QQBMgABACwAAAAAAgACAIEAAP8AAAAAAAAAAAAIBgABCAQQEAA7',
  png1: 'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR4nGP8zwACTGCSAQANHQEDgslx/wAAAABJRU5ErkJggg==',
  png2: 'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAACGFjVEwAAAACAAAAAPONk3AAAAAaZmNUTAAAAAAAAAACAAAAAgAAAAAAAAAAAfQD6AAAGw97qAAAABBJREFUeJxj/M8AAkxgkgEADR0BA4LJcf8AAAAaZmNUTAAAAAEAAAACAAAAAgAAAAAAAAAAAfQD6AAAgHyRfAAAABZmZEFUAAAAAnicY2Rg+M/AwMDEAAYACx8BAyVgX34AAAAASUVORK5CYII=',
  webp1: 'UklGRjwAAABXRUJQVlA4IDAAAADQAQCdASoCAAIAAUAmJaACdLoB+AADsAD+8ut//NgVzXPv9//S4P0uD9Lg/9KQAAA=',
  webp2: 'UklGRsQAAABXRUJQVlA4WAoAAAACAAAAAQAAAQAAQU5JTQYAAAAAAAAAAABBTk1GSgAAAAAAAAAAAAEAAAEAAPQBAAJWUDggMgAAADABAJ0BKgIAAgABQCYloAADcAD+8ut///mwP/bz/wR6Af//0uD//pcH//S4P/SkAAAAQU5NRkYAAAAAAAAAAAABAAABAAD0AQAAVlA4IC4AAAA0AQCdASoCAAIAAAAmJaAAA3AA/vtV4///S4P/+lwf/9Lg/9Lg//rV5Vesq6AA',
};
const bytes = (k) => new Uint8Array(Buffer.from(B64[k], 'base64'));
for (const [k, want] of [['gif2', 'GIF'], ['png2', 'APNG'], ['webp2', 'WebP'], ['gif1', null], ['png1', null], ['webp1', null]]) {
  const got = lib.animatedImage(bytes(k), '');
  check(got === want, `${k}: ${want || 'still'}`, `got ${got}`);
}
const svg = (s) => new TextEncoder().encode(s);
check(lib.animatedImage(svg('<svg xmlns="http://www.w3.org/2000/svg"><circle r="5"><animate attributeName="r" dur="1s"/></circle></svg>'), 'image/svg+xml') === 'SVG', 'SVG with SMIL: SVG');
check(lib.animatedImage(svg('<svg xmlns="http://www.w3.org/2000/svg"><circle r="5"/></svg>'), 'image/svg+xml') === null, 'still SVG: still');

const dataGif = `data:image/gif;base64,${B64.gif2}`;
const urls = lib.inlineImageUrls(
  [dataGif, 'blob:http://127.0.0.1:5199/1b2c', 'https://example.com/a.gif', '', null],
  [`.a { background: url("${dataGif}") }`, ".b { background-image: url('data:image/svg+xml;utf8,<svg>(x)</svg>') }",
    '.c { background: url(blob:http://127.0.0.1:5199/9f) no-repeat }', '.d { background: url(https://example.com/b.gif) }'],
);
assert.ok(Array.isArray(urls));
check(urls.length === 4 && urls.includes(dataGif) && urls.includes('blob:http://127.0.0.1:5199/1b2c')
  && urls.includes('data:image/svg+xml;utf8,<svg>(x)</svg>') && urls.includes('blob:http://127.0.0.1:5199/9f'),
'inlineImageUrls: data: and blob: from sources and CSS (quoted, unquoted, with parentheses inside quotes), http ignored', JSON.stringify(urls));

console.log(failed ? `\nFAIL: ${failed} check(s)` : '\nALL OK');
process.exitCode = failed ? 1 : 0;
