#!/usr/bin/env bash
# A dark product stays dark while a list scrolls (scrollFx): the example story's takes with their colours inverted, the
# moment its answer scrolls in, drawn by two engines from the same takes.
#
# 保證: 介面是深色時,scrollFx 捲動中段(舊內容淡出、新內容淡入)的底色是那塊區域自己的底色,不會閃白
#       (core/background.ts;捲動區右側 60% 的平均亮度,中段不得比捲動前、捲動後兩格都亮 8 級以上)
# 紅: 這個引擎的中段比前後都亮 → exit 1;對照組(底色寫死成白色的舊引擎)沒被判成閃白 → exit 1(量法本身失效)
# 綠: 這個引擎不閃、舊引擎被抓到 → exit 0
# CI: golden_check.sh 最後一步(ci.yml 的 verify-browser-film)
#
# usage: GOLDEN_DEPS=<node_modules> bash dark_scroll.sh <engine that fills white> <this engine> <empty out dir>
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
[ $# -eq 3 ] || { echo "usage: dark_scroll.sh <old engine dir> <new engine dir> <empty out dir>"; exit 2; }
ENGINE="$(cd "$2" && pwd -P)"
bash "$HERE/golden_prepare.sh" "$1" "$2" "$3" > /dev/null
OUT="$(cd "$3" && pwd -P)"
for side in old new; do
  python3 -I - "$OUT/$side/cap/out" <<'PY'
import glob, sys
from PIL import Image, ImageOps
files = glob.glob(sys.argv[1] + '/story_flow/*.jpg')
assert files, 'no story_flow frames'
for p in files:
    ImageOps.invert(Image.open(p).convert('RGB')).save(p, quality=92)
PY
done
# five moments of the scroll: just before it, at 35 / 44 / 52 % of it, just after it
read -r -a TIMES <<< "$(node --input-type=module - "$ENGINE" <<'JS'
const e = process.argv[2]
const { default: story } = await import(`${e}/src/story/example.story.ts`)
const { timeline } = await import(`${e}/src/core/cues.ts`)
const shot = timeline(story).find((x) => x.s.scrollFx), fx = shot.s.scrollFx
const card = shot.s.card ? shot.s.card.hold + shot.s.card.unfold : 0
const body = shot.start / 60 + card // the take's own second 0
console.log([-0.05, 0.35, 0.44, 0.52, 1.05].map((u) => (body + fx.at + u * fx.dur).toFixed(3)).join(' '))
JS
)"
[ "${#TIMES[@]}" -eq 5 ] && [[ "${TIMES[*]}" != *NaN* ]] || { echo "dark_scroll: no scrollFx moment found in the example story"; exit 1; }
set +e
bash "$HERE/golden_engine.sh" "$OUT/old" "$OUT/new" "${TIMES[@]}" > "$OUT/engine.log" 2>&1 # exit 1 is expected: the two engines differ here
set -e
python3 -I - "$OUT" "${TIMES[@]}" <<'PY'
import sys
import numpy as np
from PIL import Image
out, times = sys.argv[1], sys.argv[2:]
rise = {}
for side in ('old', 'new'):
    m = []
    for t in times:
        g = np.asarray(Image.open(f'{out}/{side}/golden-{side}/t{t.rjust(5, "0")}.png').convert('L'), float)
        m.append(g[:, int(g.shape[1] * 0.4):].mean())
    rise[side] = max(m[1:4]) - max(m[0], m[4])
    print(f'dark scroll, {side} engine: mean level ' + ' '.join(f'{x:.1f}' for x in m) + f'  -> middle {rise[side]:+.1f} over the brighter end')
if rise['old'] <= 8:
    sys.exit('DARK SCROLL: the engine that fills white was not caught (the measure cannot fail)')
if rise['new'] > 8:
    sys.exit('DARK SCROLL: the picture flashes brighter in the middle of the scroll')
print('DARK SCROLL: no flash; the white fill of the old engine is caught')
PY
