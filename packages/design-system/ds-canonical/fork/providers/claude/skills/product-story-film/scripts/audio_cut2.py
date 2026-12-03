"""Score + sound design for a fast cut locked to the beat (120 BPM, cuts on beats), and the sound effects every
score uses (build_sfx, SFX_NAMES).

The beat map is the story's (sound.json `music.beats`, written by cues.cjs from story.sound); without one it is the
29 s fast cut this was written for (58 beats):
  0–drop build (collage) · drop (hexagon reveal) · groove ranges with full drums · stops = word cards ·
  build = snare build into the last word · montage = 16th snare roll · swell = drums out · logo
  default: drop 8 · groove 8–16, 18–36, 38–44 · stops 16, 36, 44 · build 42–44 · montage 46–48 · swell 48 · logo 52

usage: python3 audio_cut2.py cut2_cues.json out.wav [--sound sound.json]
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
BEATS = {'dur': 29.0, 'drop': 8, 'groove': [(8, 16), (18, 36), (38, 44)], 'stops': [16, 36, 44], 'build': (42, 44),
         'montage': (46, 48), 'swell': 48, 'logo': 52}
DUR = BEATS['dur']
CHORDS = [
    (['D3', 'F#3', 'A3', 'E4'], 'D2', ['D5', 'A5', 'F#5', 'A5', 'D6', 'A5', 'F#5', 'E5']),
    (['C#3', 'E3', 'A3', 'B3'], 'A1', ['C#5', 'A5', 'E5', 'A5', 'C#6', 'A5', 'E5', 'B4']),
    (['D3', 'F#3', 'B3', 'C#4'], 'B1', ['B4', 'F#5', 'D5', 'F#5', 'B5', 'F#5', 'D5', 'C#5']),
    (['D3', 'G3', 'B3', 'A3'], 'G1', ['G4', 'D5', 'B4', 'D5', 'G5', 'D5', 'B4', 'A4']),
]
GROOVE = BEATS['groove']  # beat ranges with full drums
STOPS = BEATS['stops']    # word cards


def configure(beats):
    """Use a story's beat map (sound.json music.beats); keys it leaves out keep the default."""
    global DUR, GROOVE, STOPS
    BEATS.update({k: (tuple(map(tuple, v)) if k == 'groove' else v) for k, v in beats.items()})
    DUR, GROOVE, STOPS = BEATS['dur'], BEATS['groove'], BEATS['stops']


def b2t(b):
    return b * BEAT


def in_groove(b):
    return any(a <= b < z for a, z in GROOVE)


def build_music():
    drop, (mont0, mont1), (bld0, bld1) = BEATS['drop'], BEATS['montage'], BEATS['build']
    m = Bus(DUR)
    # ── 0–drop build: drone + muffled pulse + riser
    m.add(saw_pad(hz('D2'), 4.4, bright=2.5, a=1.5, r=0.5), 0.0, 0.18)
    m.add(saw_pad(hz('A2'), 4.4, bright=2.5, a=2.0, r=0.5), 0.0, 0.14)
    m.add(saw_pad(hz('D4'), 4.4, bright=2.0, a=3.0, r=0.5), 0.0, 0.05, 0.2)
    for b in range(drop):
        lv = 0.10 + 0.22 * b / (drop - 1)
        m.add(fft_filter(kick(), hi=300 + 900 * b / (drop - 1)), b2t(b), lv)
        for q in (0.5,):
            m.add(hat(0.04), b2t(b + q), 0.03 + 0.05 * b / 7, 0.2)
    for b in np.arange(drop - 2, drop, 0.25):
        m.add(hat(0.03), b2t(b), 0.05, -0.2)
    m.add(sweep_noise(1.0, 500, 9000), b2t(drop - 2), 0.30)

    # ── harmonic bed + bass + arps for every beat from the drop to the end of the montage (pads sustain through stops)
    for bar_start in range(drop, mont1, 4):
        ci = ((bar_start - drop) // 4) % 4
        pad, root, arp = CHORDS[ci]
        t0 = b2t(bar_start)
        for j, n in enumerate(pad):
            m.add(saw_pad(hz(n), 2.4, bright=4.5, a=0.05, r=0.4), t0, 0.085, -0.45 + j * 0.3)
        for k in range(8):
            b = bar_start + k * 0.5
            tk = b2t(b)
            if not in_groove(b) and not (mont0 <= b < mont1):
                continue
            m.add(pluck(hz(root) * 2, 0.35, bright=0.9), tk, 0.17 if k % 2 == 0 else 0.12)
            if k % 4 == 0:
                m.add(pluck(hz(root), 0.8, bright=0.4), tk, 0.10)
            up = 2 if (len(GROOVE) > 1 and bar_start >= GROOVE[1][0] and k % 2) else 1  # an octave up after the first stop
            m.add(pluck(hz(arp[k]) * up, 0.6, bright=1.3), tk, 0.10, -0.35 if k % 2 else 0.35)

    # ── drums in the groove sections
    for b in range(drop, mont1):
        if not in_groove(b):
            continue
        tb = b2t(b)
        m.add(kick(), tb, 0.40)
        m.add(hat(), tb + BEAT / 2, 0.10, 0.25)
        if b % 2 == 1:
            m.add(snap(), tb, 0.20, -0.1)
        for q in (0.25, 0.75):
            m.add(hat(0.05), tb + q * BEAT, 0.035 + (0.02 if b >= GROOVE[-1][0] else 0), -0.3)
    # snare build into the last word
    for i, b in enumerate(np.arange(bld0, bld1, 0.25)):
        m.add(snap(0.2), b2t(b), 0.08 + 0.02 * i)

    # ── word cards: stop-time accent (thump + stab + reverse swell into it)
    for b in STOPS:
        t = b2t(b)
        m.add(cat(blip(120, 48, 0.45, 0.16), noise_whoosh(0.4, 150, 2500, shape='fall') * 0.2), t, 0.46)
        m.add(snap(0.35), t, 0.30)
        for j, n in enumerate(['D4', 'F#4', 'A4', 'D5']):
            m.add(pluck(hz(n), 1.1, bright=1.6), t, 0.10, -0.3 + j * 0.2)
        m.add(noise_whoosh(0.45, 800, 7000, shape='rise'), t - 0.45, 0.18)

    # ── montage: 16th snare roll + riser
    for i, b in enumerate(np.arange(mont0, mont1, 0.25)):
        m.add(snap(0.18), b2t(b), 0.10 + 0.025 * i)
        m.add(kick(), b2t(b), 0.18 + 0.03 * i) if i % 2 == 0 else None
    m.add(sweep_noise(1.0, 600, 10000), b2t(mont0), 0.32)

    # ── collage swell: drums out, suspended pad, reverse into the logo
    for n, g, p in [('D3', 0.12, -0.3), ('G3', 0.10, 0.3), ('A3', 0.10, 0.0), ('E4', 0.06, 0.2)]:
        m.add(saw_pad(hz(n), 2.2, bright=3.5, a=0.6, r=0.3), b2t(BEATS['swell']), g, p)
    m.add(noise_whoosh(1.0, 1500, 9000, shape='rise'), b2t(BEATS['logo'] - 2), 0.26)

    # ── logo: big D major add9, long tail
    t = b2t(BEATS['logo'])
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


SFX_NAMES = ('notif', 'rush', 'hex', 'bannerIn', 'click', 'key', 'send', 'ask', 'thread', 'openAgent', 'open', 'clickNew',
             'clickTask', 'scroll', 'answered', 'created', 'glow', 'dragStart', 'drop', 'flash', 'suck', 'hexfill')


def build_sfx(cues, tr=lambda n: n):
    """Sound effects at the cues, by the cue's `k` (SFX_NAMES). tr transposes the pitched ones (score.py music.key)."""
    s = Bus(DUR)
    for c in cues:
        t, k, v = c['t'], c['k'], c.get('v') or 0
        if k == 'notif':
            s.add(bell(hz(tr(PENTA[v % len(PENTA)])), 0.9, 2.2), t, 0.10, float(rng.uniform(-0.7, 0.7)))
            s.add(noise_whoosh(0.22, 1500, 7000, peak=0.4), t - 0.04, 0.06)
        elif k == 'rush':
            s.add(sweep_noise(0.24, 1200, 9000), t, 0.30)
        elif k == 'hex':
            s.add(sub_boom(1.6, 64, 36), t, 0.40)
            s.add(noise_whoosh(1.0, 2000, 12000, shape='fall'), t, 0.18)
            for i, n in enumerate(['D6', 'F#6', 'A6']):
                s.add(bell(hz(tr(n)), 1.6, 0.8), t + i * 0.03, 0.05, -0.4 + i * 0.4)
        elif k == 'bannerIn':
            s.add(bell(hz(tr('A5')), 1.4, 1.2) * 0.6 + bell(hz(tr('D6')), 1.4, 1.2) * 0.5, t + 0.04, 0.24, 0.3)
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
            s.add(bell(hz(tr('A5')), 1.0, 1.6), t, 0.08)
            s.add(bell(hz(tr('D6')), 1.0, 1.6), t + 0.07, 0.07)
        elif k == 'created':
            s.add(bell(hz(tr('D6')), 1.2, 1.4), t, 0.10, -0.1)
            s.add(bell(hz(tr('A6')), 1.2, 1.4), t + 0.09, 0.09, 0.1)
        elif k == 'glow':
            for i, n in enumerate(['D6', 'F#6', 'A6', 'D7']):
                s.add(bell(hz(tr(n)), 0.9, 2.2), t + i * 0.05, 0.06, -0.4 + i * 0.27)
        elif k == 'dragStart':
            s.add(blip(420, 760, 0.1, 0.035), t, 0.16)
        elif k == 'drop':
            s.add(cat(blip(170, 85, 0.2, 0.05), blip(2000, 1500, 0.03, 0.006) * 0.3), t, 0.32)
            s.add(bell(hz(tr('D6')), 1.0, 1.6), t + 0.05, 0.08)
            s.add(bell(hz(tr('A6')), 1.0, 1.6), t + 0.14, 0.07)
        elif k == 'flash':
            s.add(cat(blip(2600, 1900, 0.04, 0.01), noise_whoosh(0.08, 3000, 9000, shape='fall') * 0.5), t, 0.10 + 0.01 * v)
        elif k == 'suck':
            s.add(sweep_noise(0.75, 800, 7000), t, 0.30)
        elif k == 'hexfill':
            for i, n in enumerate(['A6', 'D7', 'F#7']):
                s.add(bell(hz(tr(n)), 1.6, 1.0), t + i * 0.08, 0.035, -0.4 + i * 0.4)
    return s.x


def main():
    args = sys.argv[1:]
    if '--sound' in args:
        i = args.index('--sound')
        beats = json.load(open(args[i + 1])).get('music', {}).get('beats')
        if beats:
            configure(beats)
        del args[i:i + 2]
    cues = json.load(open(args[0]))
    out = args[1]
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
