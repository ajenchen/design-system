"""Segment words on a text line of a 3x capture frame; prints CSS-px boxes.
usage: python3 words.py frame.jpg y_center_css x0_css x1_css [half_height_css]"""
import sys
import numpy as np
from PIL import Image
f, yc, x0, x1 = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]), float(sys.argv[4])
hh = float(sys.argv[5]) if len(sys.argv) > 5 else 8
im = np.asarray(Image.open(f).convert('L')).astype(int)
S = 3
band = im[int((yc - hh) * S):int((yc + hh) * S), int(x0 * S):int(x1 * S)]
bg = np.median(band[:, :], axis=0)
bgv = np.median(band)
ink = (np.abs(band - bgv) > 60).any(0)
xs = np.where(ink)[0]
words = []
start = prev = None
for x in xs:
    if start is None:
        start = prev = x
    elif x - prev > 9:
        words.append((start, prev)); start = x
    prev = x
if start is not None:
    words.append((start, prev))
print(' '.join(f'[{i}]{x0 + a / S:.1f}-{x0 + b / S:.1f}' for i, (a, b) in enumerate(words)))
