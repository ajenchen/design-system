#!/usr/bin/env bash
# Real-capture check that capture.cjs keeps everything the product animates by itself on virtual time
# (references/capture.md section 4). It serves self_clocked/index.html (caret, CSS and SMIL spinners, a rAF-driven
# marker, a smooth-scrolling list, a looping video, an iframe and a closed shadow root) and captures it twice:
#   fixed    capture.cjs as shipped            -> every one of them keeps its own clock; the caret goes off exactly 30
#                                                 frames (500 ms) after the click / the last key, also with a
#                                                 selectionchange arriving 5 ms after that key (virtual time only),
#                                                 and after ArrowLeft in the field and in an email input (no
#                                                 readable caret position there)
#                                                 and no caret reported while a range is selected in
#                                                 the email input (caret back on ArrowRight, off 30 after)
#   control  SELF_CLOCK_FIX=0 (the old capture) -> caret, video, rAF, iframe and smooth scroll visibly off
# plus self_clocked/limits.html (animated GIF, indeterminate <progress>) -> reported as SELF-CLOCKED, seen by
# filmcheck cadence; plus self_clocked/layout.html, the layout check every mark runs (filmcheck layout): designed
# cases (ellipsis, scrolling list, carousel, escaping badge, menu, toast …) no error, then each overflow / cut /
# clip / overlap / broken image / uncaught error the take adds named as an error; plus the red side of this gate:
#   mutant   a copy of capture.cjs with ONE lock taken out (self_clocked/make_mutant.cjs raf: requestAnimationFrame)
#            -> the same rule the fixed take is held to must turn red on that animation, for its own reason (the
#            page.clock double step); decided by virtual time, so it is red on a fast machine as on a slow one
# plus the proof that the layout check is read only (BL-216 (7c)): self_clocked/take_layout_readonly.cjs (index.html,
# everything moving, a mark every few frames) captured
#   readonly-on / readonly-on2   twice as shipped (1x)
#   readonly-off / readonly-off2 twice with CAPTURE_LAYOUT=0
#     -> at every frame one with the check on is byte for byte the same f*.jpg as one with it off, and the four are the
#        same at every frame but at most one (the capture repeats itself, so "same frames" can prove anything here at all;
#        CI saw it not repeat one frame, [76], in 2 of 15 runs, the check on or off alike: one capture alone, so with two
#        of each an on / off pair is still the same there; it was the caret restarting on Chromium's selectionchange,
#        fixed in capture.cjs 2026-12-18, see the fixed take's caret rule above). A check that writes does it in both captures with it on:
#        at such a frame no on / off pair is the same, red even if it is one frame
#   (a frame where only the video is one frame off is excused: inside the box the take records, showing the other
#   capture's neighbour frame; the seek lock is +/- 1 frame, check_self_clocked.py video_frame_off)
#   readonly-write               a capture.cjs copy whose check writes (make_mutant.cjs layout-write) -> its frames
#                                differ from both off captures from the first mark on and not before (the proof can fail)
# self_clocked/check_self_clocked.py measures all of it from the frames.
#
# 保證: capture.cjs 把產品自己會動的東西(游標、轉圈、rAF、平滑捲動、影片、iframe、shadow root)鎖在虛擬時間上,鎖不住的報 SELF-CLOCKED;
#       游標重新閃爍只看動作的虛擬時間:點下 / 最後一個鍵 / 文字框與 email 框裡的 ArrowLeft / email 框選取後收合的 ArrowRight 之後剛好 30 格(500 ms)熄,按鍵後 5 ms 才到的 selectionchange 不改它;email 框選取一段字時不回報游標;
#       每個 mark 的版面體檢在真瀏覽器裡把故意做壞的溢出 / 截斷 / 裁切 / 重疊 / 破圖 / 未攔截錯誤判成 error,刻意的設計不判 error;
#       版面體檢只讀不寫:同一個 take 體檢開、關各拍兩次,每一格都有一份開著拍的與一份關著拍的 f*.jpg 逐位元組相同;四份最多一格
#       不全相同(拍攝自己偶爾重現不了一格:CI 15 次有 2 次在第 76 格,體檢開關都發生過;各拍兩次,單獨一份那一格不同時仍有一對開關相同;
#       第 76 格是游標:重新閃爍的時刻跟著 Chromium 在真實時間派發的 selectionchange 走,2026-12-18 已在 capture.cjs 修掉)
#       (影片差一格不算不同 —— 差異全在影片框內、且畫面正是另一次的前一格或後一格;影片靠 seek 鎖時間,精度 ±1 格,fixed 判定同樣容許)
# 紅: 任一種在 fixed 拍攝裡不規律、游標不是動作後剛好 30 格熄,或關掉鎖定的對照組 / 拿掉一道鎖的突變版量不出問題(= 量具失效) → FAIL、exit 1;
#     任一格沒有一對開關逐位元組相同(體檢寫畫面:兩份開著拍的都會寫,即使只寫一格),或四份超過一格不全相同(拍攝不能重現自己 = 量具失效),
#     或會寫畫面的體檢突變沒被抓到 → FAIL、exit 1
# 綠: fixed 全部規律、對照組與突變版都量得出問題、體檢開關每一格都有一對逐位元組相同而寫畫面的突變從第一個 mark 起與兩份關著拍的都不同 → PASS、exit 0;
#     有東西沒跑起來(例:沒有 libvpx 做不出影片) → NOT RUN、exit 3
# CI: .github/workflows/ci.yml 的 verify-browser-film(本機 macOS 沙箱起不了 Chromium,真拍只在 CI)
#
# Needs: node with `playwright` resolvable from scripts/ (the repo's node_modules) and its Chromium
# (`npx playwright install chromium`), python3 with numpy and Pillow, ffmpeg with libvpx for the video part.
# usage: bash scripts/tests/self_clocked.sh <out dir>        (PROBE=1: quick 1x run; the control is then only reported)
# exit: 0 all ok, 1 a check failed, 2 the mutant could not be made, 3 something could not run (printed as NOT RUN)
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
SCRIPTS="$(cd "$HERE/.." && pwd)"
OUT="$(mkdir -p "$1" && cd "$1" && pwd)"
PORT="${PORT:-5199}"
python3 -c 'import numpy, PIL' 2>/dev/null || { echo "needs python3 with numpy and Pillow"; exit 3; }

PAGE="$OUT/page"
mkdir -p "$PAGE"
cp "$HERE/self_clocked/index.html" "$HERE/self_clocked/frame.html" "$HERE/self_clocked/limits.html" "$HERE/self_clocked/layout.html" "$PAGE/"
python3 -I "$HERE/self_clocked/make_assets.py" "$PAGE"

# a server that answers range requests: capture.cjs locks the video by seeking it, and Chromium seeks only what the
# server serves in ranges (python3 -m http.server does not: every seek landed on 0, the video never moved; serve.py)
python3 -I "$HERE/self_clocked/serve.py" "$PORT" "$PAGE" > "$OUT/server.log" 2>&1 &
SERVER=$!
trap 'kill "$SERVER" 2>/dev/null || true' EXIT
for _ in $(seq 1 50); do
  node -e "fetch('http://127.0.0.1:$PORT/index.html').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))" && break
  sleep 0.2
done
export BASE_URL="http://127.0.0.1:$PORT/"

echo "== capture: fixed"
node "$SCRIPTS/capture.cjs" "$HERE/self_clocked/take_self_clocked.cjs" "$OUT/fixed" 2>&1 | tee "$OUT/fixed.log"
echo "== capture: control (SELF_CLOCK_FIX=0)"
SELF_CLOCK_FIX=0 node "$SCRIPTS/capture.cjs" "$HERE/self_clocked/take_self_clocked.cjs" "$OUT/control" 2>&1 | tee "$OUT/control.log"
echo "== capture: limits"
node "$SCRIPTS/capture.cjs" "$HERE/self_clocked/take_limits.cjs" "$OUT/limits" 2>&1 | tee "$OUT/limits.log"
echo "== capture: limits, control (SELF_CLOCK_FIX=0: no page scan for data: / blob: images)"
SELF_CLOCK_FIX=0 node "$SCRIPTS/capture.cjs" "$HERE/self_clocked/take_limits.cjs" "$OUT/limits-control" 2>&1 | tee "$OUT/limits-control.log"
echo "== capture: layout (the layout check on a page made to overflow)"
node "$SCRIPTS/capture.cjs" "$HERE/self_clocked/take_layout.cjs" "$OUT/layout" 2>&1 | tee "$OUT/layout.log"
# the mutants are copies that live outside scripts/, so tell node where the repo's playwright is
PW_MODULES="$(cd "$SCRIPTS" && node -p "require('path').dirname(require('path').dirname(require.resolve('playwright/package.json')))")"
echo "== capture: mutant (a copy of capture.cjs without the rAF lock)"
mkdir -p "$OUT/mutant"
node "$HERE/self_clocked/make_mutant.cjs" "$SCRIPTS/capture.cjs" "$OUT/mutant/capture.cjs" raf || exit 2
cp "$SCRIPTS/playwright_launch.cjs" "$OUT/mutant/" # capture.cjs launches through it (BL-613)
NODE_PATH="$PW_MODULES" node "$OUT/mutant/capture.cjs" "$HERE/self_clocked/take_mutant.cjs" "$OUT/mutant" 2>&1 | tee "$OUT/mutant.log"
echo "== capture: the layout check is read only (the same take with it on twice, off twice, and a copy whose check writes)"
# at 1x (PROBE=1): what the check reads and writes does not depend on the scale, and four 3x takes would add minutes
RO="$HERE/self_clocked/take_layout_readonly.cjs"
PROBE=1 node "$SCRIPTS/capture.cjs" "$RO" "$OUT/readonly-on" 2>&1 | tee "$OUT/readonly-on.log"
PROBE=1 node "$SCRIPTS/capture.cjs" "$RO" "$OUT/readonly-on2" 2>&1 | tee "$OUT/readonly-on2.log"
PROBE=1 CAPTURE_LAYOUT=0 node "$SCRIPTS/capture.cjs" "$RO" "$OUT/readonly-off" 2>&1 | tee "$OUT/readonly-off.log"
PROBE=1 CAPTURE_LAYOUT=0 node "$SCRIPTS/capture.cjs" "$RO" "$OUT/readonly-off2" 2>&1 | tee "$OUT/readonly-off2.log"
mkdir -p "$OUT/readonly-write"
node "$HERE/self_clocked/make_mutant.cjs" "$SCRIPTS/capture.cjs" "$OUT/readonly-write/capture.cjs" layout-write || exit 2
cp "$SCRIPTS/playwright_launch.cjs" "$OUT/readonly-write/"
PROBE=1 NODE_PATH="$PW_MODULES" node "$OUT/readonly-write/capture.cjs" "$RO" "$OUT/readonly-write" 2>&1 | tee "$OUT/readonly-write.log"

echo "== check"
# into check.log as well: the judgement is kept with the capture logs (CI uploads *.log), and ci.yml's memory probe, which
# names the part running by the newest *.log, says "check" here instead of the last capture (2026-12-04: the judge's
# memory showed up under "readonly-write"). Under pipefail the exit is still the judge's.
python3 -I "$HERE/self_clocked/check_self_clocked.py" "$OUT" 2>&1 | tee "$OUT/check.log"
