"""Lay the narration over the score bed: VO lines start at the edit's 'vo' cues, the bed ducks under speech,
then a two-pass loudnorm to -14 LUFS / -1 dBTP.

usage: python3 mix_vo.py cues.json bed.wav vo_dir out.wav
"""
import json
import os
import re
import subprocess
import sys
import wave

import numpy as np

SR = 48000


def read(p):
    with wave.open(p) as w:
        assert w.getframerate() == SR, (p, w.getframerate())
        ch = w.getnchannels()
        x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
    return x.reshape(-1, ch).T


def write(p, x):
    pcm = (np.clip(x, -1, 1).T * 32767).astype(np.int16)
    with wave.open(p, 'wb') as w:
        w.setnchannels(x.shape[0])
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


def smooth(x, sec):
    k = max(1, int(sec * SR))
    win = np.hanning(k)
    win /= win.sum()
    return np.convolve(x, win, mode='same')


def main():
    cues = json.load(open(sys.argv[1]))
    bed = read(sys.argv[2])
    vo_dir = sys.argv[3]
    out = sys.argv[4]
    n = bed.shape[1]
    vo = np.zeros(n, np.float32)
    active = np.zeros(n, np.float32)
    spans = []
    for c in sorted((c for c in cues if c['k'] == 'vo'), key=lambda c: c['t']):
        x = read(os.path.join(vo_dir, f"{c['v']}.wav"))[0]
        a = int(round(c['t'] * SR))
        z = min(n, a + len(x))
        vo[a:z] += x[: z - a]
        active[max(0, a - int(0.10 * SR)):min(n, z + int(0.18 * SR))] = 1
        spans.append((c['v'], c['t'], c['t'] + len(x) / SR))
    for (k0, a0, z0), (k1, a1, z1) in zip(spans, spans[1:]):
        gap = a1 - z0
        print(f'{k0}: {a0:6.2f} → {z0:6.2f}   gap to {k1}: {gap:+.2f}s')
        assert gap > 0.15, f'{k0} runs into {k1}'
    k, a, z = spans[-1]
    print(f'{k}: {a:6.2f} → {z:6.2f}   ends {bed.shape[1] / SR - z:.2f}s before the end')
    assert z < n / SR - 0.2

    # narration: high-pass, level to a fixed speech RMS
    spec = np.fft.rfft(vo)
    f = np.fft.rfftfreq(len(vo), 1 / SR)
    spec *= np.clip((f - 60) / 60, 0, 1)
    vo = np.fft.irfft(spec, len(vo)).astype(np.float32)
    speech = vo[np.abs(smooth(np.abs(vo), 0.05)) > 0.01]
    rms = np.sqrt(np.mean(speech ** 2))
    vo *= 10 ** (-15 / 20) / rms

    # duck the bed ~9 dB while someone is talking, with soft ramps
    duck = 1 - (1 - 10 ** (-9 / 20)) * np.clip(smooth(active, 0.25), 0, 1)
    mix = bed * duck + vo[None, :]
    peak = np.max(np.abs(mix))
    if peak > 0.98:
        mix = np.tanh(mix / peak * 1.2) / np.tanh(1.2) * 0.98
    tmp = out + '.pre.wav'
    write(tmp, mix)

    # two-pass loudnorm
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', tmp, '-af', 'loudnorm=I=-14:TP=-1:LRA=11:print_format=json', '-f', 'null', '-'],
                       capture_output=True, text=True)
    m = json.loads(re.search(r'\{[^{}]*"input_i"[^{}]*\}', r.stderr).group(0))
    af = (f"loudnorm=I=-14:TP=-1:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}"
          f":measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true")
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', tmp, '-af', af, '-ar', str(SR), out], check=True)
    os.remove(tmp)
    print('wrote', out, 'measured', m['input_i'], 'LUFS →', -14)


if __name__ == '__main__':
    main()
