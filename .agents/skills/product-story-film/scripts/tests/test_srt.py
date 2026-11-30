"""Self-test for srt.py, with the numbers measured on the first owner-approved film (pbf-v9 subtitles):
line 5 (P1) ended at 20.188 s and line 6 (P2) started at 20.200 s: a 12 ms gap, no overlap, so nothing may change.
A pair that would overlap must be cut exactly where the next line starts. A cue with no text must stop the run.

    python3 -I scripts/tests/test_srt.py <empty scratch dir>
"""
import json
import os
import subprocess
import sys
import wave

HERE = os.path.dirname(os.path.abspath(__file__))
SRT = os.path.join(HERE, '..', 'srt.py')


def wav(path, seconds):
    with wave.open(path, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(48000)
        w.writeframes(b'\0\0' * int(round(seconds * 48000)))


def main():
    d = sys.argv[1]
    os.makedirs(os.path.join(d, 'vo'), exist_ok=True)
    narr = [{'id': 'P1', 'say': '然後，又是一百則訊息。'}, {'id': 'P2', 'say': '這句承諾，就這樣沉了下去。'},
            {'id': 'X1', 'say': '第一句', 'sub': '第一句\n換行'}, {'id': 'X2', 'say': '第二句'}]
    json.dump(narr, open(os.path.join(d, 'narration.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    # P1 starts 18.0 s, lasts 1.938 s -> ends 18.0 + 1.938 + 0.25 = 20.188 ; P2 starts 20.200 (12 ms gap)
    wav(os.path.join(d, 'vo', 'P1.wav'), 1.938)
    wav(os.path.join(d, 'vo', 'P2.wav'), 2.0)
    # X1 at 30.0 lasting 1.0 -> would end 31.25 ; X2 starts 31.10 (would overlap by 150 ms)
    wav(os.path.join(d, 'vo', 'X1.wav'), 1.0)
    wav(os.path.join(d, 'vo', 'X2.wav'), 1.0)
    cues = [{'t': 18.0, 'k': 'vo', 'v': 'P1'}, {'t': 20.2, 'k': 'vo', 'v': 'P2'}, {'t': 30.0, 'k': 'vo', 'v': 'X1'}, {'t': 31.1, 'k': 'vo', 'v': 'X2'}]
    json.dump(cues, open(os.path.join(d, 'cues.json'), 'w'))
    out = os.path.join(d, 'out.srt')
    r = subprocess.run([sys.executable, '-I', SRT, os.path.join(d, 'cues.json'), os.path.join(d, 'narration.json'), os.path.join(d, 'vo'), out], capture_output=True, text=True)
    s = open(out, encoding='utf-8').read()
    ok = True
    for want, why in [('00:00:18,000 --> 00:00:20,188', 'a 12 ms gap is left alone (identical to the approved film)'),
                      ('00:00:30,000 --> 00:00:31,100', 'an overlap is cut exactly where the next line starts'),
                      ('第一句\n換行', 'sub with a line break is used as the subtitle text')]:
        good = want in s
        ok &= good
        print(('  ok   ' if good else '  FAIL ') + why)
    json.dump(cues + [{'t': 40.0, 'k': 'vo', 'v': 'ZZ'}], open(os.path.join(d, 'bad.json'), 'w'))
    r = subprocess.run([sys.executable, '-I', SRT, os.path.join(d, 'bad.json'), os.path.join(d, 'narration.json'), os.path.join(d, 'vo'), out + '.bad'], capture_output=True, text=True)
    good = r.returncode != 0 and 'ZZ' in (r.stderr + r.stdout)
    ok &= good
    print(('  ok   ' if good else '  FAIL ') + 'a cue with no narration text stops the run')
    print('ALL OK' if ok else 'SOME CHECKS FAILED')
    sys.exit(0 if ok else 1)


if __name__ == '__main__':
    main()
