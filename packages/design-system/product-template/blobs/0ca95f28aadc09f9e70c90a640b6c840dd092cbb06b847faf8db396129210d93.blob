// Self-test for capture.cjs's layout check judgement (judgeLayout), without a browser: synthetic page facts in the
// shape layoutFacts reads from the DOM. The real-browser side (layoutFacts on a page made to overflow) is
// scripts/tests/self_clocked.sh, take_layout.
//
// @gate-contract
//   保證: 拍攝時的版面體檢把看得見的產品錯判成 error —— 文字跑出自己的框、被自己的框截掉(沒有刪節號)、被會裁切的祖先截掉、
//         兩段文字疊在一起、破圖、整個畫面空白、頁面未攔截的錯誤;刻意的設計只是 note 或不報 —— 刪節號、多行截斷、還在載入的圖、
//         主控台錯誤是 note,螢幕閱讀器專用的 1px 標籤、clip-path、捲動容器裡的內容、整段在裁切框外(輪播的下一張)、
//         逃出靜態祖先的絕對定位徽章、透明的字、另一個圖層(浮層)、line-height 1 的緊密行距、SVG 圖、固定定位的元素都不報;
//         「疊在一起」只算看得到的部分(BL-614):被格子裁切的省略號文字、捲出清單底下的列,和隔壁的字不算疊字,
//         看得到的部分真的疊在一起(會裁切的卡片裡、省略號看得到的那一段)仍報;對照組 = 同一組夾具把裁切拿掉必須報疊字
//   紅: 任一個壞例沒有判成預期的 error / note、或任一個對照例多報 → 逐項印 FAIL、exit 1
//   綠: 全部照預期 → exit 0
//
//   node packages/design-system/ds-canonical/skills/product-story-film/scripts/tests/test_layout_check.cjs
const { judgeLayout } = require('../capture.cjs');

const VIEW = [0, 0, 1440, 810];
const E = (n, p, o = {}) => ({ n, p, d: 'block', pos: 'static', tf: false, ox: 'visible', oy: 'visible', to: 'clip', lc: 'none', a: 1, v: 'visible', cl: false, r: o.b || VIEW, b: VIEW, ...o });
const T = (e, s, b, lines = [b]) => ({ e, s, b, lines });
// html (0) > body (1) > what each case adds (2 …)
const page = (els, texts, images = [], extra = {}) => ({ vw: 1440, vh: 810, els: [E('html', -1), E('body', 0), ...els], texts, images, media: 0, capped: false, ...extra });

const cases = [
  // ── red: what a viewer sees as broken
  ['text runs out of a box that does not clip', page([E('div#spill', 1, { b: [10, 10, 100, 20] })], [T(2, 'Quarterly revenue report', [10, 11, 168, 18])]), [['error', 'spill']]],
  ['text cut off by its own box, no ellipsis', page([E('div#cut', 1, { b: [10, 10, 100, 20], ox: 'hidden', oy: 'hidden' })], [T(2, 'Quarterly revenue report', [10, 11, 168, 18])]), [['error', 'cut']]],
  ['lines below a fixed-height box that clips', page([E('p#vcut', 1, { b: [10, 10, 200, 20], ox: 'hidden', oy: 'hidden' })],
    [T(2, 'A long description', [10, 10, 200, 54], [[10, 10, 200, 18], [10, 28, 200, 18], [10, 46, 200, 18]])]), [['error', 'cut']]],
  ['text cut off by a card that clips (its own box is fine)', page([E('div#card', 1, { b: [10, 10, 100, 40], ox: 'hidden', oy: 'hidden' }), E('div#label', 2, { b: [90, 12, 60, 20] })],
    [T(3, 'Due Friday', [90, 13, 60, 18])]), [['error', 'clipped']]],
  ['an absolute badge inside a positioned card that clips (its containing block clips it)', page([E('div#card', 1, { pos: 'relative', b: [10, 10, 100, 40], ox: 'hidden', oy: 'hidden' }), E('span#badge', 2, { pos: 'absolute', d: 'inline-block', b: [96, 12, 40, 16] })],
    [T(3, '12 new', [96, 12, 40, 16])]), [['error', 'clipped']]],
  ['two labels on top of each other', page([E('div#name', 1, { b: [10, 10, 200, 20] }), E('div#date', 1, { b: [10, 12, 200, 20] })],
    [T(2, 'Kim Lee', [10, 11, 80, 18]), T(3, 'Dec 4', [20, 13, 60, 18])]), [['error', 'overlap']]],
  ['a broken image', page([E('img#avatar', 1, { d: 'inline', b: [10, 10, 32, 32] })], [], [{ e: 2, src: 'http://127.0.0.1/missing.png', complete: true, nw: 0, r: [10, 10, 32, 32] }]), [['error', 'image']]],
  ['nothing on screen', page([], []), [['error', 'blank']]],
  ['an uncaught error in the page', page([E('div', 1, { b: [10, 10, 200, 20] })], [T(2, 'Inbox', [10, 11, 40, 18])]), [['error', 'exception']], { pageErrors: ['TypeError: x is undefined'] }],

  // ── notes: shown for review, by design in most products
  ['an ellipsis', page([E('div#ell', 1, { b: [10, 10, 100, 20], ox: 'hidden', oy: 'hidden', to: 'ellipsis' })], [T(2, 'Quarterly revenue report', [10, 11, 168, 18])]), [['note', 'ellipsis']]],
  ['a line clamp', page([E('p#clamp', 1, { b: [10, 10, 200, 36], ox: 'hidden', oy: 'hidden', lc: '2' })],
    [T(2, 'A long description', [10, 10, 200, 54], [[10, 10, 200, 18], [10, 28, 200, 18], [10, 46, 200, 18]])]), [['note', 'ellipsis']]],
  ['an image still loading', page([E('img', 1, { d: 'inline' })], [T(1, 'Inbox', [10, 11, 40, 18])], [{ e: 2, src: 'http://127.0.0.1/slow.png', complete: false, nw: 0, r: [10, 40, 32, 32] }]), [['note', 'loading']]],
  ['a console error', page([E('div', 1)], [T(2, 'Inbox', [10, 11, 40, 18])]), [['note', 'console']], { consoleErrors: ['Failed to load resource'] }],

  // ── controls: nothing to report
  ['a screen-reader label in a 1 px box', page([E('span#sr', 1, { pos: 'absolute', d: 'block', b: [10, 10, 1, 1], ox: 'hidden', oy: 'hidden' })], [T(2, 'Close dialog', [10, 10, 80, 18])]), []],
  ['clip-path cuts on purpose', page([E('div#shape', 1, { cl: true, b: [10, 10, 100, 20] }), E('div', 2, { b: [10, 10, 100, 20] })], [T(3, 'Quarterly revenue report', [10, 11, 168, 18])]), []],
  ['rows below the fold of a scrolling list', page([E('ul#list', 1, { b: [10, 10, 200, 100], oy: 'auto', ox: 'hidden' }), E('li', 2, { b: [10, 150, 200, 20] })], [T(3, 'Row 9', [10, 151, 40, 18])]), []],
  ['the next slide, wholly outside its carousel', page([E('div#carousel', 1, { b: [10, 10, 100, 40], ox: 'hidden', oy: 'hidden' }), E('div#slide2', 2, { b: [200, 10, 100, 40] })], [T(3, 'Slide 2', [200, 11, 60, 18])]), []],
  ['an absolute badge escaping a static box that clips', page([E('div#card', 1, { pos: 'relative', b: [10, 10, 300, 60] }), E('div#body', 2, { b: [10, 10, 100, 40], ox: 'hidden', oy: 'hidden' }), E('span#badge', 3, { pos: 'absolute', d: 'inline-block', b: [96, 12, 40, 16] })],
    [T(4, '12 new', [96, 12, 40, 16])]), []],
  ['a fixed toast over a box that clips', page([E('div#main', 1, { b: [10, 10, 100, 40], ox: 'hidden', oy: 'hidden' }), E('div#toast', 2, { pos: 'fixed', b: [60, 20, 200, 20] })], [T(3, 'Saved', [60, 21, 200, 18])]), []],
  ['transparent text over a label', page([E('div#a', 1, { b: [10, 10, 200, 20] }), E('div#b', 1, { b: [10, 10, 200, 20], a: 0 })],
    [T(2, 'Kim Lee', [10, 11, 80, 18]), T(3, 'Dec 4', [20, 11, 60, 18])]), []],
  ['hidden text', page([E('div#hid', 1, { b: [10, 10, 100, 20], v: 'hidden' })], [T(2, 'Quarterly revenue report', [10, 11, 168, 18]), T(1, 'Inbox', [10, 60, 40, 18])]), []],
  ['a page whose only text is hidden is blank', page([E('div#hid', 1, { b: [10, 10, 100, 20], v: 'hidden' })], [T(2, 'Quarterly revenue report', [10, 11, 168, 18])]), [['error', 'blank']]],
  ['a menu (its own layer) over the page', page([E('div#a', 1, { b: [10, 10, 200, 20] }), E('div#menu', 1, { pos: 'absolute', b: [10, 10, 200, 100] }), E('div', 3, { b: [10, 10, 200, 20] })],
    [T(2, 'Kim Lee', [10, 11, 80, 18]), T(4, 'Rename', [20, 11, 60, 18])]), []],
  ['a tight line-height (1.0) paragraph of two runs', page([E('p', 1, { b: [10, 10, 100, 28] }), E('b', 2, { d: 'inline' })],
    [T(2, 'Ship the', [10, 6.9, 60, 20.3]), T(3, 'release', [10, 20.9, 50, 20.3])]), []],
  ['an SVG image (naturalWidth can be 0)', page([E('img', 1, { d: 'inline' })], [T(1, 'Inbox', [10, 11, 40, 18])], [{ e: 2, src: 'http://127.0.0.1/logo.svg', complete: true, nw: 0, r: [10, 40, 32, 32] }]), []],
  // ── BL-614: overlap counts only what the viewer sees of each line (the workspace product's two false alarms)
  ['an ellipsis cut by its table cell is not on top of the next cell', page([E('td#c1', 1, { b: [0, 0, 100, 20] }), E('span.min-w-0', 2, { b: [0, 0, 100, 20], ox: 'hidden', oy: 'hidden', to: 'ellipsis' }), E('td#c2', 1, { b: [100, 0, 100, 20] })],
    [T(3, 'Quarterly revenue report for EMEA', [0, 1, 180, 18]), T(4, 'Due Friday', [104, 1, 70, 18])]), [['note', 'ellipsis']]],
  ['control: the same cell without the clip is a spill on top of the next cell', page([E('td#c1', 1, { b: [0, 0, 100, 20] }), E('span.min-w-0', 2, { b: [0, 0, 100, 20] }), E('td#c2', 1, { b: [100, 0, 100, 20] })],
    [T(3, 'Quarterly revenue report for EMEA', [0, 1, 180, 18]), T(4, 'Due Friday', [104, 1, 70, 18])]), [['error', 'spill'], ['error', 'overlap']]],
  ['rows scrolled below a table are not on top of the pager under it', page([E('div#rows', 1, { b: [0, 0, 300, 100], oy: 'auto', ox: 'hidden' }), E('div.row', 2, { b: [0, 100, 300, 20] }), E('div#pager', 1, { b: [0, 100, 300, 24] })],
    [T(3, 'Invoice INV-2041', [10, 101, 120, 18]), T(4, 'Page 1 of 5', [20, 103, 90, 18])]), []],
  ['control: the same rows without the scroll box are on top of the pager', page([E('div#rows', 1, { b: [0, 0, 300, 100] }), E('div.row', 2, { b: [0, 100, 300, 20] }), E('div#pager', 1, { b: [0, 100, 300, 24] })],
    [T(3, 'Invoice INV-2041', [10, 101, 120, 18]), T(4, 'Page 1 of 5', [20, 103, 90, 18])]), [['error', 'overlap']]],
  ['two labels on top of each other inside a card that clips', page([E('div#card', 1, { b: [0, 0, 300, 40], ox: 'hidden', oy: 'hidden' }), E('div#name', 2, { b: [10, 10, 200, 20] }), E('div#date', 2, { b: [10, 12, 200, 20] })],
    [T(3, 'Kim Lee', [10, 11, 80, 18]), T(4, 'Dec 4', [20, 13, 60, 18])]), [['error', 'overlap']]],
  ['the visible part of an ellipsis on top of another label in its cell', page([E('td#c1', 1, { b: [0, 0, 100, 20] }), E('span.min-w-0', 2, { b: [0, 0, 100, 20], ox: 'hidden', oy: 'hidden', to: 'ellipsis' }), E('div#draft', 2, { b: [40, 0, 60, 20] })],
    [T(3, 'Quarterly revenue report for EMEA', [0, 1, 180, 18]), T(4, 'Draft', [40, 1, 40, 18])]), [['note', 'ellipsis'], ['error', 'overlap']]],

  ['text that fits', page([E('div', 1, { b: [10, 10, 200, 20], ox: 'hidden', oy: 'hidden' })], [T(2, 'Inbox', [10, 11, 40, 18])]), []],
  ['text 0.5 px past its box (the tolerance of overflow-indicator-containment.mjs)', page([E('div', 1, { b: [10, 10, 100, 20] })], [T(2, 'Inbox', [10, 11, 100.5, 18])]), []],
]

let ok = true;
for (const [label, facts, expect, opts] of cases) {
  const got = judgeLayout(facts, opts);
  const pairs = got.map((f) => [f.level, f.kind]);
  const same = pairs.length === expect.length && expect.every(([l, k]) => pairs.some(([gl, gk]) => gl === l && gk === k));
  console.log(`${same ? '  ok  ' : '  FAIL'} ${label}: ${pairs.length ? pairs.map((p) => p.join(' ')).join(', ') : 'nothing'}`);
  if (!same) { ok = false; console.log(`         expected ${expect.length ? expect.map((p) => p.join(' ')).join(', ') : 'nothing'}; got ${JSON.stringify(got)}`); }
}
console.log(ok ? 'ALL OK' : 'FAILED');
process.exit(ok ? 0 : 1);
