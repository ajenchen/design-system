#!/usr/bin/env bash
# Self-test for init_project.sh on the machine it runs on (macOS and Linux): the real script runs end to end with npm
# replaced by a stub (no network; it refuses versions that are not published, like the registry), into a workdir whose path has a space, a '#' and CJK characters. It must fill every
# __WORKDIR__ placeholder with that exact path and exit 0.
#
# 保證: init_project.sh 在跑它的這台機器(CI 的 verify-static 是 Linux;本機 macOS)把每個 __WORKDIR__ 換成工作資料夾的完整路徑並 exit 0
#       引擎用哪一版設計系統跟著產品鎖的走(引擎自己不帶版本,2026-12-22 BL-271:釘死的舊版 154 每次發版都過期);引擎的 lucide-react 釘版 = 本 repo 鎖檔那一版(CI 驗的就是它)
#       在設計系統自己的 repo 裡(workspace 連結)裝的是本地打包的那一份,這一版還沒發布也裝得起來
# 紅: 沒換乾淨、Film.tsx 的 ROOT 不是該路徑、安裝那一步沒跑到、cap/capture.cjs 或它要的 cap/playwright_launch.cjs 沒複製、或 init 非 0 結束 → 逐項印 FAIL、exit 1
#     產品鎖 9.9.9 時沒寫進引擎、產品不用設計系統時還是裝了一版、沒給產品時沒讀 skill 所在 repo 的版本、連結的版本還沒發布就去 registry 要而裝不起來、引擎又自己釘了設計系統版本、lucide-react 兩邊不同版 → 同樣逐項印
# 綠: 以上全部成立 → PASS、exit 0
# usage: bash packages/design-system/ds-canonical/skills/product-story-film/scripts/tests/test_init_project.sh [scratch dir]
# Control (run once by hand, 2026-12-01 on macOS): the previous line 19 (`xargs -r sed -i "s#…#…#g"`) fails this test,
# because macOS sed reads the expression as the backup suffix and exits 1.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
INIT="${INIT_SCRIPT:-$HERE/../init_project.sh}"
T="$(mktemp -d "${1:-${TMPDIR:-/tmp}}/init-test.XXXXXX")"
[ -n "$T" ] && [ -d "$T" ] || { echo "FAIL: mktemp gave no folder"; exit 1; }
mkdir -p "$T/bin"
cat > "$T/bin/npm" <<STUB
#!/usr/bin/env bash
# npm stand-in: logs every call; pack writes the tarball; pkg set writes package.json; install and ci fail with
# ETARGET when the design system is asked for at a version that is not published (only 9.9.9 is)
echo "npm \$*" >> "$T/npm.log"
case "\$1" in
  pack) v="\$(node -p "require(process.argv[1] + '/package.json').version" "\$2")"; while [ "\$1" != --pack-destination ]; do shift; done
        : > "\$2/qijenchen-design-system-\$v.tgz"; echo "qijenchen-design-system-\$v.tgz" ;;
  pkg)  node -e "const fs = require('fs'), p = JSON.parse(fs.readFileSync('package.json')), [k, v] = process.argv[1].split('=')
          p.dependencies[k.replace('dependencies.', '')] = v; fs.writeFileSync('package.json', JSON.stringify(p, null, 2))" "\$3" ;;
  install | ci) node -e "const v = require(process.cwd() + '/package.json').dependencies['@qijenchen/design-system'] || ''
          if (v.startsWith('file:') ? !require('fs').existsSync(v.slice(5)) : v && v !== '9.9.9') { console.error('npm error code ETARGET: no matching version for ' + v); process.exit(1) }" ;;
esac
STUB
chmod +x "$T/bin/npm"
WD="$T/影片 #1 work"

ok=1
if ! PATH="$T/bin:$PATH" bash "$INIT" "$WD" > "$T/out.log" 2>&1; then
  echo "FAIL: init_project.sh exited non-zero"; cat "$T/out.log"; ok=0
fi
WDABS="$(cd "$WD" 2>/dev/null && pwd || echo "$WD")"
left="$(grep -rl '__WORKDIR__' "$WD/video" 2>/dev/null || true)"
if [ -n "$left" ]; then echo "FAIL: placeholder left in:"; echo "$left"; ok=0; fi
if ! grep -qF "'/@fs$WDABS/cap/out'" "$WD/video/src/Film.tsx" 2>/dev/null; then
  echo "FAIL: Film.tsx ROOT does not carry the workdir path"; grep -n "ROOT = " "$WD/video/src/Film.tsx" 2>/dev/null || true; ok=0
fi
if ! grep -q '^npm ' "$T/npm.log" 2>/dev/null; then echo "FAIL: the install step never ran (npm stub not called)"; ok=0; fi
[ -f "$WD/cap/capture.cjs" ] || { echo "FAIL: cap/capture.cjs not copied"; ok=0; }
[ -f "$WD/cap/playwright_launch.cjs" ] || { echo "FAIL: cap/playwright_launch.cjs not copied (capture.cjs requires it)"; ok=0; }

# Which design system the engine installs. The stub npm only logs, so the version it was asked for is read from the log.
ENGINE="$HERE/../../assets/engine/package.json"
DS_ROOT="$(cd "$HERE" && git rev-parse --show-toplevel)"
dep() { node -p "require('$1').dependencies['$2'] || ''"; }
[ -z "$(dep "$ENGINE" @qijenchen/design-system)" ] || { echo "FAIL: the engine pins its own @qijenchen/design-system again"; ok=0; }
asked() { sed -n 's/^npm pkg set dependencies\.@qijenchen\/design-system=//p' "$T/npm.log"; }
own="$(node -p "require('$DS_ROOT/packages/design-system/package.json').version")"
# this repo links the design system, and the version it carries is not published while it is being developed
[ "$(asked)" = "file:vendor/qijenchen-design-system-$own.tgz" ] || { echo "FAIL: without a product repo the engine asked for '$(asked)', not the local package $own (the repo this skill is in)"; ok=0; }
[ -f "$WD/video/vendor/qijenchen-design-system-$own.tgz" ] || { echo "FAIL: the local design system was not packed into video/vendor"; ok=0; }
: > "$T/npm.log"
PATH="$T/bin:$PATH" bash "$INIT" "$WD" > "$T/again.log" 2>&1 || { echo "FAIL: a second run exited non-zero"; cat "$T/again.log"; ok=0; }
grep -q '^npm ci ' "$T/npm.log" && ! grep -q '^npm pack ' "$T/npm.log" || { echo "FAIL: a second run did not reuse the packed design system: $(tr '\n' ';' < "$T/npm.log")"; ok=0; }
try_product() { # <name> <package-lock.json content> <expected version>
  mkdir -p "$T/$1"; printf '%s' "$2" > "$T/$1/package-lock.json"; : > "$T/npm.log"
  PATH="$T/bin:$PATH" bash "$INIT" "$T/work-$1" "$T/$1" > "$T/$1.log" 2>&1 || { echo "FAIL: init_project.sh exited non-zero for $1"; cat "$T/$1.log"; ok=0; }
  [ "$(asked)" = "$3" ] || { echo "FAIL: $1: the engine asked for '$(asked)', expected '$3'"; ok=0; }
}
try_product product-with-ds '{"packages":{"node_modules/@qijenchen/design-system":{"version":"9.9.9"}}}' 9.9.9
try_product product-without-ds '{"packages":{"node_modules/react":{"version":"19.3.1"}}}' ''
grep -q '^no @qijenchen/design-system in ' "$T/product-without-ds.log" || { echo "FAIL: a product without the design system is not told to swap the tokens import"; ok=0; }
locked="$(node -p "require('$DS_ROOT/package-lock.json').packages['node_modules/lucide-react'].version")"
[ "$(dep "$ENGINE" lucide-react)" = "$locked" ] || { echo "FAIL: the engine pins lucide-react $(dep "$ENGINE" lucide-react), the repo's CI checks it with $locked: update assets/engine/package.json and its lock"; ok=0; }

if [ "$ok" = 1 ]; then echo "PASS: init_project.sh filled every placeholder with \"$WDABS\""; else echo "kept for inspection: $T"; exit 1; fi
