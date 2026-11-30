"""Score for the engine's built-in example story (assets/engine). The music carries the arc the edit tells:
  act 1 (pain, D minor): a countdown pulse that tightens as the notifications pile up, then everything sinks
  the turn (reveal): silence breaks into a bright D major bloom
  act 2 (relief, I–V–vi–IV): a light, optimistic groove; the discovery (brk) gets a breath; recap swells; logo.
Structure comes from the edit's cue markers, so both variants score themselves.

usage: python3 score.py cues.json duration_seconds out.wav   (cues.json without the vo cues)
"""
import json
import os
import sys
import wave

sys.dont_write_bytecode = True  # importing a sibling must not leave __pycache__ in the skill folder (it is a mirrored, hash-checked tree)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np  # noqa: E402
from audio import (SR, Bus, bell, blip, cat, fft_filter, hat, hz, kick, noise_whoosh, pluck, reverb,  # noqa: E402
                   saw_pad, snap, sub_boom, sweep_noise, rng)
import audio_cut2  # noqa: E402
from audio_cut2 import CHORDS  # noqa: E402

BEAT = 0.5
MINOR = [(['D3', 'F3', 'A3'], 'D2'), (['C3', 'E3', 'A3'], 'A1'), (['A#2', 'D3', 'F3'], 'A#1'), (['C3', 'F3', 'A3'], 'F1')]


def main():
    cues = json.load(open(sys.argv[1]))
    dur = float(sys.argv[2])
    out = sys.argv[3]
    first = lambda k: next(c['t'] for c in cues if c['k'] == k)  # noqa: E731
    t_bury, t_sink, t_bend = first('buryStart'), first('sink'), first('buryEnd')
    t_turn, t_recap, t_logo = first('reveal'), first('collageClose'), first('logo')
    words = [(c['t'], next(d['t'] for d in cues if d['k'] == 'wordEnd' and d['t'] > c['t'])) for c in cues if c['k'] == 'word']
    brk = [(c['t'], next(d['t'] for d in cues if d['k'] == 'unbrk' and d['t'] > c['t'])) for c in cues if c['k'] == 'brk']
    in_any = lambda t, spans: any(a - 1e-6 <= t < z - 1e-6 for a, z in spans)  # noqa: E731

    m = Bus(dur)
    # ── act 1: countdown pulse in D minor ────────────────────────────────────────────────
    bar = 0
    t0 = 0.0
    while t0 < t_sink - 1e-6:
        pad, root = MINOR[bar % 4]
        length = min(2.0, t_sink - t0 + 0.6)
        tension = min(1.0, t0 / max(1.0, t_bury))  # rises through the stakes
        for j, n in enumerate(pad):
            m.add(saw_pad(hz(n), length + 0.4, bright=2.5 + 2.0 * tension, a=0.08, r=0.5), t0, 0.06 + 0.03 * tension, -0.4 + j * 0.4)
        m.add(saw_pad(hz(root), length + 0.4, bright=1.5, a=0.05, r=0.4), t0, 0.12)
        bar += 1
        t0 += 2.0
    b = 0.0
    i = 0
    while b < t_sink - 1e-6:
        if not in_any(b, words):
            heavy = b >= t_bury
            m.add(fft_filter(kick(), hi=900 if not heavy else 2400), b, 0.30 if not heavy else 0.40)
            if i % 2 == 1:
                m.add(fft_filter(kick(0.2), hi=500), b + BEAT * 0.25, 0.14)  # heartbeat double
            # the clock: ticks, tightening to 16ths while the pile grows
            sub = 4 if heavy else 2
            for q in range(sub):
                m.add(hat(0.03), b + q * BEAT / sub, 0.035 + (0.02 if heavy else 0), 0.35 if q % 2 else -0.35)
        b += BEAT
        i += 1
    # the pile: a rising, crowded noise bed
    m.add(sweep_noise(t_sink - t_bury, 400, 6000), t_bury, 0.22)
    # the sinking: a low drone falling away, then near-silence
    sink_len = t_bend - t_sink
    m.add(sub_boom(sink_len + 0.5, 70, 30), t_sink, 0.35)
    m.add(noise_whoosh(sink_len, 150, 2500, shape='fall', peak=0.3), t_sink, 0.16)
    m.add(fft_filter(saw_pad(hz('D2'), sink_len, bright=1.0, a=0.1, r=sink_len * 0.6), hi=400), t_sink, 0.12)

    # ── the turn: light ──────────────────────────────────────────────────────────────────
    for j, n in enumerate(['D3', 'F#3', 'A3', 'E4', 'F#4']):
        m.add(saw_pad(hz(n), 3.2, bright=5.0, a=0.02, r=2.2), t_turn, 0.07, -0.5 + j * 0.25)
    for j, n in enumerate(['D6', 'A6', 'F#6', 'E7']):
        m.add(bell(hz(n), 2.6, decay=0.7), t_turn + 0.04 * j, 0.06, -0.4 + j * 0.27)
    m.add(noise_whoosh(0.9, 4000, 14000, shape='fall', peak=0.2), t_turn, 0.12)
    m.add(sub_boom(2.4, 62, 40), t_turn, 0.30)

    # ── act 2: relief, I–V–vi–IV ─────────────────────────────────────────────────────────
    t_groove = t_turn + 2.5  # the groove enters after the card
    bar = 0
    t0 = t_turn + 2.0
    while t0 < t_recap - 1e-6:
        pad, root, arp = CHORDS[bar % 4]
        for j, n in enumerate(pad):
            m.add(saw_pad(hz(n), 2.4, bright=4.5, a=0.05, r=0.4), t0, 0.07, -0.45 + j * 0.3)
        for k in range(8):
            tk = t0 + k * BEAT / 2
            if tk >= t_recap:
                break
            quiet = in_any(tk, brk) or in_any(tk, words)
            if tk >= t_groove and not quiet:
                m.add(pluck(hz(root) * 2, 0.35, bright=0.9), tk, 0.13 if k % 2 == 0 else 0.09)
            m.add(pluck(hz(arp[k]), 0.6, bright=1.3), tk, 0.06 if quiet else 0.085, -0.35 if k % 2 else 0.35)
        bar += 1
        t0 += 2.0
    b = t_groove
    i = 0
    while b < t_recap - 1e-6:
        if not (in_any(b, brk) or in_any(b, words)):
            m.add(kick(), b, 0.30)
            m.add(hat(), b + BEAT / 2, 0.07, 0.25)
            if i % 2 == 1:
                m.add(snap(), b, 0.15, -0.1)
        b += BEAT
        i += 1
    for a, z in brk:  # the discovery: a breath, then lift back in
        m.add(sweep_noise(min(1.2, z - a), 500, 8000), z - min(1.2, z - a), 0.18)
    for a, z in words:  # chapter cards: a soft hit
        if a < t_turn:
            m.add(cat(blip(110, 46, 0.45, 0.16), noise_whoosh(0.4, 150, 2500, shape='fall') * 0.2), a, 0.36)
        elif a > t_turn + 0.1:
            m.add(snap(0.3), a, 0.18)
            for j, n in enumerate(['D5', 'F#5', 'A5']):
                m.add(pluck(hz(n), 1.0, bright=1.6), a + 0.02 * j, 0.07, -0.3 + j * 0.3)
            m.add(noise_whoosh(0.4, 800, 7000, shape='rise', peak=0.6), a - 0.4, 0.10)

    # ── recap swell and logo ─────────────────────────────────────────────────────────────
    for n, g, p in [('D3', 0.10, -0.3), ('F#3', 0.08, 0.3), ('A3', 0.08, 0.0), ('E4', 0.05, 0.2)]:
        m.add(saw_pad(hz(n), t_logo - t_recap + 0.3, bright=4.0, a=0.6, r=0.3), t_recap, g, p)
    b = t_recap
    while b < t_logo - 1e-6:
        m.add(kick(), b, 0.24)
        m.add(hat(0.05), b + BEAT / 2, 0.06)
        b += BEAT
    m.add(noise_whoosh(1.0, 1500, 9000, shape='rise'), t_logo - 1.0, 0.20)
    for n, g, p in [('D2', 0.18, 0.0), ('A2', 0.13, 0.0), ('D3', 0.11, -0.4), ('F#3', 0.10, 0.4), ('A3', 0.10, -0.2), ('E4', 0.08, 0.2)]:
        m.add(saw_pad(hz(n), dur - t_logo + 0.2, bright=5.0, a=0.02, r=2.6), t_logo, g, p)
    for j, n in enumerate(['D5', 'A5', 'F#6', 'E6']):
        m.add(bell(hz(n), 2.8, decay=0.5), t_logo + j * 0.06, 0.06, -0.3 + j * 0.2)
    m.add(sub_boom(2.8, 70, 36), t_logo, 0.36)
    m.add(kick(), t_logo, 0.36)
    music = m.x

    # ── sound design ─────────────────────────────────────────────────────────────────────
    audio_cut2.DUR = dur
    keep = ('notif', 'rush', 'click', 'key', 'send', 'ask', 'answered', 'created', 'glow', 'suck', 'bannerIn')
    sfx = audio_cut2.build_sfx([c for c in cues if c['k'] in keep])
    extra = Bus(dur)
    for c in cues:
        t, k = c['t'], c['k']
        if k in ('roomOpen', 'openTask', 'toTasks', 'toCalendar', 'sendMessage', 'follow'):
            extra.add(noise_whoosh(0.35, 600, 5000, peak=0.35), t + 0.03, 0.10, 0.2)
        elif k == 'sendPerson':
            extra.add(noise_whoosh(0.3, 1200, 6000, peak=0.3), t - 0.05, 0.16, 0.3)
            extra.add(blip(600, 1100, 0.12, 0.04), t + 0.02, 0.10)
        elif k == 'dueSet':
            extra.add(cat(blip(2400, 1800, 0.05, 0.012), blip(4800, 3600, 0.03, 0.006) * 0.3), t, 0.12)
            extra.add(bell(hz('A6'), 0.8, 2.0), t + 0.05, 0.05)
        elif k == 'type':
            extra.add(sub_boom(1.6, 58, 34), t + 0.12, 0.30)
            extra.add(cat(blip(90, 40, 0.5, 0.2)), t + 0.12, 0.30)
    sfx = sfx[:, :music.shape[1]] + extra.x[:, :music.shape[1]]
    env = np.abs(sfx).max(0)
    k = int(0.06 * SR)
    env = np.convolve(env, np.ones(k) / k, mode='same')
    env = env / (env.max() + 1e-9)
    music = music * (1 - 0.25 * np.clip(env * 3, 0, 1))
    mix = music + sfx * 1.1
    mix = mix + reverb(music * 0.2 + sfx * 0.26, seconds=2.2)
    n = int(dur * SR)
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
    _ = rng
    main()
