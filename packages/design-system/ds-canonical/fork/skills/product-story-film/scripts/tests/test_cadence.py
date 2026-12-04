"""Self-test for `filmcheck.py cadence`: synthetic takes (make_synthetic_takes.py --cadence) with a caret, a spinner,
typing, a sliding toast and a smoothly scrolling list.

  regular (all on virtual time) -> nothing reported, not even the typing, the toast or the scroll
  caret and spinner on a real-time-like clock at 3x capture speed -> the caret as BLINK, the spinner as MOTION
  the same at 1x PROBE speed -> the spinner as MOTION (the caret there is a known blind spot, see EXPECT)
  a spinner that stops for 4 frames -> STALL
plus, in process (no take), one cell flipping on a given rhythm: a steady flip that is not half on, half off (the edge
of a locked spinner's arc, 15 / 45 frames) and a caret on its 500 ms clock -> no BLINK; the same flips with their
stretches drifting -> BLINK (2026-12-04: the 15 / 45 flip was judged uneven against the median of both kinds).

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
    ('a caret on its 500 ms clock (30 / 30)', [30] * 12, False),
    ('the 15 / 45 flip with its stretches drifting', [15, 45, 22, 38, 15, 45, 9, 51, 18, 42, 12, 48], True),
    ('a caret on real time', [28, 34, 22, 31, 36, 25, 30, 21, 33, 27, 24, 35], True),
)


def flip_findings(intervals):
    """filmcheck's cadence() on a white analysis-size stream where one 10 px cell turns dark / light at the given intervals."""
    import importlib.util
    import numpy as np
    spec = importlib.util.spec_from_file_location('filmcheck', FC)
    fc = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(fc)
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
