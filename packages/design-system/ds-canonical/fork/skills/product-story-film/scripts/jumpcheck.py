"""Single-frame jump check (the original acceptance tool, kept for its name).
Same detector and thresholds as `filmcheck.py video` uses for "snaps"; filmcheck is the full delivery gate.
usage: python3 jumpcheck.py video.mp4 [threshold_ratio]
"""
import os
import sys

sys.dont_write_bytecode = True  # importing a sibling must not leave __pycache__ in the skill folder (it is a mirrored, hash-checked tree)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import filmcheck as fc  # noqa: E402


def main():
    path = sys.argv[1]
    ratio = float(sys.argv[2]) if len(sys.argv) > 2 else 4.0
    fps = fc.rate(fc.stream(fc.probe(path), 'video')[0])
    d = fc.pair_diff(fc.decode(path))
    snaps, moves = fc.snaps(d, ratio)
    print(f'{len(d) + 1} frames, mean diff {d.mean():.2f}, max {d.max():.2f}')
    print(f'SNAPS (1-2 frame jumps): {len(snaps)}')
    for a0, a1, v, m in snaps:
        print(f'  t={a0 / fps:6.2f}s  frames {a0}-{a1}  peak diff {v:6.2f}  local median {m:5.2f}')
    print(f'fast motions (>2 frames): {len(moves)}')
    for a0, a1, v, m in moves:
        print(f'  t={a0 / fps:6.2f}-{a1 / fps:6.2f}s  peak diff {v:6.2f}')


if __name__ == '__main__':
    main()
