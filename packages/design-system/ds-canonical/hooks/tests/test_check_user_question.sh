#!/bin/bash
# Replay provider events, not live host support. A suggestion must not supply
# authority for the question or give consent on behalf of the user.
set -euo pipefail
cd "$(dirname "$0")/../../../../.."
hooks=packages/design-system/ds-canonical/hooks
name=check_user_question.sh
hit='可以從 GitHub 下載這 6 份 CI 檔案嗎？'
owner='請登入後由我繼續處理 (account-holder-platform-action 出處 AGENTS.md#canonical-decision-authority)。'
# @cite-fixture:下一行的檔名加行號是測試資料,不是引用
# @cite-fixture:下一行的檔名加行號是測試資料,不是引用
spec=packages/design-system/src/components/Dialog/dialog.spec.md:299
question='要保留哪種互動？ (product-ui-ux-decision 出處 AGENTS.md#canonical-decision-authority)'
product="$question DS 查過:$spec。它改的規格:$spec。"
count=0
check() {
  local tool=$1 questions=$2 want=$3 marker=$4 provider=${5:-} event out group view id rc=0
  local command=(bash "$hooks/$name")
  event=$(jq -cn --arg name "$tool" --argjson q "$questions" --arg cwd "$PWD" \
    '{hook_event_name:"PreToolUse",tool_name:$name,tool_input:{questions:$q},session_id:"ask-route-replay",cwd:$cwd}')
  if [ -n "$provider" ];then
    group=$(jq -er --arg name "$name" '.hooks.PreToolUse|to_entries[]|select(any(.value.hooks[];.hook==$name))|.key' "$hooks/registrations.json")
    view=.codex/hooks.json
    if [ "$provider" = claude ];then view=.claude/settings.json;fi
    id=$(jq -er --arg tool "$tool" --arg group "$group" '
      .hooks.PreToolUse[] | select(.matcher|split("|")|index($tool)) | .hooks[].command |
      capture("--group (?<idx>[0-9]+) --group-id (?<id>g[a-f0-9]+)") | select(.idx == $group) | .id' "$view")
    command=(node scripts/run-provider-hook.mjs --provider "$provider" --event PreToolUse --group "$group" --group-id "$id")
  fi
  out=$(printf '%s' "$event" | GOVERNANCE_READ_ONLY=1 "${command[@]}" 2>&1) || rc=$?
  if [ "$rc" != "$want" ] || [[ "$out" != *"$marker"* ]] || { [ "$want" = 0 ] && [ -n "$out" ]; };then
    printf 'FAIL case %s %s %s expected %s %s, got %s %s\n' "$count" "$provider" "$tool" "$want" "$marker" "$rc" "$out" >&2
    exit 1
  fi
  count=$((count+1))
}
claude=AskUserQuestion
codex=request_user_input_async
check "$claude" '[{"question":"'"$hit"'"}]' 2 '第 1 題'
check "$codex" '[{"title":"Download the files","options":["Yes","No"]}]' 2 '第 1 題'
check "$codex" '[{"title":"'"$owner"'"},{"title":"'"$hit"'"}]' 2 '第 2 題'
check "$codex" '[{"title":"'"$hit"'","options":["'"$owner"'"]}]' 2 '第 1 題'
check "$claude" '[{"question":"'"$product"'","options":[{"label":"保留","description":"保持原設計"},{"label":"變更"}]}]' 0 ''
check "$claude" '[{"question":"'"$question"'"}]' 2 'DS 查過'
check "$claude" '[{"question":"'"$owner"'","options":[{"label":"稍後","description":"'"$hit"'"}]}]' 2 '第 1 題'
check "$claude" '[{"question":"登入已逾時。\n\n'"$owner"'"}]' 0 ''
check "$claude" '[{"question":"可以先發版嗎？ release-workflow.json"}]' 0 ''
# 標了合法的 scope id、講的卻不是那一類(BL-764 錨例)→ 擋;對照是上面 $owner(同一類、指名登入)
check "$claude" '[{"question":"要核准我派一位新的實作者做這四項嗎？ (account-holder-platform-action 出處 AGENTS.md#canonical-decision-authority)"}]' 2 '只有帳號本人做得到的動作'
check "$codex" '[]' 2 'questions'
check "$codex" '[{"title":42}]' 2 '第 1 題'
for tool in "$claude" "$codex" request_user_input;do
  provider=codex
  if [ "$tool" = "$claude" ];then provider=claude;fi
  field=question
  if [ "$tool" = "$codex" ];then field=title;fi
  check "$tool" '[{"'"$field"'":"'"$hit"'"}]' 2 '第 1 題' "$provider"
  check "$tool" '[{"'"$field"'":"'"$owner"'"}]' 0 '' "$provider"
done
echo "PASS $count question checks including provider adapter replays"
