"""Synthetic takes for testing the edit engine without the product: every frame is different and carries its own
number, so any change in camera, time-remap or compositing shows up as a pixel difference.

usage: python3 -I make_synthetic_takes.py <workdir>/cap/out  [take=frames ...]
default takes: story_chat2=380 story_flow=1400 (the example story's takes)

Use it as a golden test when refactoring the engine: render stills with the old and the new engine from the
same synthetic takes, then `filmcheck.py regress old_stills new_stills` must report every still identical.
"""
import json
import os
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


def main():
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
