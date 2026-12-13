#!/bin/bash
#
# 規則出處(@implements;scripts/lib/implements-trace.mjs 判逐字):
# @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M22 「寫 spec / tsx 含「Ant / Material / Polaris / Atlassian / Carbon / shadcn / Radix」等 world-class DS claim,必同段附」 sha:0648b2699f77
# @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M22 「**Component specs 是 zero evidence-debt scope**:`components/**/*.spec.md` 禁止 `@benchmark-unverified` / `@benchmark-unverified-blanket` / `@benchmark-citation-allow`」 sha:0648b2699f77
# @implements packages/design-system/ds-canonical/references/meta-patterns-enforcement.md#M22 「**逐家比對**:段裡每個被提到的名稱都要有自己的來源(2026-11-16)」 sha:e8571a6d0a75
# @implements-reviewed 2026-12-14: BL-494 甲只把 meta-patterns.md 裡寫明由哪支 hook / 閘擋的句子逐字搬到 meta-patterns-enforcement.md,原處換成「機械面 → meta-patterns-enforcement.md」指向,條文的要求一字未改;本檔引的「**逐家比對**」那一句跟著搬,宣告改指新住處同一列,判定不用改
# @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M36 「任何文件/回覆標「user 拍板」「你最早的決定」「已拍板」,**必須當場引得出 user 的原話**」 sha:85332b8248b2
set -uo pipefail
# PreToolUse hook:阻止「沒 source citation 的 world-class benchmark claim」(對齊 M22)。
#
# Bug 史(2026-05-02):
#   AI 在 spec.md / tsx comment 寫「對齊 Ant Design」「Material 共識」「Polaris 派」
#   但沒附 source URL / screenshot / specific impl reference → 寫 code 時憑印象解讀,
#   常常**錯誤**(e.g., 我寫 Ant showTime range 是 2 calendar,實證是 1 calendar)。
#
# 機械化規則:
#   寫 spec / tsx 含 benchmark 關鍵詞 → 段裡**每一個**被提到的名稱都要有自己的 citation:
#     - Inline URL(該名稱自己的官網 / 原始碼位置,網域表見 lib/benchmark-citation-sources.json)
#     - GitHub issue / PR / source path(`#L42` line ref)
#     - Screenshot reference(`snapshots/...`,整段算數)
#     - Marked `@benchmark-unverified`(顯式撤回,整段算數;元件規格不准)
#
# Component-spec zero-debt rule:
#   `packages/design-system/src/components/**/*.spec.md` may not add any benchmark escape.
#   Claims must either carry direct inline evidence or be rewritten as internal product rationale.
#
# 其他 scope 允許 escape:
#   檔頭加 `// @benchmark-citation-allow: <reason>` 整檔豁免(legacy,M22 hook 上線過渡期)
#   檔頭加 `// @benchmark-unverified-blanket: <reason>` 整檔 M22 (d) 撤回(file-level unverified)
#
# 第二種來源(2026-11-28,GOV154;M36(a)):寫入 *.spec.md 與 packages/design-system/ds-changes.json 時,把決定歸給 user 的句子
#   (user 定 / 拍板 / 選 / 核准 / 採納 …,帶日期)同一行要有逐字原話或決策紀錄出處;引文只是沉默 / 無意見句照擋。
#   判定 = 同一支 lib 的 analyzeProvenance(`provenance <file_path>` 模式);全樹沒有 CI 掃描,現況數量記在待辦 BL-057。
#
# 判定的唯一實作 = lib/benchmark-citation.mjs(關鍵字 / 網域 / 來源比對、段落切法、tsx 只看註解與 note=、
# md 跳過程式碼框、逐家比對、元件規格禁標記)。本 hook 只把「這次寫入的文字」交給它,
# 全樹檢查 scripts/gates/static/benchmark-citation-invariant.mjs(CI 必跑)讀同一支 —— 兩邊不准各寫一份。
#
# 本 hook 只看這一次寫進去的字(寫入當下的加速器,不是信任邊界):沒被改到的舊段從來不經過這裡。
# 舊段的現況與「只准變少」的棘輪在全樹檢查:`node scripts/gates/static/benchmark-citation-invariant.mjs --list`
# 列出每一段,已知清單在 scripts/data/benchmark-citation-baseline.json。
# (2026-11-16 A29 更正:此處原寫「元件規格在 beta.107 已清完 D9 證據債」—— 從沒有全樹量過;
#  2026-11-05 K8 盤點元件規格光原 13 名稱就有 237 段沒來源。A29 以逐家比對重量後元件規格清到 0,
#  元件規格不在棘輪裡,新的一段沒來源就紅。)

source "$(dirname "$0")/_log-fire.sh" 2>/dev/null && log_hook_fire

set -euo pipefail

INPUT=$(cat)
TOOL=$(echo "$INPUT" | jq -r '.tool_name // ""')
FILE_PATH=$(echo "$INPUT" | jq -r '.tool_input.file_path // ""')

case "$TOOL" in
  Edit|Write|MultiEdit) ;;
  *) exit 0 ;;
esac

# Only spec.md / .tsx in design-system;變更帳本 ds-changes.json 只跑「user 決定的出處」那一種(2026-11-28)
case "$FILE_PATH" in
  */packages/design-system/src/**/*.spec.md|*/packages/design-system/src/**/*.tsx|*/packages/design-system/ds-changes.json) ;;
  *) exit 0 ;;
esac

NEW_CONTENT=$(echo "$INPUT" | jq -r '
  (.tool_input.content // "") + "\n" +
  (.tool_input.new_string // "") + "\n" +
  ([.tool_input.edits[]? | .new_string] | join("\n"))
' 2>/dev/null || echo "")

grep -q '[^[:space:]]' <<<"$NEW_CONTENT" || exit 0

# 缺 node 或判定失敗 = 這道 M22 防線無法判 → 明確 BLOCK,不得靜默放行(fail-closed;cloud 前提宣告)。
if ! command -v node >/dev/null 2>&1; then
  echo '🚨 check_benchmark_citation: required interpreter node is unavailable — M22 citation gate cannot run(fail-closed)' >&2
  exit 2
fi
HOOK_DIR="$(cd "$(dirname "$0")" && pwd)"

# ── 第二種來源:句子說 user 定 / 拍板 / 選 / 核准 / 採納,同一行(標題行可到下一行)要有逐字引文或決策紀錄出處(M36(a),2026-11-28)──
# 判定只住 lib/benchmark-citation.mjs 的 analyzeProvenance(範圍、宣稱、出處、沉默句的定義都在那裡);先判、先印,
# 最後與世界級對照那一種一起決定結束碼(兩種都踩就兩段訊息都印)。
if ! PROV_RESULT=$(printf '%s' "$NEW_CONTENT" | node -- "$HOOK_DIR/lib/benchmark-citation.mjs" provenance "$FILE_PATH"); then
  echo '🚨 check_benchmark_citation: shared judge lib/benchmark-citation.mjs(provenance)failed — M36(a) provenance gate cannot run(fail-closed)' >&2
  exit 2
fi
PROV_STATUS=$(jq -r '.status // ""' <<<"$PROV_RESULT" 2>/dev/null || echo "")
PROV_BLOCK=0
case "$PROV_STATUS" in
  out-of-scope|empty|clean) ;;
  violations)
    PROV_BLOCK=1
    PROV_LINES=$(jq -r '.violations[] | "  - [\(if .kind == "silence" then "silence:引文只是沉默 / 無意見" else "no-source:沒有原話也沒有決策紀錄" end)] 第 \(.line) 行:\(.text)"' <<<"$PROV_RESULT")
    cat >&2 <<EOF

┄┄┄┄ check_benchmark_citation — 「user 定 / 拍板 / 選 / 核准 / 採納」缺出處(M36(a))┄┄┄┄

[P0 BLOCKER] ${FILE_PATH}
句子把一個決定歸給 user,同一行卻沒有 user 的逐字原話(「…」)或決策紀錄出處:
${PROV_LINES}
修法:
  1. 同一行補 user 原話(逐字、不刪語氣詞,帶日期與出處),或指到決策紀錄(notes/decisions/…、*answers*.md、決策總帳、〔UD-…〕)。
  2. 引不出原話 → 改寫成「AI 建議;user 未表態」或「AI 推導」—— 不要寫成 user 定的。
  3. 「我沒回應的就是沒有意見」「沒意見」「都可以」這類沉默 / 無意見句不是決定,不能當出處:同樣改寫成「AI 建議;user 未表態」。
錨例:0.1.0-beta.153 寫「user 2026-11-27 定 T2 甲」,user 對 T2 沒留言,2026-11-28 否定。規則:meta-patterns M36(a)。
EOF
    ;;
  *)
    echo "🚨 check_benchmark_citation: provenance judge returned an unknown status(${PROV_STATUS:-<empty>})— fail-closed" >&2
    exit 2
    ;;
esac
case "$FILE_PATH" in
  */ds-changes.json) exit $((PROV_BLOCK * 2)) ;;
esac

if ! RESULT=$(printf '%s' "$NEW_CONTENT" | node -- "$HOOK_DIR/lib/benchmark-citation.mjs" hook "$FILE_PATH"); then
  echo '🚨 check_benchmark_citation: shared judge lib/benchmark-citation.mjs failed — M22 citation gate cannot run(fail-closed)' >&2
  exit 2
fi
STATUS=$(jq -r '.status // ""' <<<"$RESULT" 2>/dev/null || echo "")

case "$STATUS" in
  out-of-scope|empty|allowlisted|clean)
    exit $((PROV_BLOCK * 2))
    ;;
  forbidden-marker)
    cat >&2 <<EOF

┄┄┄┄ check_benchmark_citation — component spec benchmark evidence debt ┄┄┄┄

[P0 BLOCKER] ${FILE_PATH}
Component specs are a zero-debt scope: \`@benchmark-unverified\`,
\`@benchmark-unverified-blanket\`, and \`@benchmark-citation-allow\` are forbidden.

Keep the claim only with a direct inline primary-source citation that supports it;
otherwise remove the external comparison and state the DS-internal product rationale.
EOF
    exit 2
    ;;
  violations)
    VIOLATIONS=$(jq -r '.violations[] | "  - [\(if .kind == "partial" then "partial:段裡有別家的來源" else "no-source" end);缺:\(.missing | join(" / "))] \(.text | .[0:80])..."' <<<"$RESULT")
    cat >&2 <<EOF

┄┄┄┄ check_benchmark_citation — world-class benchmark claim 缺 source ┄┄┄┄

[P0 BLOCKER] ${FILE_PATH}
偵測到 benchmark claim 段缺 inline citation(段裡每一個被提到的名稱都要有自己的來源):
${VIOLATIONS}
M22 canonical(2026-05-02):**寫 spec / code 含「Ant / Material / Polaris / ...」claim 必附**:
  (a) Inline URL(該名稱自己的官網 / 原始碼位置;網域表 lib/benchmark-citation-sources.json)
  (b) GitHub source path + line ref(\`#L42\`)
  (c) Screenshot reference(\`snapshots/...\`)
  (d) 顯式撤回 \`@benchmark-unverified\`(元件規格不准)

歷史教訓(2026-05-02):
  - 我 claim「Ant showTime range = 2 calendars」憑印象 → 實證是 1 calendar,白忙一場
  - User: 「下次到底該如何完全避免你自己不斷說鬼話?」→ M22 + 本 hook

整檔豁免:
  - \`// @benchmark-citation-allow: <reason>\`(legacy 過渡期暫掛)
  - \`// @benchmark-unverified-blanket: <reason>\`(M22 (d) file-level 撤回)
EOF
    # P0 BLOCKER(2026-07-07 治理進化方向 2:對齊 user 2026-05-27 doctrine「SSOT canonical
    # 必 P0 BLOCKER 禁 P1 WARN」— escape 已備:@benchmark-unverified 逐句撤回 /
    # @benchmark-citation-allow / @benchmark-unverified-blanket 檔級,故升級不增誤殺)
    exit 2
    ;;
  *)
    echo "🚨 check_benchmark_citation: shared judge returned an unknown status(${STATUS:-<empty>})— fail-closed" >&2
    exit 2
    ;;
esac
