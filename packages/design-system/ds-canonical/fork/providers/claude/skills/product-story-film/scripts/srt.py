"""Subtitles from the narration cues — the same timings the mix uses, the same text file the voice reads.
usage: python3 srt.py cues.json narration.json vo_dir out.srt
Each subtitle starts at its 'vo' cue and lasts the line's trimmed wav + 0.25 s (cut to the next one's start if they would overlap). Text is `sub` (line breaks
as \\n), else `say`. A cue whose id is missing from narration.json stops the run instead of shipping a gap."""
import json
import os
import sys
import wave

PAD = 0.25


def ts(t):
    ms = int(round(t * 1000))
    return f'{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}'


cues_path, narr_path, vo_dir, out_path = sys.argv[1:5]
lines = {l['id']: l for l in json.load(open(narr_path, encoding='utf-8'))}
cues = sorted((c for c in json.load(open(cues_path)) if c['k'] == 'vo'), key=lambda c: c['t'])
missing = sorted({c['v'] for c in cues} - set(lines))
if missing:
    sys.exit(f'no narration text for vo cue(s): {", ".join(missing)}')
unused = sorted(set(lines) - {c['v'] for c in cues})
if unused:
    print('note: narration lines not placed in the edit:', ', '.join(unused))
out = []
for i, c in enumerate(cues, 1):
    with wave.open(os.path.join(vo_dir, f"{c['v']}.wav")) as w:
        d = w.getnframes() / w.getframerate()
    line = lines[c['v']]
    end = c['t'] + d + PAD
    if i < len(cues):                       # only a real overlap is cut: end where the next one starts.
        end = min(end, cues[i]['t'])        # a small gap is left alone (a forced gap would flash a blank frame)
    out.append(f"{i}\n{ts(c['t'])} --> {ts(end)}\n{line.get('sub', line['say'])}\n")
open(out_path, 'w', encoding='utf-8').write('\n'.join(out))
print(len(out), 'subtitles →', out_path)
