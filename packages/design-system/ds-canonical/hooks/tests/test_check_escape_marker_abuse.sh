#!/bin/bash
# Tests for check_escape_marker_abuse.sh(P0 BLOCKER;舊註「user 2026-05-27 verbatim「不亂加 escape markers — 加就跳 enforcement」」
# 出處未能查證,見 hook 檔頭。2026-11-27 r72 起超過額度改要求具體理由,見下方 Q-series)
#
# Hook 規則(PreToolUse,Edit / Write / MultiEdit):
#   Scope gate:
#     - tool_name ∈ {Edit, Write, MultiEdit} 才檢查(其他 tool → exit 0)
#     - file_path 必 match /(apps|consumer)/...(tsx|ts)$(consumer fork-user code)
#     - file_path 含 packages/design-system/src/ → 排除(DS 有 legit exception)
#     - content 取自 tool_input.new_string // tool_input.content;空 → exit 0
#   BLOCK(exit 2)condition:
#     - DISTINCT escape-marker types ≥ 3  OR
#     - TOTAL escape-marker occurrences ≥ 5
#   Override:GOVERNANCE_BYPASS_ESCAPE_MARKER_AUDIT=1 → exit 0(audit-logged)。
#
# Negative-case 斷言用「EXIT != 2(未 block)」為契約,不假設 stderr 全 silent:
#   hook clean-input path 有 cosmetic `0\n0: integer expression expected` stderr
#   noise(latent bug,見 hookBugFound),但 block 決策正確(exit 0)。測試斷言
#   正確 block 行為,不遷就 noise。

set -u

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOOK="$SCRIPT_DIR/../check_escape_marker_abuse.sh"

if [ ! -x "$HOOK" ]; then
  echo "FATAL: hook not executable: $HOOK"
  exit 1
fi

PASS=0
FAIL=0
FAILED_TESTS=""

# TMP_DIR for any hook state(_log-fire.sh writes under GOVERNANCE_PROJECT_DIR)
TMP_DIR=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
[ -n "${TMP_DIR:-}" ] && [ -d "$TMP_DIR" ] || { echo "❌ mktemp -d failed(TMP_DIR;TMPDIR=${TMPDIR:-unset});fixture unavailable" >&2; exit 1; }
trap 'rm -rf "$TMP_DIR"' EXIT
export GOVERNANCE_PROJECT_DIR="$TMP_DIR"
mkdir -p "$TMP_DIR/.claude/logs"
mkdir -p "$TMP_DIR/apps/template/src"

# run_hook: feed JSON payload to hook via stdin
#   $1 tool_name  $2 file_path  $3 content-field-name(content|new_string)  $4 content
run_hook() {
  local tool="$1"; local fp="$2"; local field="$3"; local content="$4"
  local payload
  payload=$(jq -n --arg t "$tool" --arg fp "$fp" --arg c "$content" --arg f "$field" \
    '{hook_event_name:"PreToolUse", tool_name:$t, tool_input:({file_path:$fp} + {($f):$c})}')
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  printf '%s' "$payload" | bash "$HOOK" >"$STDOUT" 2>"$STDERR"
  EXIT=$?
  set -e
  STDERR_TEXT=$(cat "$STDERR" 2>/dev/null)
  rm -f "$STDOUT" "$STDERR"
}

# run_hook_bypass: same but with GOVERNANCE_BYPASS_ESCAPE_MARKER_AUDIT=1
run_hook_bypass() {
  local tool="$1"; local fp="$2"; local field="$3"; local content="$4"
  local payload
  payload=$(jq -n --arg t "$tool" --arg fp "$fp" --arg c "$content" --arg f "$field" \
    '{hook_event_name:"PreToolUse", tool_name:$t, tool_input:({file_path:$fp} + {($f):$c})}')
  STDOUT=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX"); STDERR=$(mktemp "${TMPDIR:-/tmp}/ht.XXXXXXXX")
  set +e
  printf '%s' "$payload" | GOVERNANCE_BYPASS_ESCAPE_MARKER_AUDIT=1 bash "$HOOK" >"$STDOUT" 2>"$STDERR"
  EXIT=$?
  set -e
  STDERR_TEXT=$(cat "$STDERR" 2>/dev/null)
  rm -f "$STDOUT" "$STDERR"
}

# expect_block: exit 2 + needle in stderr
expect_block() {
  local name="$1"; local needle="$2"
  if [ "$EXIT" = "2" ] && echo "$STDERR_TEXT" | grep -qF "$needle"; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (expected BLOCK exit=2 + '$needle', got exit=$EXIT)"
    echo "  --- stderr ---"; echo "$STDERR_TEXT" | sed 's/^/    /'; echo "  --- end ---"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"
  fi
}

# expect_not_block: NOT blocked(exit != 2)。contract = 不擋;允許 cosmetic stderr。
expect_not_block() {
  local name="$1"
  if [ "$EXIT" != "2" ]; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (expected NOT blocked, got exit=2 BLOCKER)"
    echo "  --- stderr ---"; echo "$STDERR_TEXT" | sed 's/^/    /'; echo "  --- end ---"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"
  fi
}

expect_pass() {
  local name="$1"
  if [ "$EXIT" = "0" ]; then
    echo "  PASS  $name"; PASS=$((PASS+1))
  else
    echo "  FAIL  $name (expected exit=0, got exit=$EXIT)"
    echo "  --- stderr ---"; echo "$STDERR_TEXT" | sed 's/^/    /'; echo "  --- end ---"
    FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"
  fi
}

CONSUMER="/repo/apps/template/src/App.tsx"
BLOCK_NEEDLE="ESCAPE-MARKER-ABUSE BLOCKER"

echo "=== check_escape_marker_abuse tests ==="

# ---------- POSITIVE cases(SHOULD block)----------

# P1. 3 distinct markers(DISTINCT>=3 path)→ BLOCK
C_3DISTINCT='// @ds-misuse-allow legacy grid
import { Button } from "@qijenchen/design-system";
// @story-baseline-allow snapshot drift
export const App = () => <Button />;
// @consumer-catalog-allow custom icon
export const Foo = 1;'
run_hook "Write" "$CONSUMER" "content" "$C_3DISTINCT"
expect_block "P1. 3 distinct markers → BLOCK (DISTINCT>=3)" "$BLOCK_NEEDLE"

# P2. 5 occurrences of SAME marker(TOTAL>=5 path, DISTINCT=1)→ BLOCK
#     guards against over-narrow regex that only triggers on distinct-count
C_5TOTAL='// @ds-misuse-allow case 1
// @ds-misuse-allow case 2
// @ds-misuse-allow case 3
// @ds-misuse-allow case 4
// @ds-misuse-allow case 5
export const X = 1;'
run_hook "Write" "$CONSUMER" "content" "$C_5TOTAL"
expect_block "P2. 5 same-marker occurrences → BLOCK (TOTAL>=5)" "$BLOCK_NEEDLE"

# P3. Edit tool reads new_string field(not content)→ BLOCK
#     guards the new_string // content field-resolution fallback
run_hook "Edit" "$CONSUMER" "new_string" "$C_3DISTINCT"
expect_block "P3. Edit tool new_string field → BLOCK" "$BLOCK_NEEDLE"

# P4. consumer/ path variant(not apps/)also in scope → BLOCK
run_hook "Write" "/repo/consumer/widgets/Card.tsx" "content" "$C_3DISTINCT"
expect_block "P4. /consumer/ path in scope → BLOCK" "$BLOCK_NEEDLE"

# ---------- NEGATIVE cases(should NOT block)----------

# N1. Clean consumer tsx, zero markers → NOT blocked
C_CLEAN='import { Button } from "@qijenchen/design-system";
export const App = () => <Button>Save</Button>;'
run_hook "Write" "$CONSUMER" "content" "$C_CLEAN"
expect_not_block "N1. clean consumer tsx, no markers → not blocked"

# N2. NEAR-MISS over-narrow guard: 2 distinct markers (< 3) and 2 total (< 5)
#     real near-miss to the DISTINCT threshold — must NOT block
C_2DISTINCT='// @ds-misuse-allow legacy grid only
// @benchmark-unverified pending source check
export const App = 1;'
run_hook "Write" "$CONSUMER" "content" "$C_2DISTINCT"
expect_not_block "N2. near-miss 2 distinct / 2 total (< threshold) → not blocked"

# N3. NEAR-MISS over-broad guard: marker-lookalikes that are NOT in the list.
#     5 non-listed @-annotations (would block if regex were over-broad) → not blocked
C_LOOKALIKE='// @eslint-disable-next-line
// @ts-ignore
// @deprecated use Bar instead
// @internal helper
// @todo refactor later
export const App = 1;'
run_hook "Write" "$CONSUMER" "content" "$C_LOOKALIKE"
expect_not_block "N3. over-broad guard: 5 non-listed @-annotations → not blocked"

# N4. Scope exclusion: DS source path(packages/design-system/src/)→ not blocked
#     even with 3 distinct markers(DS has legit per-spec exceptions)
run_hook "Write" "/repo/packages/design-system/src/components/Foo.tsx" "content" "$C_3DISTINCT"
expect_not_block "N4. DS source path excluded → not blocked (even 3 markers)"

# N5. Scope exclusion: non-consumer path(src/ root, not apps|consumer)→ skip
run_hook "Write" "/repo/src/utils/helper.tsx" "content" "$C_3DISTINCT"
expect_not_block "N5. non-consumer path (src/) → not blocked"

# N6. Scope exclusion: .css file(only .tsx/.ts in scope)→ skip
run_hook "Write" "/repo/apps/template/src/styles.css" "content" "$C_3DISTINCT"
expect_not_block "N6. .css file out of scope → not blocked"

# N7. Tool gate: Read tool → skip(only Edit/Write/MultiEdit)
run_hook "Read" "$CONSUMER" "content" "$C_3DISTINCT"
expect_not_block "N7. tool=Read → not blocked"

# N8. Empty content → exit 0(early return)
run_hook "Write" "$CONSUMER" "content" ""
expect_not_block "N8. empty content → not blocked"

# N9. Override env GOVERNANCE_BYPASS_ESCAPE_MARKER_AUDIT=1 → not blocked
run_hook_bypass "Write" "$CONSUMER" "content" "$C_3DISTINCT"
expect_not_block "N9. GOVERNANCE_BYPASS_ESCAPE_MARKER_AUDIT=1 override → not blocked"

# N10.(2026-11-27 上游判定 E18 改寫)以前 AllDsComponents.stories.tsx 有專屬放寬(distinct ≥6);範本改名
# DsImportSmoke.stories.tsx、0 個 marker 後例外刪除 —— 同樣 3 種 marker 在舊檔名也照一般門檻擋(拿掉例外的對照組)。
# (2026-11-27 r72:超過額度改成「理由都夠具體就放行」;這裡第三個理由改成不到 10 個字的 debug,維持測「超過額度」這條路)
C_PORTAL='// @anatomy-exempt: canonical proxy portal
// @consumer-catalog-allow: imports only, never hand-mocks components
// @layout-space-magic-ok: debug
export const Portal = 1;'
run_hook "Write" "/repo/apps/template/src/AllDsComponents.stories.tsx" "content" "$C_PORTAL"
expect_block "N10. 舊 portal 檔名不再有專屬放寬:3 distinct markers → blocked" "$BLOCK_NEEDLE"

# N11. A layout-space marker that documents mechanically proven canonical micro geometry is
# redundant compatibility metadata, not an active governance escape. It must not consume the
# per-file distinct ceiling while an ordinary layout escape still does.
C_CANONICAL_MICRO_MARKER='// @layout-space-magic-ok: legacy rationale for canonical item gap
const Meta = () => <span className="inline-flex items-center gap-1"><Info />Details</span>;
// @ds-misuse-allow: one true exception
// @benchmark-unverified cited in audit notes
export const App = 1;'
run_hook "Write" "$CONSUMER" "content" "$C_CANONICAL_MICRO_MARKER"
expect_pass "N11. proven canonical micro marker excluded from per-file ceiling"

# N12. The carve-out is structural, not value-only. A gap-1 marker on an ordinary macro div still
# counts; together with two other marker families it reaches the ordinary distinct ceiling.
C_GENERIC_GAP_MARKER='<div className="flex flex-col gap-1">Sections</div> // @layout-space-magic-ok: claimed micro
// @ds-misuse-allow: true exception
// @benchmark-unverified cited in audit notes
export const App = 1;'
run_hook "Write" "$CONSUMER" "content" "$C_GENERIC_GAP_MARKER"
expect_block "N12. generic gap marker still consumes per-file ceiling" "$BLOCK_NEEDLE"

# N13. Same-line canonical micro markers are ignored too; support is symmetric with the preceding
# comment form used by JSX.
C_CANONICAL_MICRO_SAME_LINE='const Meta = () => <span className="flex items-center gap-2">Meta</span>; // @layout-space-magic-ok: legacy item anatomy rationale
// @ds-misuse-allow: one true exception
// @benchmark-unverified cited in audit notes'
run_hook "Write" "$CONSUMER" "content" "$C_CANONICAL_MICRO_SAME_LINE"
expect_pass "N13. same-line proven canonical micro marker excluded from ceiling"

# N14.(2026-11-27 H2 + H3 + H4)規格登記的寫法(頁面列表列 gap-3 + 左右 loose + 頭像 / Item 零件)上方的
# layout 標記已經多餘,不佔每檔額度 —— 與 N11 同一個判法,只是分類器多認一種規格寫法。
# (2026-12-10 清單列一包:登記的寫法拿掉 py-3 —— 上下改消費 ROW_TEXT_PADDING;N14 / N15 一起改,對照組才不會因 py-3 本身失效)
C_SPEC_PATTERN_MARKER='// @layout-space-magic-ok: legacy rationale for the page list row
const Row = () => <div className="flex items-start gap-3 px-[var(--layout-space-loose)]"><Avatar src={u.photo} alt={u.name} /><ItemContent label={u.name} /></div>;
// @ds-misuse-allow: one true exception
// @benchmark-unverified cited in audit notes
export const App = 1;'
run_hook "Write" "$CONSUMER" "content" "$C_SPEC_PATTERN_MARKER"
expect_pass "N14. spec-registered page-list row marker excluded from per-file ceiling"

# N15. 反例對照:同一組 gap-3 + 左右 loose 旁邊沒有頭像 / Item 零件 → 不是規格寫法 → 標記照佔額度 → 三族湊滿就擋
C_SPEC_PATTERN_LOOKALIKE='// @layout-space-magic-ok: claimed page list row
const Row = () => <div className="flex items-start gap-3 px-[var(--layout-space-loose)]"><Info /><span>維護通知</span></div>;
// @ds-misuse-allow: one true exception
// @benchmark-unverified cited in audit notes
export const App = 1;'
run_hook "Write" "$CONSUMER" "content" "$C_SPEC_PATTERN_LOOKALIKE"
expect_block "N15. lookalike gap-3 + loose inset without avatar / Item parts still consumes ceiling" "$BLOCK_NEEDLE"

# N16.(2026-12-06,BL-278)layoutSpace 總原則 ③ 第 3 條「一串」:workspace 為了過檢查在一串的縫(flex-col gap-2)上面寫的
# layout 標記已經多餘,不佔每檔額度 —— 與 N11 / N14 同一支分類器(CI 重播也是同一支)。
C_CHAIN_MARKER='import { Trash2 } from "lucide-react"
const Options = ({ options }) => (
  // @layout-space-magic-ok: legacy rationale for the options chain
  <div className="flex flex-col gap-2">
    {options.map((o) => <div key={o.id} className="flex items-center gap-2"><Input value={o.label} /><Button iconOnly startIcon={Trash2} /></div>)}
  </div>
);
// @ds-misuse-allow: one true exception
// @benchmark-unverified cited in audit notes
export const App = 1;'
run_hook "Write" "$CONSUMER" "content" "$C_CHAIN_MARKER"
expect_pass "N16. chain seam marker excluded from per-file ceiling"

# N17. 反例對照:同一份換成 map 出來的表單欄位(沒有框、沒有移除鈕,③ 第 4 條「不算一串」)→ 標記照佔額度 → 三族湊滿就擋
run_hook "Write" "$CONSUMER" "content" "${C_CHAIN_MARKER/<Button iconOnly startIcon=\{Trash2\} \/>/}"
expect_block "N17. mapped rows without frame / remove button still consume ceiling" "$BLOCK_NEEDLE"

# ── R-series:repo 級累計 ratchet(2026-07-08 WM 戰役 R4)──────────────────────
# 存量 ≥10(apps/** 全 repo)後,只擋「本次 edit 再新增 marker」;無 marker edit 不 brick。
mkdir -p "$TMP_DIR/apps/work/src"
for i in 1 2 3 4 5 6; do
  printf '// @ds-misuse-allow: seeded reason %s\n// @layout-space-magic-ok: seeded reason %sb\n' "$i" "$i" \
    > "$TMP_DIR/apps/work/src/seed$i.tsx"
done

# R1. 存量 12 ≥ cap 10 + 本次新增 1 marker → BLOCK(ratchet)
run_hook "Write" "$TMP_DIR/apps/work/src/new.tsx" "content" '<div /> // @ds-misuse-allow: one more'
expect_block "R1. repo 存量 12 ≥ cap + edit 加 marker → blocked (ratchet)" "ESCAPE-MARKER-REPO-RATCHET"

# R2. 存量 12 ≥ cap 但本次 edit 無 marker → not blocked(不因存量 brick 無關 edit)
run_hook "Write" "$TMP_DIR/apps/work/src/new.tsx" "content" '<div className="flex" />'
expect_not_block "R2. repo 存量 ≥ cap 但 edit 無 marker → not blocked"

# R3. 存量降到 4 < cap + 本次加 1 marker → not blocked
rm -f "$TMP_DIR/apps/work/src/seed3.tsx" "$TMP_DIR/apps/work/src/seed4.tsx" \
      "$TMP_DIR/apps/work/src/seed5.tsx" "$TMP_DIR/apps/work/src/seed6.tsx"
run_hook "Write" "$TMP_DIR/apps/work/src/new.tsx" "content" '<div /> // @ds-misuse-allow: legit case'
expect_not_block "R3. repo 存量 4 < cap + edit 加 marker → not blocked"

# R4. Repo ratchet must count real escapes, not legacy comments attached to geometry that the
# canonical layout classifier now proves without an escape. Seed 12 such comments (> cap), then
# verify one genuine but still-below-cap exception is accepted.
rm -rf "$TMP_DIR/apps/work/src"
mkdir -p "$TMP_DIR/apps/work/src"
for i in 1 2 3 4 5 6; do
  printf '// @layout-space-magic-ok: legacy canonical micro %s\nconst A%s = () => <span className="inline-flex items-center gap-1">A</span>\n// @layout-space-magic-ok: legacy canonical micro %sb\nconst B%s = () => <span className="flex items-start gap-2">B</span>\n' \
    "$i" "$i" "$i" "$i" > "$TMP_DIR/apps/work/src/micro$i.tsx"
done
run_hook "Write" "$TMP_DIR/apps/work/src/new.tsx" "content" '<div /> // @ds-misuse-allow: one bounded true exception'
expect_pass "R4. repo canonical micro markers do not consume escape ratchet"

# ── P-series:每個 app 各自計數(2026-11-27,上游判定 B1)+ 規範位置的建置輸出不計(B4)──────────
# 計數根 = 本次編輯檔所在的 apps/<name>;template 是一個 repo 放多個 app(workspaces = apps/*)。
seed_app() { # seed_app <app> <n>:在 apps/<app>/src 放 n 個真 escape marker
  mkdir -p "$TMP_DIR/apps/$1/src"
  i=1
  while [ "$i" -le "$2" ]; do
    printf '// @ds-misuse-allow: seeded reason %s %s\n' "$1" "$i" > "$TMP_DIR/apps/$1/src/seed$i.tsx"
    i=$((i + 1))
  done
}
rm -rf "$TMP_DIR/apps"; mkdir -p "$TMP_DIR/apps"
seed_app alpha 9; seed_app beta 9
# P1. 兩個 app 各 9 個(合計 18 > 10)→ 各自加 1 個都放行(舊實作:全 apps/** 合算 18 ≥ 10 → 擋)
run_hook "Write" "$TMP_DIR/apps/alpha/src/new.tsx" "content" '<div /> // @ds-misuse-allow: alpha bounded exception'
expect_not_block "P1a. alpha 9 < cap(beta 的 9 不算進來)+ 加 1 → not blocked"
run_hook "Write" "$TMP_DIR/apps/beta/src/new.tsx" "content" '<div /> // @ds-misuse-allow: beta bounded exception'
expect_not_block "P1b. beta 9 < cap + 加 1 → not blocked"
# P2. alpha 到 11 個 → 只擋 alpha;beta 仍可新增
# (2026-11-27 r72:超過額度改成「理由都夠具體就放行」;P2a / P3a / P5a / P5b 的理由改成不到 10 個字,維持測計數根這條路;
#  理由夠具體就放行的那一面在下方 Q-series)
seed_app alpha 11
run_hook "Write" "$TMP_DIR/apps/alpha/src/new.tsx" "content" '<div /> // @ds-misuse-allow: alpha'
expect_block "P2a. alpha 存量 11 ≥ cap + 加 marker → blocked(只擋 alpha)" "ESCAPE-MARKER-REPO-RATCHET"
run_hook "Write" "$TMP_DIR/apps/beta/src/new.tsx" "content" '<div /> // @ds-misuse-allow: beta still fine'
expect_not_block "P2b. alpha 超標不拖累 beta(beta 9 < cap)→ not blocked"
# P3.(2026-11-27 規格核對必修 1 改寫)apps/<x> 還不存在 → 退回整個 apps/ 計數,不再當存量 0(那等於 ratchet 關掉)
#    此時 alpha 11 + beta 9 = 20 ≥ cap → 擋並指名 apps/**
run_hook "Write" "$TMP_DIR/apps/gamma/src/new.tsx" "content" '<div /> // @ds-misuse-allow: first'
expect_block "P3a. apps/gamma 還不存在 → 以整個 apps/ 計(20 ≥ cap)→ blocked" "apps/gamma 還不存在"
# P3b. 對照:整個 apps/ 未達上限時,不存在的 app 第一筆照放行
rm -rf "$TMP_DIR/apps"; seed_app alpha 3
run_hook "Write" "$TMP_DIR/apps/gamma/src/new.tsx" "content" '<div /> // @ds-misuse-allow: first exception in a new app'
expect_not_block "P3b. apps/gamma 還不存在、整個 apps/ 只有 3 → not blocked"
# P5.(必修 1)巢狀路徑:app 名取 apps/ 之後的第一段。apps/alpha/src/apps/zzz/… 屬於 alpha(舊貪婪 sed 取到 zzz → 存量 0 → 放行)
seed_app alpha 11
mkdir -p "$TMP_DIR/apps/alpha/src/apps/zzz"
run_hook "Write" "$TMP_DIR/apps/alpha/src/apps/zzz/new.tsx" "content" '<div /> // @ds-misuse-allow: nested'
expect_block "P5a. apps/alpha/src/apps/zzz/new.tsx 算 alpha(11 ≥ cap)→ blocked" "apps/alpha escape marker"
# P5b. 專案根本身在 …/apps/proj/ 底下、編輯 consumer/…:不屬於任何 app → 以整個 apps/ 計(舊貪婪 sed 取到 proj → 不存在 → 0 → 放行)
NEST_PROJ="$TMP_DIR/outer/apps/proj"
mkdir -p "$NEST_PROJ/.claude/logs" "$NEST_PROJ/consumer/src" "$NEST_PROJ/apps/one/src"
i=1
while [ "$i" -le 11 ]; do
  printf '// @ds-misuse-allow: seeded nested %s\n' "$i" > "$NEST_PROJ/apps/one/src/seed$i.tsx"
  i=$((i + 1))
done
GOVERNANCE_PROJECT_DIR="$NEST_PROJ" run_hook "Write" "$NEST_PROJ/consumer/src/new.tsx" "content" '<div /> // @ds-misuse-allow: consumer'
expect_block "P5b. 專案根在 …/apps/proj/ 底下、consumer/ 檔 → 整個 apps/ 11 ≥ cap → blocked" "apps/** escape marker"
# P5c. 對照:同一個專案,apps/one 降到 3 → 放行(證明 P5b 紅是因為存量,不是路徑本身被擋)
rm -f "$NEST_PROJ"/apps/one/src/seed[4-9].tsx "$NEST_PROJ"/apps/one/src/seed1[01].tsx
GOVERNANCE_PROJECT_DIR="$NEST_PROJ" run_hook "Write" "$NEST_PROJ/consumer/src/new.tsx" "content" '<div /> // @ds-misuse-allow: consumer exception'
expect_not_block "P5c. 同一專案 apps/ 只剩 3 → not blocked"
rm -rf "$TMP_DIR/outer"
# P4(B4). 規範位置的建置輸出(apps/<name>/storybook-static、node_modules、dist …)不計;src 底下叫 dist 的資料夾照計
rm -rf "$TMP_DIR/apps"; mkdir -p "$TMP_DIR/apps/delta/storybook-static" "$TMP_DIR/apps/delta/src/dist"
i=1
while [ "$i" -le 12 ]; do
  printf '// @ds-misuse-allow: built output copy %s\n' "$i" > "$TMP_DIR/apps/delta/storybook-static/out$i.ts"
  i=$((i + 1))
done
# 理由刻意寫短('one more'):超過額度時短理由會擋(r72),所以「不擋」只可能因為那 12 個沒被計入 —— 用夠具體的理由,
# 計不計都放行,這題就分不出來(2026-12-03 BL-138 突變實測:P4c 用具體理由時,把巢狀判定拿掉照樣綠)。
run_hook "Write" "$TMP_DIR/apps/delta/src/new.tsx" "content" '<div /> // @ds-misuse-allow: one more'
expect_not_block "P4a. apps/delta/storybook-static 的 12 個 marker 是建置輸出、不計 → not blocked"
i=1
while [ "$i" -le 12 ]; do
  printf '// @ds-misuse-allow: source under a dist-named folder %s\n' "$i" > "$TMP_DIR/apps/delta/src/dist/src$i.ts"
  i=$((i + 1))
done
run_hook "Write" "$TMP_DIR/apps/delta/src/new.tsx" "content" '<div /> // @ds-misuse-allow: one more'
expect_block "P4b. apps/delta/src/dist 是原始碼(不在規範位置)、12 個照計 → blocked" "ESCAPE-MARKER-REPO-RATCHET"
# P4c(BL-138). 巢狀子專案的輸出(apps/delta/sub/dist):git 證明整個資料夾未追蹤且被 .gitignore 忽略 → 不計
rm -rf "$TMP_DIR/apps/delta/src/dist"; mkdir -p "$TMP_DIR/apps/delta/sub/dist"
i=1
while [ "$i" -le 12 ]; do
  printf '// @ds-misuse-allow: nested build output copy %s\n' "$i" > "$TMP_DIR/apps/delta/sub/dist/out$i.d.ts"
  i=$((i + 1))
done
git -C "$TMP_DIR" init -q && printf 'dist/\n' > "$TMP_DIR/.gitignore"
run_hook "Write" "$TMP_DIR/apps/delta/src/new.tsx" "content" '<div /> // @ds-misuse-allow: one more'
expect_not_block "P4c. apps/delta/sub/dist 未追蹤且被忽略(巢狀輸出)、12 個不計 → not blocked"
# P4d. 對照:同一批檔改成追蹤中(git add -f)→ 照計 → blocked(證明 P4c 綠是因為 git 狀態,不是路徑或名字)
git -C "$TMP_DIR" add -f apps/delta/sub/dist
run_hook "Write" "$TMP_DIR/apps/delta/src/new.tsx" "content" '<div /> // @ds-misuse-allow: one more'
expect_block "P4d. 同一批檔追蹤中 → 照計 → blocked" "ESCAPE-MARKER-REPO-RATCHET"
# P4e. 對照:未追蹤、沒被忽略(拿掉 .gitignore)→ 照計 → blocked
git -C "$TMP_DIR" rm -q -r --cached apps/delta/sub/dist && rm -f "$TMP_DIR/.gitignore"
run_hook "Write" "$TMP_DIR/apps/delta/src/new.tsx" "content" '<div /> // @ds-misuse-allow: one more'
expect_block "P4e. 未追蹤但沒被忽略 → 照計 → blocked" "ESCAPE-MARKER-REPO-RATCHET"
rm -rf "$TMP_DIR/.git"

rm -rf "$TMP_DIR/apps"

# ── Q-series(2026-11-27 r72,user 同日 model2 留言「當消費者有合理的理由想要修正應該也要給予可以調整的空間吧？」)──
# 超過額度不再一律擋:每個標記冒號後至少 10 個字、同一份內容不重複同一句 → 放行;否則擋並逐行指出。
# 空理由在任何數量下都擋(-allow / -ok / -skip 三種字尾,JSX 註解收尾也算空)。
mkdir -p "$TMP_DIR/apps/template/src"
# Q1. 每檔超過額度(3 種),每個理由都針對那一行 → 放行(以前這裡一律擋)
C_Q_SPECIFIC='// @ds-misuse-allow: 表格在側欄內寬度不夠,放不下 DataTable 的工具列
// @story-baseline-allow: 這支只測鍵盤操作順序,不做畫面比對
// @consumer-catalog-allow: 只匯入元件確認打包成功,沒有手刻元件
export const App = 1;'
run_hook "Write" "$CONSUMER" "content" "$C_Q_SPECIFIC"
expect_pass "Q1. 超過每檔額度 + 每個理由都夠具體 → 放行"
# Q2. 對照:同樣超過額度,但兩行複製貼上同一句理由 → 擋並指出是同一句
C_Q_DUP='// @ds-misuse-allow: 產品經理指定的特殊版面需求
// @story-baseline-allow: 產品經理指定的特殊版面需求
// @consumer-catalog-allow: 只匯入元件確認打包成功,沒有手刻元件
export const App = 1;'
run_hook "Write" "$CONSUMER" "content" "$C_Q_DUP"
expect_block "Q2. 超過每檔額度 + 兩行同一句理由 → 擋" "與第 1 行同一句理由"
# Q3. 對照:超過額度、其中一個理由太短 → 擋並指出不到 10 個字
C_Q_SHORT='// @ds-misuse-allow: 表格在側欄內寬度不夠,放不下 DataTable 的工具列
// @story-baseline-allow: 暫時
// @consumer-catalog-allow: 只匯入元件確認打包成功,沒有手刻元件
export const App = 1;'
run_hook "Write" "$CONSUMER" "content" "$C_Q_SHORT"
expect_block "Q3. 超過每檔額度 + 一個理由太短 → 擋" "理由不到 10 個字"
# Q4. app 存量 11 ≥ 額度(原生寫入)+ 本次理由夠具體 → 放行;對照 R1 / P2a(理由太短 → 擋)
seed_app alpha 11
run_hook "Write" "$TMP_DIR/apps/alpha/src/new.tsx" "content" '<div /> // @ds-misuse-allow: 這一列是唯讀摘要,刻意不用可互動的 MenuItem'
expect_pass "Q4. app 存量超過額度 + 本次理由夠具體 → 放行"
# Q5. CI 重播(整份檔,GOVERNANCE_STATIC_REPLAY=1):app 存量 11 > 10。理由太短 → 擋;改成具體理由 → 放行(兩面)
GOVERNANCE_STATIC_REPLAY=1 run_hook "Write" "$TMP_DIR/apps/alpha/src/new.tsx" "content" '<div /> // @ds-misuse-allow: 暫時'
expect_block "Q5a. CI 重播 app 超過額度 + 理由太短 → 擋" "ESCAPE-MARKER-REPO-RATCHET"
GOVERNANCE_STATIC_REPLAY=1 run_hook "Write" "$TMP_DIR/apps/alpha/src/new.tsx" "content" '<div /> // @ds-misuse-allow: 這一列是唯讀摘要,刻意不用可互動的 MenuItem'
expect_pass "Q5b. CI 重播 app 超過額度 + 理由夠具體 → 放行"
# ── M-series:CI 重播共用整個 app 的計數(BL-152 第 2 步;hooks/lib/_micro_geometry.sh repo-markers + GOVERNANCE_REPLAY_MEMO_DIR)──
# app alpha 實際存量 11 > 10(同 Q5)。M1 預放一筆「0 個」的紀錄 → 理由太短也放行:證明 hook 真的讀紀錄、沒有重掃。
# M2 拿掉紀錄 → 照擋(= Q5a),並寫回實際的 11 個。M3 / M4 暫存夾用錯地方或權限開給別人 → 儀器失效 exit 70,不靜默重掃。
MEMO_DIR="$TMP_DIR/replay-memo"
mkdir -m 700 "$MEMO_DIR"
ALPHA_REAL=$(python3 -c 'import os, sys; print(os.path.realpath(sys.argv[1]))' "$TMP_DIR/apps/alpha")
MEMO_FILE="$MEMO_DIR/repo-markers-$(python3 -c 'import hashlib, sys; print(hashlib.sha256(sys.argv[1].encode()).hexdigest())' "$ALPHA_REAL").json"
( umask 077; jq -n --arg root "$ALPHA_REAL" '{schemaVersion: 1, mode: "repo-markers", root: $root, markers: []}' > "$MEMO_FILE" )
GOVERNANCE_STATIC_REPLAY=1 GOVERNANCE_REPLAY_MEMO_DIR="$MEMO_DIR" \
  run_hook "Write" "$TMP_DIR/apps/alpha/src/new.tsx" "content" '<div /> // @ds-misuse-allow: 暫時'
expect_pass "M1. CI 重播讀共用紀錄(預放 0 個)→ 照紀錄放行"
rm -f "$MEMO_FILE"
GOVERNANCE_STATIC_REPLAY=1 GOVERNANCE_REPLAY_MEMO_DIR="$MEMO_DIR" \
  run_hook "Write" "$TMP_DIR/apps/alpha/src/new.tsx" "content" '<div /> // @ds-misuse-allow: 暫時'
expect_block "M2a. 沒有紀錄 → 重掃,app 超過額度 + 理由太短 → 擋" "ESCAPE-MARKER-REPO-RATCHET"
if [ "$(jq -r --arg root "$ALPHA_REAL" 'select(.root == $root and .mode == "repo-markers") | .markers | length' "$MEMO_FILE" 2>/dev/null)" = "11" ]; then
  echo "  PASS  M2b. 重掃後寫回紀錄(11 個)"; PASS=$((PASS+1))
else
  echo "  FAIL  M2b. 重掃後沒有寫回 11 個的紀錄"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - M2b"
fi
GOVERNANCE_REPLAY_MEMO_DIR="$MEMO_DIR" \
  run_hook "Write" "$TMP_DIR/apps/alpha/src/new.tsx" "content" '<div /> // @ds-misuse-allow: 暫時'
if [ "$EXIT" = "70" ]; then
  echo "  PASS  M3. 非 CI 重播帶共用暫存夾 → exit 70"; PASS=$((PASS+1))
else
  echo "  FAIL  M3. 非 CI 重播帶共用暫存夾 → 預期 exit 70,實際 $EXIT"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - M3"
fi
chmod 755 "$MEMO_DIR"
GOVERNANCE_STATIC_REPLAY=1 GOVERNANCE_REPLAY_MEMO_DIR="$MEMO_DIR" \
  run_hook "Write" "$TMP_DIR/apps/alpha/src/new.tsx" "content" '<div /> // @ds-misuse-allow: 暫時'
if [ "$EXIT" = "70" ]; then
  echo "  PASS  M4. 共用暫存夾權限開給別人 → exit 70"; PASS=$((PASS+1))
else
  echo "  FAIL  M4. 共用暫存夾權限開給別人 → 預期 exit 70,實際 $EXIT"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - M4"
fi
# M5. 紀錄以 app 為單位:同一個暫存夾先重播 beta(存量 9,寫入 9 個的紀錄),alpha(11)照擋 —— 紀錄不得跨 app 共用。
chmod 700 "$MEMO_DIR"; rm -f "$MEMO_DIR"/*.json
seed_app beta 9
GOVERNANCE_STATIC_REPLAY=1 GOVERNANCE_REPLAY_MEMO_DIR="$MEMO_DIR" \
  run_hook "Write" "$TMP_DIR/apps/beta/src/new.tsx" "content" '<div /> // @ds-misuse-allow: 暫時'
expect_pass "M5a. beta 存量 9 < 額度 → 放行(寫入 beta 的紀錄)"
GOVERNANCE_STATIC_REPLAY=1 GOVERNANCE_REPLAY_MEMO_DIR="$MEMO_DIR" \
  run_hook "Write" "$TMP_DIR/apps/alpha/src/new.tsx" "content" '<div /> // @ds-misuse-allow: 暫時'
expect_block "M5b. 同一個暫存夾,alpha 存量 11 照擋(不讀 beta 的紀錄)" "ESCAPE-MARKER-REPO-RATCHET"
rm -rf "$TMP_DIR/apps" "$MEMO_DIR"; mkdir -p "$TMP_DIR/apps/template/src"
# Q6. 空理由:-ok 家族(以前只認 -allow)與 JSX 註解收尾 `*/}` 都算空 → 擋;寫了理由 → 放行
run_hook "Write" "$CONSUMER" "content" '<span>{/* @cat-solid-ok: */}</span>'
expect_block "Q6a. {/* @cat-solid-ok: */} 空理由 → 擋" "ESCAPE-MARKER-NO-RATIONALE"
run_hook "Write" "$CONSUMER" "content" 'const now = Date.now(); // @nondeterministic-ok:'
expect_block "Q6b. // @nondeterministic-ok: 空理由 → 擋" "ESCAPE-MARKER-NO-RATIONALE"
run_hook "Write" "$CONSUMER" "content" 'export const S = 1; // @app-story-title-skip:   '
expect_block "Q6c. -skip 家族空理由 → 擋" "ESCAPE-MARKER-NO-RATIONALE"
run_hook "Write" "$CONSUMER" "content" '<span>{/* @cat-solid-ok: 品牌指定活動色,白字對比已量過 */}</span>'
expect_pass "Q6d. -ok 家族寫了理由 → 放行"
run_hook "Write" "$CONSUMER" "content" '// @anatomy-rationale:
// 這支 anatomy 只有兩個零件,理由寫在下一行'
expect_pass "Q6e. -rationale 家族是多行說明開頭,不算空理由 → 放行"

# ── S-series(2026-12-06,BL-153):產品登記過的共用層 packages/<名>(governance/shared-workspaces.json)──────────
# 共用層的檔同 app 一樣算產品碼(每檔額度 + 自己一份 repo 額度,計數根 = 那個 packages/<名>);app 的計數根是 apps/<名>,
# 不含共用層。對照組:沒登記的 packages/<名> 不在範圍(與修前相同)。
SHARED_FILE="$TMP_DIR/packages/ui/src/Toolbar.tsx"
mkdir -p "$TMP_DIR/packages/ui/src" "$TMP_DIR/governance"
run_hook "Write" "$SHARED_FILE" "content" "$C_3DISTINCT"
expect_not_block "S0. 沒有登記檔:packages/ui 不在範圍(對照組,與修前相同)"
printf '{"schemaVersion":1,"sharedWorkspaces":["packages/ui"]}\n' > "$TMP_DIR/governance/shared-workspaces.json"
run_hook "Write" "$SHARED_FILE" "content" "$C_3DISTINCT"
expect_block "S1. 登記過的共用層:同一份 3 種標記照每檔額度擋" "$BLOCK_NEEDLE"
printf '{"schemaVersion":1,"sharedWorkspaces":["packages/ui"],"extra":true}\n' > "$TMP_DIR/governance/shared-workspaces.json"
run_hook "Write" "$SHARED_FILE" "content" "$C_3DISTINCT"
expect_not_block "S2. 登記檔形狀不對 → hook 視同沒有共用層(由 governance:check 擋登記檔)"
# BL-422:登記檔可省略的 hosts(組合殼 apps/<名>)。只認兩個鍵的讀檔會在這格靜默放行(修前 = 紅,證明測得到)
printf '{"schemaVersion":1,"sharedWorkspaces":["packages/ui"],"hosts":["apps/platform"]}\n' > "$TMP_DIR/governance/shared-workspaces.json"
run_hook "Write" "$SHARED_FILE" "content" "$C_3DISTINCT"
expect_block "S2b. 登記檔帶 hosts:共用層照樣認得、照每檔額度擋" "$BLOCK_NEEDLE"
printf '{"schemaVersion":1,"sharedWorkspaces":["packages/ui"],"hosts":["packages/platform"]}\n' > "$TMP_DIR/governance/shared-workspaces.json"
run_hook "Write" "$SHARED_FILE" "content" "$C_3DISTINCT"
expect_not_block "S2c. hosts 寫成 packages/<名>(形狀不對,與 checker 同判)→ hook 視同沒有共用層"
printf '{"schemaVersion":1,"sharedWorkspaces":["packages/ui"],"hosts":["apps/platform","apps/platform"]}\n' > "$TMP_DIR/governance/shared-workspaces.json"
run_hook "Write" "$SHARED_FILE" "content" "$C_3DISTINCT"
expect_not_block "S2d. hosts 重複(形狀不對)→ hook 視同沒有共用層"
printf '{"schemaVersion":1,"sharedWorkspaces":["packages/ui"]}\n' > "$TMP_DIR/governance/shared-workspaces.json"
i=1
while [ "$i" -le 11 ]; do
  printf '// @ds-misuse-allow: seeded shared reason %s\n' "$i" > "$TMP_DIR/packages/ui/src/seed$i.tsx"
  i=$((i + 1))
done
seed_app alpha 3
run_hook "Write" "$SHARED_FILE" "content" '<div /> // @ds-misuse-allow: ui'
expect_block "S3. 共用層存量 11 ≥ 額度:計數根 = packages/ui,指名它" "ESCAPE-MARKER-REPO-RATCHET"
case "$STDERR_TEXT" in *"packages/ui escape marker 存量已 11"*) PASS=$((PASS + 1)); echo "  PASS  S3b. 訊息指名 packages/ui 與它自己的存量";;
  *) FAIL=$((FAIL + 1)); FAILED_TESTS="$FAILED_TESTS\n  - S3b"; echo "  FAIL  S3b. 訊息沒指名 packages/ui:$STDERR_TEXT";; esac
run_hook "Write" "$TMP_DIR/apps/alpha/src/new.tsx" "content" '<div /> // @ds-misuse-allow: alpha'
expect_not_block "S4. app 的計數根 apps/alpha 不含共用層的 11 個(alpha 3 + 1 < 額度)"
rm -rf "$TMP_DIR/packages" "$TMP_DIR/governance" "$TMP_DIR/apps"; mkdir -p "$TMP_DIR/apps/template/src"

echo ""
echo "=== Summary ==="
echo "Passed: $PASS / $((PASS + FAIL))"
if [ "$FAIL" -gt 0 ]; then
  printf "Failed:%b\n" "$FAILED_TESTS"
  exit 1
fi
exit 0
