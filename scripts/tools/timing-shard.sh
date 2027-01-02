#!/bin/bash
# 表格反應快慢的整張表分四台量:一台從空機器開始只量一種時候(整張一次要一小時上下,一份約 12–20 分,另加備料約 5 分)。
#
# 用法:bash timing-shard.sh <open|scrolling|stopped|idle> <起點完整提交> <修後完整提交> <更早一版完整提交,不比就給 -> [工作資料夾]
#   例:bash timing-shard.sh stopped 311b7756…(40 字) 8f930e0b…(40 字) 2f991b84…(40 字) > out.log 2>&1
#   新的提交請換一個工作資料夾;同一個資料夾、同樣的提交再跑一次會沿用建好的。時候給 prep 只備料、不量。
#   空機器上沒有這支檔:整份貼進去存檔再跑。跑的時候那台不要做別的事。
# 交回:<工作資料夾>/<時候>.b64(收據壓成一行、gzip、base64)與螢幕上印的 sha256。
# 收的人:base64 -d open.b64 | gunzip > open.json;sha256sum open.json 要等於對方印的;四份都齊 →
#   node scripts/tools/state-compare.mjs --timing --merge=open.json,scrolling.json,stopped.json,idle.json --receipt=whole.json
# 只准照時候切:同一種時候的操作共用一頁,照操作切就不是同一種量法(--merge 會擋)。同一份裡新舊版由工具同一輪輪流量,不跨機器比。
set -u
WHEN=${1:-} BASE=${2:-} HEAD=${3:-} REF=${4:-} WORK=${5:-$HOME/timing-shard}
say() { echo "[$(date -u +%H:%M:%S)] $*"; }
stop() { say "停:$*"; exit 1; }
case $WHEN in open | scrolling | stopped | idle | prep) ;; *) stop "第一個要是 open / scrolling / stopped / idle / prep" ;; esac
SIDES="base:$BASE head:$HEAD"; [ "$REF" = - ] || SIDES="$SIDES ref:$REF"
for side in $SIDES; do [[ ${side#*:} =~ ^[0-9a-f]{40}$ ]] || stop "${side%%:*} 要完整 40 字的提交"; done
[ -d /opt/node-v24.14.0/bin ] && export PATH=/opt/node-v24.14.0/bin:$PATH
mkdir -p "$WORK" && cd "$WORK" && WORK=$PWD || stop "開不了 $WORK"
[ -d src ] || git clone -q https://github.com/ajenchen/design-system.git src || stop "clone 失敗"
for side in $SIDES; do
  name=${side%%:*} commit=${side#*:}
  git -C src cat-file -e "$commit^{commit}" 2>/dev/null || git -C src fetch -q origin "$commit" || stop "拿不到 $commit"
  [ -d "$name" ] || git -C src worktree add -q --detach "$WORK/$name" "$commit" || stop "開不了 $name"
  [ "$(git -C "$name" rev-parse HEAD)" = "$commit" ] || stop "$name 不是 $commit,換一個工作資料夾"
done
build() {
  cd "$WORK/$1" && { [ -f storybook-static/build-info.json ] || { npm ci --prefer-offline --no-audit --no-fund && npm run build:lib && npm run build-storybook; }; } >"$WORK/$1.log" 2>&1
  echo $? >"$WORK/$1.exit"
}
say "裝套件與建置"
for side in $SIDES; do build "${side%%:*}" & done; wait
for side in $SIDES; do
  name=${side%%:*}
  [ "$(cat "$name.exit")" = 0 ] || stop "$name 建置失敗,看 $WORK/$name.log"
  info=$(node -e 'const b = JSON.parse(require("fs").readFileSync(process.argv[1])); console.log(b.commit, b.dirty.length, b.manifest.sha256)' "$name/storybook-static/build-info.json")
  say "$name $info"
  case $info in "${side#*:} 0 "*) ;; *) stop "$name 的建置不是 ${side#*:},或有沒提交的改動" ;; esac
done
cd head || stop "沒有 head"
export GOVERNANCE_BROWSER_REQUIRED=1
PLAYWRIGHT_BROWSERS_PATH=0 npx --no-install playwright install chromium >"$WORK/browser.log" 2>&1 || stop "瀏覽器裝不起來,看 $WORK/browser.log"
export PLAYWRIGHT_BROWSERS_PATH=$PWD/node_modules/playwright-core/.local-browsers
[ "$WHEN" = prep ] && { say "備料完成"; exit 0; }
# 等建置的負載退掉再量
for _ in $(seq 60); do [ "$(awk '{ print ($1 < 0.8) }' /proc/loadavg)" = 1 ] && break; sleep 5; done
say "開始量 $WHEN(負載 $(cut -d' ' -f1 /proc/loadavg),$(nproc) 核)"
REF_ARG=(); [ "$REF" = - ] || REF_ARG=(--ref="$WORK/ref/storybook-static")
node scripts/tools/state-compare.mjs --timing --states="$WHEN" --base="$WORK/base/storybook-static" --head="$WORK/head/storybook-static" "${REF_ARG[@]}" --receipt="$WORK/$WHEN.json" >"$WORK/$WHEN.log" 2>&1
code=$?
tail -25 "$WORK/$WHEN.log"
[ -f "$WORK/$WHEN.json" ] || stop "沒有收據(結束碼 $code),看 $WORK/$WHEN.log"
node -e 'const fs = require("fs"), one = Buffer.from(JSON.stringify(JSON.parse(fs.readFileSync(process.argv[1] + ".json")))), text = require("zlib").gzipSync(one, { level: 9 }).toString("base64"); fs.writeFileSync(process.argv[1] + ".b64", text); console.log("sha256", require("crypto").createHash("sha256").update(one).digest("hex"), "base64 字數", text.length)' "$WORK/$WHEN"
say "量完,結束碼 $code"
exit $code
