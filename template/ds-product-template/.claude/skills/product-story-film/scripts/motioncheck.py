"""Measure vertical motion frame by frame in a time window, to find stop-and-go ("卡頓") and too-fast moves.

A smooth move is one bell-shaped velocity curve. Two moves in the same direction with a stop between them
read as a stutter; peaks above ~25 px/frame at 1080p read as a jump.

Use it on camera-driven windows (a take): when many separate elements animate (notification floods, piles, springs),
the whole-frame estimate is noisy and its STOP-AND-GO flags are not camera stops.

usage: python3 motioncheck.py film.mp4 start_seconds duration_seconds [x0 x1]   (x range in 1920-px screen units)
"""
import subprocess
import sys

import numpy as np

W, H = 960, 540


def main():
    path, ss, dur = sys.argv[1], sys.argv[2], sys.argv[3]
    x0, x1 = (int(sys.argv[4]) // 2, int(sys.argv[5]) // 2) if len(sys.argv) > 5 else (0, W)
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-ss', ss, '-t', dur, '-i', path, '-vf', f'scale={W}:{H},format=gray', '-f', 'rawvideo', '-'],
                         capture_output=True, check=True).stdout
    fr = np.frombuffer(raw, np.uint8).reshape(-1, H, W).astype(np.float32)
    v = []
    for i in range(1, len(fr)):
        a, b = fr[i - 1][:, x0:x1].mean(1), fr[i][:, x0:x1].mean(1)
        v.append(min(range(-40, 41), key=lambda s: np.abs(np.roll(a, -s)[45:-45] - b[45:-45]).mean()) * 2)
    v = np.array(v)
    moving = np.abs(v) > 0
    runs, start = [], None
    for i, m in enumerate(moving):
        if m and start is None:
            start = i
        if not m and start is not None:
            runs.append((start, i - 1)); start = None
    if start is not None:
        runs.append((start, len(v) - 1))
    t0 = float(ss)
    print(f'peak {np.abs(v).max()} px/frame (1080p)')
    for a, z in runs:
        print(f'  move {t0 + a / 60:6.2f}–{t0 + z / 60:6.2f}s  peak {np.abs(v[a:z + 1]).max()} px/frame')
    for (a0, z0), (a1, z1) in zip(runs, runs[1:]):
        gap = a1 - z0 - 1
        if gap <= 12 and np.sign(v[z0]) == np.sign(v[a1]):
            print(f'  STOP-AND-GO at {t0 + z0 / 60:.2f}s: {gap} still frame(s) between two moves in the same direction')


if __name__ == '__main__':
    main()
