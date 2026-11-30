"""Voiceover with Edge neural voices (free read-aloud service; unofficial use). The default for internal films
(repo owner 2026-11-30); ask the owner before a film with this voice is published outside the company.
Writes <id>.mp3 and the trimmed 48 kHz mono <id>.wav that mix_vo.py and srt.py read. Needs edge-tts==7.4.1.
usage: python3 tts.py narration.json outdir voice [id ...]
narration.json: [{"id": "H1", "say": "上線倒數二十一天。", "sub": "上線倒數 21 天。", "rate": "+0%"}, ...]
  say = what the voice reads (spell numbers the way they should be spoken); sub = subtitle text (optional);
  rate = edge-tts speaking rate (optional, default +0%). Legacy [["H1", "text", "+0%"], ...] also works.
Without ids, lines whose text, voice and rate are unchanged since they were recorded are skipped (a <id>.src.json
stamp sits beside each wav). With ids, exactly those lines are re-recorded; an unknown id stops the run."""
import asyncio
import json
import os
import subprocess
import sys

import certifi

CA = '/root/.ccr/ca-bundle.crt'   # cloud sessions: TLS goes through the agent proxy, whose CA must be trusted
if os.path.exists(CA):
    certifi.where = lambda: CA
import edge_tts  # noqa: E402

TRIM = ('silenceremove=start_periods=1:start_threshold=-50dB,areverse,'
        'silenceremove=start_periods=1:start_threshold=-50dB,areverse')


async def main():
    raw = json.load(open(sys.argv[1], encoding='utf-8'))
    lines = [(l['id'], l['say'], l.get('rate', '+0%')) if isinstance(l, dict) else tuple(l[:3]) for l in raw]
    out, voice = sys.argv[2], sys.argv[3]
    only = set(sys.argv[4:])
    unknown = only - {k for k, _, _ in lines}
    if unknown:
        sys.exit(f'unknown line id(s): {", ".join(sorted(unknown))}')
    os.makedirs(out, exist_ok=True)
    proxy = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
    for key, text, rate in lines:
        if only and key not in only:
            continue
        wav, stamp = os.path.join(out, f'{key}.wav'), os.path.join(out, f'{key}.src.json')
        want = {'text': text, 'voice': voice, 'rate': rate}
        if not only and os.path.exists(wav) and os.path.exists(stamp) and json.load(open(stamp, encoding='utf-8')) == want:
            print('same', key)
            continue
        mp3 = os.path.join(out, f'{key}.mp3')
        await edge_tts.Communicate(text, voice, rate=rate, proxy=proxy).save(mp3)
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', mp3, '-af', TRIM, '-ar', '48000', '-ac', '1', wav], check=True)
        dur = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', wav], capture_output=True, text=True).stdout.strip()
        json.dump(want, open(stamp, 'w', encoding='utf-8'), ensure_ascii=False)
        print('ok', key, dur, 's')

asyncio.run(main())
