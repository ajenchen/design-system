"""Self-test for the red side of scripts/tests/self_clocked.sh, without a browser: the judge
(self_clocked/check_self_clocked.py --mutant) on two synthetic takes of the rAF marker (a 4 px bar moving 0.6 px per ms of
its rAF timestamp, as in self_clocked/index.html):

  grid     the rAF lock missing: rAF fires on page.clock's 16 ms grid, so the bar steps 9.6 px and 19.2 px once every
           24 frames -> the judge must call the mutant caught (exit 0)
  locked   one rAF per output frame at its own timestamp (what capture.cjs records): 10 px every frame -> the judge must
           refuse to call it caught (exit 1); otherwise "caught" would be a judgement that is never anything else

and the read-only judgement of the layout check (check_self_clocked.py --readonly, BL-216 (7c)) on four synthetic takes
(on, on2, off, write) per case: the proof passes only when on = on2 = off file for file, the check ran inside the take,
the off take ran none, and the writing copy differs from the first check on and never before; each way it can be wrong
(the check writes, the capture does not repeat itself, no check ran, the off take still checked, the writing copy not
caught or differing before any check, no frames, a frame missing) must be red. The one excuse, the video one frame off
(its seek lock is +/- 1 frame), passes only as exactly that: inside the recorded video box, showing a neighbour frame;
a picture of no neighbour frame, no box recorded, or a write elsewhere in the same take stay red.

保證: self_clocked.sh 的突變對照組(拿掉 rAF 鎖)真的會被判紅,而且只有在 page.clock 的雙步出現時才算抓到;
      「版面體檢只讀不寫」的判定只在開 = 開 = 關逐檔相同、而寫畫面的突變從第一次體檢起才不同時判過,其餘每一種壞法都判紅
紅: 雙步那一份沒被判成抓到,或鎖住的那一份被判成抓到;只讀判定把任一種壞法判成通過,或把好的判成不通過 → FAIL、exit 1
綠: 每一份都判對 → ALL OK、exit 0

Needs numpy and Pillow.     python3 -I scripts/tests/test_self_clocked_judge.py <empty scratch dir>
"""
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


def ro_frame(i, dot, video):
    im = Image.new('RGB', (96, 54), (255, 255, 255))
    dr = ImageDraw.Draw(im)
    dr.rectangle([(i * 3) % 90, 20, (i * 3) % 90 + 4, 34], fill=(0, 0, 0))  # something moving, as on index.html
    vx, vy, vw, vh = RO_VIDEO
    # video: {frame: -1 / +1} shows that neighbour frame's picture (the seek lock one frame off); {frame: 'grey'} a picture it never has
    v = video.get(i, 0)
    g = 120 if v == 'grey' else (40 if ((i + v) // 6) % 2 == 0 else 200)
    dr.rectangle([vx, vy, vx + vw - 1, vy + vh - 1], fill=(g, g, g))
    if dot:
        dr.rectangle([0, 0, 3, 3], fill=(255, 0, 0))
    return im


def ro_take(d, dots=(), n=RO_FRAMES, checks=RO_CHECKS, off=False, video=None, rect=True):
    take = os.path.join(d, 'take_layout_readonly')
    os.makedirs(take, exist_ok=True)
    for i in range(n):
        ro_frame(i, i in dots, video or {}).save(os.path.join(take, f'f{i:05d}.jpg'), quality=90)
    lay = {'checks': [], 'findings': [], 'failed': [], 'off': True} if off else \
        {'checks': [{'at': f'm{f}', 'frame': f} for f in checks] + [{'at': 'end', 'frame': n}], 'findings': [], 'failed': []}
    vx, vy, vw, vh = RO_VIDEO
    rects = {'VIDEO': {'frame': 0, 'x': vx, 'y': vy, 'w': vw, 'h': vh}} if rect else {}
    json.dump({'name': 'take_layout_readonly', 'fps': 60, 'dpr': 1, 'layout': lay, 'rects': rects},
              open(os.path.join(take, 'meta.json'), 'w'))
    return take


def readonly_cases(out):
    after = range(RO_CHECKS[0], RO_FRAMES)
    good = {'on': {}, 'on2': {}, 'off': {'off': True}, 'write': {'dots': after}}
    cases = {  # name: (overrides of the four takes, exit wanted)
        'proven': ({}, 0),
        'the check writes': ({'off': {'dots': [12]}}, 1),
        'the capture does not repeat itself': ({'on2': {'dots': [3]}}, 1),
        'no check ran': ({'on': {'checks': []}}, 1),
        'the off take still checked': ({'off': {'off': False}}, 1),
        'the writing copy is not caught': ({'write': {'dots': ()}}, 1),
        'the writing copy differs before any check': ({'write': {'dots': range(5, RO_FRAMES)}}, 1),
        'no frames': ({'on': {'n': 0}, 'on2': {'n': 0}, 'off': {'n': 0}, 'write': {'n': 0}}, 1),
        'a frame missing': ({'off': {'n': RO_FRAMES - 1}}, 1),
        # the video one frame off (CI run 47570298403, frame 76): excused only as exactly that, and only with its box recorded
        'the video one frame off in on2': ({'on2': {'video': {6: -1}}}, 0),
        'the video one frame off in off': ({'off': {'video': {12: -1}}}, 0),
        'the video box shows a picture of no neighbour frame': ({'on2': {'video': {3: 'grey'}}}, 1),
        'the video one frame off with no box recorded': ({k: {'rect': False} for k in ('on', 'on2', 'off', 'write')}
                                                         | {'on2': {'rect': False, 'video': {6: -1}}}, 1),
        'the video one frame off and the check writes': ({'off': {'video': {12: -1}, 'dots': [14]}}, 1),
    }
    bad = 0
    for name, (over, want) in cases.items():
        base = os.path.join(out, 'readonly', name.replace(' ', '-'))
        dirs = [ro_take(os.path.join(base, k), **{**good[k], **over.get(k, {})}) for k in ('on', 'on2', 'off', 'write')]
        r = subprocess.run([sys.executable, '-I', JUDGE, '--readonly', *dirs], capture_output=True, text=True)
        fails = [ln.strip() for ln in r.stdout.splitlines() if ln.strip().startswith('FAIL')]
        ok = r.returncode == want
        bad += not ok
        print(f'  {"ok" if ok else "FAIL":4} read only, {name}: exit {r.returncode} (want {want})' + (f'  {fails[0][:150]}' if fails else ''))
        if r.stderr.strip():
            print('       ' + r.stderr.strip().splitlines()[-1])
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
    print('ALL OK' if not bad else f'{bad} FAILED')
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
