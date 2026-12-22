"""Synthesis library: instruments, filters and reverb. score.py and audio_cut2.py import from here; it has no command of
its own. Everything is generated from code (no samples, no licences).
"""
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
