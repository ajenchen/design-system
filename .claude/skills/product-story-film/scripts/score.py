"""Score and sound design for a story film, arranged by the story's own sound section (story.sound in
video/src/story/<name>.story.ts; cues.cjs writes it next to the cue list as sound.json):

  music.key       the key the whole score is transposed to ('D' plays it as written)
  music.sections  in order, each starting at a cue of the edit ('start' = 0 s, the end of the film = 'end'):
    tension  {from, to, heavyFrom}  a countdown pulse in the minor that tightens as it goes; from heavyFrom the
                                    beats get heavier and the clock ticks in 16ths (the stakes)
    pile     {from, to}             a rising, crowded noise bed (things piling up)
    sink     {from, to}             a low drone falling away, then near-silence
    turn     {at}                   silence breaks into a bright major bloom
    groove   {from, to}             relief: a light I–V–vi–IV groove from 2 s after `from`; the discoveries (brk..unbrk)
                                    get a breath, the chapter cards (word..wordEnd) stay quiet
    cards    {at}                   a hit on every chapter card: dark before `at`, bright after it
    swell    {from, to}             the recap swell into the end card
    end      {at}                   the end card's chord, ringing out to the end of the film
  sfx             mark or cue name -> effect: the effects of audio_cut2.build_sfx (notif, rush, click, key, send, ask,
                  answered, created, glow, suck, bannerIn, …) or whoosh / sendPerson / dueSet / impact below

A section whose cue is not in the edit is skipped and named on stderr; the score still renders. A mark without an
effect is silent. The built-in example story (assets/engine/src/story/example.story.ts) is the arc this was written
for: pain in D minor → the turn → relief in D major → recap → logo.

usage: python3 score.py cues.json duration_seconds out.wav [--sound sound.json]
       (cues.json without the vo cues; sound.json defaults to the one next to cues.json)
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
NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
FLAT = {'Db': 'C#', 'Eb': 'D#', 'Gb': 'F#', 'Ab': 'G#', 'Bb': 'A#'}


def transposer(key):
    """Note name -> the same note moved from D to `key` (nearest way, down at most 6 semitones). D returns every name
    untouched, so the example story's score is the written one, sample for sample."""
    k = FLAT.get(key, key)
    if k not in NAMES:
        sys.exit(f'score: music.key "{key}" is not a note name (C, C#, D, …)')
    shift = (NAMES.index(k) - NAMES.index('D')) % 12
    if shift > 6:
        shift -= 12
    if shift == 0:
        return lambda n: n

    def tr(n):
        name, octave = n[:-1], int(n[-1])
        i = NAMES.index(FLAT.get(name, name)) + shift
        return f'{NAMES[i % 12]}{octave + i // 12}'
    return tr


class Edit:
    """The cues, read the way the sections need them."""

    def __init__(self, cues, dur):
        self.cues, self.dur = cues, dur
        nxt = lambda a, k: next((d['t'] for d in cues if d['k'] == k and d['t'] > a), None)  # noqa: E731
        self.words = [(c['t'], z) for c in cues if c['k'] == 'word' for z in [nxt(c['t'], 'wordEnd')] if z is not None]
        self.brk = [(c['t'], z) for c in cues if c['k'] == 'brk' for z in [nxt(c['t'], 'unbrk')] if z is not None]

    def at(self, name):
        if name == 'start':
            return 0.0
        if name == 'end':
            return self.dur
        return next((c['t'] for c in self.cues if c['k'] == name), None)


def in_any(t, spans):
    return any(a - 1e-6 <= t < z - 1e-6 for a, z in spans)


def sec_tension(m, e, tr, a, z, heavy_from):
    t_bury = heavy_from if heavy_from is not None else z
    bar = 0
    t0 = a
    while t0 < z - 1e-6:
        pad, root = MINOR[bar % 4]
        length = min(2.0, z - t0 + 0.6)
        tension = min(1.0, (t0 - a) / max(1.0, t_bury - a))  # rises through the stakes
        for j, n in enumerate(pad):
            m.add(saw_pad(hz(tr(n)), length + 0.4, bright=2.5 + 2.0 * tension, a=0.08, r=0.5), t0, 0.06 + 0.03 * tension, -0.4 + j * 0.4)
        m.add(saw_pad(hz(tr(root)), length + 0.4, bright=1.5, a=0.05, r=0.4), t0, 0.12)
        bar += 1
        t0 += 2.0
    b = a
    i = 0
    while b < z - 1e-6:
        if not in_any(b, e.words):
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


def sec_pile(m, e, tr, a, z):
    m.add(sweep_noise(z - a, 400, 6000), a, 0.22)


def sec_sink(m, e, tr, a, z):
    sink_len = z - a
    m.add(sub_boom(sink_len + 0.5, 70, 30), a, 0.35)
    m.add(noise_whoosh(sink_len, 150, 2500, shape='fall', peak=0.3), a, 0.16)
    m.add(fft_filter(saw_pad(hz(tr('D2')), sink_len, bright=1.0, a=0.1, r=sink_len * 0.6), hi=400), a, 0.12)


def sec_turn(m, e, tr, t_turn):
    for j, n in enumerate(['D3', 'F#3', 'A3', 'E4', 'F#4']):
        m.add(saw_pad(hz(tr(n)), 3.2, bright=5.0, a=0.02, r=2.2), t_turn, 0.07, -0.5 + j * 0.25)
    for j, n in enumerate(['D6', 'A6', 'F#6', 'E7']):
        m.add(bell(hz(tr(n)), 2.6, decay=0.7), t_turn + 0.04 * j, 0.06, -0.4 + j * 0.27)
    m.add(noise_whoosh(0.9, 4000, 14000, shape='fall', peak=0.2), t_turn, 0.12)
    m.add(sub_boom(2.4, 62, 40), t_turn, 0.30)


def sec_groove(m, e, tr, a, z):
    t_groove = a + 2.5  # the groove enters after the card
    bar = 0
    t0 = a + 2.0
    while t0 < z - 1e-6:
        pad, root, arp = CHORDS[bar % 4]
        for j, n in enumerate(pad):
            m.add(saw_pad(hz(tr(n)), 2.4, bright=4.5, a=0.05, r=0.4), t0, 0.07, -0.45 + j * 0.3)
        for k in range(8):
            tk = t0 + k * BEAT / 2
            if tk >= z:
                break
            quiet = in_any(tk, e.brk) or in_any(tk, e.words)
            if tk >= t_groove and not quiet:
                m.add(pluck(hz(tr(root)) * 2, 0.35, bright=0.9), tk, 0.13 if k % 2 == 0 else 0.09)
            m.add(pluck(hz(tr(arp[k])), 0.6, bright=1.3), tk, 0.06 if quiet else 0.085, -0.35 if k % 2 else 0.35)
        bar += 1
        t0 += 2.0
    b = t_groove
    i = 0
    while b < z - 1e-6:
        if not (in_any(b, e.brk) or in_any(b, e.words)):
            m.add(kick(), b, 0.30)
            m.add(hat(), b + BEAT / 2, 0.07, 0.25)
            if i % 2 == 1:
                m.add(snap(), b, 0.15, -0.1)
        b += BEAT
        i += 1
    for p, q in e.brk:  # the discovery: a breath, then lift back in
        if a <= p < z:
            m.add(sweep_noise(min(1.2, q - p), 500, 8000), q - min(1.2, q - p), 0.18)


def sec_cards(m, e, tr, t_turn):
    turn = t_turn if t_turn is not None else -1e9  # no turn in the edit: every card is on the bright side
    for a, z in e.words:  # chapter cards: a soft hit
        if a < turn:
            m.add(cat(blip(110, 46, 0.45, 0.16), noise_whoosh(0.4, 150, 2500, shape='fall') * 0.2), a, 0.36)
        elif a > turn + 0.1:
            m.add(snap(0.3), a, 0.18)
            for j, n in enumerate(['D5', 'F#5', 'A5']):
                m.add(pluck(hz(tr(n)), 1.0, bright=1.6), a + 0.02 * j, 0.07, -0.3 + j * 0.3)
            m.add(noise_whoosh(0.4, 800, 7000, shape='rise', peak=0.6), a - 0.4, 0.10)


def sec_swell(m, e, tr, a, z):
    for n, g, p in [('D3', 0.10, -0.3), ('F#3', 0.08, 0.3), ('A3', 0.08, 0.0), ('E4', 0.05, 0.2)]:
        m.add(saw_pad(hz(tr(n)), z - a + 0.3, bright=4.0, a=0.6, r=0.3), a, g, p)
    b = a
    while b < z - 1e-6:
        m.add(kick(), b, 0.24)
        m.add(hat(0.05), b + BEAT / 2, 0.06)
        b += BEAT


def sec_end(m, e, tr, t_logo):
    dur = e.dur
    m.add(noise_whoosh(1.0, 1500, 9000, shape='rise'), t_logo - 1.0, 0.20)
    for n, g, p in [('D2', 0.18, 0.0), ('A2', 0.13, 0.0), ('D3', 0.11, -0.4), ('F#3', 0.10, 0.4), ('A3', 0.10, -0.2), ('E4', 0.08, 0.2)]:
        m.add(saw_pad(hz(tr(n)), dur - t_logo + 0.2, bright=5.0, a=0.02, r=2.6), t_logo, g, p)
    for j, n in enumerate(['D5', 'A5', 'F#6', 'E6']):
        m.add(bell(hz(tr(n)), 2.8, decay=0.5), t_logo + j * 0.06, 0.06, -0.3 + j * 0.2)
    m.add(sub_boom(2.8, 70, 36), t_logo, 0.36)
    m.add(kick(), t_logo, 0.36)


# section type -> (function, cue fields it needs in order, optional fields)
SECTIONS = {
    'tension': (sec_tension, ('from', 'to'), ('heavyFrom',)),
    'pile': (sec_pile, ('from', 'to'), ()),
    'sink': (sec_sink, ('from', 'to'), ()),
    'turn': (sec_turn, ('at',), ()),
    'groove': (sec_groove, ('from', 'to'), ()),
    'cards': (sec_cards, (), ('at',)),
    'swell': (sec_swell, ('from', 'to'), ()),
    'end': (sec_end, ('at',), ()),
}


def arrange(m, e, tr, sections):
    for sec in sections:
        kind = sec.get('type')
        if kind not in SECTIONS:
            sys.exit(f'score: unknown music section "{kind}" (known: {", ".join(SECTIONS)})')
        fn, need, opt = SECTIONS[kind]
        times, missing = [], []
        for f in need:
            t = e.at(sec.get(f, ''))
            (missing if t is None else times).append(sec.get(f) if t is None else t)
        if missing:
            print(f'score: section {kind} skipped: no cue {", ".join(map(str, missing))} in this edit', file=sys.stderr)
            continue
        times += [e.at(sec[f]) if f in sec else None for f in opt]
        fn(m, e, tr, *times)


# effects score.py plays itself (the rest are audio_cut2.build_sfx's)
def fx_whoosh(bus, t, tr):
    bus.add(noise_whoosh(0.35, 600, 5000, peak=0.35), t + 0.03, 0.10, 0.2)


def fx_send_person(bus, t, tr):
    bus.add(noise_whoosh(0.3, 1200, 6000, peak=0.3), t - 0.05, 0.16, 0.3)
    bus.add(blip(600, 1100, 0.12, 0.04), t + 0.02, 0.10)


def fx_due_set(bus, t, tr):
    bus.add(cat(blip(2400, 1800, 0.05, 0.012), blip(4800, 3600, 0.03, 0.006) * 0.3), t, 0.12)
    bus.add(bell(hz(tr('A6')), 0.8, 2.0), t + 0.05, 0.05)


def fx_impact(bus, t, tr):
    bus.add(sub_boom(1.6, 58, 34), t + 0.12, 0.30)
    bus.add(cat(blip(90, 40, 0.5, 0.2)), t + 0.12, 0.30)


EXTRA = {'whoosh': fx_whoosh, 'sendPerson': fx_send_person, 'dueSet': fx_due_set, 'impact': fx_impact}


def main():
    args = sys.argv[1:]
    sound_path = None
    if '--sound' in args:
        i = args.index('--sound')
        sound_path = args[i + 1]
        del args[i:i + 2]
    cues_path, dur, out = args[0], float(args[1]), args[2]
    sound_path = sound_path or os.path.join(os.path.dirname(os.path.abspath(cues_path)), 'sound.json')
    if not os.path.exists(sound_path):
        sys.exit(f'score: no {sound_path}: export the cues with scripts/cues.cjs (it writes sound.json from the story), or pass --sound')
    cues = json.load(open(cues_path))
    sound = json.load(open(sound_path))
    tr = transposer(sound['music'].get('key', 'D'))
    e = Edit(cues, dur)

    m = Bus(dur)
    arrange(m, e, tr, sound['music']['sections'])
    music = m.x

    # ── sound design: each mark gets the effect the story names ─────────────────────────
    audio_cut2.DUR = dur
    sfx_of = sound.get('sfx', {})
    unknown = sorted({v for v in sfx_of.values() if v not in EXTRA and v not in audio_cut2.SFX_NAMES})
    if unknown:
        print(f'score: no such effect: {", ".join(unknown)} (marks naming them stay silent)', file=sys.stderr)
    sfx = audio_cut2.build_sfx([dict(c, k=sfx_of[c['k']]) for c in cues if sfx_of.get(c['k']) in audio_cut2.SFX_NAMES], tr)
    extra = Bus(dur)
    for c in cues:
        fx = EXTRA.get(sfx_of.get(c['k'], ''))
        if fx:
            fx(extra, c['t'], tr)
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
