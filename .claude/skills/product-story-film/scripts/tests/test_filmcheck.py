"""Self-test for filmcheck.py: builds small synthetic films with known defects and checks that each one is found,
and that a clean film passes. Run after any change to filmcheck.py:

    python3 -I scripts/tests/test_filmcheck.py <empty scratch dir>
"""
import json
import os
import subprocess
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
FC = os.path.join(HERE, '..', 'filmcheck.py')
FW, FH, FPS = 960, 540, 60
rng = np.random.default_rng(7)

# a "product screen" bigger than the frame: light background, dark text lines, a few coloured chips
BIG = np.full((900, 1600), 246, np.uint8)
for _ in range(420):
    x, y = rng.integers(0, 1500), rng.integers(0, 880)
    BIG[y:y + rng.integers(6, 12), x:x + rng.integers(40, 160)] = rng.integers(20, 90)
for _ in range(30):
    x, y = rng.integers(0, 1500), rng.integers(0, 860)
    BIG[y:y + 30, x:x + 90] = rng.integers(120, 200)
PANEL = np.full((1200, 300), 250, np.uint8)       # a scrollable list
for r in range(0, 1200, 28):
    PANEL[r + 8:r + 18, 16:16 + rng.integers(120, 260)] = rng.integers(30, 80)


def ease(u):
    return u * u * (3 - 2 * u)


def scene(i, defects):
    t = i / FPS
    if 'drift' in defects:
        x = int(round(60 * t))                          # slow constant drift (regress fixture: every frame differs)
    else:
        x = int(200 * ease(min(1, t / 2.0)))            # smooth pan over the first 2 s
    if 'snap' in defects and t >= 2.5:
        x += 90                                         # the camera jumps and stays: a snap
    f = BIG[100:100 + FH, x:x + FW].copy()
    scroll = 40 if ('scroll' in defects and t >= 5.0) else 0
    f[60:460, 620:920] = PANEL[scroll:scroll + 400]
    if 'flicker' in defects and 3.5 <= t < 4.0 and (i // 2) % 2:
        f[300:420, 100:300] = 255 - f[300:420, 100:300]  # a menu blinking every two frames
    if 'glitch' in defects and i == int(4.5 * FPS):
        f[100:200, 380:560] = 255                        # one stray frame
    if 'black' in defects and 5.5 <= t < 5.8:
        f[:] = 0
    return f


def film(path, defects, secs=6.5, lufs=-14, subs=None):
    raw = path + '.yuv'
    with open(raw, 'wb') as fh:
        for i in range(int(secs * FPS)):
            fh.write(scene(i, defects).tobytes())
    tone = path + '.wav'
    vol = 10 ** ((lufs + 14) / 20)
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', f'anoisesrc=d={secs}:c=pink:a=0.1:seed=3',
                    '-af', f'loudnorm=I=-14:TP=-2:LRA=7,volume={vol:.4f}', '-ar', '48000', '-ac', '2', tone], check=True)
    cmd = ['ffmpeg', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'gray', '-s', f'{FW}x{FH}', '-r', str(FPS), '-i', raw, '-i', tone]
    if subs:
        cmd += ['-i', subs, '-map', '0:v', '-map', '1:a', '-map', '2:s', '-c:s', 'mov_text', '-metadata:s:s:0', 'language=chi']
    else:
        cmd += ['-map', '0:v', '-map', '1:a']
    cmd += ['-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-t', str(secs), path]
    subprocess.run(cmd, check=True)
    os.remove(raw)
    os.remove(tone)


def run(*args):
    r = subprocess.run([sys.executable, '-I', FC, *args], capture_output=True, text=True)
    return r.returncode, r.stdout + r.stderr


def line(out, name):
    return next((ln for ln in out.splitlines() if f' {name} ' in ln or ln.strip().endswith(name) or f'  {name}' in ln), '')


def main():
    d = sys.argv[1]
    os.makedirs(d, exist_ok=True)
    ok = True

    def check(cond, msg, out=''):
        nonlocal ok
        print(('  ok   ' if cond else '  FAIL ') + msg)
        if not cond:
            ok = False
            print(out)

    srt = os.path.join(d, 'subs.srt')
    open(srt, 'w').write('1\n00:00:01,000 --> 00:00:02,400\n上線倒數二十一天\n\n2\n00:00:03,600 --> 00:00:04,800\n每天上百則訊息\n')
    cues = os.path.join(d, 'cues.json')
    json.dump([{'t': 1.0, 'k': 'vo', 'v': 'H1'}, {'t': 3.0, 'k': 'vo', 'v': 'H2'}], open(cues, 'w'))

    print('clean film')
    clean = os.path.join(d, 'clean.mp4')
    film(clean, set(), subs=srt)
    rc, out = run('video', clean, '--size', '960x540')
    check(rc == 0 and 'PASS: 0 failing' in out, 'a clean film passes', out)

    print('film with planted defects')
    bad = os.path.join(d, 'bad.mp4')
    film(bad, {'snap', 'flicker', 'glitch', 'scroll', 'black'}, lufs=-20, subs=srt)
    rc, out = run('video', bad, '--size', '960x540', '--cues', cues)
    check(rc == 1, 'exit code 1', out)
    sn = line(out, 'snaps')
    check('FAIL' in sn, f'snaps found: {sn.strip()}', out)
    times = [float(x) for x in __import__('re').findall(r't=\s*([\d.]+)s\s+frames', out)]
    for want in (2.5, 5.0, 5.5, 5.8):   # not 4.5: a small glitch is below the whole-frame detector; the tile check below finds it
        check(any(abs(t - want) < 0.05 for t in times), f'snap at {want}s reported', out)
    fl = out[out.find('flicker'):]
    check('flicker x' in fl and ' 3.5' in fl, 'blinking menu reported as flicker near 3.5 s', out)
    check('glitch x1' in fl and ' 4.5' in fl, 'one stray frame reported as a glitch at 4.5 s', out)
    check('FAIL  black frames' in out and '5.50-5.80s' in out, 'black stretch 5.50-5.80 s', out)
    check('FAIL  loudness' in out and '-20' in out, 'loudness off target (-20 LUFS)', out)
    check('FAIL  subtitles follow narration' in out and 'H2 at 3.00s' in out, 'narration line H2 has no subtitle at its start', out)

    print('events around the scroll jump (owner says "around 5 s, the list jumps")')
    rc, out = run('events', bad, '--from', '4.8', '--to', '5.3')
    ev = [ln for ln in out.splitlines() if 'scroll' in ln]
    check(any('scroll +40' in ln and 'instant' in ln for ln in ev), f'instant scroll of +40 px in the list region: {ev}', out)

    print('events on a take folder (CSS px = half the frame px here)')
    take = os.path.join(d, 'take')
    os.makedirs(take, exist_ok=True)
    from PIL import Image
    for i in range(int(4.7 * FPS), int(5.3 * FPS)):
        Image.fromarray(scene(i, {'scroll'})).save(os.path.join(take, f'f{i - int(4.7 * FPS):05d}.jpg'), quality=90)
    json.dump({'fps': 60, 'view': {'width': FW // 2, 'height': FH // 2}, 'frames': [[0, 0, 0, 0]] * 36}, open(os.path.join(take, 'meta.json'), 'w'))
    rc, out = run('events', take)
    check(any('scroll +20' in ln for ln in out.splitlines()), 'take scroll reported as +20 CSS px', out)

    print('regress: one changed stretch (allowed) and a retimed tail')
    a = os.path.join(d, 'a.mp4')
    b = os.path.join(d, 'b.mp4')
    film(a, {'drift'}, secs=5)
    # b: identical, except 2.0-2.5 s gets the flicker defect window moved in, and 0.5 s of hold inserted at 3.0 s
    raw = b + '.yuv'
    with open(raw, 'wb') as fh:
        for i in range(int(5.5 * FPS)):
            j = i if i < 3 * FPS else (3 * FPS if i < 3.5 * FPS else i - 30)
            f = scene(j, {'drift'})
            if 2.0 * FPS <= i < 2.5 * FPS:
                f[300:420, 100:300] = 255 - f[300:420, 100:300]
            fh.write(f.tobytes())
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'gray', '-s', f'{FW}x{FH}', '-r', '60', '-i', raw,
                    '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p', b], check=True)
    os.remove(raw)
    rc, out = run('regress', a, b)
    check(rc == 1 and '2.00-   2.50s  changed' in out.replace('  2.00', '2.00'), 'unannounced change at 2.0-2.5 s fails', out)
    check('+0.50s later than before' in out, 'the tail after the inserted hold reads as shifted +0.50 s, not changed', out)
    rc, out = run('regress', a, b, '--allow', '2-2.5', '--allow', '3-3.5')
    check(rc == 0, 'passes when the change and the hold are announced', out)

    print('regress on stills')
    sa, sb = os.path.join(d, 'st_a'), os.path.join(d, 'st_b')
    os.makedirs(sa, exist_ok=True)
    os.makedirs(sb, exist_ok=True)
    im = scene(30, set())
    Image.fromarray(im).save(os.path.join(sa, 't01.png'))
    Image.fromarray(im).save(os.path.join(sb, 't01.png'))
    im2 = im.copy()
    im2[0:40, :] = 120                                    # a header got cut off
    Image.fromarray(im).save(os.path.join(sa, 't02.png'))
    Image.fromarray(im2).save(os.path.join(sb, 't02.png'))
    rc, out = run('regress', sa, sb, '--out', os.path.join(d, 'sheets'))
    check('t01.png: identical' in out and 't02.png: changed in [0, 0, 960, 60]' in out, 'identical still passes, header change located', out)
    check(os.path.exists(os.path.join(d, 'sheets', 't02_before_after_diff.jpg')), 'before | after | diff sheet written', out)
    check(rc == 1, 'a changed still exits 1', f'rc {rc}')
    rc, out = run('regress', sa, sa)
    check(rc == 0 and 'PASS: 0 stills differ' in out, 'the same stills exit 0', out)
    os.remove(os.path.join(sb, 't02.png'))
    rc, out = run('regress', sa, sb)
    check(rc == 1 and '[MISSING] t02.png' in out, 'a still missing in the new folder is named and exits 1', out)

    print('layout (capture.cjs layout check, meta.json `layout`)')
    lay_root = os.path.join(d, 'layout_takes')

    def take(name, layout):
        os.makedirs(os.path.join(lay_root, name), exist_ok=True)
        meta = {'name': name, 'frames': []}
        if layout is not None:
            meta['layout'] = layout
        json.dump(meta, open(os.path.join(lay_root, name, 'meta.json'), 'w'))
        return os.path.join(lay_root, name)

    checks = [{'at': 'start', 'frame': 0, 'texts': 40, 'images': 2}, {'at': 'end', 'frame': 90, 'texts': 41, 'images': 2}]
    clean = take('clean', {'checks': checks, 'failed': [], 'findings': [
        {'at': 'start', 'frame': 0, 'level': 'note', 'kind': 'ellipsis', 'what': 'div.title "Quarterly revenue report"', 'r': [10, 11, 168, 18], 'detail': 'truncated with an ellipsis'}]})
    spill = {'level': 'error', 'kind': 'spill', 'what': 'div#due "Due Friday 4 Dec"', 'r': [90, 13, 60, 18], 'detail': 'runs out of its box: 22.0 px past its box'}
    broken = take('broken', {'checks': checks, 'failed': [], 'findings': [dict(spill, at='start', frame=0), dict(spill, at='end', frame=90)]})
    old = take('old', None)
    failed = take('failed', {'checks': checks[:1], 'failed': [{'at': 'end', 'frame': 90, 'why': 'Execution context was destroyed'}], 'findings': []})
    rc, out = run('layout', clean)
    check(rc == 0 and 'PASS' in out and 'ellipsis' in out, 'clean take: exit 0, the ellipsis listed as a note', out)
    rc, out = run('layout', broken, '--json', os.path.join(d, 'layout.json'))
    rows = json.load(open(os.path.join(d, 'layout.json')))['broken']['rows']
    check(rc == 1 and 'ERROR spill' in out and 'div#due' in out and 'start@0, end@90' in out and len(rows) == 1,
          'overflowing text: exit 1, one row naming the element and both marks', out)
    rc, out = run('layout', old)
    check(rc == 2 and 'NOT CHECKED' in out, 'a take captured before the check: exit 2 (not seen is not fine)', out)
    rc, out = run('layout', failed)
    check(rc == 2 and 'NOT CHECKED at end@90' in out, 'a moment the check could not run: exit 2', out)
    off = take('off', {'checks': [], 'failed': [], 'findings': [], 'off': True})
    rc, out = run('layout', off)
    check(rc == 2 and 'CAPTURE_LAYOUT=0' in out, 'a take captured with the check off: exit 2, not a pass', out)
    none_ran = take('none_ran', {'checks': [], 'failed': [], 'findings': []})
    rc, out = run('layout', none_ran)
    check(rc == 2 and 'no check ran' in out, 'a take where no check ran: exit 2, not a pass', out)
    rc, out = run('layout', lay_root)
    check(rc == 1 and all(n in out for n in ('clean:', 'broken:', 'old:', 'failed:')), 'a folder of takes: every take listed, the error wins (exit 1)', out)

    print('\nALL OK' if ok else '\nSOME CHECKS FAILED')
    sys.exit(0 if ok else 1)


if __name__ == '__main__':
    main()
