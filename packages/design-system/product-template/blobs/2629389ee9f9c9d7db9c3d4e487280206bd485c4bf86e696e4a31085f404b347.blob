"""Synthetic takes for testing the edit engine without the product: every frame is different and carries its own
number, so any change in camera, time-remap or compositing shows up as a pixel difference.

usage: python3 -I make_synthetic_takes.py <workdir>/cap/out  [take=frames ...]
default takes: story_chat2=380 story_flow=1400 (the example story's takes)

Use it as a golden test when refactoring the engine: render stills with the old and the new engine from the
same synthetic takes, then `filmcheck.py regress old_stills new_stills` must report every still identical.

       python3 -I make_synthetic_takes.py --cadence <dir>
writes the takes `filmcheck.py cadence` is tested on (scripts/tests/test_cadence.py): a still app screen with a
text caret, a spinner, typing, a toast sliding in and a list scrolling smoothly, in four versions:
  cad_regular         everything on virtual time (what capture.cjs records now): caret 30 frames on / 30 off,
                      spinner one turn a second, each frame exactly 1/60 s
  cad_realtime        caret and spinner driven by a clock that advances 120-450 ms per frame, as when the browser
                      runs them on real time while each 3x screenshot takes that long
  cad_realtime_fast   the same at 25-60 ms per frame (a 1x PROBE capture)
  cad_stall           everything regular, but the spinner stops for 4 frames once
meta.json carries the rects CARET, SPINNER, TYPING, TOAST and LIST (CSS px = image px here).
"""
import json
import math
import os
import random
import sys

from PIL import Image, ImageDraw

VIEW = (1440, 810)


def frame(take, i):
    im = Image.new('RGB', VIEW, (246, 247, 249))
    d = ImageDraw.Draw(im)
    seed = sum(map(ord, take))
    # a "screen": panels and text rows that scroll with the frame number
    d.rectangle([0, 0, 56, 810], fill=(232, 235, 240))
    d.rectangle([1040, 0, 1440, 810], fill=(255, 255, 255))
    for r in range(40):
        y = (r * 31 - i * 2) % 900 - 40
        w = 120 + (r * 53 + seed) % 380
        d.rectangle([90, y, 90 + w, y + 10], fill=(40 + r % 5 * 9, 50, 70))
        d.rectangle([1070, (y + 400) % 860 - 30, 1070 + w // 2, (y + 400) % 860 - 20], fill=(70, 80, 100))
    # the frame number, large, in two places; and a progress bar
    for x, y, s in ((300, 300, 8), (1100, 600, 4)):
        d.text((x, y), f'{take} {i:05d}', fill=(20, 30, 60), font_size=12 * s)
    d.rectangle([0, 800, int(VIEW[0] * (i % 600) / 600), 810], fill=(37, 99, 235))
    return im


CAD_FRAMES = 300
CAD_RECTS = {'CARET': (296, 186, 12, 28), 'SPINNER': (676, 376, 48, 48), 'TYPING': (290, 290, 340, 34),
             'TOAST': (420, 640, 300, 60), 'LIST': (1010, 90, 380, 620)}


def cadence_clock(variant):
    """Seconds shown by the self-animating parts (caret, spinner) on each of CAD_FRAMES frames."""
    if variant in ('cad_regular', 'cad_stall'):
        t = [i / 60 for i in range(CAD_FRAMES)]
        if variant == 'cad_stall':
            t = [t[i] if i < 150 else t[max(150, i - 4)] for i in range(CAD_FRAMES)]  # frames 150-154 show one moment
        return t
    lo, hi = (0.12, 0.45) if variant == 'cad_realtime' else (0.025, 0.06)
    rng = random.Random(11)
    t, acc = [], 0.0
    for _ in range(CAD_FRAMES):
        t.append(acc)
        acc += rng.uniform(lo, hi)
    return t


def spinner_patch(angle):
    """A 48 px arc spinner (drawn 4x larger and reduced, so the edge is smooth like a browser's)."""
    s = 4
    im = Image.new('L', (48 * s, 48 * s), 255)
    ImageDraw.Draw(im).arc([6 * s, 6 * s, 42 * s, 42 * s], angle, angle + 270, fill=40, width=5 * s)
    return im.resize((48, 48), Image.LANCZOS)


def cadence_frame(i, clock):
    im = Image.new('L', VIEW, 248)
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, 56, 810], fill=232)                                  # rail
    for r in range(14):                                                     # still content
        d.rectangle([90, 400 + r * 26, 90 + 120 + (r * 53) % 300, 410 + r * 26], fill=70)
    d.rectangle([286, 180, 620, 220], outline=150, fill=255)                # the focused input
    t = clock[i]
    if math.floor(t / 0.5) % 2 == 0:                                        # the caret: on 0.5 s, off 0.5 s
        d.rectangle([300, 186, 301, 211], fill=20)
    im.paste(spinner_patch((t * 360) % 360), (676, 376))                    # the spinner: one turn a second
    k = min(20, max(0, (i - 30) // 3))                                      # typing: a character every 3 frames
    d.rectangle([290, 290, 630, 324], outline=150, fill=255)
    for c in range(k):
        d.rectangle([300 + c * 15, 298, 310 + c * 15, 316], fill=40)
    if 30 <= i < 100:
        d.rectangle([300 + k * 15 + 2, 296, 303 + k * 15, 318], fill=20)   # caret solid while typing
    u = min(1.0, max(0.0, (i - 120) / 24))                                  # a toast sliding in, eased
    x = 420 - 300 * (1 - u * u * (3 - 2 * u))
    d.rectangle([x, 640, x + 300, 700], fill=60)
    d.rectangle([x + 20, 660, x + 200, 672], fill=230)
    v = min(1.0, max(0.0, (i - 200) / 45))                                  # a list scrolling smoothly
    off = 300 * v * v * (3 - 2 * v)
    d.rectangle([1010, 90, 1390, 710], fill=255)
    for r in range(40):
        y = 100 + r * 28 - off
        if 90 <= y <= 700:
            d.rectangle([1030, y, 1030 + 140 + (r * 71) % 200, y + 10], fill=50)
    return im


def make_cadence(out):
    for variant in ('cad_regular', 'cad_realtime', 'cad_realtime_fast', 'cad_stall'):
        d = os.path.join(out, variant)
        os.makedirs(d, exist_ok=True)
        clock = cadence_clock(variant)
        for i in range(CAD_FRAMES):
            cadence_frame(i, clock).save(os.path.join(d, f'f{i:05d}.jpg'), quality=90)
        rects = {k: {'frame': 0, 'x': r[0], 'y': r[1], 'w': r[2], 'h': r[3]} for k, r in CAD_RECTS.items()}
        meta = {'name': variant, 'fps': 60, 'dpr': 1, 'view': {'width': VIEW[0], 'height': VIEW[1]},
                'frames': [[0, 0, 0, 0]] * CAD_FRAMES, 'marks': {}, 'rects': rects}
        json.dump(meta, open(os.path.join(d, 'meta.json'), 'w'))
        print(variant, CAD_FRAMES, 'frames')


def main():
    if sys.argv[1] == '--cadence':
        make_cadence(sys.argv[2])
        return
    out = sys.argv[1]
    takes = dict(a.split('=') for a in sys.argv[2:]) or {'story_chat2': '380', 'story_flow': '1400'}
    for take, n in takes.items():
        n = int(n)
        d = os.path.join(out, take)
        os.makedirs(d, exist_ok=True)
        meta = {'name': take, 'fps': 60, 'dpr': 1, 'view': {'width': VIEW[0], 'height': VIEW[1]}, 'frames': [], 'marks': {}}
        for i in range(n):
            frame(take, i).save(os.path.join(d, f'f{i:05d}.jpg'), quality=82)
            meta['frames'].append([200 + (i * 7) % 1000, 150 + (i * 3) % 500, 1 if i % 90 < 4 else 0, 1 if i % 200 < 150 else 0])
        if take == 'story_chat2':
            meta['marks'] = {'bannerIn': 0, 'clickBanner': 64, 'roomOpen': 69, 'compFocus': 75, 'typeStart': 185, 'send': 309}
        elif take == 'story_flow':
            meta['marks'] = {'toTasks': 34, 'openAgent': 90, 'newConv': 140, 'ask': 183, 'answered': 440, 'pickProject': 458, 'submit': 560,
                             'created': 586, 'scroll': 610, 'revealed': 630, 'openTask': 727, 'duePick': 778, 'dueSet': 844, 'toCalendar': 1300}
        json.dump(meta, open(os.path.join(d, 'meta.json'), 'w'))
        print(take, n, 'frames')
    cd = os.path.join(out, 'cutouts')
    os.makedirs(cd, exist_ok=True)
    idx = {}
    for k, c in enumerate(['b_dm', 'b_mention', 'b_approvals', 'b_forward', 'b_all']):
        im = Image.new('RGB', (1080, 441), (255, 255, 255))
        dr = ImageDraw.Draw(im)
        dr.rectangle([30, 30, 130, 130], fill=(37 + k * 40, 99, 235 - k * 30))
        dr.text((170, 40), f'{c} notification', fill=(20, 30, 60), font_size=60)
        dr.rectangle([170, 160, 900, 190], fill=(90, 100, 120))
        im.save(os.path.join(cd, c + '.png'))
        idx[c] = {'w': 360, 'h': 147, 'radius': 8}
    json.dump(idx, open(os.path.join(cd, 'index.json'), 'w'))


if __name__ == '__main__':
    main()
