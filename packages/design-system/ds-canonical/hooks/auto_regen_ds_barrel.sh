#!/bin/bash
# auto_regen_ds_barrel.sh — PostToolUse 自動 regen barrel + per-component index
#
# 2026-05-25 SSOT auto-sync invariant(user 永久 directive 2026-05-23):
# DS infra 增刪改 → package 該同步的都該自動,不需耳提面命。
# 解決 gap:新增 / 刪除 packages/design-system/src/{components,patterns}/<Dir>/ 後
# barrel `src/index.ts` 沒 auto-regen → consumer subpath import 壞 / new component 漏 export。
#
# Fire condition(PostToolUse Write|Edit|MultiEdit):
#   - Write/Edit 創建新 `packages/design-system/src/components/<Dir>/<kebab>.tsx`
#     OR 改動 component primary tsx(可能 export 名 change)
#   - Write/Edit 創建 / 改動 `index.ts` in components/<Dir>/ or patterns/<dir>/
#   - 新增 / 移除 hooks/*.ts or lib/*.ts(barrel 也 include 這些)
#   - 改動 tokens/**/*.ts(2026-07-08 起 barrel 收 tokens JS mirror;2026-10-07 起其 @internal 標記也決定 root 出不出口)
#
# Action:silent fire `node scripts/gates/static/gen-component-indexes.mjs` + `node scripts/gates/static/gen-design-system-barrel.mjs`
# 不 BLOCKER — auto fix-up,不打斷 workflow。真的改了檔才 emit message 告訴 AI「已 auto regen barrel」(BL-497,見下方判法)
# 對齊 sync-version-to-all-manifests.mjs pattern(post-action auto fix-up)
# @implements packages/design-system/ds-canonical/rules/ui-development.md#Public component vs Internal primitive canonical 「**重產時機**(DS repo 專用,消費端沒有 barrel 要重產):增刪元件 / pattern 目錄、改元件主檔或目錄的 `index.ts`、增刪 `hooks/` 或 `lib/` 的檔、改 `tokens/` 的 `.ts` 之後,先重產元件 index 再重產 root barrel(`gen-component-indexes.mjs` → `gen-design-system-barrel.mjs`),Claude 端由 PostToolUse hook `auto_regen_ds_barrel.sh` 寫入當下自動重跑、其他 agent 手動跑這兩支,CI 重跑兩支、產物有差就紅。」 sha:db4d493550dd
# @implements-reviewed 2026-12-18: 段內 public 組合 primitive 例子加了「`<ItemInlineAction>` `<ItemInlineActionButton>`(宿主 slot 內 consumer 放的框內小鈕」、符號級 @internal 例子由「`RowSizeProvider` / `ItemInlineAction(Button)` 等私有」改成只剩 RowSizeProvider(item-anatomy.tsx 拿掉 @internal),本支守的重產時機一句沒變,判定不用改

HOOK_DIR="$(cd "$(dirname "$0")" 2>/dev/null && pwd -P)" || {
  printf 'GOVERNANCE_INTEGRITY: DS barrel hook directory is unavailable\n' >&2
  exit 70
}
source "$HOOK_DIR/lib/_hook_integrity.sh" 2>/dev/null || {
  printf 'GOVERNANCE_INTEGRITY: canonical hook integrity helper is unavailable\n' >&2
  exit 70
}
source "$HOOK_DIR/_log-fire.sh" 2>/dev/null && log_hook_fire

set -uo pipefail

governance_hook_load_input
governance_hook_require_commands node grep tr cut
FILE_PATH=$(printf '%s' "$INPUT" | jq -r '.tool_input.file_path // ""') \
  || governance_hook_integrity_fail 'DS barrel file path could not be decoded'

if [ -z "$FILE_PATH" ]; then exit 0; fi

# Scope filter:必 packages/design-system/src/{components,patterns,hooks,lib}/** 或 tokens/**/*.ts
# (tokens 只收 .ts:barrel 只讀 tokens 的 JS mirror,tokens 的 .css / .md 與 barrel 無關)
if ! grep -qE 'packages/design-system/src/((components|patterns|hooks|lib)/|tokens/.*\.ts$)' <<<"$FILE_PATH"; then
  exit 0
fi

# Skip stories / spec / test files(not barrel-included)
if grep -qE '\.(stories|anatomy\.stories|principles\.stories|spec|test|spec\.md)\.(tsx?|md)$' <<<"$FILE_PATH"; then
  exit 0
fi

PROJECT_DIR="${GOVERNANCE_PROJECT_DIR:-$(pwd)}"
cd "$PROJECT_DIR" 2>/dev/null \
  || governance_hook_integrity_fail "DS barrel project root is unavailable:$PROJECT_DIR"

# Generator failure is an infrastructure fault,not a no-op. Never claim the SSOT is synchronized
# after one generator failed or an attacker substituted a symlink for a canonical generator.
for GENERATOR in scripts/gates/static/gen-component-indexes.mjs scripts/gates/static/gen-design-system-barrel.mjs; do
  [ -f "$GENERATOR" ] && [ ! -L "$GENERATOR" ] \
    || governance_hook_integrity_fail "DS barrel generator is missing or unsafe:$GENERATOR"
done

summarize_generator_failure() {
  printf '%s' "$1" | tr '\r\n' '  ' | cut -c1-500
}

# 只在「真的改了檔」時出聲(BL-497,2026-12-14):原本只要產生器跑成功就印一段(12 天 2,084 次、805K 字元,
# governance/planning/2026-12-13-bl488-repo-and-harness-slimming-research.md 第 4 節 C5),絕大多數是「已同步、沒改任何檔」。
# 判法:root barrel 先後內容不同,或 per-component 產生器回報寫了 ≥ 1 個 index.ts。產物與來源是否同步另由
# CI 擋(.github/workflows/ci.yml 跑兩支產生器後比對 git diff,不同步就紅 —— CI 那一份)。
BARREL_FILE="packages/design-system/src/index.ts"
BARREL_BEFORE=""
[ -f "$BARREL_FILE" ] && BARREL_BEFORE=$(cksum < "$BARREL_FILE")
INDEX_OUT=$(node scripts/gates/static/gen-component-indexes.mjs 2>&1)
INDEX_RC=$?
if [ "$INDEX_RC" -ne 0 ]; then
  governance_hook_integrity_fail \
    "component-index generator failed(exit=$INDEX_RC):$(summarize_generator_failure "$INDEX_OUT")"
fi

BARREL_OUT=$(node scripts/gates/static/gen-design-system-barrel.mjs 2>&1)
BARREL_RC=$?
if [ "$BARREL_RC" -ne 0 ]; then
  governance_hook_integrity_fail \
    "design-system barrel generator failed(exit=$BARREL_RC):$(summarize_generator_failure "$BARREL_OUT")"
fi

BARREL_AFTER=""
[ -f "$BARREL_FILE" ] && BARREL_AFTER=$(cksum < "$BARREL_FILE")
INDEX_WRITES=$(sed -n 's/^Generated\/updated \([0-9][0-9]*\) index\.ts.*/\1/p' <<<"$INDEX_OUT" | head -n 1)
case "$INDEX_WRITES" in
  ''|*[!0-9]*)
    governance_hook_integrity_fail \
      "component-index generator output did not report a write count:$(summarize_generator_failure "$INDEX_OUT")"
    ;;
esac
if [ "$BARREL_BEFORE" != "$BARREL_AFTER" ] || [ "$INDEX_WRITES" -gt 0 ]; then
  MESSAGE="🔄 auto-regen DS barrel(SSOT auto-sync per 2026-05-23 user directive)— $FILE_PATH 改動觸發 \`gen-component-indexes.mjs\` + \`gen-design-system-barrel.mjs\` re-run。Barrel src/index.ts + per-component index.ts 已對齊。若 commit 此 turn 改動,記得 stage barrel 變化。"
  CONTEXT=$(jq -nc --arg message "$MESSAGE" '{
    governanceContext: {
      hookEventName: "PostToolUse",
      message: $message
    }
  }') || governance_hook_integrity_fail 'DS barrel governance context could not be encoded'
  printf '%s\n' "$CONTEXT"
fi

exit 0
