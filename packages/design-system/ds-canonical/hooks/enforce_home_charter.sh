#!/bin/bash
# PreToolUse Write hook: gate new files in classification dirs.
# 確保新檔放對 home(Level 1–9 rule-placement taxonomy canonical)。
#
# Silent on pass(2026-04-26 noise reduction):only fire if charter README
# missing OR file-name pattern violates dir convention(no charter inject).
#
# 規則出處(@implements;scripts/lib/implements-trace.mjs 判逐字):
# @implements AGENTS.md#任務導航表 「`packages/design-system/ds-canonical/{skills,hooks,commands}/README.md` charter」 sha:da382abb6be4

source "$(dirname "$0")/_log-fire.sh" 2>/dev/null && log_hook_fire
source "$(dirname "$0")/lib/_provider_paths.sh" 2>/dev/null || {
  printf 'GOVERNANCE_INTEGRITY:HOME_CHARTER_PROVIDER_RESOLVER_UNAVAILABLE\n' >&2
  exit 70
}

set -uo pipefail

INPUT=$(cat 2>/dev/null || echo "{}")
TOOL=$(echo "$INPUT" | jq -r '.tool_name // ""' 2>/dev/null)
[ "$TOOL" = "Write" ] || exit 0

FILE_PATH=$(echo "$INPUT" | jq -r '.tool_input.file_path // ""' 2>/dev/null)
[ -n "$FILE_PATH" ] && [ ! -e "$FILE_PATH" ] || exit 0  # only NEW files

PROJECT_DIR="${GOVERNANCE_PROJECT_DIR:-$(pwd)}"
REL="$(governance_project_relative_path "$FILE_PATH" 2>/dev/null)" || exit 0
governance_provider_string_field instructionEntry >/dev/null 2>&1 || {
  printf 'GOVERNANCE_INTEGRITY:HOME_CHARTER_ACTIVE_PROVIDER_UNREGISTERED\n' >&2
  exit 70
}

# 待辦唯一住處(2026-11-28;規則 governance/backlog/README.md,提交後由 scripts/generators/backlog.mjs 守):
# 在正本以外(含 tmp/** 交接資料夾)新建檔名像待辦清單的文件 → 擋。只在有正本的 repo 生效,
# consumer repo 沒有 governance/backlog/items.json 就不擋。
if [ -f "$PROJECT_DIR/governance/backlog/items.json" ]; then
  BASE="${REL##*/}"
  case "$REL" in
    governance/backlog/*) ;;
    *)
      if printf '%s' "$BASE" | grep -Eiq '\.(md|json|jsonl|txt|csv|ya?ml|html)$' \
        && printf '%s' "${BASE%.*}" | grep -Eiq '(^|[-_. ])(todos?|tracker|open-items|backlog)([-_. ]|$)|待辦'; then
        echo "❌ 待辦只住 governance/backlog/items.json(規則 governance/backlog/README.md)。不要另開清單檔:$REL —— 在正本加一項,交接資料夾只寫 BL 編號。" >&2
        exit 2
      fi
      ;;
  esac
fi

# scripts/ 子資料夾分類(BL-315 ②,0.1.0-beta.162):新檔直接放 scripts/ 第一層(出貨給消費端或 provider hook 入口、已登記的除外)、或放錯子資料夾(閘 / 測試 / 工具 / 產生器 / 資料)→ 擋並指名該放哪。
# 判定只住 scripts/lib/script-placement.mjs(CI 閘 script-placement-invariant.mjs 用同一支,寫入當下只多一條「還沒接線的閘先放行」);
# 沒有那支 lib 的 repo(消費端)不擋。lib 叫不起來 = 儀器失效,照本檔其他段 fail closed(exit 70)。
case "$REL" in
  scripts/*)
    PLACEMENT_LIB="$PROJECT_DIR/scripts/lib/script-placement.mjs"
    if [ -f "$PLACEMENT_LIB" ]; then
      echo "$INPUT" | jq -r '.tool_input.content // ""' 2>/dev/null | node "$PLACEMENT_LIB" --new-file="$REL"
      PLACEMENT_RC=$?
      [ "$PLACEMENT_RC" = 2 ] && exit 2
      if [ "$PLACEMENT_RC" != 0 ]; then
        printf 'GOVERNANCE_INTEGRITY:SCRIPT_PLACEMENT_UNAVAILABLE:%s\n' "$PLACEMENT_RC" >&2
        exit 70
      fi
    fi
    ;;
esac

# Classification homes come from the canonical/provider registry. Adding a concrete future
# provider therefore requires only registry data + generated surfaces,not a new shell branch.
DIRS=(packages/design-system/src/components packages/design-system/src/patterns packages/design-system/src/tokens)
for key in hooks skills contextForkAgents commands rules references; do
  root="$(governance_canonical_relative_root "$key" 2>/dev/null)" || {
    printf 'GOVERNANCE_INTEGRITY:HOME_CHARTER_CANONICAL_ROOT_UNAVAILABLE:%s\n' "$key" >&2
    exit 70
  }
  DIRS+=("$root")
done
MANAGED_ROOTS="$(governance_provider_managed_roots 2>/dev/null)" || {
  printf 'GOVERNANCE_INTEGRITY:HOME_CHARTER_MANAGED_ROOTS_UNAVAILABLE\n' >&2
  exit 70
}
while IFS= read -r root; do
  [ -n "$root" ] && DIRS+=("$root")
done <<< "$MANAGED_ROOTS"

for d in "${DIRS[@]}"; do
  if governance_path_is_under "$REL" "$d"; then
      # Charter README itself escape(2026-05-17 chicken-and-egg fix):
      # 不能擋 README 本身建立(否則 charter 永遠無法被 init)
      case "$REL" in "$d"/README.md) exit 0 ;; esac
      CHARTER="$PROJECT_DIR/$d/README.md"
      if [ ! -f "$CHARTER" ]; then
        # P0:charter missing → block via stderr + exit 2
        echo "❌ Charter missing for $d/. Create $CHARTER first per the Level 1–9 rule-placement taxonomy." >&2
        exit 2
      fi
      # Charter exists → silent pass(content placement is AI's responsibility,
      # audit Dim 19 periodic verify;no per-write nag)
      exit 0
  fi
done

exit 0
