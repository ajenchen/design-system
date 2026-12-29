"""Self-test for the red side of scripts/tests/self_clocked.sh, without a browser: the judge
(self_clocked/check_self_clocked.py --mutant) on two synthetic takes of the rAF marker (a 4 px bar moving 0.6 px per ms of
its rAF timestamp, as in self_clocked/index.html):

  grid     the rAF lock missing: rAF fires on page.clock's 16 ms grid, so the bar steps 9.6 px and 19.2 px once every
           24 frames -> the judge must call the mutant caught (exit 0)
  locked   one rAF per output frame at its own timestamp (what capture.cjs records): 10 px every frame -> the judge must
           refuse to call it caught (exit 1); otherwise "caught" would be a judgement that is never anything else

and the read-only judgement of the layout check (check_self_clocked.py --readonly, BL-216 (7c)) on five synthetic takes
(on, on2, off, off2, write) per case: the proof passes only when at every frame a take with the check on is the same file
as one with it off, the four are the same at every frame but at most one, the check ran inside the take, the off takes ran
none, and the writing copy differs from both off takes from the first check on and never before. A check that writes,
even at a single frame, writes in both takes with it on: red. One take alone off at one frame (CI frame 76: run 47570298403
in on, 47679942201 in off), whichever take, and two takes off the same way at one frame with an on / off pair still the
same there, pass: decided by the frame files alone, so the same on a fast machine as on a slow one. Every other way it can
be wrong (the capture does not repeat itself, one take off at two frames, two frames not repeated, a frame not repeated
and the check writing, no check ran, an off take still checked, the writing copy not caught or differing before any check,
no frames, a frame missing) must be red. The video one frame off (its seek lock is +/- 1 frame) is excused at any number
of frames only as exactly that: inside the recorded video box, showing a neighbour frame; a picture of no neighbour frame,
no box recorded, or a write elsewhere in the same take stay red.

and the fixed take's own judgement (check_self_clocked.py judge) on synthetic per-frame numbers, in this process with its
load and cadence replaced (judge_cases): it must run to its last check, all ok when everything keeps its clock, at 1x and
at 3x; the iframe marker one 1 px step off is excused at 1x (one device px) and red at 3x, so the tolerance reads the
take's dpr; the email caret going off a frame late after ArrowLeft is red on that line alone. A judgement that dies on the
way (CI round 47: a loop took the dpr's name, then TypeError: float / str at the iframe check) is red.

保證: self_clocked.sh 的突變對照組(拿掉 rAF 鎖)真的會被判紅,而且只有在 page.clock 的雙步出現時才算抓到;
      「版面體檢只讀不寫」的判定只在每一格都有一份體檢開著拍的與一份關著拍的逐檔相同、開兩次關兩次四份最多只有一格不同、
      而寫畫面的突變從第一次體檢起才與兩份關著拍的都不同時判過;體檢寫畫面(即使只寫一格)一律判紅,拍攝自己單獨一格沒重現判過;
      fixed 拍攝的判定在合成數字上一路跑到最後一條,容許誤差照 take 的解析度倍率算,游標晚一格只紅那一條
紅: 雙步那一份沒被判成抓到,或鎖住的那一份被判成抓到;只讀判定把任一種壞法判成通過,或把好的判成不通過;
    fixed 判定半途丟例外、好的判成不通過、或壞的沒紅在該紅的那一條 → FAIL、exit 1
綠: 每一份都判對 → ALL OK、exit 0

Needs numpy and Pillow.     python3 -I scripts/tests/test_self_clocked_judge.py <empty scratch dir>
"""
import contextlib
import importlib.util
import io
import json
import math
import os
import subprocess
import sys

from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
JUDGE = os.path.join(HERE, 'self_clocked', 'check_self_clocked.py')
TRACK = (100, 250, 1200, 40)  # index.html #raf-track, CSS px
FRAMES = 120


def write_take(d, positions):
    take = os.path.join(d, 'take_mutant')
    os.makedirs(take, exist_ok=True)
    for i, x in enumerate(positions):
        im = Image.new('RGB', (1440, 810), (255, 255, 255))
        dr = ImageDraw.Draw(im)
        tx, ty, tw, th = TRACK
        dr.rectangle([tx, ty, tx + tw - 1, ty + th - 1], outline=(204, 204, 204))
        dr.rectangle([tx + 1 + round(x), ty + 1, tx + 1 + round(x) + 3, ty + th - 2], fill=(0, 0, 0))
        im.save(os.path.join(take, f'f{i:05d}.jpg'), quality=92)
    meta = {'name': 'take_mutant', 'fps': 60, 'dpr': 1, 'marks': {'start': 0, 'end': FRAMES},
            'rects': {'RAF_TRACK': {'frame': 0, 'x': TRACK[0], 'y': TRACK[1], 'w': TRACK[2], 'h': TRACK[3]}}}
    json.dump(meta, open(os.path.join(take, 'meta.json'), 'w'))
    return take


RO_FRAMES, RO_CHECKS = 30, [10, 20]
RO_VIDEO = (60, 38, 32, 16)  # x, y, w, h CSS px at dpr 1: a video whose picture flips every 6 frames (index.html #video)


def ro_frame(i, dot, video, shift=False):
    im = Image.new('RGB', (96, 54), (255, 255, 255))
    dr = ImageDraw.Draw(im)
    # something moving, as on index.html; shift: this take did not repeat the frame (the bar 2 px off, as CI frame 76)
    x = (i * 3) % 90 + (2 if shift else 0)
    dr.rectangle([x, 20, x + 4, 34], fill=(0, 0, 0))
    vx, vy, vw, vh = RO_VIDEO
    # video: {frame: -1 / +1} shows that neighbour frame's picture (the seek lock one frame off); {frame: 'grey'} a picture it never has
    v = video.get(i, 0)
    g = 120 if v == 'grey' else (40 if ((i + v) // 6) % 2 == 0 else 200)
    dr.rectangle([vx, vy, vx + vw - 1, vy + vh - 1], fill=(g, g, g))
    if dot:
        dr.rectangle([0, 0, 3, 3], fill=(255, 0, 0))
    return im


def ro_take(d, dots=(), n=RO_FRAMES, checks=RO_CHECKS, off=False, video=None, rect=True, shift=()):
    take = os.path.join(d, 'take_layout_readonly')
    os.makedirs(take, exist_ok=True)
    for i in range(n):
        ro_frame(i, i in dots, video or {}, i in shift).save(os.path.join(take, f'f{i:05d}.jpg'), quality=90)
    lay = {'checks': [], 'findings': [], 'failed': [], 'off': True} if off else \
        {'checks': [{'at': f'm{f}', 'frame': f} for f in checks] + [{'at': 'end', 'frame': n}], 'findings': [], 'failed': []}
    vx, vy, vw, vh = RO_VIDEO
    rects = {'VIDEO': {'frame': 0, 'x': vx, 'y': vy, 'w': vw, 'h': vh}} if rect else {}
    json.dump({'name': 'take_layout_readonly', 'fps': 60, 'dpr': 1, 'layout': lay, 'rects': rects},
              open(os.path.join(take, 'meta.json'), 'w'))
    return take


TAKES = ('on', 'on2', 'off', 'off2', 'write')


def readonly_cases(out):
    after = range(RO_CHECKS[0], RO_FRAMES)
    good = {'on': {}, 'on2': {}, 'off': {'off': True}, 'off2': {'off': True}, 'write': {'dots': after}}

    def both_on(**kw):  # a check that writes: the same code at the same marks, so it writes in both takes with it on
        return {'on': kw, 'on2': kw}

    cases = {  # name: (overrides of the five takes, exit wanted)
        'proven': ({}, 0),
        'the check writes at one frame': (both_on(dots=[12]), 1),
        'the check writes from its first run on': (both_on(dots=after), 1),
        # a frame the capture does not repeat, the check on or off alike (CI frame 76): whichever take, green
        'on alone off at one frame': ({'on': {'shift': [16]}}, 0),
        'on2 alone off at one frame': ({'on2': {'shift': [16]}}, 0),
        'off alone off at one frame': ({'off': {'shift': [16]}}, 0),
        'off2 alone off at one frame': ({'off2': {'shift': [16]}}, 0),
        # before the first check: the writing copy is judged against both off takes, so one off take's frame is no write
        'off alone off at one frame before the first check': ({'off': {'shift': [4]}}, 0),
        'on2 and off off the same way at one frame (on = off2 there)': ({'on2': {'shift': [16]}, 'off': {'shift': [16]}}, 0),
        'the capture does not repeat itself': ({'on2': {'shift': range(3, 8)}}, 1),
        'one take off at two frames': ({'off2': {'shift': [16, 17]}}, 1),
        'two frames not repeated, in two takes': ({'on': {'shift': [16]}, 'off2': {'shift': [24]}}, 1),
        'a frame not repeated and the check writes': ({'off2': {'shift': [16]}, **both_on(dots=[24])}, 1),
        'a frame not repeated where the check writes': ({'off2': {'shift': [16]}, **both_on(dots=[16])}, 1),
        'no check ran': ({'on': {'checks': []}}, 1),
        'the off take still checked': ({'off': {'off': False}}, 1),
        'the second off take still checked': ({'off2': {'off': False}}, 1),
        'the writing copy is not caught': ({'write': {'dots': ()}}, 1),
        'the writing copy differs before any check': ({'write': {'dots': range(5, RO_FRAMES)}}, 1),
        'no frames': ({k: {'n': 0} for k in TAKES}, 1),
        'a frame missing': ({'off2': {'n': RO_FRAMES - 1}}, 1),
        # the video one frame off (CI run 47570298403): excused at any number of frames, only as exactly that, and only
        # with its box recorded (two frames in a row, so the one-frame excuse above cannot be what passes them)
        'the video one frame off in on2': ({'on2': {'video': {5: 1, 6: -1}}}, 0),
        'the video one frame off in off2': ({'off2': {'video': {11: 1, 12: -1}}}, 0),
        'the video box shows a picture of no neighbour frame': ({'on2': {'video': {3: 'grey', 4: 'grey'}}}, 1),
        'the video one frame off with no box recorded': ({k: {'rect': False} for k in TAKES}
                                                         | {'on2': {'rect': False, 'video': {5: 1, 6: -1}}}, 1),
        'the video one frame off and the check writes': ({'off': {'video': {11: 1, 12: -1}}, **both_on(dots=[14])}, 1),
    }
    bad = 0
    for name, (over, want) in cases.items():
        base = os.path.join(out, 'readonly', name.replace(' ', '-'))
        dirs = [ro_take(os.path.join(base, k), **{**good[k], **over.get(k, {})}) for k in TAKES]
        r = subprocess.run([sys.executable, '-I', JUDGE, '--readonly', *dirs], capture_output=True, text=True)
        fails = [ln.strip() for ln in r.stdout.splitlines() if ln.strip().startswith('FAIL')]
        ok = r.returncode == want
        bad += not ok
        print(f'  {"ok" if ok else "FAIL":4} read only, {name}: exit {r.returncode} (want {want})' + (f'  {fails[0][:150]}' if fails else ''))
        if r.stderr.strip():
            print('       ' + r.stderr.strip().splitlines()[-1])
    return bad


# judge(), the rules the fixed take is held to, on synthetic per-frame numbers: what load() returns for each element of
# take_self_clocked.cjs (its marks, as that take counts its frames) and the caret spans of meta live; load and cadence are
# replaced in the judge module, so no frames and no filmcheck. The tolerances there divide by the take's dpr: a loop in
# judge() once reused that name for its mark names, the iframe check divided by one (TypeError: float / str) and the whole
# judgement died there (CI round 47); were it rebound to a number instead, the verdicts would change without an error.
J_MARKS = {'start': 0, 'focus': 20, 'blinkA_end': 176, 'lastKey': 188, 'typed': 191, 'blinkB_end': 341,
           'arrowText': 341, 'arrowText_end': 381, 'arrowEmail': 396, 'arrowEmail_end': 436, 'selEmail': 436,
           'collapseEmail': 476, 'collapseEmail_end': 516, 'scroll1': 516, 'scroll2': 576,
           'wa_start': 636, 'wa_reverse': 676, 'wa_speed': 716, 'end': 756}
J_RECTS = {'FIELD': (100, 100, 400, 60), 'EMAIL': (860, 100, 400, 60), 'CSS_SPIN': (600, 100, 60, 60),
           'SMIL_SPIN': (700, 100, 60, 60), 'RAF_TRACK': (100, 250, 1200, 40), 'LIST': (100, 320, 300, 200),
           'VIDEO': (450, 320, 160, 90), 'IFRAME': (650, 320, 300, 120), 'SHADOW': (1000, 320, 300, 120),
           'WAAPI_TRACK': (100, 560, 600, 20), 'CSS_TRACK': (100, 600, 600, 20)}
TEXT, EMAIL_TEXT, CARET = 500.0, 400.0, 100.0  # dark pixels of the typed text, of the address, of the caret


def blinking(i, act):
    """The caret restarted by an action on the virtual time of frame act: on frames act .. act + 29, off the next 30."""
    return ((i - act) // 30) % 2 == 0


def judge_take(dpr, iframe_off=False, email_late=False, blank=False):
    m, n = J_MARKS, J_MARKS['end']
    ec = m['arrowEmail'] - 1 + (1 if email_late else 0)  # the ArrowLeft in the email input; late: one frame after it

    def field(i):  # click, type (last key), ArrowLeft; the field loses focus when the email input is pressed
        if i < m['focus']:
            return 0.0
        if i < m['blinkA_end']:
            return CARET * blinking(i, m['focus'] - 1)
        if i < m['lastKey']:
            return TEXT + CARET
        if i < m['arrowText']:
            return TEXT + CARET * blinking(i, m['lastKey'] - 1)
        if i < m['arrowText_end']:
            return TEXT + CARET * blinking(i, m['arrowText'] - 1)
        return TEXT

    def email(i):  # pressed, ArrowLeft, select all (no caret, highlight not drawn), ArrowRight collapses it
        if i < m['arrowText_end']:
            return EMAIL_TEXT
        if i < m['arrowEmail']:
            return EMAIL_TEXT + CARET * blinking(i, m['arrowText_end'] - 1)
        if i < m['selEmail']:
            return EMAIL_TEXT + CARET * blinking(i, ec)
        if i < m['collapseEmail']:
            return EMAIL_TEXT
        return EMAIL_TEXT + CARET * blinking(i, m['collapseEmail'] - 1)

    def track(steps):  # positions from the step into each frame
        xs, x = [], 300.0
        for i in range(n):
            x += steps(i) if i else 0.0
            xs.append(x)
        return xs

    ft = {
        'FIELD': [field(i) for i in range(n)],
        'EMAIL': [email(i) for i in range(n)],
        'VIDEO': [40.0 if ((i + 7) // 30) % 2 == 0 else 200.0 for i in range(n)],
        'RAF_TRACK': [float((10 * i) % 1196) for i in range(n)],
        'IFRAME': [float((5 * i + (1 if iframe_off and i >= 100 else 0)) % 280) for i in range(n)],  # off: one 6 px step
        'SHADOW': [float((5 * i) % 280) for i in range(n)],
        'WAAPI_TRACK': track(lambda i: 2.48 if i <= m['wa_reverse'] else -2.48 if i <= m['wa_speed'] else 4.97),
        'CSS_TRACK': track(lambda i: 0.0 if m['wa_reverse'] < i <= m['wa_speed'] else 2.48),
        'CSS_SPIN': [3.0] * (n - 1), 'SMIL_SPIN': [40.0 if blank and i in (299, 300) else 3.0 for i in range(n - 1)],
        'CSS_SPIN_INK': [900.0] * n, 'SMIL_SPIN_INK': [0.0 if blank and i == 300 else 900.0 for i in range(n)],
        'LIST': [5.0 if any(a <= i < a + 25 for a in (m['scroll1'], m['scroll2'])) else 0.0 for i in range(n - 1)],
    }
    ex, ey = J_RECTS['EMAIL'][:2]
    fx, fy = J_RECTS['FIELD'][:2]
    live = [{'k': 'caret', 'a': m['focus'], 'b': m['arrowText_end'] - 1, 'r': [fx + 14, fy + 12, 2, 36]},
            {'k': 'caret', 'a': m['arrowText_end'], 'b': m['selEmail'] - 1, 'r': [ex + 14, ey + 12, 2, 36]},
            {'k': 'caret', 'a': m['collapseEmail'], 'b': n - 1, 'r': [ex + 200, ey + 12, 2, 36]}]
    meta = {'name': 'take_self_clocked', 'fps': 60, 'dpr': dpr, 'marks': dict(m), 'live': live,
            'rects': {k: {'frame': 0, 'x': x, 'y': y, 'w': w, 'h': h} for k, (x, y, w, h) in J_RECTS.items()}}
    return meta, ft


def judge_cases():
    spec = importlib.util.spec_from_file_location('check_self_clocked', JUDGE)
    judge = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(judge)
    cases = {  # name: (dpr, the iframe marker one 6 px step among 5 px ones, the email caret a frame late, FAIL lines wanted[, one frame without the SMIL spinner])
        'everything on its clock, 1x': (1, False, False, []),
        'everything on its clock, 3x': (3, False, False, []),
        # 1 px is one device px at 1x (rounding, excused) and three at 3x (an uneven marker): read from the take's dpr
        'the iframe marker 1 px off once, 1x': (1, True, False, []),
        'the iframe marker 1 px off once, 3x': (3, True, False, ['iframe marker']),
        'the email caret goes off a frame late after ArrowLeft': (1, False, True, ['caret after ArrowLeft in the email input']),
        'one frame taken before the SMIL spinner was painted': (3, False, False, ['not in the picture at frame(s) [300]', 'per-frame change varies'], True),
    }
    bad = 0
    for name, (dpr, iframe_off, email_late, want, *blank) in cases.items():
        meta, ft = judge_take(dpr, iframe_off, email_late, *blank)
        judge.load = lambda take, meta=meta, ft=ft: (meta, ft)
        judge.cadence = lambda take: []
        judge.results.clear()
        buf, died = io.StringIO(), None
        try:
            with contextlib.redirect_stdout(buf):
                judge.judge('fixed', 'synthetic', True)
        except Exception as e:  # noqa: BLE001 — the judgement dying is the finding
            died = f'{type(e).__name__}: {e}'
        lines = [ln.strip() for ln in buf.getvalue().splitlines()]
        fails = [ln for ln in lines if ln.startswith(('FAIL', 'NOT RUN'))]
        ran_out = any('filmcheck cadence: nothing over the locked elements' in ln for ln in lines)  # its last check
        named = all(sum(w in ln for ln in fails) == 1 for w in want) and len(fails) == len(want)
        ok = died is None and ran_out and named
        bad += not ok
        print(f'  {"ok" if ok else "FAIL":4} judge, {name}: '
              + (f'died: {died}' if died else f'ran to its last check: {ran_out}, {len(fails)} FAIL (want {want or "none"})')
              + (f'  {fails[0][:150]}' if fails and not ok else ''))
    return bad


def main():
    out = sys.argv[1]
    t0 = 1000.0  # virtual ms of the first frame
    frame_ms = [t0 + i * 1000 / 60 for i in range(FRAMES)]
    cases = {
        # page.clock's rAF: the last 16 ms tick at or before each frame
        'grid': ([(math.floor(t / 16) * 16 * 0.6) % 1196 for t in frame_ms], 0),
        # capture.cjs's rAF: exactly at each frame's virtual time
        'locked': ([(t * 0.6) % 1196 for t in frame_ms], 1),
    }
    bad = 0
    for name, (xs, want) in cases.items():
        take = write_take(os.path.join(out, name), xs)
        r = subprocess.run([sys.executable, '-I', JUDGE, '--mutant', take], capture_output=True, text=True)
        line = (r.stdout.strip().splitlines() or ['(no output)'])[-1].strip()
        ok = r.returncode == want
        bad += not ok
        print(f'  {"ok" if ok else "FAIL":4} {name}: exit {r.returncode} (want {want})  {line}')
        if r.stderr.strip():
            print('       ' + r.stderr.strip().splitlines()[-1])
    bad += readonly_cases(out)
    bad += judge_cases()
    print('ALL OK' if not bad else f'{bad} FAILED')
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
