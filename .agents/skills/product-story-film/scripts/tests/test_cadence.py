"""Self-test for `filmcheck.py cadence`: synthetic takes (make_synthetic_takes.py --cadence) with a caret, a spinner,
typing, a sliding toast and a smoothly scrolling list.

  regular (all on virtual time) -> nothing reported, not even the typing, the toast or the scroll
  caret and spinner on a real-time-like clock at 3x capture speed -> the caret as BLINK, the spinner as MOTION
  the same at 1x PROBE speed -> the spinner as MOTION (the caret there is a known blind spot, see EXPECT)
  a spinner that stops for 4 frames -> STALL
plus, in process (no take), one cell flipping on a given rhythm: a steady flip that is not half on, half off (the edge
of a locked spinner's arc, 15 / 45 frames) and a caret on its 500 ms clock -> no BLINK; the same flips with their
stretches drifting, and a caret off its clock with on and off alike -> BLINK (2026-12-04: the 15 / 45 flip was judged
uneven against the median of both kinds; f10a0d8c3 then judged each kind against its own median, which let off
5-8 interval carets off their clock). Then the blink rule's power, side by side with its two earlier forms, on
seeded random rhythms: a caret off its clock (30 / 30, each stretch jittered by 20 % / 30 %) must be reported exactly
as before except where the rhythm happens to repeat every two intervals, and the steady unequal flips never.

Run after any change to the cadence check:
    python3 -I scripts/tests/test_cadence.py <empty scratch dir>
Needs numpy and Pillow. With ffmpeg the same takes are also encoded to H.264 and checked as films; without it that
part is reported as NOT RUN and the exit code is 3 (2 = a check failed... see the last line).
"""
import json
import os
import shutil
import subprocess
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
FC = os.path.join(HERE, '..', 'filmcheck.py')
GEN = os.path.join(HERE, 'make_synthetic_takes.py')

EXPECT = {
    'cad_regular': [],
    'cad_realtime': [('blink', 'CARET'), ('motion', 'SPINNER')],
    # Known blind spot, kept visible here: at 1x PROBE speed a real-time caret flips every 10-13 frames, too fast but
    # too even (< 15 % apart) for the blink rule. capture.cjs locks the caret; the 3x case above is the real one.
    'cad_realtime_fast': [('motion', 'SPINNER')],
    'cad_stall': [('stall', 'SPINNER')],
}


# (name, intervals between flips in frames, BLINK wanted). The drifting ones drift inside each kind (on and off apart),
# the way a real-time clock captured at an uneven pace does.
FLIP_CASES = (
    ('a steady flip that is not half on, half off (15 dark / 45 light: a locked spinner arc passing a cell)', [15, 45] * 6, False),
    ('the same, the short run of the 1x fixed take (45 / 15, 4 intervals)', [45, 15, 45, 15], False),
    ('the same, the control take (14 / 42, 5 intervals)', [14, 42, 14, 42, 14], False),
    ('a caret on its 500 ms clock (30 / 30)', [30] * 12, False),
    ('the 15 / 45 flip with its stretches drifting', [15, 45, 22, 38, 15, 45, 9, 51, 18, 42, 12, 48], True),
    ('a caret on real time', [28, 34, 22, 31, 36, 25, 30, 21, 33, 27, 24, 35], True),
    # on and off alike, 5-8 intervals: f10a0d8c3 let these off (each kind against its own median of 2-4 values)
    ('a caret off its clock, 8 intervals', [34, 28, 36, 30, 34, 22, 32, 20], True),
    ('a caret off its clock, 5 intervals', [19, 29, 22, 32, 31], True),
    ('the control take: the iframe spinner on real time, 23 / 7 drifting to 22 / 8', [29] + [23, 7] * 4 + [22, 8] * 5 + [22], True),
)

# The blink rule's power, as share of seeded random rhythms reported. 'before' (until 2026-12-04, 14c2ca290: every
# interval against one median) and 'f10a0d8c3' (each kind, every other interval, against its own median) are copies
# of those two forms, kept here only for the numbers side by side; 'now' is filmcheck.blink_why itself.
POWER_SEED, POWER_N = 20261204, 20000
POWER_SD, POWER_LEN = (0.2, 0.3), (3, 4, 5, 6, 8, 12, 20)
POWER_STEADY = ((15, 45), (45, 15), (14, 42), (22, 8))


def blink_before(X, fc):
    med = np.median(X, 1)
    tol = np.maximum(fc.BLINK_TOL, fc.BLINK_TOL_REL * med)
    dev = (np.abs(X - med[:, None]) > tol[:, None]).sum(1)
    return (med < fc.BLINK_FAST) | ((dev >= fc.BLINK_DEV) & (dev >= fc.BLINK_DEV_REL * X.shape[1]))


def blink_f10a0d8c3(X, fc):
    med, dev = np.median(X, 1), 0
    for K in (X[:, 0::2], X[:, 1::2]):
        m = np.median(K, 1)
        t = np.maximum(fc.BLINK_TOL, fc.BLINK_TOL_REL * m)
        dev = dev + (np.abs(K - m[:, None]) > t[:, None]).sum(1)
    return (med < fc.BLINK_FAST) | ((dev >= fc.BLINK_DEV) & (dev >= fc.BLINK_DEV_REL * X.shape[1]))


def repeats_every_two(X, fc):
    """Each interval within frame rounding (BLINK_TOL) of the one two before it: a steady flip, half on or not."""
    return (np.abs(X[:, 2:] - X[:, :-2]) <= fc.BLINK_TOL).all(1)


def load_filmcheck():
    import importlib.util
    spec = importlib.util.spec_from_file_location('filmcheck', FC)
    fc = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(fc)
    return fc


def flip_findings(intervals):
    """filmcheck's cadence() on a white analysis-size stream where one 10 px cell turns dark / light at the given intervals."""
    fc = load_filmcheck()
    flips = set(np.cumsum([10] + list(intervals)).tolist())

    def frames():
        dark = False
        for i in range(10 + sum(intervals) + 20):
            dark = dark != (i in flips)
            f = np.full((fc.AH, fc.AW), 255, np.float32)
            if dark:
                f[200:210, 400:410] = 20
            yield f
    return fc.cadence(frames())


def overlaps(box, r, k=1.0):
    x, y, w, h = box
    rx, ry, rw, rh = r['x'] * k, r['y'] * k, r['w'] * k, r['h'] * k
    return min(x + w, rx + rw) - max(x, rx) > 0 and min(y + h, ry + rh) - max(y, ry) > 0


def run_cadence(src, out_json):
    r = subprocess.run([sys.executable, '-I', FC, 'cadence', src, '--json', out_json], capture_output=True, text=True)
    rep = json.load(open(out_json)) if os.path.exists(out_json) else {'findings': []}
    return r.returncode, r.stdout + r.stderr, rep


def main():
    d = sys.argv[1]
    os.makedirs(d, exist_ok=True)
    subprocess.run([sys.executable, '-I', GEN, '--cadence', d], check=True, capture_output=True)
    ok = True

    def check(cond, msg, out=''):
        nonlocal ok
        print(('  ok   ' if cond else '  FAIL ') + msg)
        if not cond:
            ok = False
            print(out)

    def judge(name, rc, out, rep, k=1.0):
        rects = json.load(open(os.path.join(d, name, 'meta.json')))['rects']
        want = EXPECT[name]
        check(rc == (1 if want else 0), f'{name}: exit code {1 if want else 0}', out)
        for kind, rect in want:
            check(any(f['kind'] == kind and overlaps(f['box'], rects[rect], k) for f in rep['findings']),
                  f'{name}: {kind.upper()} reported over {rect}', out)
        stray = [f for f in rep['findings'] if not any(f['kind'] == kind and overlaps(f['box'], rects[rect], k) for kind, rect in want)]
        check(not stray, f'{name}: nothing else reported (typing, toast and scroll stay quiet)', out)

    print('cadence on take folders')
    for name in EXPECT:
        rc, out, rep = run_cadence(os.path.join(d, name), os.path.join(d, name + '.json'))
        judge(name, rc, out, rep)

    print('blink rhythm, one cell, in process')
    for name, intervals, want in FLIP_CASES:
        got = [f for f in flip_findings(intervals) if f['kind'] == 'blink']
        check(bool(got) == want, f'{name}: {"BLINK" if want else "no BLINK"}', str([(f["why"], f.get("intervals")) for f in got]))

    fc = load_filmcheck()
    rng = np.random.default_rng(POWER_SEED)
    now = lambda X: np.array([fc.blink_why(row) is not None for row in X])
    print(f'blink rule power: a caret off its clock (30 / 30, each stretch jittered), share reported'
          f' before / f10a0d8c3 / now (seed {POWER_SEED}, {POWER_N} rhythms a cell)')
    added = lost_uneven = f10_lost_uneven = 0
    for sd in POWER_SD:
        row, steady_let_off = [], []
        for n in POWER_LEN:
            X = np.maximum(1, np.round(30 * (1 + sd * rng.standard_normal((POWER_N, n)))))
            b, f, c, r = blink_before(X, fc), blink_f10a0d8c3(X, fc), now(X), repeats_every_two(X, fc)
            added += int((c & ~b).sum())
            lost_uneven += int((b & ~c & ~r).sum())
            f10_lost_uneven += int((b & ~f & ~r).sum())
            steady_let_off.append(f'{int((b & ~c).sum())}')
            row.append(f'n={n} {b.mean():.3f} / {f.mean():.3f} / {c.mean():.3f}')
        print(f'  sd {sd:.0%}: ' + '  '.join(row))
        print(f'         let off now for repeating every two intervals, of {POWER_N}: ' + ' / '.join(steady_let_off))
    check(added == 0 and lost_uneven == 0, 'now = before, except rhythms that repeat every two intervals'
          f' ({added} reported now and not before, {lost_uneven} let off that do not repeat)')
    check(f10_lost_uneven > 0, f'control: the same comparison catches f10a0d8c3 ({f10_lost_uneven} let off that do not repeat)')
    print('blink rule power: steady flips that are not half on, half off, share reported before / f10a0d8c3 / now')
    worst = 0
    for nom in POWER_STEADY:
        row = []
        for n in POWER_LEN[1:]:
            X = np.array([(list(nom) * n)[:n]], float)
            b, f, c = blink_before(X, fc), blink_f10a0d8c3(X, fc), now(X)
            worst = max(worst, int(c.sum()))
            row.append(f'n={n} {b.mean():.0f} / {f.mean():.0f} / {c.mean():.0f}')
        print(f'  {nom[0]} / {nom[1]}: ' + '  '.join(row))
    check(worst == 0, 'steady flips that are not half on, half off: none reported')

    video_ran = bool(shutil.which('ffmpeg') and shutil.which('ffprobe'))
    if video_ran:
        print('cadence on films (the same takes, H.264 at 1920 x 1080)')
        for name in EXPECT:
            mp4 = os.path.join(d, name + '.mp4')
            subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-framerate', '60', '-i', os.path.join(d, name, 'f%05d.jpg'),
                            '-vf', 'scale=1920:1080', '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', mp4], check=True)
            rc, out, rep = run_cadence(mp4, os.path.join(d, name + '.video.json'))
            judge(name, rc, out, rep, k=1920 / 1440)
    else:
        print('cadence on films: NOT RUN (no ffmpeg/ffprobe on this machine)')

    if not ok:
        print('\nSOME CHECKS FAILED')
        sys.exit(1)
    print('\nALL OK' if video_ran else '\nALL OK for take folders; films NOT RUN (exit 3)')
    sys.exit(0 if video_ran else 3)


if __name__ == '__main__':
    main()
