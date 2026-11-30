"""Self-test for motioncheck.py: a move that stops for 3 frames and goes on in the same direction must be flagged
STOP-AND-GO; the same distance as one smooth move must not.

    python3 -I scripts/tests/test_motioncheck.py <empty scratch dir>
"""
import os
import subprocess
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
MC = os.path.join(HERE, '..', 'motioncheck.py')
W, H = 960, 540


def ss(u):
    u = min(max(u, 0.0), 1.0)
    return u * u * (3 - 2 * u)


def film(path, plan):
    rng = np.random.default_rng(3)
    big = np.full((2400, W), 246, np.uint8)
    for _ in range(900):
        x, y = rng.integers(0, W - 160), rng.integers(0, 2380)
        big[y:y + 10, x:x + rng.integers(40, 160)] = rng.integers(20, 90)
    p = subprocess.Popen(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'gray', '-s', f'{W}x{H}', '-r', '60', '-i', '-',
                          '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p', path], stdin=subprocess.PIPE)
    for i in range(90):
        t, y = i / 60, 0.0
        for a, b, y0, y1 in plan:
            if t >= a:
                y = y0 + (y1 - y0) * ss((t - a) / (b - a))
        p.stdin.write(big[int(y):int(y) + H].tobytes())
    p.stdin.close()
    p.wait()


def main():
    d = sys.argv[1]
    os.makedirs(d, exist_ok=True)
    stutter, smooth = os.path.join(d, 'stutter.mp4'), os.path.join(d, 'smooth.mp4')
    film(stutter, [(0, 0.5, 0, 300), (0.55, 1.1, 300, 700)])   # scroll ends, 3 frames still, camera goes on
    film(smooth, [(0, 1.1, 0, 700)])                            # the same travel on one curve
    a = subprocess.run([sys.executable, '-I', MC, stutter, '0', '1.5'], capture_output=True, text=True).stdout
    b = subprocess.run([sys.executable, '-I', MC, smooth, '0', '1.5'], capture_output=True, text=True).stdout
    ok = 'STOP-AND-GO' in a and 'STOP-AND-GO' not in b
    print(a, b, 'ALL OK' if ok else 'FAILED', sep='\n')
    sys.exit(0 if ok else 1)


if __name__ == '__main__':
    main()
