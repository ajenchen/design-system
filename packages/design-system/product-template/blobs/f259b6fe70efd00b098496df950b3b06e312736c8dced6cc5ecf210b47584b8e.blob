#!/usr/bin/env bash
# Self-test for bundle_project.sh: what a film folder already holds is never lost, and the product copy can be rebuilt
# from the patch alone, files added in the copy included. No network, no browser.
#
# 保證: 收檔不會弄丟 docs/film/<片名>/ 裡已有的回饋紀錄和副本修改;副本新增的檔(含圖片、檔名有空白)套回 repo.patch 後內容一致
# 紅: 工作夾沒有回饋紀錄時目的地那一列不見、工作夾少了舊的原話或沒套回舊修改卻照收、套回後新增檔內容不同、收檔動到副本的暫存區 → 逐項印 FAIL、exit 1
# 綠: 以上都沒發生,且只改狀態欄或追加新列仍收得進去 → PASS、exit 0
# usage: bash packages/design-system/ds-canonical/skills/product-story-film/scripts/tests/test_bundle_project.sh [scratch dir]
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
BUNDLE="${BUNDLE_SCRIPT:-$HERE/../bundle_project.sh}"
T="$(mktemp -d "${1:-${TMPDIR:-/tmp}}/bundle-test.XXXXXX")"
ok=1
fail() { echo "FAIL: $*"; ok=0; }
g() { git -c user.name=test -c user.email=test@example.invalid -c commit.gpgsign=false "$@"; }
bundle() { bash "$BUNDLE" "$1" "$2" > "$T/out.log" 2>&1; }

# a product, and the copy the film works in: one changed file, one staged, three new (a space in a name, an image)
mkdir -p "$T/product"
g -C "$T/product" init -q
printf 'one\n' > "$T/product/a.txt"; printf 'two\n' > "$T/product/b.txt"; printf 'ignored/\n' > "$T/product/.gitignore"
g -C "$T/product" add . && g -C "$T/product" commit -qm base
WD="$T/work"; mkdir -p "$WD/notes" "$WD/cap/takes"
g clone -q "$T/product" "$WD/repo-copy"
C="$WD/repo-copy"
printf 'one changed\n' > "$C/a.txt"
printf 'two staged\n' > "$C/b.txt"; g -C "$C" add b.txt
mkdir -p "$C/src/new" "$C/ignored"
printf 'export const demo = 1\n' > "$C/src/new/demo.ts"
printf 'name with a space\n' > "$C/src/new/demo data.txt"
printf '\211PNG\r\n\032\n\000\001\002' > "$C/src/new/pic.png"
printf 'junk\n' > "$C/ignored/junk.txt"
HEAD_ROWS='# Owner feedback log\n\n| date | verbatim | understood as | fix | status |\n|---|---|---|---|---|\n'
printf "$HEAD_ROWS"'| 2030-01-01 | 原話一 | 理解 | 修法 | open |\n' > "$WD/notes/owner-feedback.md"

before="$(g -C "$C" status --porcelain)"
OUT="$T/docs/film/demo"
bundle "$WD" "$OUT" || { fail "the first bundle exited non-zero"; cat "$T/out.log"; }
[ "$before" = "$(g -C "$C" status --porcelain)" ] || fail "bundling changed the product copy's index"
grep -q '原話一' "$OUT/owner-feedback.md" 2>/dev/null || fail "the feedback row did not arrive"

# rebuild the copy from the commit + patch
g clone -q "$T/product" "$T/rebuilt"
if g -C "$T/rebuilt" apply "$OUT/notes/repo.patch" 2> "$T/apply.log"; then
  for f in a.txt b.txt src/new/demo.ts "src/new/demo data.txt" src/new/pic.png; do
    cmp -s "$C/$f" "$T/rebuilt/$f" || fail "rebuilt copy differs from the film's copy: $f"
  done
  [ ! -e "$T/rebuilt/ignored/junk.txt" ] || fail "an ignored file was packed"
else
  fail "repo.patch does not apply: $(cat "$T/apply.log")"
fi

# a new session: the workdir has no feedback log yet
WD2="$T/work2"; mkdir -p "$WD2/notes"
bundle "$WD2" "$OUT" || { fail "a workdir without a feedback log exited non-zero"; cat "$T/out.log"; }
grep -q '原話一' "$OUT/owner-feedback.md" || fail "an empty log replaced the owner's feedback"
grep -q '原話一' "$WD2/notes/owner-feedback.md" || fail "the saved log was not brought back into the workdir"

# the status of a row changes and a row is added: normal work, goes in
printf "$HEAD_ROWS"'| 2030-01-01 | 原話一 | 理解 | 修法二 | done |\n| 2030-01-02 | 原話二 | 理解 | 修法 | open |\n' > "$WD2/notes/owner-feedback.md"
bundle "$WD2" "$OUT" || { fail "an updated log was refused"; cat "$T/out.log"; }
grep -q '原話二' "$OUT/owner-feedback.md" && grep -q '修法二 | done' "$OUT/owner-feedback.md" || fail "the updated log did not arrive"

# a log that lost an earlier row: refused, nothing written
printf "$HEAD_ROWS"'| 2030-01-03 | 原話三 | 理解 | 修法 | open |\n' > "$WD2/notes/owner-feedback.md"
if bundle "$WD2" "$OUT"; then fail "a log without the owner's earlier rows was accepted"; fi
grep -q '原話一' "$OUT/owner-feedback.md" && grep -q '原話二' "$OUT/owner-feedback.md" || fail "the refused bundle still replaced the log"

# a fresh copy where the saved patch was never applied: refused, the saved patch stays
WD3="$T/work3"; mkdir -p "$WD3/notes"; g clone -q "$T/product" "$WD3/repo-copy"
cp "$OUT/notes/repo.patch" "$T/saved.patch"
if bundle "$WD3" "$OUT"; then fail "an unpatched copy replaced the saved patch"; fi
cmp -s "$T/saved.patch" "$OUT/notes/repo.patch" || fail "the saved patch changed"

if [ "$ok" = 1 ]; then echo "PASS: bundle_project.sh keeps the feedback log and packs every change of the product copy"; else echo "kept for inspection: $T"; exit 1; fi
