"""Judges the captures made by scripts/tests/self_clocked.sh, from the frames themselves:

  fixed/take_self_clocked     capture.cjs as shipped: every self-animation must keep its own clock
  control/take_self_clocked   SELF_CLOCK_FIX=0 (the pre-2026-12 capture): the defects must show, or the fixed run proves
                              nothing; at 1x (PROBE=1) frames are fast and the control is only reported
  fixed/take_limits           an animated GIF (from the server, as data: and as blob:) and an indeterminate <progress>:
                              all reported as SELF-CLOCKED, the GIFs seen by filmcheck cadence
  limits-control/take_limits  SELF_CLOCK_FIX=0: the data: GIF must go unreported (the page scan is what finds it)
  mutant/take_mutant          a copy of capture.cjs without the rAF lock (make_mutant.cjs raf): the rule the fixed take
                              is held to must turn red on the rAF marker, with page.clock's double step as the reason
  layout/take_layout          the layout check every mark runs (filmcheck layout): at mark "clean" no error on any of
                              the designed cases of layout.html; at "broken" an error naming each defect the take added
  readonly-*/take_layout_readonly   the layout check is read only (BL-216 (7c)), f*.jpg compared byte for byte over
                              four captures, the check on twice (readonly-on, -on2) and off twice (readonly-off, -off2,
                              CAPTURE_LAYOUT=0): at every frame one with the check on is the same file as one with it
                              off; the four are the same at every frame but at most one (the capture repeats itself,
                              else "same frames" proves nothing: red as a broken instrument); and readonly-write
                              (make_mutant.cjs layout-write) differs from both off captures from the first mark on and
                              not before

Direct measurements (CSS px, frames):
  caret     dark pixels in the field flip on/off: every phase 30 +/- 1 frames (Chromium 500 ms), after the click and
            after typing; and (fixed) off first exactly 30 frames after the click's press / the last key, with a
            selectionchange the take sends 5 ms after that key, and after ArrowLeft in the field and in an email
            input (its caret position cannot be read) (the restart is on the action's virtual time, not on
            when Chromium dispatches an event: CI run 50126798998 frame 76)
            (fixed) with a range selected in the email input capture reports no caret there (meta live), and
            after ArrowRight collapses it the caret is reported from that frame and goes off 30 frames after the key
  video     the video's brightness flips every 30 +/- 1 frames (the file flips every 0.5 s)
  rAF       the marker moves 0.6 px per ms of rAF timestamp: 10 +/- 1.5 px per frame (page.clock alone gives 9.6 and a
            19.2 every 24 frames)
  iframe / shadow root   a CSS-animated marker: steps within 15 % of their median
  spinners  CSS and SMIL: the per-frame change stays within 20 % of its mean (they were locked before 2026-12 too)
  scroll    the list moves on 12-40 frames after scrollTo (CSS smooth) and after scrollIntoView({behavior:'smooth'})
  product-steered   a WAAPI marker the page reverses, then sets to 2x: -2.48 then +4.97 px a frame, no jump at either
            change; a CSS marker the page pauses (animation-play-state) and releases: 0, then 2.48 px a frame
Then filmcheck cadence: nothing over any of those elements in the fixed take; the caret, the video and the iframe's
spinner reported in the control take. The fixed take's judgement (judge) also runs without a browser:
scripts/tests/test_self_clocked_judge.py imports this file and feeds judge synthetic per-frame numbers (load and cadence
replaced), good and bad, at 1x and 3x.

usage: python3 -I check_self_clocked.py <out dir of self_clocked.sh>     exit 0 all ok, 1 a check failed, 3 something NOT RUN
       python3 -I check_self_clocked.py --mutant <take dir>               only the mutant judgement (exit 0 = caught, 1 = not);
                                                                          scripts/tests/test_self_clocked_judge.py runs it on
                                                                          synthetic takes, both ways, without a browser
       python3 -I check_self_clocked.py --readonly <on> <on2> <off> <off2> <write>   the read-only judgement on five take dirs
                                                                          (exit 0 = proven, 1 = not); the same self-test runs
                                                                          it on synthetic takes, every way it can fail
"""
import glob
import itertools
import json
import os
import subprocess
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
FC = os.path.join(HERE, '..', '..', 'filmcheck.py')
NAMES = ['FIELD', 'EMAIL', 'CSS_SPIN', 'SMIL_SPIN', 'RAF_TRACK', 'LIST', 'VIDEO', 'IFRAME', 'SHADOW']

results = []


def report(status, msg):
    results.append(status)
    print(f'  {status:7} {msg}')


# what the judgement reads from each element, one number per frame (judge / mutant; limits reads only meta):
#   x     where the marker is (marker_x); IFRAME / SHADOW in their top TOP_ROWS CSS px only (below is their other animation)
#   mean  mean grey (the video's brightness)
#   dark  pixels darker than 100 grey, 6 px in from every side (the caret)
#   step  mean |grey change| from this frame to the next (one fewer than the frames)
READS = {'FIELD': 'dark', 'EMAIL': 'dark', 'VIDEO': 'mean', 'LIST': 'step', 'CSS_SPIN': 'step', 'SMIL_SPIN': 'step',
         'RAF_TRACK': 'x', 'IFRAME': 'x', 'SHADOW': 'x', 'WAAPI_TRACK': 'x', 'CSS_TRACK': 'x'}
TOP_ROWS = {'IFRAME': 50, 'SHADOW': 60}
# the spinners' dark pixels per frame: near none = that frame was taken before the icon was painted
INK = {'CSS_SPIN': 'CSS_SPIN_INK', 'SMIL_SPIN': 'SMIL_SPIN_INK'}


def load(take):
    """The take's meta and, per element of READS the take has (meta rects), its READS number for every frame.
    The frames are read one at a time and only these numbers are kept, not the crops: as float32 RGB the crops of every
    element in every frame are 40 MiB a frame at 3x, 23 GiB for the 581-frame take, and the 16 GB CI runner ran out of
    memory in this judge (exit 143; measured 2026-12-04: 47 MB more per frame read, linear). Each number is computed on the
    same float32 crop with the same expression as when every crop was kept."""
    meta = json.load(open(os.path.join(take, 'meta.json')))
    files = sorted(glob.glob(os.path.join(take, 'f*.jpg')))
    k = meta['dpr']
    boxes = {n: tuple(int(round(v * k)) for v in (r['x'], r['y'], r['x'] + r['w'], r['y'] + r['h'])) for n, r in meta['rects'].items() if n in READS}
    ft = {n: [] for n in boxes}
    prev = {}
    for f in files:
        with Image.open(f) as im:
            rgb = im.convert('RGB')
            for n, b in boxes.items():
                g = grey(np.asarray(rgb.crop(b), np.float32))
                what = READS[n]
                if what == 'x':
                    ft[n].append(marker_x_grey(g[: TOP_ROWS[n] * k] if n in TOP_ROWS else g, k))
                elif what == 'mean':
                    ft[n].append(float(g.mean()))
                elif what == 'dark':
                    ft[n].append(float((g[6 * k:-6 * k, 6 * k:-6 * k] < 100).sum()))
                else:
                    if n in INK:
                        ft.setdefault(INK[n], []).append(float((g < 100).sum()))
                    if n in prev:
                        ft[n].append(float(np.abs(g - prev[n]).mean()))
                    prev[n] = g
    return meta, ft


def grey(c):
    return c.mean(2)


def marker_x(c, k):
    return marker_x_grey(grey(c), k)


def marker_x_grey(g, k):
    cols = np.nonzero(g.mean(0) < 100)[0]
    return float(cols.mean()) / k if len(cols) else None


def steps_of(xs, wrap):
    s = [b - a for a, b in zip(xs, xs[1:]) if a is not None and b is not None]
    return np.array([v for v in s if abs(v) < wrap / 2])


def flips(values, a, b):
    """Frames (a..b) where a two-level signal crosses the middle of its range, and the intervals between them."""
    v = np.array(values[a:b])
    if len(v) < 3 or v.max() - v.min() < 1:
        return [], []
    on = v > (v.max() + v.min()) / 2
    at = [a + i for i in range(1, len(on)) if on[i] != on[i - 1]]
    return at, np.diff(at).tolist()


def phases_ok(iv, first_free=True):
    body = iv[1:] if first_free else iv
    return len(body) >= 2 and all(abs(x - 30) <= 1 for x in body)


def moving_frames(steps, a, b):
    """Frames a..b on which the element moves: steps = load()'s 'step' numbers (frame i to i + 1)."""
    d = [steps[i] for i in range(a, min(b, len(steps)))]
    return int(sum(x > 0.3 for x in d))


def raf_steps(ft):
    return steps_of(ft['RAF_TRACK'], 1196)


def raf_locked(st):
    """The rule the fixed take is held to: one rAF per output frame, 0.6 px per ms of its timestamp = 10 +/- 1.5 px."""
    return bool(len(st)) and float(st.min()) >= 8.5 and float(st.max()) <= 11.5


def raf_clock_grid(st):
    """page.clock's own rAF (the lock missing): 9.6 px steps and a double step every 24 frames."""
    return len(st) > 20 and float(st.max()) >= 1.6 * float(np.median(st))


def cadence(take):
    out = take + '.cadence.json'
    subprocess.run([sys.executable, '-I', FC, 'cadence', take, '--json', out], capture_output=True, text=True)
    return json.load(open(out))['findings'] if os.path.exists(out) else None


def over(findings, rect):
    x, y, w, h = rect['x'], rect['y'], rect['w'], rect['h']
    return [f for f in findings if min(f['box'][0] + f['box'][2], x + w) > max(f['box'][0], x) and min(f['box'][1] + f['box'][3], y + h) > max(f['box'][1], y)]


def caret_range_email(meta):
    """With a range selected in the email input Chromium draws no caret, and the capture must report none there (meta
    live: camlint judges the edit by it) until ArrowRight collapses it; from that frame the caret is reported again.
    selectionStart / selectionEnd are null in an email input, so capture.cjs caretHost reads the document selection
    (type 'Range'); taking null === null for "nothing selected" reported a blinking caret over the selected address
    the whole time (before 2026-12-18). Reads meta only."""
    m, rects = meta['marks'], meta['rects']
    if 'selEmail' not in m or 'collapseEmail' not in m or 'EMAIL' not in rects:
        report('FAIL', 'caret with a range selected in the email input: the take has no mark selEmail / collapseEmail or rect EMAIL')
        return
    e = rects['EMAIL']
    spans = [s for s in meta.get('live', []) if s['k'] == 'caret' and s['r'][0] < e['x'] + e['w'] and e['x'] < s['r'][0] + s['r'][2]
             and s['r'][1] < e['y'] + e['h'] and e['y'] < s['r'][1] + s['r'][3]]
    a, b = m['selEmail'], m['collapseEmail'] - 1
    during = [f"{s['a']}-{s['b']}" for s in spans if s['a'] <= b and s['b'] >= a]
    report('ok' if not during else 'FAIL',
           f'caret while a range is selected in the email input (frames {a}-{b}): capture reports {", ".join(during) or "none"}, want none')
    after = sorted(s['a'] for s in spans if s['a'] > b)
    report('ok' if after[:1] == [m['collapseEmail']] else 'FAIL',
           f'caret after ArrowRight collapses the selection in the email input: reported from frame {after[0] if after else None}, want {m["collapseEmail"]}')


def judge(label, take, fixed):
    meta, ft = load(take)
    # dpr, not k: the tolerances below divide by it (1.01 / dpr), and a loop here once took k for its mark names, so the
    # iframe check divided by 'collapseEmail' (TypeError: float / str; test_self_clocked_judge.py judge cases)
    dpr, m = meta['dpr'], meta['marks']
    strict = fixed or dpr >= 3
    must = (lambda cond, msg: report('ok' if cond else 'FAIL', msg)) if strict else (lambda cond, msg: report('info', msg + (' (yes)' if cond else ' (no)')))
    print(f'{label}: {len(ft["FIELD"])} frames at {dpr}x')

    dark = ft['FIELD']
    # act: the frame right after which the action that restarts the blink happens (the click's press right after mark
    # focus, the last key right after mark lastKey, both on the virtual time of frame mark - 1)
    for name, a, b, act in (('after the click', m['focus'] + 1, m['blinkA_end'], m['focus'] - 1),
                            ('after typing', m['typed'], m['blinkB_end'], m['lastKey'] - 1 if 'lastKey' in m else None)):
        at, iv = flips(dark, a, b)
        good = phases_ok(iv)
        (report('ok' if good else 'FAIL', f'caret {name}: phases {iv} frames (30 +/- 1)') if fixed
         else must(not good, f'caret {name} is off its 500 ms clock in the control: phases {iv}'))
        if fixed:
            # on for exactly 500 ms = 30 frames from the action, by virtual time alone: a restart taken from an event
            # Chromium dispatches on real time (selectionchange; the take sends one 5 ms after the last key) is later
            # on a fast machine and not on a slow one (CI run 50126798998, take_layout_readonly frame 76; capture.cjs)
            off = at[0] if at else None
            report('ok' if act is not None and off == act + 30 else 'FAIL',
                   f'caret {name}: off first at frame {off}, want {None if act is None else act + 30} (30 frames after the action at frame {act})')
    if fixed:
        # ArrowLeft right after the mark (on the virtual time of frame mark - 1) moves the caret without a focus or input
        # event: the restart comes from capture.cjs looking right after the key. In the text field it reads where the
        # caret stands; in the email input it cannot (selectionStart is null) and restarts on the key itself
        for name, rect, key in (('after ArrowLeft in the text field', 'FIELD', 'arrowText'), ('after ArrowLeft in the email input', 'EMAIL', 'arrowEmail'),
                                ('after ArrowRight collapses the selection in the email input', 'EMAIL', 'collapseEmail')):
            if key not in m or rect not in ft:
                report('FAIL', f'caret {name}: the take has no mark {key} or rect {rect}')
                continue
            at, _ = flips(ft[rect], m[key], m[key + '_end'])
            off = at[0] if at else None
            report('ok' if off == m[key] - 1 + 30 else 'FAIL',
                   f'caret {name}: off first at frame {off}, want {m[key] - 1 + 30} (30 frames after the key at frame {m[key] - 1})')
        caret_range_email(meta)

    vid = ft['VIDEO']
    if max(vid) - min(vid) < 40:
        # say which: the file was not made, or the video stood still (2026-12-04: the file was there and this still guessed
        # "missing"; then "the browser did not play it", also a guess: it played, but the server answered no range
        # requests, so every seek of the lock landed on 0 — serve.py; ci.yml sends this line as an annotation)
        webm = os.path.join(os.path.dirname(os.path.dirname(take)), 'page', 'blink.webm')
        why = ('blink.webm is there; not playing, or every seek landing on one spot (a server without range requests?)'
               if os.path.exists(webm) else 'blink.webm missing: ffmpeg without libvpx?')
        report('NOT RUN', f'video: it never moved ({why})')
    else:
        _, iv = flips(vid, 0, len(vid))
        good = phases_ok(iv)
        (report('ok' if good else 'FAIL', f'video: phases {iv[:12]}... frames (30 +/- 1)') if fixed
         else must(not good, f'video is off its clock in the control: phases {iv[:12]}...'))

    st = raf_steps(ft)
    if fixed:
        report('ok' if raf_locked(st) else 'FAIL',
               f'rAF marker: steps {st.min():.2f}-{st.max():.2f} px (10 +/- 1.5)' if len(st) else 'rAF marker: not found')
    else:
        must(raf_clock_grid(st), f'rAF marker double steps in the control (page.clock 16 ms grid): max {st.max():.2f}, median {np.median(st):.2f}' if len(st) else 'rAF marker: not found')

    for name in ('IFRAME', 'SHADOW'):
        st = steps_of(ft[name], 296)  # the marker in its TOP_ROWS (load)
        even = len(st) > 10 and np.all(np.abs(st - np.median(st)) <= max(0.15 * np.median(st), 1.01 / dpr))  # 1 device px rounding
        if fixed:
            report('ok' if even else 'FAIL', f'{name.lower()} marker: steps {np.round(st[:8], 2).tolist()}... even within 15 %')
        else:
            report('info', f'{name.lower()} marker in the control: {"even" if even else "uneven"} (steps {np.round(st[:8], 2).tolist()}...)')

    # the product steering its own animations (2.48 px a frame at 1x): reverse() then 2x on a WAAPI marker, a CSS
    # animation-play-state pause and release. Each stretch must move at its own speed, without a jump at the change.
    wa = ft['WAAPI_TRACK']
    cs = ft['CSS_TRACK']
    tol = lambda want: max(0.15 * abs(want), 1.01 / dpr)  # noqa: E731
    # (name, positions, first frame, end frame, step wanted, the product changed something here). Every step from
    # wa_start to end is in one of them (nothing may jump). A change shows one frame later, a JS call as a CSS play-state
    # one: reverse() and updatePlaybackRate() are pending until the next frame, up to which the old speed goes on (Web
    # Animations, "ready"; capture.cjs frameClock). The control keeps its own frames: the old rule changes at once.
    late = 1 if fixed else 0
    stretches = (('WAAPI marker before reverse()', wa, m['wa_start'], m['wa_reverse'] + late, 2.48, False),
                 ('WAAPI marker from reverse()', wa, m['wa_reverse'] + late, m['wa_speed'] + late, -2.48, True),
                 ('WAAPI marker from updatePlaybackRate(2)', wa, m['wa_speed'] + late, m['end'], 4.97, True),
                 ('CSS marker while animation-play-state: paused', cs, m['wa_reverse'] + 1, m['wa_speed'], 0.0, True),
                 ('CSS marker after it is released', cs, m['wa_speed'] + 1, m['end'], 2.48, False))
    for name, xs, a, b, want, changed in stretches:
        st = steps_of(xs[a - 1:b], 596)
        good = len(st) > 5 and bool(np.all(np.abs(st - want) <= tol(want)))
        desc = f'{name}: steps {np.round(st[:6], 2).tolist()}... (want {want} +/- {tol(want):.2f})'
        if fixed or not changed:
            report('ok' if good else 'FAIL', desc + ('' if fixed else ' (nothing changed here: the control gets it right too)'))
        else:
            must(not good, f'{name} is off in the control: steps {np.round(st[:6], 2).tolist()}...')

    for name in ('CSS_SPIN', 'SMIL_SPIN'):
        ink = np.array(ft[INK[name]])
        blank = np.nonzero(ink < np.median(ink) / 2)[0].tolist()
        if blank:  # named on its own: in the variation below it looks like an uneven clock
            report('FAIL', f'{name.lower()}: not in the picture at frame(s) {blank[:10]} (taken before it was painted)')
        d = np.array(ft[name])
        cv = float(d.std() / d.mean()) if d.mean() else 9.9
        report('ok' if cv < 0.2 else 'FAIL', f'{name.lower()}: per-frame change varies {cv:.0%} of its mean (< 20 %; locked before 2026-12 as well)')

    for name, a in (('scrollTo (CSS smooth)', m['scroll1']), ("scrollIntoView({behavior:'smooth'})", m['scroll2'])):
        n = moving_frames(ft['LIST'], a, a + 60)
        (report('ok' if 12 <= n <= 40 else 'FAIL', f'{name}: the list moves on {n} frames (12-40; Chromium: sqrt(600 px)/60 s = 24.5)') if fixed
         else must(n <= 6, f'{name} in the control: the list moves on {n} frames (real time: a few)'))

    f = cadence(take)
    if f is None:
        report('FAIL', 'filmcheck cadence did not run')
        return
    rects = meta['rects']
    if fixed:
        hit = {n: over(f, rects[n]) for n in NAMES if n != 'LIST'}
        bad = {n: [(x['kind'], x['t0']) for x in v] for n, v in hit.items() if v}
        report('ok' if not bad else 'FAIL', f'filmcheck cadence: nothing over the locked elements {bad if bad else ""}')
    else:
        for n, why in (('FIELD', 'caret'), ('VIDEO', 'video'), ('IFRAME', "iframe's spinner")):
            if n == 'VIDEO' and max(vid) - min(vid) < 40:
                continue
            must(bool(over(f, rects[n])), f'filmcheck cadence reports the {why} in the control')


def limits(take, log, control_take):
    meta = json.load(open(os.path.join(take, 'meta.json')))  # only meta is read here: decoding the frames would be work for nothing
    text = open(log).read() if os.path.exists(log) else ''
    whats = ' | '.join(s['what'] for s in meta.get('selfClocked', []))
    report('ok' if 'animated GIF' in text and 'animated GIF image http' in whats else 'FAIL', f'animated GIF from the server reported as SELF-CLOCKED (meta: {whats or "none"})')
    report('ok' if 'animated GIF image data:' in whats else 'FAIL', 'animated GIF as a data: URL reported as SELF-CLOCKED (no network response: found in the page)')
    report('ok' if 'animated GIF image blob:' in whats else 'FAIL', 'animated GIF as a blob: URL reported as SELF-CLOCKED')
    report('ok' if 'indeterminate <progress>' in whats else 'FAIL', 'indeterminate <progress> reported as SELF-CLOCKED')
    f = cadence(take) or []
    for name in ('GIF', 'GIF_DATA', 'GIF_BLOB'):
        report('ok' if over(f, meta['rects'][name]) else 'FAIL', f'filmcheck cadence sees {name} (it runs on real time)')
    # control: SELF_CLOCK_FIX=0 does not look in the page, so the data: one must be missing there (the network one is not)
    cmeta = json.load(open(os.path.join(control_take, 'meta.json')))
    cwhats = ' | '.join(s['what'] for s in cmeta.get('selfClocked', []))
    report('ok' if 'image data:' not in cwhats and 'animated GIF image http' in cwhats else 'FAIL',
           f'control: without the page scan the data: GIF goes unreported, the server one still is (meta: {cwhats or "none"})')


def mutant(take):
    """The red side: a capture with the rAF lock taken out must fail the very rule the fixed take passes (raf_locked),
    and fail it for its own reason (the page.clock double step), so a red here names the rAF lock and nothing else."""
    if not os.path.exists(os.path.join(take, 'meta.json')):
        report('FAIL', f'mutant: no capture at {take} (the red side of this gate never ran)')
        return
    meta, ft = load(take)
    st = raf_steps(ft)
    caught = len(st) > 0 and not raf_locked(st) and raf_clock_grid(st)
    desc = (f'steps {st.min():.2f}-{st.max():.2f} px, median {np.median(st):.2f}, {int((st >= 1.6 * np.median(st)).sum())} double step(s) in {len(st)}'
            if len(st) else 'rAF marker not found')
    report('ok' if caught else 'FAIL', f'mutant without the rAF lock is red on the rAF rule, for the page.clock double step: {desc}')


LAYOUT_DEFECTS = [('spill', ['#spill']), ('cut', ['#cut']), ('clipped', ['#clipped']), ('overlap', ['#ov-a', '#ov-b']),
                  ('overlap', ['#ovc-a', '#ovc-b']),
                  ('image', ['#broken-img']), ('exception', ['layout fixture: an uncaught error'])]
LAYOUT_DESIGNED = ['#sr', '#ell', '#list', 'Slide two', '#badge', '#ghost', '#menu', '#tight', '#toast', 'Card body',
                   '#cellell', 'Owner Mira Chen', 'Invoice INV-20', 'Page 1 of 5']


def layout(out):
    take = os.path.join(out, 'layout', 'take_layout')
    if not os.path.exists(os.path.join(take, 'meta.json')):
        report('FAIL', f'layout: no capture at {take}')
        return
    rep_path = os.path.join(out, 'layout.report.json')
    r = subprocess.run([sys.executable, '-I', FC, 'layout', take, '--json', rep_path], capture_output=True, text=True)
    print('\n'.join('    ' + ln for ln in r.stdout.strip().splitlines()))
    rep = json.load(open(rep_path)).get('take_layout', {})
    rows = rep.get('rows', [])
    errs = [x for x in rows if x['level'] == 'error']
    report('ok' if rep.get('checked') and not rep.get('failed') and {c['at'] for c in rep.get('checks', [])} >= {'clean', 'broken', 'end'} else 'FAIL',
           f'layout: the check ran at clean, broken and the end ({", ".join(c["at"] for c in rep.get("checks", []))}; failed: {rep.get("failed")})')
    at_clean = [x for x in errs if any(a.startswith('clean@') for a in x['at'])]
    report('ok' if not at_clean else 'FAIL', f'layout: no error while only the designed cases are on screen ({len(at_clean)}: {[x["what"] for x in at_clean]})')
    for kind, names in LAYOUT_DEFECTS:
        hit = [x for x in errs if x['kind'] == kind and all(n in x['what'] for n in names) and any(a.startswith(('broken@', 'end@')) for a in x['at'])]
        report('ok' if hit else 'FAIL', f'layout: {kind} named on {" and ".join(names)} after the page broke')
    wrong = [x for x in errs if any(n in x['what'] for n in LAYOUT_DESIGNED)]
    report('ok' if not wrong else 'FAIL', f'layout: none of the designed cases is an error ({[x["what"] for x in wrong]})')
    report('ok' if r.returncode == 1 else 'FAIL', f'layout: filmcheck layout exits 1 on the broken page (got {r.returncode})')
    notes = [x['kind'] for x in rows if x['level'] == 'note']
    report('info', f'layout: notes {notes} (the #ell ellipsis is listed here when the browser reports the text past its box)')
    # calibration data: the same check on the other real pages of this gate (not judged)
    for name in (os.path.join('fixed', 'take_self_clocked'), os.path.join('limits', 'take_limits')):
        q = subprocess.run([sys.executable, '-I', FC, 'layout', os.path.join(out, name)], capture_output=True, text=True)
        report('info', f'layout on {name}: exit {q.returncode}, {q.stdout.strip().splitlines()[-1] if q.stdout.strip() else q.stderr.strip()[-200:]}')


def frame_files(take):
    return sorted(glob.glob(os.path.join(take, 'f*.jpg')))


# a change inside a box moves the JPEG blocks it touches: up to one 4:2:0 MCU (16 device px) outside the box
JPEG_MCU = 16
# "the other take's neighbour frame": the video's mean grey within this many levels (its two pictures are 40+ apart)
VIDEO_SAME_GREY = 3


def video_boxes(meta):
    """The video's rectangle in device px as the take recorded it (c.rect('VIDEO', ...)): exact, and with one JPEG MCU
    around it. None when the take recorded none: then nothing is excused."""
    r = meta.get('rects', {}).get('VIDEO')
    if not r:
        return None
    k = meta['dpr']
    exact = tuple(int(round(v * k)) for v in (r['x'], r['y'], r['x'] + r['w'], r['y'] + r['h']))
    return exact, (exact[0] - JPEG_MCU, exact[1] - JPEG_MCU, exact[2] + JPEG_MCU, exact[3] + JPEG_MCU)


def video_grey(path, exact):
    with Image.open(path) as im:
        return float(grey(np.asarray(im.convert('RGB').crop(exact), np.float32)).mean())


def video_frame_off(fa, fb, i, boxes):
    """True only when frames i of the two takes differ inside the video's box and nowhere else, and each one's video
    shows the other take's frame i - 1 or i + 1: the video one frame off. capture.cjs locks the video by seeking it and
    that lock is good to +/- 1 frame (the fixed take's own judgement allows 30 +/- 1, and showed 29 / 31 in CI run
    47570298403); a byte-for-byte proof over a page with the video on it is red on that alone, without the check doing
    anything. Any other difference, or one inside the box that is not a neighbour frame, stays a difference."""
    exact, loose = boxes
    with Image.open(fa[i]) as a, Image.open(fb[i]) as b:
        if a.size != b.size:
            return False
        d = np.nonzero(np.abs(np.asarray(a.convert('RGB'), np.int16) - np.asarray(b.convert('RGB'), np.int16)).max(2))
    ys, xs = d
    if not len(xs) or xs.min() < loose[0] or ys.min() < loose[1] or xs.max() >= loose[2] or ys.max() >= loose[3]:
        return False
    for this, other in ((fa, fb), (fb, fa)):
        g = video_grey(this[i], exact)
        near = [video_grey(other[j], exact) for j in (i - 1, i + 1) if 0 <= j < len(other)]
        if not any(abs(g - n) <= VIDEO_SAME_GREY for n in near):
            return False
    return True


def differing(a, b, boxes=None):
    """Indices of the frames whose files are not byte for byte the same (cmp) and are not the video one frame off
    (video_frame_off, only when the take recorded the video's box), those that are, and the two frame counts."""
    fa, fb = frame_files(a), frame_files(b)
    diff = [i for i, (x, y) in enumerate(zip(fa, fb)) if os.path.basename(x) != os.path.basename(y) or open(x, 'rb').read() != open(y, 'rb').read()]
    off = [i for i in diff if boxes and video_frame_off(fa, fb, i, boxes)]
    return [i for i in diff if i not in off], off, len(fa), len(fb)


# The capture did not always repeat a frame by itself: CI saw one frame of take_layout_readonly.cjs, [76], differ between
# two captures in 2 of 15 runs, with the layout check on and off alike (run 47570298403: on / on2 and on / off; run
# 47679942201: on / off while on = on2), then on / on2 against off / off2 (run 50126798998, red below). It was the caret,
# not the smooth scroll it runs alongside: its blink restarted on when Chromium dispatched selectionchange (real time),
# 1 ms after the take's last key or not, and frame 76 is exactly 500 ms after that key; fixed in capture.cjs (caretPoll),
# held by judge()'s "off first exactly 30 frames after the action". The allowance below predates that fix and is not
# lowered here (BL-216). More such frames than this in one run is a capture that does not repeat itself: red as a broken
# instrument (fail closed past what CI has shown)
NOT_REPEATED_MAX = 1
RO_ON, RO_OFF = ('on', 'on2'), ('off', 'off2')


def frame_groups(takes, n, boxes):
    """For each of the first n frames, the captures grouped by "the same file" (byte for byte, or the video one frame
    off): two captures share a group when a chain of same-file pairs joins them. Also the video-excused frames per pair."""
    names = list(takes)
    diff, video = {}, {}
    for x, y in itertools.combinations(names, 2):
        d, v, _, _ = differing(takes[x], takes[y], boxes)
        diff[(x, y)], video[(x, y)] = set(d), v
    groups = []
    for i in range(n):
        joined = {k: frozenset([k]) for k in names}
        for (x, y), d in diff.items():
            if i not in d and joined[x] != joined[y]:
                merged = joined[x] | joined[y]
                for k in merged:
                    joined[k] = merged
        groups.append(sorted({g for g in joined.values()}, key=lambda g: min(names.index(k) for k in g)))
    return groups, video


def readonly(on, on2, off, off2, write):
    """BL-216 (7c): the layout check only reads. The same take is captured with the check on twice and off twice
    (CAPTURE_LAYOUT=0); the check changes no frame when, at every frame, a capture with it on is the same f*.jpg byte for
    byte as one with it off. That proves something only if (a) the captures repeat themselves: all four the same at every
    frame but at most NOT_REPEATED_MAX, and a frame they do not repeat still has an on / off pair the same there (else a
    difference could be the capture, not the check: red as a broken instrument, not as a finding), (b) the check really
    ran at marks inside the take and ran none in the off captures, and (c) a check that writes (make_mutant.cjs
    layout-write) is caught, for its own reason: its frames differ from both off captures from its first check on, never
    before. A check that writes does it in both captures with the check on (the same code at the same marks), so at such
    a frame on / on2 split from off / off2 and no on / off pair is the same: never taken for a frame not repeated."""
    takes = {'on': on, 'on2': on2, 'off': off, 'off2': off2, 'write': write}
    metas = {}
    for k, t in takes.items():
        mp = os.path.join(t, 'meta.json')
        if not os.path.exists(mp) or not frame_files(t):
            report('FAIL', f'read only: no capture at {t} ({k}; nothing to compare is not a proof)')
            return
        metas[k] = json.load(open(mp))
    names = RO_ON + RO_OFF
    counts = {k: len(frame_files(t)) for k, t in takes.items()}
    n = counts['on']
    lay = metas['on'].get('layout', {})
    at = sorted({c['frame'] for c in lay.get('checks', [])})
    inside = [f for f in at if 0 < f < n]
    report('ok' if inside and not lay.get('failed') and not lay.get('off') else 'FAIL',
           f'read only: the check ran inside the take, at frames {at} of {n} (could not run: {len(lay.get("failed", []))})')
    offs = {k: metas[k].get('layout', {}) for k in RO_OFF}
    report('ok' if all(o.get('off') and not o.get('checks') for o in offs.values()) else 'FAIL',
           'read only: the CAPTURE_LAYOUT=0 captures ran no check ('
           + ', '.join(f'{k} off: {bool(o.get("off"))}, checks: {len(o.get("checks", []))}' for k, o in offs.items()) + ')')
    same_count = len({counts[k] for k in names}) == 1
    report('ok' if same_count else 'FAIL',
           'read only: the four captures have the same frames (' + ', '.join(f'{k} {counts[k]}' for k in names) + ')')
    boxes = video_boxes(metas['on'])
    groups, video = frame_groups({k: takes[k] for k in names}, min(counts[k] for k in names), boxes)

    def mixed(g):
        return any(k in g for k in RO_ON) and any(k in g for k in RO_OFF)

    def show(i):
        return f'{i} [' + ' | '.join('+'.join(sorted(g, key=names.index)) for g in groups[i]) + ']'

    changed = [i for i, gs in enumerate(groups) if not any(mixed(g) for g in gs)]
    not_repeated = [i for i, gs in enumerate(groups) if len(gs) > 1 and i not in changed]
    repeats = len(not_repeated) <= NOT_REPEATED_MAX
    report('ok' if repeats else 'FAIL',
           f'read only: the captures repeat themselves, all four the same file at every frame but at most {NOT_REPEATED_MAX}'
           f' ({len(not_repeated)} not' + (': ' + '; '.join(show(i) for i in not_repeated[:10]) if not_repeated else '')
           + ('' if repeats else '; the capture does not repeat itself, so identical frames cannot prove the check reads only')
           + ')')
    report('ok' if not changed and same_count else 'FAIL',
           f'read only: the check changes no frame, at every frame a capture with it on is the same file as one with it off'
           f' ({len(groups)} frames, {len(changed)} not' + (': ' + '; '.join(show(i) for i in changed[:10])
                                                           + f', the first check at frame {at[0] if at else None}' if changed else '') + ')')
    vids = sorted({i for v in video.values() for i in v})
    if vids:
        report('info', f'read only: captures differ only by the video one frame off at {vids[:10]} (the video lock is +/- 1 frame)')
    w_at = sorted({c['frame'] for c in metas['write'].get('layout', {}).get('checks', [])})
    d_off, _, a, b = differing(write, off, boxes)
    d_off2, _, _, b2 = differing(write, off2, boxes)
    d = sorted(set(d_off) & set(d_off2))
    first = w_at[0] if w_at else None
    caught = bool(d) and a == b == b2 and first is not None and min(d) >= first
    report('ok' if caught else 'FAIL',
           f'read only: a check that writes is caught from its first run on and not before ({len(d)} of {a} frames differ from'
           f' both captures without the check, first {min(d) if d else None}; its first check at frame {first})')


def main():
    if sys.argv[1] == '--mutant':
        mutant(sys.argv[2])
        sys.exit(0 if results == ['ok'] else 1)
    if sys.argv[1] == '--readonly':
        readonly(*sys.argv[2:7])
        sys.exit(0 if 'ok' in results and all(r in ('ok', 'info') for r in results) else 1)
    out = sys.argv[1]
    judge('fixed', os.path.join(out, 'fixed', 'take_self_clocked'), True)
    judge('control (SELF_CLOCK_FIX=0)', os.path.join(out, 'control', 'take_self_clocked'), False)
    print('limits')
    limits(os.path.join(out, 'limits', 'take_limits'), os.path.join(out, 'limits.log'), os.path.join(out, 'limits-control', 'take_limits'))
    print('mutant (capture.cjs without the rAF lock)')
    mutant(os.path.join(out, 'mutant', 'take_mutant'))
    print('layout (the layout check, on a page made to overflow)')
    layout(out)
    print('read only (the layout check changes no frame)')
    ro = [os.path.join(out, d, 'take_layout_readonly') for d in ('readonly-on', 'readonly-on2', 'readonly-off', 'readonly-off2', 'readonly-write')]
    readonly(*ro)
    fails, notrun = results.count('FAIL'), results.count('NOT RUN')
    print(f'\n{"FAIL" if fails else "PASS"}: {fails} failed, {notrun} not run, {results.count("ok")} ok, {results.count("info")} info')
    sys.exit(1 if fails else 3 if notrun else 0)


if __name__ == '__main__':
    main()
