"""Self-test for the red side of scripts/tests/self_clocked.sh, without a browser: the judge
(self_clocked/check_self_clocked.py --mutant) on two synthetic takes of the rAF marker (a 4 px bar moving 0.6 px per ms of
its rAF timestamp, as in self_clocked/index.html):

  grid     the rAF lock missing: rAF fires on page.clock's 16 ms grid, so the bar steps 9.6 px and 19.2 px once every
           24 frames -> the judge must call the mutant caught (exit 0)
  locked   one rAF per output frame at its own timestamp (what capture.cjs records): 10 px every frame -> the judge must
           refuse to call it caught (exit 1); otherwise "caught" would be a judgement that is never anything else

保證: self_clocked.sh 的突變對照組(拿掉 rAF 鎖)真的會被判紅,而且只有在 page.clock 的雙步出現時才算抓到
紅: 雙步那一份沒被判成抓到,或鎖住的那一份被判成抓到 → FAIL、exit 1
綠: 兩份都判對 → ALL OK、exit 0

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
    print('ALL OK' if not bad else f'{bad} FAILED')
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
