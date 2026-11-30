"""Score + sound design for the 29 s fast-cut film (120 BPM, 58 beats, cuts on beats).

Sections (beats): 0–8 build (collage) · 8 drop (hexagon reveal) · 8–16 Talk · 16–18 word stop · 18–30 AI ·
30–36 Task · 36–38 word stop · 38–44 Time · 44–46 word stop · 46–48 montage roll · 48–52 collage swell · 52 logo.

usage: python3 audio_cut2.py cut2_cues.json out.wav
"""
import json
import os
import sys
import wave

sys.dont_write_bytecode = True  # importing a sibling must not leave __pycache__ in the skill folder (it is a mirrored, hash-checked tree)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np  # noqa: E402
from audio import (SR, Bus, bell, blip, cat, fft_filter, hat, hz, kick, noise_whoosh, pluck, reverb,  # noqa: E402
                   rng, saw_pad, snap, sub_boom, sweep_noise, tt)

BEAT = 0.5
DUR = 29.0
CHORDS = [
    (['D3', 'F#3', 'A3', 'E4'], 'D2', ['D5', 'A5', 'F#5', 'A5', 'D6', 'A5', 'F#5', 'E5']),
    (['C#3', 'E3', 'A3', 'B3'], 'A1', ['C#5', 'A5', 'E5', 'A5', 'C#6', 'A5', 'E5', 'B4']),
    (['D3', 'F#3', 'B3', 'C#4'], 'B1', ['B4', 'F#5', 'D5', 'F#5', 'B5', 'F#5', 'D5', 'C#5']),
    (['D3', 'G3', 'B3', 'A3'], 'G1', ['G4', 'D5', 'B4', 'D5', 'G5', 'D5', 'B4', 'A4']),
]
GROOVE = [(8, 16), (18, 36), (38, 44)]  # beat ranges with full drums
STOPS = [16, 36, 44]                     # word cards


def b2t(b):
    return b * BEAT


def in_groove(b):
    return any(a <= b < z for a, z in GROOVE)


def build_music():
    m = Bus(DUR)
    # ── 0–8 build: drone + muffled pulse + riser
    m.add(saw_pad(hz('D2'), 4.4, bright=2.5, a=1.5, r=0.5), 0.0, 0.18)
    m.add(saw_pad(hz('A2'), 4.4, bright=2.5, a=2.0, r=0.5), 0.0, 0.14)
    m.add(saw_pad(hz('D4'), 4.4, bright=2.0, a=3.0, r=0.5), 0.0, 0.05, 0.2)
    for b in range(8):
        lv = 0.10 + 0.22 * b / 7
        m.add(fft_filter(kick(), hi=300 + 900 * b / 7), b2t(b), lv)
        for q in (0.5,):
            m.add(hat(0.04), b2t(b + q), 0.03 + 0.05 * b / 7, 0.2)
    for b in np.arange(6, 8, 0.25):
        m.add(hat(0.03), b2t(b), 0.05, -0.2)
    m.add(sweep_noise(1.0, 500, 9000), b2t(6), 0.30)

    # ── harmonic bed + bass + arps for every beat from 8 to 48 (pads sustain through stops)
    for bar_start in range(8, 48, 4):
        ci = ((bar_start - 8) // 4) % 4
        pad, root, arp = CHORDS[ci]
        t0 = b2t(bar_start)
        for j, n in enumerate(pad):
            m.add(saw_pad(hz(n), 2.4, bright=4.5, a=0.05, r=0.4), t0, 0.085, -0.45 + j * 0.3)
        for k in range(8):
            b = bar_start + k * 0.5
            tk = b2t(b)
            if not in_groove(b) and not (46 <= b < 48):
                continue
            m.add(pluck(hz(root) * 2, 0.35, bright=0.9), tk, 0.17 if k % 2 == 0 else 0.12)
            if k % 4 == 0:
                m.add(pluck(hz(root), 0.8, bright=0.4), tk, 0.10)
            up = 2 if (bar_start >= 18 and k % 2) else 1
            m.add(pluck(hz(arp[k]) * up, 0.6, bright=1.3), tk, 0.10, -0.35 if k % 2 else 0.35)

    # ── drums in the groove sections
    for b in range(8, 48):
        if not in_groove(b):
            continue
        tb = b2t(b)
        m.add(kick(), tb, 0.40)
        m.add(hat(), tb + BEAT / 2, 0.10, 0.25)
        if b % 2 == 1:
            m.add(snap(), tb, 0.20, -0.1)
        for q in (0.25, 0.75):
            m.add(hat(0.05), tb + q * BEAT, 0.035 + (0.02 if b >= 38 else 0), -0.3)
    # snare build into the last word (beats 42–44)
    for i, b in enumerate(np.arange(42, 44, 0.25)):
        m.add(snap(0.2), b2t(b), 0.08 + 0.02 * i)

    # ── word cards: stop-time accent (thump + stab + reverse swell into it)
    for b in STOPS:
        t = b2t(b)
        m.add(cat(blip(120, 48, 0.45, 0.16), noise_whoosh(0.4, 150, 2500, shape='fall') * 0.2), t, 0.46)
        m.add(snap(0.35), t, 0.30)
        for j, n in enumerate(['D4', 'F#4', 'A4', 'D5']):
            m.add(pluck(hz(n), 1.1, bright=1.6), t, 0.10, -0.3 + j * 0.2)
        m.add(noise_whoosh(0.45, 800, 7000, shape='rise'), t - 0.45, 0.18)

    # ── 46–48 montage: 16th snare roll + riser
    for i, b in enumerate(np.arange(46, 48, 0.25)):
        m.add(snap(0.18), b2t(b), 0.10 + 0.025 * i)
        m.add(kick(), b2t(b), 0.18 + 0.03 * i) if i % 2 == 0 else None
    m.add(sweep_noise(1.0, 600, 10000), b2t(46), 0.32)

    # ── 48–52 collage swell: drums out, suspended pad, reverse into the logo
    for n, g, p in [('D3', 0.12, -0.3), ('G3', 0.10, 0.3), ('A3', 0.10, 0.0), ('E4', 0.06, 0.2)]:
        m.add(saw_pad(hz(n), 2.2, bright=3.5, a=0.6, r=0.3), b2t(48), g, p)
    m.add(noise_whoosh(1.0, 1500, 9000, shape='rise'), b2t(50), 0.26)

    # ── 52 logo: big D major add9, long tail
    t = b2t(52)
    for n, g, p in [('D2', 0.20, 0.0), ('A2', 0.15, 0.0), ('D3', 0.13, -0.4), ('F#3', 0.12, 0.4), ('A3', 0.12, -0.2), ('E4', 0.09, 0.2), ('F#4', 0.08, 0.0)]:
        m.add(saw_pad(hz(n), 3.2, bright=5.0, a=0.02, r=2.6), t, g, p)
    for i, n in enumerate(['D5', 'A5', 'F#6', 'E6']):
        m.add(bell(hz(n), 2.8, decay=0.5), t + i * 0.06, 0.07, -0.3 + i * 0.2)
    m.add(sub_boom(2.8, 70, 36), t, 0.42)
    m.add(kick(), t, 0.42)
    return m.x


PENTA = ['A5', 'B5', 'D6', 'E6', 'F#6', 'A6', 'B6', 'D7']


def click_snd():
    n = fft_filter(rng.standard_normal(int(0.03 * SR)), lo=1200, hi=7000) * np.exp(-tt(0.03) / 0.004)
    return n * 0.8 + blip(1800, 1200, 0.03, 0.008)


def build_sfx(cues):
    s = Bus(DUR)
    for c in cues:
        t, k, v = c['t'], c['k'], c.get('v') or 0
        if k == 'notif':
            s.add(bell(hz(PENTA[v % len(PENTA)]), 0.9, 2.2), t, 0.10, float(rng.uniform(-0.7, 0.7)))
            s.add(noise_whoosh(0.22, 1500, 7000, peak=0.4), t - 0.04, 0.06)
        elif k == 'rush':
            s.add(sweep_noise(0.24, 1200, 9000), t, 0.30)
        elif k == 'hex':
            s.add(sub_boom(1.6, 64, 36), t, 0.40)
            s.add(noise_whoosh(1.0, 2000, 12000, shape='fall'), t, 0.18)
            for i, n in enumerate(['D6', 'F#6', 'A6']):
                s.add(bell(hz(n), 1.6, 0.8), t + i * 0.03, 0.05, -0.4 + i * 0.4)
        elif k == 'bannerIn':
            s.add(bell(hz('A5'), 1.4, 1.2) * 0.6 + bell(hz('D6'), 1.4, 1.2) * 0.5, t + 0.04, 0.24, 0.3)
        elif k == 'click':
            s.add(click_snd(), t, 0.24)
        elif k == 'key':
            n = fft_filter(rng.standard_normal(int(0.02 * SR)), lo=2500, hi=9000) * np.exp(-tt(0.02) / 0.003)
            s.add(n + blip(3000, 2600, 0.02, 0.004) * 0.2, t, 0.08 + 0.03 * rng.random(), 0.2)
        elif k in ('send', 'ask'):
            s.add(noise_whoosh(0.3, 1200, 6000, peak=0.3), t - 0.05, 0.18, 0.3)
            s.add(blip(600, 1100, 0.12, 0.04), t + 0.02, 0.12)
        elif k in ('thread', 'openAgent', 'open', 'clickNew', 'clickTask', 'scroll'):
            s.add(noise_whoosh(0.35, 600, 5000, peak=0.35), t + 0.03, 0.12, 0.2)
        elif k == 'answered':
            s.add(bell(hz('A5'), 1.0, 1.6), t, 0.08)
            s.add(bell(hz('D6'), 1.0, 1.6), t + 0.07, 0.07)
        elif k == 'created':
            s.add(bell(hz('D6'), 1.2, 1.4), t, 0.10, -0.1)
            s.add(bell(hz('A6'), 1.2, 1.4), t + 0.09, 0.09, 0.1)
        elif k == 'glow':
            for i, n in enumerate(['D6', 'F#6', 'A6', 'D7']):
                s.add(bell(hz(n), 0.9, 2.2), t + i * 0.05, 0.06, -0.4 + i * 0.27)
        elif k == 'dragStart':
            s.add(blip(420, 760, 0.1, 0.035), t, 0.16)
        elif k == 'drop':
            s.add(cat(blip(170, 85, 0.2, 0.05), blip(2000, 1500, 0.03, 0.006) * 0.3), t, 0.32)
            s.add(bell(hz('D6'), 1.0, 1.6), t + 0.05, 0.08)
            s.add(bell(hz('A6'), 1.0, 1.6), t + 0.14, 0.07)
        elif k == 'flash':
            s.add(cat(blip(2600, 1900, 0.04, 0.01), noise_whoosh(0.08, 3000, 9000, shape='fall') * 0.5), t, 0.10 + 0.01 * v)
        elif k == 'suck':
            s.add(sweep_noise(0.75, 800, 7000), t, 0.30)
        elif k == 'hexfill':
            for i, n in enumerate(['A6', 'D7', 'F#7']):
                s.add(bell(hz(n), 1.6, 1.0), t + i * 0.08, 0.035, -0.4 + i * 0.4)
    return s.x


def main():
    cues = json.load(open(sys.argv[1]))
    out = sys.argv[2]
    music = build_music()
    sfx = build_sfx(cues)
    env = np.abs(sfx).max(0)
    k = int(0.06 * SR)
    env = np.convolve(env, np.ones(k) / k, mode='same')
    env = env / (env.max() + 1e-9)
    music *= 1 - 0.28 * np.clip(env * 3, 0, 1)
    mix = music + sfx * 1.15
    mix = mix + reverb(music * 0.2 + sfx * 0.28, seconds=2.2)
    n = int(DUR * SR)
    mix = mix[:, :n]
    tail = int(1.0 * SR)
    mix[:, -tail:] *= np.linspace(1, 0, tail) ** 1.5
    mix[0] = fft_filter(mix[0], lo=32)
    mix[1] = fft_filter(mix[1], lo=32)
    mix /= np.max(np.abs(mix)) + 1e-9
    mix = np.tanh(mix * 1.15) / np.tanh(1.15)
    mix *= 10 ** (-1 / 20)
    pcm = (mix.T * 32767).astype(np.int16)
    with wave.open(out, 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    print('wrote', out, pcm.shape)


if __name__ == '__main__':
    main()
