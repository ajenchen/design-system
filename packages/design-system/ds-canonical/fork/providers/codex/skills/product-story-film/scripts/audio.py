"""Synthesis library (instruments, filters, reverb) + the first cut's score. score.py imports the instruments from here.

Everything is generated from code (no samples, no licences). Music is 120 BPM in D major,
bar = 2 s, so every section boundary in timeline.json lands on a bar line. UI sounds are
placed from cues.json, which the film exports from the same timeline the picture uses.

usage: python3 audio.py cues.json timeline.json out.wav
"""
import json
import sys
import wave

import numpy as np

SR = 48000
rng = np.random.default_rng(20261129)


def midi(n):
    return 440.0 * 2 ** ((n - 69) / 12)


NOTE = {n: i for i, n in enumerate(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'])}


def hz(name):
    # e.g. 'F#5'
    p, o = name[:-1], int(name[-1])
    return midi(12 * (o + 1) + NOTE[p])


def tt(dur):
    return np.arange(int(dur * SR)) / SR


def fft_filter(x, lo=None, hi=None, slope=1.0):
    """zero-phase brick-ish band filter with soft edges (static)."""
    n = len(x)
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(n, 1 / SR)
    g = np.ones_like(f)
    if lo:
        g *= 1 / (1 + (lo / np.maximum(f, 1)) ** (4 * slope))
    if hi:
        g *= 1 / (1 + (f / hi) ** (4 * slope))
    return np.fft.irfft(X * g, n)


def env_ar(n, a, r_tau, sustain=None):
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4))
    if sustain is None:
        e = e * np.exp(-np.maximum(0, t - a) / r_tau)
    return e


def env_asr(n, a, r):
    t = np.arange(n) / SR
    d = n / SR
    return np.clip(np.minimum(t / max(a, 1e-4), (d - t) / max(r, 1e-4)), 0, 1)


class Bus:
    def __init__(self, dur):
        self.x = np.zeros((2, int(dur * SR) + SR * 4))

    def add(self, sig, t0, gain=1.0, pan=0.0):
        i = int(round(t0 * SR))
        if i < 0:
            sig = sig[-i:]
            i = 0
        n = min(len(sig), self.x.shape[1] - i)
        if n <= 0:
            return
        l = np.cos((pan + 1) * np.pi / 4)
        r = np.sin((pan + 1) * np.pi / 4)
        self.x[0, i:i + n] += sig[:n] * gain * l * 1.4142
        self.x[1, i:i + n] += sig[:n] * gain * r * 1.4142


# ───────────────────────── instruments ─────────────────────────

def saw_pad(freq, dur, bright=6.0, detune=0.006, a=0.5, r=0.9):
    t = tt(dur)
    out = np.zeros_like(t)
    for d in (-detune, 0.0, detune):
        f = freq * (1 + d)
        ph = rng.uniform(0, 2 * np.pi)
        for k in range(1, 10):
            if f * k > 9000:
                break
            out += np.sin(2 * np.pi * f * k * t + ph * k) * (1 / k) * np.exp(-k / bright)
    return out * env_asr(len(t), a, r) / 3


def pluck(freq, dur=0.9, bright=1.0):
    t = tt(dur)
    out = np.zeros_like(t)
    for k in range(1, 9):
        if freq * k > 12000:
            break
        out += np.sin(2 * np.pi * freq * k * t) * (1 / k ** 1.3) * np.exp(-t * (2.5 + k * 2.2 / bright))
    a = np.minimum(1, t / 0.003)
    return out * a


def bell(freq, dur=1.4, decay=1.6):
    t = tt(dur)
    partials = [(1, 1.0, 1.0), (2.0, 0.35, 1.6), (2.76, 0.25, 2.4), (5.4, 0.08, 4.0)]
    out = np.zeros_like(t)
    for m, amp, dk in partials:
        out += amp * np.sin(2 * np.pi * freq * m * t) * np.exp(-t * dk * decay)
    return out * np.minimum(1, t / 0.002)


def kick(dur=0.45):
    t = tt(dur)
    f = 45 + 95 * np.exp(-t / 0.035)
    ph = 2 * np.pi * np.cumsum(f) / SR
    body = np.sin(ph) * np.exp(-t / 0.16)
    click = fft_filter(rng.standard_normal(len(t)), lo=1500, hi=6000) * np.exp(-t / 0.004) * 0.25
    return body + click


def hat(dur=0.09, open_=False):
    t = tt(dur)
    n = fft_filter(rng.standard_normal(len(t)), lo=7000, hi=15000)
    return n * np.exp(-t / (0.05 if open_ else 0.018)) * 0.6


def snap(dur=0.25):
    t = tt(dur)
    n = fft_filter(rng.standard_normal(len(t)), lo=900, hi=5000)
    e = np.zeros_like(t)
    for o in (0.0, 0.009, 0.018):
        e += np.where(t >= o, np.exp(-(t - o) / 0.012), 0) * 0.6
    e += np.where(t >= 0.02, np.exp(-(t - 0.02) / 0.06), 0)
    return n * e * 0.5


def noise_whoosh(dur, lo=300, hi=5000, shape='bell', peak=0.5):
    t = tt(dur)
    n = fft_filter(rng.standard_normal(len(t)), lo=lo, hi=hi)
    x = t / dur
    if shape == 'bell':
        e = np.sin(np.pi * np.clip(x, 0, 1)) ** 2
        e = np.where(x < peak, np.sin(np.pi / 2 * x / peak) ** 2, np.cos(np.pi / 2 * (x - peak) / (1 - peak)) ** 2)
    elif shape == 'rise':
        e = x ** 2.2
    else:
        e = (1 - x) ** 2
    return n * e


def sweep_noise(dur, f0, f1, q=1.2, rise=True):
    """noise through a moving band, done in overlapping blocks"""
    t = tt(dur)
    out = np.zeros_like(t)
    blk = int(0.04 * SR)
    win = np.hanning(blk * 2)
    src = rng.standard_normal(len(t) + blk * 2)
    for s in range(0, len(t), blk):
        c = f0 * (f1 / f0) ** (s / len(t))
        seg = fft_filter(src[s:s + blk * 2], lo=c / q, hi=c * q)
        seg = seg * win[:len(seg)]
        n = min(len(seg), len(out) - s)
        out[s:s + n] += seg[:n]
    x = t / dur
    e = x ** 1.8 if rise else (1 - x) ** 1.5
    return out * e


def sub_boom(dur=2.0, f0=62, f1=34):
    t = tt(dur)
    f = f1 + (f0 - f1) * np.exp(-t / 0.25)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.7)


def cat(*parts):
    n = max(len(p) for p in parts)
    out = np.zeros(n)
    for p in parts:
        out[:len(p)] += p
    return out


def blip(f0, f1, dur, tau):
    t = tt(dur)
    f = f1 + (f0 - f1) * np.exp(-t / (dur / 3))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / tau) * np.minimum(1, t / 0.002)


# ───────────────────────── score ─────────────────────────

def build_music(dur, T):
    m = Bus(dur)
    BAR = 2.0
    BEAT = 0.5

    # 0–10: dark drone + tension
    m.add(saw_pad(hz('D2'), 10.4, bright=3.0, a=2.5, r=0.6), 0.0, 0.20)
    m.add(saw_pad(hz('A2'), 10.4, bright=3.0, a=3.0, r=0.6), 0.0, 0.16)
    m.add(saw_pad(hz('D4'), 10.4, bright=2.0, a=3.5, r=0.6), 0.0, 0.05, 0.2)
    m.add(saw_pad(hz('D3'), 6.4, bright=3.0, a=1.5, r=0.6), 4.0, 0.16, -0.3)
    m.add(saw_pad(hz('F3'), 6.4, bright=3.0, a=1.5, r=0.6), 4.0, 0.13, 0.3)
    m.add(saw_pad(hz('A#3'), 4.4, bright=3.5, a=1.5, r=0.6), 6.0, 0.11, 0.1)
    # pulsing bass 8ths, brightening
    t = 4.0
    while t < 10.0 - 1e-6:
        lvl = 0.08 + 0.12 * (t - 4) / 6
        m.add(pluck(hz('D3'), 0.35, bright=0.5 + (t - 4) / 6 * 1.5), t, lvl)
        t += BEAT / 2
    # clock: beats from 0.6, 8ths from 6.0, 16ths from 8.0
    t = 0.5
    while t < 10.0 - 1e-6:
        step = BEAT if t < 6 else (BEAT / 2 if t < 8 else BEAT / 4)
        m.add(hat(0.05), t, 0.07 + 0.05 * (t > 6), 0.2 * np.sin(t * 3))
        t += step
    # riser into the light
    m.add(sweep_noise(2.0, 400, 7000), 8.0, 0.45)
    m.add(blip(220, 880, 2.0, 5.0) * np.linspace(0, 1, int(2.0 * SR)) ** 2, 8.0, 0.06)

    # 10–14: light, open, no drums
    for n, g, p in [('D3', 0.15, -0.4), ('A3', 0.13, 0.4), ('E4', 0.10, -0.2), ('F#4', 0.10, 0.2)]:
        m.add(saw_pad(hz(n), 4.4, bright=5.0, a=0.25, r=1.2), 10.0, g, p)
    for i, n in enumerate(['D5', 'F#5', 'A5', 'E6', 'D6', 'A5']):
        m.add(pluck(hz(n), 1.2, bright=1.5), 10.0 + i * BEAT / 2, 0.11, -0.5 + i * 0.2)
    for i, n in enumerate(['A5', 'F#5', 'E5', 'D5']):
        m.add(pluck(hz(n), 1.2, bright=1.4), 12.0 + i * BEAT, 0.08, 0.4 - i * 0.2)

    # 14–56: groove, D – A – Bm – G
    chords = [
        (['D3', 'F#3', 'A3', 'E4'], 'D2', ['D5', 'A5', 'F#5', 'A5', 'D6', 'A5', 'F#5', 'E5']),
        (['C#3', 'E3', 'A3', 'B3'], 'A1', ['C#5', 'A5', 'E5', 'A5', 'C#6', 'A5', 'E5', 'B4']),
        (['D3', 'F#3', 'B3', 'C#4'], 'B1', ['B4', 'F#5', 'D5', 'F#5', 'B5', 'F#5', 'D5', 'C#5']),
        (['D3', 'G3', 'B3', 'A3'], 'G1', ['G4', 'D5', 'B4', 'D5', 'G5', 'D5', 'B4', 'A4']),
    ]
    groove_end = 56.0
    bar = 0
    t0 = 14.0
    while t0 < groove_end - 1e-6:
        pad, root, arp = chords[bar % 4]
        lift = t0 >= 50.0
        for j, n in enumerate(pad):
            m.add(saw_pad(hz(n), BAR + 0.5, bright=4.5, a=0.12, r=0.5), t0, 0.095, -0.45 + j * 0.3)
        # bass 8ths with short notes, ducked by kick
        for k in range(8):
            m.add(pluck(hz(root) * 2, 0.4, bright=0.9), t0 + k * BEAT / 2, 0.17 if k % 2 == 0 else 0.12)
            if k % 4 == 0:
                m.add(pluck(hz(root), 0.9, bright=0.4), t0 + k * BEAT / 2, 0.10)
        # arp
        for k, n in enumerate(arp):
            f = hz(n) * (2 if lift and k % 2 == 1 else 1)
            m.add(pluck(f, 0.7, bright=1.2), t0 + k * BEAT / 2, 0.115, -0.35 if k % 2 else 0.35)
        # counter melody from Tasks onwards (half notes, bell)
        if t0 >= 26.0:
            mel = [['F#5', 'E5'], ['E5', 'C#5'], ['D5', 'F#5'], ['B4', 'A4']][bar % 4]
            for k, n in enumerate(mel):
                m.add(bell(hz(n), 1.4, decay=1.2), t0 + k * 1.0, 0.05, 0.25)
        # drums
        for b in range(4):
            tb = t0 + b * BEAT
            m.add(kick(), tb, 0.36)
            m.add(hat(), tb + BEAT / 2, 0.10, 0.25)
            if t0 >= 18.0 and b in (1, 3):
                m.add(snap(), tb, 0.22, -0.1)
            if t0 >= 38.0:
                for s in (0.25, 0.75):
                    m.add(hat(0.06), tb + s * BEAT, 0.045, -0.3)
        bar += 1
        t0 += BAR
    # lift riser into the drop-out
    m.add(sweep_noise(2.0, 500, 9000), 54.0, 0.38)

    # 56–58: suspended, clock-like, waiting for the date
    for n, g, p in [('D3', 0.12, -0.3), ('G3', 0.10, 0.3), ('A3', 0.10, 0.0)]:
        m.add(saw_pad(hz(n), 2.3, bright=3.0, a=0.4, r=0.3), 56.0, g, p)
    m.add(noise_whoosh(1.0, 1500, 9000, shape='rise'), 57.0, 0.25)

    # 58: the logo — big D major add9, long tail
    for n, g, p in [('D2', 0.22, 0.0), ('A2', 0.16, 0.0), ('D3', 0.14, -0.4), ('F#3', 0.12, 0.4), ('A3', 0.12, -0.2), ('E4', 0.09, 0.2), ('F#4', 0.08, 0.0)]:
        m.add(saw_pad(hz(n), 4.0, bright=5.0, a=0.02, r=3.4), 58.0, g, p)
    for i, n in enumerate(['D5', 'A5', 'F#6', 'E6']):
        m.add(bell(hz(n), 3.0, decay=0.5), 58.0 + i * 0.06, 0.07, -0.3 + i * 0.2)
    m.add(sub_boom(3.0, 70, 36), 58.0, 0.42)
    m.add(kick(), 58.0, 0.38)
    return m


# ───────────────────────── UI sound design ─────────────────────────

PENTA = ['D6', 'E6', 'F#6', 'A6', 'B6', 'D7']


def build_sfx(dur, cues):
    s = Bus(dur)
    for c in cues:
        t, k, v = c['t'], c['k'], c.get('v') or 0
        if k == 'ding':
            s.add(bell(hz('A5'), 2.0, 0.9) * 0.6 + bell(hz('D6'), 2.0, 0.9) * 0.5, t, 0.32)
        elif k == 'tick':
            s.add(cat(blip(2400, 1800, 0.05, 0.012), blip(4800, 3600, 0.03, 0.006) * 0.3), t, 0.16)
        elif k == 'ping':
            if v >= 30:
                f = hz(['D6', 'F#6', 'A6'][v - 30])
                s.add(bell(f, 0.9, 2.2), t, 0.14, (v - 31) * 0.5)
            else:
                f = hz(PENTA[v % len(PENTA)])
                s.add(bell(f, 0.5, 3.5), t, 0.055 + 0.04 * (v / 20), float(rng.uniform(-0.8, 0.8)))
        elif k == 'thump':
            s.add(blip(110, 55, 0.35, 0.12) + noise_whoosh(0.35, 200, 2500, shape='fall') * 0.15, t, 0.38)
        elif k == 'suck':
            s.add(sweep_noise(0.65, 600, 6000), t, 0.5)
        elif k == 'impact':
            s.add(sub_boom(2.2), t, 0.45)
            s.add(noise_whoosh(1.6, 2000, 12000, shape='fall') * 0.6, t, 0.25)
            for i, n in enumerate(['D6', 'F#6', 'A6', 'E7']):
                s.add(bell(hz(n), 2.4, 0.6), t + i * 0.03, 0.05, -0.45 + i * 0.3)
        elif k == 'whoosh_soft':
            s.add(noise_whoosh(0.5, 500, 4000, peak=0.45), t - 0.12, 0.16, 0.2)
        elif k == 'whoosh':
            s.add(noise_whoosh(0.7, 300, 5000, peak=0.5), t - 0.1, 0.3, -0.2)
        elif k == 'rise':
            s.add(noise_whoosh(1.5, 250, 3500, peak=0.55), t, 0.3)
        elif k == 'land':
            s.add(cat(blip(160, 80, 0.18, 0.05), blip(2200, 1600, 0.03, 0.006) * 0.25), t, 0.32)
        elif k == 'msg':
            s.add(blip(520, 820, 0.14, 0.05), t, 0.20, 0.15)
        elif k == 'pop':
            f = 900 + 160 * v
            s.add(blip(f * 0.7, f * 1.25, 0.09, 0.025), t, 0.17, 0.1)
        elif k == 'key':
            n = fft_filter(rng.standard_normal(int(0.02 * SR)), lo=2500, hi=9000) * np.exp(-tt(0.02) / 0.003)
            s.add(n + blip(3000, 2600, 0.02, 0.004) * 0.2, t, 0.07 + 0.02 * rng.random(), 0.25)
        elif k == 'send':
            s.add(noise_whoosh(0.3, 1200, 6000, peak=0.3), t - 0.05, 0.18, 0.3)
            s.add(blip(600, 1100, 0.12, 0.04), t, 0.12)
        elif k == 'sparkle':
            for i, n in enumerate(['D6', 'F#6', 'A6', 'D7']):
                s.add(bell(hz(n), 0.8, 2.6), t + i * 0.055, 0.06, -0.4 + i * 0.27)
        elif k == 'chime':
            s.add(bell(hz('A5'), 1.2, 1.6), t, 0.10)
            s.add(bell(hz('D6'), 1.2, 1.6), t + 0.08, 0.09)
        elif k == 'click':
            n = fft_filter(rng.standard_normal(int(0.03 * SR)), lo=1200, hi=7000) * np.exp(-tt(0.03) / 0.004)
            s.add(n * 0.8 + blip(1800, 1200, 0.03, 0.008), t, 0.22)
        elif k == 'success':
            s.add(bell(hz('D6'), 1.2, 1.5), t, 0.11, -0.1)
            s.add(bell(hz('A6'), 1.2, 1.5), t + 0.09, 0.10, 0.1)
        elif k == 'pickup':
            s.add(blip(420, 760, 0.1, 0.035), t, 0.18)
        elif k == 'drop':
            s.add(cat(blip(170, 85, 0.2, 0.05), blip(2000, 1500, 0.03, 0.006) * 0.3), t, 0.32)
        elif k == 'slide':
            s.add(noise_whoosh(0.35, 800, 5000, peak=0.4), t - 0.05, 0.12, 0.3)
        elif k == 'alert':
            s.add(pluck(hz('A4'), 0.25, 0.6) + 0.0, t, 0.16)
            s.add(pluck(hz('F4'), 0.35, 0.6), t + 0.13, 0.16)
        elif k == 'line':
            d = 1.6
            tl = tt(d)
            f = 700 * 2 ** (tl / d)
            tone = np.sin(2 * np.pi * np.cumsum(f) / SR) * (0.6 + 0.4 * np.sin(2 * np.pi * 7 * tl)) * env_asr(len(tl), 0.3, 0.4)
            s.add(tone * 0.5 + sweep_noise(d, 1500, 9000) * 0.35, t, 0.12)
        elif k == 'roll':
            f = 1500 + (21 - v) * 45
            s.add(blip(f, f * 0.8, 0.04, 0.01), t, 0.10 + 0.004 * (21 - v))
        elif k == 'hit':
            s.add(bell(hz('A5'), 3.0, 0.6) * 0.5 + bell(hz('D6'), 3.0, 0.6) * 0.45, t, 0.22)
        elif k == 'shimmer':
            for i, n in enumerate(['A6', 'D7', 'F#7']):
                s.add(bell(hz(n), 2.0, 0.9), t + i * 0.12, 0.035, -0.4 + i * 0.4)
    return s


def reverb(x, seconds=2.4, predelay=0.02, damp_hz=5500):
    n = int(seconds * SR)
    t = np.arange(n) / SR
    out = np.zeros_like(x)
    for ch in range(2):
        ir = rng.standard_normal(n) * np.exp(-t / (seconds / 6.5))
        ir = fft_filter(ir, lo=180, hi=damp_hz)
        ir = np.concatenate([np.zeros(int(predelay * SR)), ir])
        ir /= np.sqrt(np.sum(ir ** 2))
        L = len(x[ch]) + len(ir)
        N = 1 << (L - 1).bit_length()
        out[ch] = np.fft.irfft(np.fft.rfft(x[ch], N) * np.fft.rfft(ir, N), N)[:len(x[ch])]
    return out


def main():
    cues = json.load(open(sys.argv[1]))
    T = json.load(open(sys.argv[2]))
    out = sys.argv[3]
    dur = T['duration']
    music = build_music(dur, T).x
    sfx = build_sfx(dur, cues).x
    # kick-driven ducking on the music bus (subtle pump during the groove)
    duck = np.ones(music.shape[1])
    t = 14.0
    while t < 56.0:
        i = int(t * SR)
        n = int(0.22 * SR)
        duck[i:i + n] = np.minimum(duck[i:i + n], 0.72 + 0.28 * (np.arange(n) / n) ** 0.6)
        t += 0.5
    music *= duck
    # UI sounds sit on top: music dips up to ~3 dB under them
    env = np.abs(sfx).max(0)
    k = int(0.06 * SR)
    env = np.convolve(env, np.ones(k) / k, mode='same')
    env = env / (env.max() + 1e-9)
    music *= 1 - 0.3 * np.clip(env * 3, 0, 1)
    mix = music + sfx * 1.15
    wet = reverb(music * 0.22 + sfx * 0.30)
    mix = mix + wet
    n = int(dur * SR)
    mix = mix[:, :n]
    # end fade (picture fades 61.2 → 62)
    tail = int(1.2 * SR)
    mix[:, -tail:] *= np.linspace(1, 0, tail) ** 1.5
    mix[:, :int(0.02 * SR)] *= np.linspace(0, 1, int(0.02 * SR))
    # gentle soft-clip, normalise to -1 dBFS peak (loudness is set later by ffmpeg)
    mix /= np.max(np.abs(mix)) + 1e-9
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
