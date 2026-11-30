"""Self-test for `filmcheck.py jumps`: a small local change must take 9-12 frames, a change over most of the frame
12-21 (the pbf-v11 rule), judged on the two source frames inside the crop that is on screen.

    python3 -I scripts/tests/test_jumps.py <empty scratch dir>
"""
import json
import os
import subprocess
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
FC = os.path.join(HERE, '..', 'filmcheck.py')


def main():
    d = sys.argv[1]
    tk = os.path.join(d, 'tk')
    os.makedirs(tk, exist_ok=True)
    rng = np.random.default_rng(1)
    base = np.full((540, 960), 246, np.uint8)                       # 2x capture of a 480 x 270 CSS px view
    for _ in range(300):
        x, y = rng.integers(0, 900), rng.integers(0, 530)
        base[y:y + 8, x:x + rng.integers(30, 120)] = 60
    local = base.copy()
    local[400:440, 300:700] = 40                                     # a bubble appears: ~3 % of the frame
    large = 255 - base                                               # the whole panel changes
    strip = base.copy()
    strip[0:540, 880:892] = 120                                      # an overlay scrollbar hides: 1 % wide, full height
    wide = base.copy()
    wide[150:520, 0:960] = np.where(rng.random((370, 960)) < 0.10, 30, base[150:520, 0:960])  # 100 % wide, 68 % tall, ~7 %
    for i, im in enumerate((base, local, large, strip, wide)):
        Image.fromarray(im).save(os.path.join(tk, f'f{i:05d}.jpg'), quality=92)
    json.dump({'view': {'width': 480, 'height': 270}}, open(os.path.join(tk, 'meta.json'), 'w'))
    crop = [0, 0, 480, 270]
    cases = [('local, 10 frames', 1, 10, 'PASS'), ('local, 18 frames (drags)', 1, 18, 'FAIL'),
             ('large, 10 frames (reads as a cut)', 2, 10, 'FAIL'), ('large, 16 frames', 2, 16, 'PASS'),
             # the two real cases from the approved film (pbf-v11 real-frame run)
             ('thin full-height strip (scrollbar) is local: 10 frames', 3, 10, 'PASS'),
             ('100 % wide, 68 % tall, ~7 % changed is local: 10 frames', 4, 10, 'PASS')]
    jumps = [{'shot': f'C{n}', 'take': 'tk', 't': 0, 'from': 0, 'to': to, 'fade': fade, 'crop': crop} for n, (_, to, fade, _) in enumerate(cases)]
    json.dump(jumps, open(os.path.join(d, 'jumps.json'), 'w'))
    r = subprocess.run([sys.executable, '-I', FC, 'jumps', os.path.join(d, 'jumps.json'), d], capture_output=True, text=True)
    ok = r.returncode == 1
    for n, (why, _, _, want) in enumerate(cases):
        line = next((ln for ln in r.stdout.splitlines() if ln.startswith(f'C{n} ')), '')
        good = line.rstrip().endswith(want)
        ok &= good
        print(('  ok   ' if good else '  FAIL ') + f'{why}: {want}')
    print(r.stdout if not ok else '', 'ALL OK' if ok else 'SOME CHECKS FAILED', sep='')
    sys.exit(0 if ok else 1)


if __name__ == '__main__':
    main()
