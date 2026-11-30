#!/usr/bin/env python3
"""filmcheck: automated acceptance checks for a rendered product film and for its raw takes.

  video   FILM.mp4 [--cues cues.json] [--srt film.srt] [--size 1920x1080] [--fps 60] [--lufs -14] [--tp -1]
          [--allow-black 0-0.3,59.6-60] [--no-subs-ok] [--json report.json]
      The delivery gate. Exit code 1 when any check FAILs. Checks: format, single-frame snaps (the old
      jumpcheck, same thresholds), flicker/glitches, black frames, loudness and true peak, the subtitle
      track (present, one cue per narration line, starts within 0.25 s of the line, no overlaps).

  events  SRC [--from S] [--to S] [--fps 60]
      Lists what changes in SRC, run by run: still / camera-wide motion / local change, with the region,
      single-frame snaps, flicker, and the vertical scroll distance of local changes.
      SRC is a video (seconds and pixels of the video) or a take folder of f00000.jpg frames (seconds of
      the take; pixels are CSS px when the folder has capture.cjs's meta.json).
      Use it (1) on every raw take, before editing, to find each instant UI change, product scroll jump
      and flicker, and (2) on the film around a timestamp the owner points at, to see what is there.

  jumps JUMPS.json TAKES_DIR
      In-place dissolves sized by how much of the picture changes (quality-bar, pbf-v11). JUMPS.json comes from
      `node lint.cjs --jumps JUMPS.json`: each dissolve's two source frames and the crop in frame when it starts.
      A local change (<= 10 % of the crop changes) takes 9-12 frames; a large one (> 15 %, or an extent covering the
      whole height and at least half the width) 12-21; in between, 9-21. A thin strip running the full height (an
      overlay scrollbar hiding) is local. Exit code 1 when a fade is outside its range.

  regress OLD NEW [--allow S-S ...] [--out DIR]
      Proves a revision changed only what it meant to. OLD/NEW are two videos, or two folders of stills
      with the same file names. Reports the time ranges (or stills) that changed, and tells a retimed
      stretch (same pictures, shifted) apart from a changed one. --out writes before | after | diff
      sheets for stills.
"""
import argparse
import glob
import json
import os
import re
import subprocess
import sys

import numpy as np

W, H = 240, 135        # analysis thumbnail; same size as the original jumpcheck so its thresholds keep their meaning
CW = CH = 5            # signature cell (px of the thumbnail) -> 48 x 27 cells
TS = 3                 # tile = 3 x 3 cells = 15 px -> 16 x 9 tiles
NX, NY = W // CW, H // CH
TX, TY = NX // TS, NY // TS


def sh(cmd, text=False):
    return subprocess.run(cmd, capture_output=True, text=text)


# ───────────────────────── reading pictures ─────────────────────────

def probe(path):
    r = sh(['ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', path], text=True)
    if r.returncode:
        sys.exit(f'ffprobe failed on {path}: {r.stderr.strip()}')
    return json.loads(r.stdout)


def stream(info, kind):
    return [s for s in info['streams'] if s['codec_type'] == kind]


def rate(s):
    a, b = s.get('avg_frame_rate', '0/1').split('/')
    if float(b or 0) == 0 or float(a) == 0:
        a, b = s['r_frame_rate'].split('/')
    return float(a) / float(b)


def decode(path, t0=None, t1=None, w=W, h=H):
    cmd = ['ffmpeg', '-loglevel', 'error']
    if t0:
        cmd += ['-ss', f'{max(0.0, t0 - 1e-4):.4f}']   # ffmpeg keeps frames with pts >= -ss
    cmd += ['-i', path]
    if t1 is not None:
        cmd += ['-t', f'{t1 - (t0 or 0):.3f}']
    cmd += ['-map', '0:v:0', '-vf', f'scale={w}:{h},format=gray', '-f', 'rawvideo', '-']
    r = sh(cmd)
    if r.returncode:
        sys.exit(r.stderr.decode()[-800:])
    return np.frombuffer(r.stdout, np.uint8).reshape(-1, h, w)


class Source:
    """A video or a take folder, decoded to grey thumbnails, plus full-size access for measurements."""

    def __init__(self, path, t0=None, t1=None, fps=None):
        self.path = path
        if os.path.isdir(path):
            files = sorted(glob.glob(os.path.join(path, 'f*.jpg'))) or sorted(glob.glob(os.path.join(path, '*.png')))
            if not files:
                sys.exit(f'no frames in {path}')
            meta = {}
            mp = os.path.join(path, 'meta.json')
            if os.path.exists(mp):
                meta = json.load(open(mp))
            self.fps = fps or meta.get('fps', 60)
            a = int(round((t0 or 0) * self.fps))
            b = len(files) if t1 is None else min(len(files), int(round(t1 * self.fps)) + 1)
            self.files, self.first = files[a:b], a
            from PIL import Image
            with Image.open(files[0]) as im:
                iw, ih = im.size
            view = meta.get('view', {}).get('width')
            self.unit = (view / iw) if view else 1.0          # source px -> reported px (CSS px for takes)
            self.src_w, self.src_h = iw, ih
            self.frames = np.stack([self._load(f, W, H) for f in self.files])
            self.kind, self.units = 'take', 'CSS px' if view else 'px'
        else:
            info = probe(path)
            v = stream(info, 'video')[0]
            self.fps = fps or rate(v)
            self.src_w, self.src_h, self.unit = int(v['width']), int(v['height']), 1.0
            self.first = int(np.ceil((t0 or 0) * self.fps - 1e-3))
            self.frames = decode(path, t0, t1)
            self.kind, self.units = 'video', 'px'

    @staticmethod
    def _load(f, w, h):
        from PIL import Image
        with Image.open(f) as im:
            im.draft('L', (w * 2, h * 2))
            return np.asarray(im.convert('L').resize((w, h), Image.BOX), np.uint8)

    def t(self, i):
        return (self.first + i) / self.fps

    def full(self, i, max_w=1920):
        """Frame i at (up to) max_w wide, grey float, and the factor from its px to reported units."""
        if self.kind == 'take':
            from PIL import Image
            with Image.open(self.files[i]) as im:
                k = min(1.0, max_w / im.size[0])
                im.draft('L', (int(im.size[0] * k), int(im.size[1] * k)))
                im = im.convert('L')
                g = np.asarray(im.resize((int(self.src_w * k), int(self.src_h * k)), Image.BOX), np.float32)
            return g, self.unit / k
        w = min(max_w, self.src_w)
        h = int(round(self.src_h * w / self.src_w))
        t = (self.first + i) / self.fps - 1e-4               # first frame with pts >= t is frame i
        r = sh(['ffmpeg', '-loglevel', 'error', '-ss', f'{max(0.0, t):.4f}', '-i', self.path, '-frames:v', '1',
                '-vf', f'scale={w}:{h},format=gray', '-f', 'rawvideo', '-'])
        return np.frombuffer(r.stdout, np.uint8).reshape(h, w).astype(np.float32), self.src_w / w

    def box(self, tx0, ty0, tx1, ty1):
        return tile_box((tx0, ty0, tx1, ty1), self.src_w, self.src_h, self.unit)


def tile_box(tb, src_w, src_h, unit=1.0):
    """Tile box (tx0, ty0, tx1, ty1) -> [x, y, w, h] in reported units."""
    tx0, ty0, tx1, ty1 = tb
    kx, ky = src_w / W * unit, src_h / H * unit
    p = CW * TS
    return [round(tx0 * p * kx), round(ty0 * p * ky), round((tx1 - tx0 + 1) * p * kx), round((ty1 - ty0 + 1) * p * ky)]


def signatures(fr):
    return fr.reshape(len(fr), NY, CH, NX, CW).mean((2, 4), dtype=np.float32)


def tile_dist(a, b):
    return np.abs(a - b).reshape(-1, TY, TS, TX, TS).mean((2, 4))


def pair_diff(fr):
    out = np.empty(max(0, len(fr) - 1), np.float32)
    for s in range(0, len(fr) - 1, 256):
        e = min(len(fr) - 1, s + 256)
        out[s:e] = np.abs(fr[s + 1:e + 1].astype(np.int16) - fr[s:e].astype(np.int16)).mean((1, 2))
    return out


# ───────────────────────── detectors ─────────────────────────

def snaps(d, ratio=4.0):
    """The original jumpcheck: a frame-to-frame difference far above its local median, lasting 1-2 frames."""
    n, flags = len(d), []
    for i in range(n):
        lo, hi = max(0, i - 15), min(n, i + 16)
        neigh = np.concatenate([d[lo:i], d[i + 1:hi]])
        med = float(np.median(neigh)) if len(neigh) else 0.0
        if d[i] > 2.5 and d[i] > ratio * max(med, 0.6):
            flags.append((i + 1, float(d[i]), med))
    ev = []
    for f, v, m in flags:
        if ev and f - ev[-1][1] <= 1:
            ev[-1][1], ev[-1][2] = f, max(ev[-1][2], v)
        else:
            ev.append([f, f, v, m])
    return [e for e in ev if e[1] - e[0] <= 1], [e for e in ev if e[1] - e[0] > 1]


def flickers(S, big=10.0, small=2.0, maxlag=8):
    """A region that changes and comes back to the same picture within a few frames (A-B-A).
    One 1-frame excursion is a glitch; two or more within a second is flicker. Both fail: neither is ever
    intended. Slow returns (a caret blinking every ~30 frames, a hover held for a while) are not matched."""
    n = len(S)
    if n < 3:
        return []
    hits = {}
    for lag in range(2, min(maxlag, n - 1) + 1):          # shortest excursions first
        ret = tile_dist(S[lag:], S[:n - lag])
        exc = np.zeros_like(ret)
        for k in range(1, lag):
            exc = np.maximum(exc, tile_dist(S[k:n - lag + k], S[:n - lag]))
        m = (ret < small) & (exc > big) & (exc > 5 * ret)
        for j, ty, tx in zip(*np.nonzero(m)):
            a, b = int(j) + 1, int(j) + lag - 1                # the frames that differ from the picture they return to
            lst = hits.setdefault((int(ty), int(tx)), [])
            if not any(a <= x and y <= b for x, y in lst):     # a longer lag seeing an excursion already found
                lst.append((a, b))
    per_tile = []
    for tile, spans in hits.items():
        spans.sort()
        merged = []
        for a, b in spans:
            if merged and a <= merged[-1][1]:
                merged[-1][1] = max(merged[-1][1], b)
            else:
                merged.append([a, b])
        group = []
        for a, b in merged:
            if group and a - group[-1][-1][1] <= 60:
                group[-1].append([a, b])
            else:
                group.append([[a, b]])
        for g in group:
            per_tile.append({'tiles': {tile}, 'a': g[0][0], 'b': g[-1][1], 'exc': g})
    per_tile.sort(key=lambda e: e['a'])
    events = []
    for e in per_tile:
        for f in events:
            near = any(abs(ty - uy) <= 1 and abs(tx - ux) <= 1 for ty, tx in e['tiles'] for uy, ux in f['tiles'])
            if near and e['a'] <= f['b'] + 2 and f['a'] <= e['b'] + 2:
                f['tiles'] |= e['tiles']
                f['a'], f['b'] = min(f['a'], e['a']), max(f['b'], e['b'])
                f['exc'] = max(f['exc'], e['exc'], key=len)
                break
        else:
            events.append(e)
    out = []
    for e in events:
        ys = [t[0] for t in e['tiles']]
        xs = [t[1] for t in e['tiles']]
        lens = [b - a + 1 for a, b in e['exc']]
        kind = 'flicker' if len(e['exc']) >= 2 else 'glitch'
        out.append({'kind': kind, 'a': e['a'], 'b': e['b'], 'count': len(e['exc']), 'frames': max(lens),
                    'tiles': (min(xs), min(ys), max(xs), max(ys))})
    return out


def vshift(A, B, maxs):
    """dy (px) such that B[y] ~ A[y + dy]: positive = content moved up (scrolled down)."""
    best, base = (0, float('inf')), None
    h = A.shape[0]
    for dy in range(-maxs, maxs + 1):
        a, b = (A[dy:], B[:h - dy]) if dy >= 0 else (A[:dy], B[-dy:])
        if len(a) < h * 0.4:
            continue
        e = float(np.abs(a - b).mean())
        if dy == 0:
            base = e
        if e < best[1]:
            best = (dy, e)
    return best[0], best[1], base


def runs(src, d, S, still=0.6, wide=0.6):
    """Group consecutive frame pairs into runs of the same kind: still / wide (camera-wide) / local."""
    A = tile_dist(S[1:], S[:-1])                          # (n-1, TY, TX)
    act = A > still
    frac = act.mean((1, 2))
    kinds = np.where(frac == 0, 'still', np.where(frac >= wide, 'wide', 'local'))
    out = []
    for i, k in enumerate(kinds):
        if out and out[-1]['kind'] == k:
            r = out[-1]
            r['b'] = i
        else:
            out.append({'kind': str(k), 'a': i, 'b': i, 'mask': np.zeros((TY, TX), bool), 'peak': 0.0})
            r = out[-1]
        r['mask'] |= act[i]
        r['peak'] = max(r['peak'], float(d[i]))
    return out


def describe_local(src, r):
    ys, xs = np.nonzero(r['mask'])
    if not len(ys):
        return None, None
    tb = (int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max()))
    box = src.box(*tb)
    # vertical scroll inside the changed box, measured on the frames just before and after the run
    a, b = r['a'], min(len(src.frames) - 1, r['b'] + 1)
    A, ka = src.full(a)
    B, _ = src.full(b)
    x0, y0 = int(box[0] / ka), int(box[1] / ka)
    x1, y1 = x0 + int(box[2] / ka), y0 + int(box[3] / ka)
    A, B = A[y0:y1, x0:x1], B[y0:y1, x0:x1]
    if A.shape[0] < 12 or A.shape[1] < 12:
        return box, None
    dy, e, base = vshift(A, B, max(2, int(A.shape[0] * 0.45)))
    if base and dy and e < 0.25 * base and abs(dy) >= 2:     # a real scroll explains nearly all of the change
        return box, round(dy * ka, 1)
    return box, None


# ───────────────────────── ffmpeg measurements ─────────────────────────

def blacks(path, d=0.05, pix=0.08):
    r = sh(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-map', '0:v:0', '-vf', f'blackdetect=d={d}:pix_th={pix}', '-an', '-f', 'null', '-'], text=True)
    return [(float(a), float(b)) for a, b in re.findall(r'black_start:([\d.]+)\s+black_end:([\d.]+)', r.stderr)]


def loudness(path):
    r = sh(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-map', '0:a:0', '-af', 'ebur128=peak=true', '-f', 'null', '-'], text=True)
    tail = r.stderr[r.stderr.rfind('Summary:'):]
    i = re.search(r'I:\s+(-?[\d.]+|-inf) LUFS', tail)
    p = re.search(r'Peak:\s+(-?[\d.]+|-inf) dBFS', tail)
    lra = re.search(r'LRA:\s+(-?[\d.]+) LU', tail)
    f = lambda m: float(m.group(1)) if m and m.group(1) != '-inf' else float('-inf')  # noqa: E731
    return f(i), f(p), f(lra)


SRT_TIME = r'(\d+):(\d+):(\d+)[,.](\d+)'


def parse_srt(text):
    out = []
    for blk in re.split(r'\n\s*\n', text.replace('\r', '').strip()):
        m = re.search(SRT_TIME + r'\s*-->\s*' + SRT_TIME, blk)
        if m:
            g = [int(x) for x in m.groups()]
            out.append((g[0] * 3600 + g[1] * 60 + g[2] + g[3] / 1000, g[4] * 3600 + g[5] * 60 + g[6] + g[7] / 1000, blk[m.end():].strip()))
    return out


def embedded_subs(path):
    r = sh(['ffmpeg', '-loglevel', 'error', '-i', path, '-map', '0:s:0', '-f', 'srt', '-'], text=True)
    return parse_srt(r.stdout) if r.returncode == 0 else None


def windows(spec):
    out = []
    for part in (spec or '').split(','):
        if part.strip():
            a, b = part.split('-')
            out.append((float(a), float(b)))
    return out


# ───────────────────────── commands ─────────────────────────

def cmd_video(a):
    res = []

    def add(name, ok, detail, level='FAIL'):
        res.append({'check': name, 'status': 'PASS' if ok else level, 'detail': detail})

    info = probe(a.film)
    v = stream(info, 'video')
    au = stream(info, 'audio')
    subs = stream(info, 'subtitle')
    dur = float(info['format']['duration'])
    if not v:
        sys.exit('no video stream')
    v = v[0]
    w, h, fps = int(v['width']), int(v['height']), rate(v)
    ew, eh = (int(x) for x in a.size.lower().split('x'))
    add('format', (w, h) == (ew, eh) and abs(fps - a.fps) < 0.01 and v.get('pix_fmt') == 'yuv420p',
        f'{w}x{h} @ {fps:.3f} fps, {v.get("codec_name")}/{v.get("pix_fmt")}, {dur:.2f} s')

    fr = decode(a.film)
    d = pair_diff(fr)
    sn, mv = snaps(d)
    add('snaps', not sn, f'{len(sn)} single-frame jumps' + ''.join(f'\n    t={e[0] / fps:6.2f}s  frames {e[0]}-{e[1]}  peak {e[2]:.1f}  local median {e[3]:.2f}' for e in sn))
    if mv:
        add('fast motion', False, f'{len(mv)} runs of >2 frames far above their neighbourhood (check they read as intended moves)'
            + ''.join(f'\n    t={e[0] / fps:6.2f}-{e[1] / fps:6.2f}s  peak {e[2]:.1f}' for e in mv), level='WARN')
    cues_all = json.load(open(a.cues)) if a.cues else []
    clicks = [c['t'] for c in cues_all if c.get('k') == 'click']
    fl = flickers(signatures(fr))
    at_click = [e for e in fl if any(e['a'] / fps - 0.12 <= c <= (e['b'] + 1) / fps + 0.12 for c in clicks)]
    fl = [e for e in fl if e not in at_click]
    add('flicker', not fl, f'{len(fl)} regions that change and come back within a few frames'
        + (f' ({len(at_click)} more at click cues: press feedback, ignored)' if at_click else '')
        + ''.join(f'\n    t={e["a"] / fps:6.2f}-{(e["b"] + 1) / fps:6.2f}s  {e["kind"]} x{e["count"]}  region {tile_box(e["tiles"], w, h)}' for e in fl))

    allow = windows(a.allow_black)
    bl = [(s, e) for s, e in blacks(a.film) if not any(s >= x - 0.02 and e <= y + 0.02 for x, y in allow)]
    add('black frames', not bl, f'{len(bl)} black stretches' + ''.join(f'\n    {s:.2f}-{e:.2f}s' for s, e in bl))

    if au:
        i, tp, lra = loudness(a.film)
        add('loudness', abs(i - a.lufs) <= 1.0 and tp <= a.tp + 0.1, f'{i:.1f} LUFS integrated (target {a.lufs}), true peak {tp:.1f} dBTP (max {a.tp}), LRA {lra:.1f} LU')
    else:
        add('loudness', False, 'no audio stream')

    cues = [c for c in cues_all if c.get('k') == 'vo'] if a.cues else None
    track = embedded_subs(a.film) if subs else None
    if not subs:
        add('subtitle track', a.no_subs_ok, 'no subtitle stream in the file' + (' (allowed)' if a.no_subs_ok else ''))
    else:
        langs = [s.get('tags', {}).get('language', '?') for s in subs]
        add('subtitle track', bool(track), f'{len(subs)} stream(s) {subs[0].get("codec_name")} lang={",".join(langs)}, {len(track or [])} cues')
    sub_list = track if track else (parse_srt(open(a.srt, encoding='utf-8').read()) if a.srt else None)
    if sub_list:
        over = [(x, y) for x, y in zip(sub_list, sub_list[1:]) if y[0] < x[1] - 1e-3]
        add('subtitle overlap', not over, f'{len(over)} overlapping cues' + ''.join(f'\n    {x[2][:16]}… ends {x[1]:.2f}s after next starts {y[0]:.2f}s' for x, y in over))
        if cues is not None:
            starts = [s[0] for s in sub_list]
            miss = [c for c in cues if not any(abs(s - c['t']) <= 0.25 for s in starts)]
            add('subtitles follow narration', not miss and len(sub_list) >= len(cues),
                f'{len(cues)} narration lines, {len(sub_list)} subtitle cues; {len(miss)} lines without a subtitle starting within 0.25 s'
                + ''.join(f'\n    {c.get("v")} at {c["t"]:.2f}s' for c in miss))

    width = max(len(r['check']) for r in res)
    for r in res:
        print(f'{r["status"]:4}  {r["check"]:<{width}}  {r["detail"]}')
    bad = [r for r in res if r['status'] == 'FAIL']
    print(f'\n{"FAIL" if bad else "PASS"}: {len(bad)} failing, {sum(r["status"] == "WARN" for r in res)} to look at')
    if a.json:
        json.dump({'film': a.film, 'results': res}, open(a.json, 'w'), ensure_ascii=False, indent=1)
    return 1 if bad else 0


def cmd_events(a):
    src = Source(a.src, a.t0, a.t1, a.fps)
    fr = src.frames
    d = pair_diff(fr)
    S = signatures(fr)
    sn, _ = snaps(d)
    snap_at = {e[0] - 1 for e in sn} | {e[1] - 1 for e in sn}
    fl = flickers(S)
    print(f'{src.kind} {src.path}: {len(fr)} frames from t={src.t(0):.2f}s, {src.fps:g} fps, regions in {src.units}')
    for r in runs(src, d, S):
        if r['kind'] == 'still' or r['peak'] < 0.3:      # nothing, or encoder noise
            continue
        t0, t1 = src.t(r['a']), src.t(r['b'] + 1)
        n = r['b'] - r['a'] + 1
        tag = ' SNAP' if any(r['a'] <= i <= r['b'] for i in snap_at) else ''
        if r['kind'] == 'wide':
            print(f'  {t0:7.2f}-{t1:7.2f}s  {n:4d}f  wide motion (camera or full-screen change){tag}  peak {r["peak"]:.1f}')
            continue
        box, dy = describe_local(src, r)
        what = f'scroll {dy:+.0f}' if dy is not None else 'change'
        inst = ' instant' if n <= 2 else ''
        print(f'  {t0:7.2f}-{t1:7.2f}s  {n:4d}f  local {what}{inst}{tag}  region {box}  peak {r["peak"]:.1f}')
    presses = set()
    if src.kind == 'take' and os.path.exists(os.path.join(src.path, 'meta.json')):
        mf = json.load(open(os.path.join(src.path, 'meta.json'))).get('frames', [])
        presses = {i - src.first for i in range(1, len(mf)) if mf[i][2] != mf[i - 1][2]}
    for e in fl:
        why = '  (at a pointer press: press feedback?)' if any(e['a'] - 2 <= p <= e['b'] + 2 for p in presses) else ''
        print(f'  {src.t(e["a"]):7.2f}-{src.t(e["b"] + 1):7.2f}s  {e["kind"].upper()} x{e["count"]} (longest excursion {e["frames"]}f)  region {src.box(*e["tiles"])}{why}')
    return 0


def cmd_jumps(a):
    from PIL import Image
    jumps = json.load(open(a.jumps))
    bad = 0
    print(f'{"shot":6} {"t":>6}  {"frames":>11}  fade  changed  extent (w x h)   kind    range  ')
    for j in jumps:
        d = os.path.join(a.takes, j['take'])
        meta = json.load(open(os.path.join(d, 'meta.json'))) if os.path.exists(os.path.join(d, 'meta.json')) else {}
        imgs = []
        for f in (j['from'], j['to']):
            im = Image.open(os.path.join(d, f'f{f:05d}.jpg')).convert('L')
            k = im.width / meta.get('view', {}).get('width', im.width)
            x, y, w, h = (v * k for v in j['crop'])
            box = (max(0, int(x)), max(0, int(y)), min(im.width, int(x + w)), min(im.height, int(y + h)))
            imgs.append(np.asarray(im.crop(box), np.int16))
        ch = np.abs(imgs[1] - imgs[0]) > 24
        frac = float(ch.mean())
        rows, cols = np.nonzero(ch.mean(1) > 0.002)[0], np.nonzero(ch.mean(0) > 0.002)[0]
        ext_h = (rows.max() - rows.min() + 1) / ch.shape[0] if len(rows) else 0.0
        ext_w = (cols.max() - cols.min() + 1) / ch.shape[1] if len(cols) else 0.0
        # calibrated on the approved film's real 3x frames (pbf-v11, exact crops): TALK 67->68 22.3 % large,
        # TALK 308->311 7.3 % (100 % x 68 %) local, TASK 650->712 1.0 % (a 1 %-wide, 97 %-tall scrollbar) local,
        # TASK 729->745 19.0 % large
        if frac > 0.15 or (ext_h >= 0.95 and ext_w >= 0.5):
            kind, lo, hi = 'large', 12, 21
        elif frac <= 0.10:
            kind, lo, hi = 'local', 9, 12
        else:
            kind, lo, hi = 'medium', 9, 21
        ok = lo <= j['fade'] <= hi
        bad += not ok
        print(f'{j["shot"]:6} {j["t"]:6.2f}  {j["from"]:>5}->{j["to"]:<5}  {j["fade"]:>4}  {frac:6.1%}  {ext_w:4.0%} x {ext_h:4.0%}   {kind:6}  {lo}-{hi}  {"PASS" if ok else "FAIL"}')
    print(f'\n{"FAIL" if bad else "PASS"}: {bad} dissolve(s) outside the range for their change')
    return 1 if bad else 0


def cmd_regress(a):
    allow = [tuple(float(x) for x in w.split('-')) for w in a.allow]
    if os.path.isdir(a.old):
        return regress_stills(a)
    fo, fn = decode(a.old), decode(a.new)
    fps = rate(stream(probe(a.new), 'video')[0])
    So, Sn = signatures(fo), signatures(fn)
    n = min(len(So), len(Sn))
    same = np.abs(So[:n] - Sn[:n]).mean((1, 2)) < a.thr
    match = []                                            # the old frame each new frame shows, or None
    for i in range(len(Sn)):
        if i < n and same[i]:
            match.append(i)
            continue
        lo, hi = max(0, i - a.search), min(len(So), i + a.search + 1)
        dist = np.abs(So[lo:hi] - Sn[i]).mean((1, 2))
        best = float(dist.min())
        if best >= a.thr:
            match.append(None)
            continue
        # among the near-best matches, prefer the one that continues the previous frame's playback
        prev = match[-1] if match and match[-1] is not None else i - 1
        cand = np.nonzero(dist <= best + 0.3)[0] + lo
        match.append(int(cand[np.argmin(np.abs(cand - (prev + 1)))]))
    segs = []
    for i, m in enumerate(match):
        if m is None:
            kind = ('changed', None)
        elif i and match[i - 1] == m:
            kind = ('hold', m)
        else:
            kind = ('play', i - m)
        if segs and segs[-1][2] == kind and segs[-1][1] == i - 1:
            segs[-1][1] = i
        else:
            segs.append([i, i, kind])
    print(f'old {len(fo)} frames, new {len(fn)} frames ({(len(fn) - len(fo)) / fps:+.2f}s)')
    bad = 0
    for i0, i1, (k, v) in segs:
        if k == 'play' and v == 0:
            continue
        t0, t1 = i0 / fps, (i1 + 1) / fps
        ok = any(t0 >= x - 0.02 and t1 <= y + 0.02 for x, y in allow)
        if k == 'changed':
            bad += not ok
            print(f'  {t0:7.2f}-{t1:7.2f}s  changed  [{"allowed" if ok else "CHANGED"}]')
        elif k == 'hold':
            print(f'  {t0:7.2f}-{t1:7.2f}s  holds the old frame at {v / fps:.2f}s{"  [allowed]" if ok else ""}')
        else:
            print(f'  {t0:7.2f}-{t1:7.2f}s  same pictures, {v / fps:+.2f}s later than before{"  [allowed]" if ok else ""}')
    print(f'\n{"FAIL" if bad else "PASS"}: {bad} changed ranges outside --allow')
    return 1 if bad else 0


def regress_stills(a):
    from PIL import Image
    names = sorted(os.listdir(a.old))
    bad = 0
    if a.out:
        os.makedirs(a.out, exist_ok=True)
    for nm in names:
        po, pn = os.path.join(a.old, nm), os.path.join(a.new, nm)
        if not os.path.exists(pn) or not nm.lower().endswith(('.png', '.jpg')):
            continue
        io, inn = Image.open(po).convert('RGB'), Image.open(pn).convert('RGB')
        if io.size != inn.size:
            print(f'  {nm}: size {io.size} -> {inn.size}  [CHANGED]')
            bad += 1
            continue
        A, B = np.asarray(io, np.int16), np.asarray(inn, np.int16)
        diff = np.abs(A - B).max(2)
        g = 60
        hh, ww = diff.shape[0] // g, diff.shape[1] // g
        tiles = diff[:hh * g, :ww * g].reshape(hh, g, ww, g).mean((1, 3))
        ys, xs = np.nonzero(tiles > 2.0)
        if not len(ys):
            print(f'  {nm}: identical')
            continue
        bad += 1
        box = [int(xs.min() * g), int(ys.min() * g), int((xs.max() - xs.min() + 1) * g), int((ys.max() - ys.min() + 1) * g)]
        print(f'  {nm}: changed in {box} ({len(ys) / tiles.size:.0%} of the picture)')
        if a.out:
            heat = np.clip(diff * 4, 0, 255).astype(np.uint8)
            sheet = Image.new('RGB', (io.width * 3, io.height), 'white')
            sheet.paste(io, (0, 0))
            sheet.paste(inn, (io.width, 0))
            sheet.paste(Image.fromarray(heat).convert('RGB'), (io.width * 2, 0))
            sheet.resize((sheet.width // 2, sheet.height // 2)).save(os.path.join(a.out, os.path.splitext(nm)[0] + '_before_after_diff.jpg'), quality=88)
    print(f'\n{bad} stills differ')
    return 0


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = p.add_subparsers(dest='cmd', required=True)
    v = sp.add_parser('video')
    v.add_argument('film')
    v.add_argument('--cues')
    v.add_argument('--srt')
    v.add_argument('--size', default='1920x1080')
    v.add_argument('--fps', type=float, default=60)
    v.add_argument('--lufs', type=float, default=-14)
    v.add_argument('--tp', type=float, default=-1)
    v.add_argument('--allow-black', default='')
    v.add_argument('--no-subs-ok', action='store_true')
    v.add_argument('--json')
    e = sp.add_parser('events')
    e.add_argument('src')
    e.add_argument('--from', dest='t0', type=float)
    e.add_argument('--to', dest='t1', type=float)
    e.add_argument('--fps', type=float)
    j = sp.add_parser('jumps')
    j.add_argument('jumps')
    j.add_argument('takes')
    r = sp.add_parser('regress')
    r.add_argument('old')
    r.add_argument('new')
    r.add_argument('--allow', action='append', default=[])
    r.add_argument('--thr', type=float, default=1.5)
    r.add_argument('--search', type=int, default=240)
    r.add_argument('--out')
    a = p.parse_args()
    sys.exit({'video': cmd_video, 'events': cmd_events, 'jumps': cmd_jumps, 'regress': cmd_regress}[a.cmd](a))


if __name__ == '__main__':
    main()
