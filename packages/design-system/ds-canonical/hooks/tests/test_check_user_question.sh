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
# 提問工具的題目自己寫了「user 已經定過」→ scope、出處、規格都寫了也擋;拿掉那一句就放行(對照是上面 $product)
check "$claude" '[{"question":"這題你上次定過用下拉,新版檢查又紅了。'"$product"'"}]' 2 '已經定過'
# 提問工具的題目不一定寫成問句:沒有問號也照看;同一題沒寫「定過」就放行
stated="改用分段 (product-ui-ux-decision 出處 AGENTS.md#canonical-decision-authority)。DS 查過:$spec。它改的規格:$spec。"
check "$claude" '[{"question":"這題你上次定過用下拉,新版檢查又紅了。'"$stated"'"}]' 2 '已經定過'
check "$claude" '[{"question":"新版檢查又紅了。'"$stated"'"}]' 0 ''

# ── 只看題目本身(--items;產品 repo 的 Stop hook 用這個入口)──(2026-12-24)
# 句子全是自編的中性例子。擋 = 定過的又問、規則說 AI 自己比對就能換的又問;放行 = 長得像但不是的。
items=0
item() {  # $1 = 0 放行 / 2 擋;$2 = 說明;$3 = 回覆;$4 = 擋下時命中要有的字
  local want=$1 name=$2 reply=$3 marker=${4:-} out rc=0
  out=$(printf '%s' "$reply" | node "$hooks/lib/ask-route.mjs" --items 2>&1) || rc=$?
  if [ "$rc" != "$want" ] || { [ "$want" = 2 ] && [ "$(printf '%s' "$out" | jq -r --arg m "$marker" 'any(.problems[]; .hit | contains($m))')" != true ]; };then
    printf 'FAIL item %s: expected %s %s, got %s %s\n' "$name" "$want" "$marker" "$rc" "$out" >&2
    exit 1
  fi
  items=$((items+1))
}
settled='你上次說維持 240,新版檢查量到 236 才合格,我建議改成 236。'
item 2 '定過的又問' "1. **側欄寬度**:${settled}可以嗎？" '維持 240'
item 2 '收尾那一句用編號指到它' $'1. **匯出按鈕**:底色換成新色票。可以改嗎？\n2. **側欄寬度**:'"$settled"$'\n\n第 2 題可以照建議做嗎？' '維持 240'
item 2 '開頭說請你回這兩題' $'請你回我兩題:\n\n1. 標題列高度:你上次說維持 48,新版量到 44。我建議改成 44。\n2. 空白頁的插圖要用哪一張？' '維持 48'
item 2 '沒有問號、請你決定' '這題你之前定過用下拉,新版檢查會紅,請你決定改用分段或維持下拉。' '用下拉'
item 2 '同一句寫了檢查會擋' '卡片陰影你上次說不加。這題檢查會擋,要不要加要你決定。' '不加'
item 2 '上次選了甲,又問要不要改成乙' '**通知數字**:上次你選了甲(只顯示圓點)。這次要不要改成乙(顯示數字)？' '你選了甲'
item 2 '新事實只有檢查變紅' '你之前定過頁尾高度 56。新事實:新版檢查變紅了。要改成 52 嗎？' '高度 56'
item 2 '說過可以的圖又要一次同意' '你說過「沒問題」的那幾張圖,請再回一次「可以改」。' '沒問題'
item 2 '已經定案' '這題已經定案用甲,但新的檢查不收甲,要不要改用乙？' '定案用甲'
item 2 '只有說明文字變的圖' '這 5 張基準圖只有說明文字改了,元件沒有變,請回「可以改」。' '說明文字'
item 2 '規格頁間距' '規格頁的間距調小了一點,元件本身沒變,這樣可以嗎？' '間距'
item 2 '舊基準圖' '只是舊的基準圖落後了,畫面沒有變,要換成新的嗎？' '落後'
item 2 '問句在編號項底下、中間空一行' $'1. **側欄寬度**:你上次說維持 240,新版量到 236。\n\n   要改成 236 嗎？' '維持 240'
item 2 '「第二題:」開頭,別處用「第 2 題」指到它' $'第一題:匯出按鈕換成新色票。\n第二題:側欄寬度你上次說維持 240,我建議 236。\n\n第 2 題可以照建議做嗎？' '維持 240'
item 2 '這兩題都照建議' $'1. 側欄寬度:你上次說維持 240,我建議 236。\n2. 匯出按鈕:底色換成新色票。\n\n這兩題都照建議,可以嗎？' '維持 240'
item 2 '用範圍指到它' $'1. 匯出按鈕換成新色票。\n2. 側欄寬度:你上次說維持 240,我建議 236。\n3. 空白頁放插圖。\n\n第 1 到 3 題可以照建議做嗎？' '維持 240'
item 2 '這題選過了、漏記再問' '這題你上次選了甲,我漏記了。要甲還是乙？' '上次選了甲'
item 2 '定的是先不動,拿檢查結果再問' '側欄寬度你上次說維持 240,新版檢查量到 236,用 236 可以嗎？' '維持 240'
item 2 '中間夾一句測試結果' '側欄寬度你上次說維持 240,測試失敗,用 236 可以嗎？' '維持 240'
item 2 '定過一個數字,檢查量到別的' '字級你上次定過 16,檢查量到 15,可以嗎？' '定過 16'
item 2 '定的是先不動,沒有理由又問要不要動' '側欄寬度你上次說維持 240。這次要調窄嗎？' '維持 240'
item 2 '「說明字」也是說明文字;只有它改' '這 5 張基準圖只有說明字改了,要不要換？' '說明字'
item 2 '「照…嗎？」也是在問' '卡片陰影你上次說不加,新版檢查又紅了。照新的加上去嗎？' '不加'
item 2 '「要用哪一種？」也是在問' '這題你上次選了甲,新版檢查又紅了。要用哪一種？' '選了甲'
item 0 '真的有新事實' '你之前定過頁尾高度 56。新事實:三位客人回報頁尾蓋住最後一列。要改成 52 嗎？'
item 0 '照決定做好、拿成品問' '你之前說要加搜尋框。加好了,圖在上面。可以嗎？'
item 0 '選了之後問細節' '你選了乙。乙的按鈕要放左邊還是右邊？'
item 0 '定的是標題、問的是圖示' '標題你已經同意了。圖示要不要改成線條的？'
item 0 '還沒定到的部分' '第 1 到 4 件你已經同意了,剩下 2 件要用哪一種？'
item 0 '拿決定當依據' '你說過標題先不動,所以我改成縮小圖示,這樣可以嗎？'
item 0 'user 自己問過' '你之前問過這顆按鈕為什麼是藍的。要改成灰色嗎？'
item 0 '結果加一句不對再說' '這一項你上次說先不做,我照這樣寫進清單了;不對再跟我說。'
item 0 '說明字和按鈕一起變' '這幾張基準圖的說明文字和按鈕顏色改了,元件大小沒變。可以改嗎？'
item 0 '說明字之外問別的東西' '基準圖只有說明字改了。按鈕要換顏色嗎？'
item 0 '產品畫面上的說明文字是內容' '只有匯出對話框的說明文字改了,元件本身沒變。可以改嗎？'
item 0 '引用別則的寫法' $'那一則的寫法是:\n> 你上次說維持 240,要改成 236 嗎？\n\n之後不會再這樣寫。'
item 0 '一般題目' $'1. 儲存鈕要放左邊還是右邊？\n2. 空白頁要不要放插圖？'
item 0 '程式碼區塊裡的寫法' $'不要這樣寫:\n```\n你上次說維持 240,要改成 236 嗎？\n```\n改成直接照做。'
item 0 '引號裡的問句是畫面上的字' '側欄寬度你上次說維持 240。「要改成 236 嗎？」是畫面上的舊提示,會拿掉。'
item 0 '請 user 看、不是請 user 決定' '這題你上次說維持 240,已經照做。請你重新整理頁面看看。'
item 0 '說過可以的之外' '你說過「可以」的那張圖之外,還有三張。這三張可以改嗎？'
item 0 '畫面上的字剛好是「你已經同意」' '勾選框的字寫「你已經同意條款」。要改成別的寫法嗎？'
item 0 '如果已經決定(條件)' '如果你已經決定好了,直接回我就行。要改成 236 嗎？'
item 0 '上線之前(不是之前說過)' '上線之前你選甲或乙都來得及。要改成乙嗎？'
item 0 '你上次說的東西做好了' '你上次說的檢查已經加上,這樣可以嗎？'
item 0 '你決定了嗎' '側欄的顏色你決定了嗎？要改成乙嗎？'
item 0 '你選了我才動手' '兩種都在圖上,你選了我才動手。要改成乙嗎？'
item 0 '今天請你挑' '今天你挑一張就好。要改成深色那張嗎？'
item 0 'user 講的是看到什麼' '你上次說列表捲動時會閃一下。要改成一次載入全部嗎？'
item 0 '說要加,問放哪裡' '你上次說要加搜尋框。要放左邊還是右邊？'
item 0 '另一半還沒定' '按鈕你已經同意了,圖示還沒定。要改成線條的嗎？'
item 0 '照決定做好、也過了檢查' '你上次說要加搜尋框。加好了,也過了檢查,可以嗎？'
item 0 '選了乙,問乙的細節' '你上次選了乙。乙要改成圓角嗎？'
item 0 '主詞寫在冒號前' '標題你已經同意了。圖示:要改成線條的嗎？'
item 0 '產品畫面上的說明文字' '產品畫面上的說明文字改了,基準圖沒有變。可以改嗎？'
item 0 '說明文字之外還有別的變' '基準圖的說明文字改了,按鈕也變大了,其他沒有變。可以改嗎？'
item 0 '說明文字之外另問一題' '基準圖只有說明文字改了。封面要留著嗎？'
item 0 '說明文字沒變、差在別處' '基準圖的說明文字沒有變,元件大小也一樣,差在陰影。可以改嗎？'
item 0 '沒說只有這樣' '範例頁的說明文字改了,前後圖在上面。可以改嗎？'
item 0 '按鈕上的字變大不是說明文字' '這 5 張基準圖只有按鈕文字明顯變大了,要不要換？'
item 0 '「照片」不是「照…」' '標題你已經同意了。照片要改成圓角嗎？'
# 擋下時說得出在第幾段(空行分段,從 1 數)
where=$(printf '%s' $'圖好了。\n\n先看第一張。\n----------------------------------------\n\n**側欄寬度**:'"$settled"'可以嗎？' | { node "$hooks/lib/ask-route.mjs" --items 2>/dev/null || true; } | jq '.problems[0].paragraph')
if [ "$where" != 3 ];then printf 'FAIL paragraph: expected 3, got %s\n' "$where" >&2;exit 1;fi
items=$((items+1))
# 哪些算「在問 user 的題目」:$1 = 幾題;排時間、預告、指路、請 user 看一下都不算,開頭那句「下面兩題要你決定:」自己也不算一題
asked() {
  local got
  got=$(printf '%s' "$3" | { node "$hooks/lib/ask-route.mjs" --items 2>/dev/null || true; } | jq '.asked')
  if [ "$got" != "$1" ];then printf 'FAIL asked %s: expected %s, got %s\n' "$2" "$1" "$got" >&2;exit 1;fi
  items=$((items+1))
}
asked 1 '請你決定' '請你決定封面用哪一張。'
asked 0 '排時間' '大約 7:45 請你決定封面用哪一張。'
asked 0 '指路' '那兩題等你回。'
asked 0 '結果加一句不對再說' '寫進清單了;不對再跟我說。'
asked 0 '請 user 看一下' '請你重新整理頁面看看。'
asked 2 '開頭那句說下面兩題要你決定' $'下面兩題要你決定:\n\n1. 匯出按鈕的底色。\n2. 空白頁的插圖。'
asked 0 '開頭那句是預告' $'做好之後請你決定這兩題:\n\n1. 匯出按鈕的底色。\n2. 空白頁的插圖。'
# 一長串空白(對齊的表格)不會卡住:沒先收短的話,二十萬個空白要一分鐘以上
got=$(printf '可以改嗎？%*s好' 200000 '' | { timeout 20 node "$hooks/lib/ask-route.mjs" --items 2>/dev/null || true; } | jq '.asked')
if [ "$got" != 1 ];then printf 'FAIL long run of spaces: expected 1, got %s\n' "$got" >&2;exit 1;fi
# 題目很多、讀的人又慢:結果要寫完才結束(寫到一半就結束 = JSON 斷掉,產品端會當成沒檢查)
got=$(for i in $(seq 1 1500);do printf '這題你上次說維持 240。要改成 236 嗎？\n\n';done | { node "$hooks/lib/ask-route.mjs" --items 2>/dev/null || true; } | { sleep 2;cat; } | jq '.problems | length')
if [ "$got" != 1500 ];then printf 'FAIL long result: expected 1500, got %s\n' "$got" >&2;exit 1;fi
items=$((items+2))
# 提問工具的事件(--items --questions;產品端送出前看題目用這個入口):一題一題看;讀不到題目 = 沒檢查(66),不是通過
tool() {  # $1 = 結束碼;$2 = 說明;$3 = 事件 JSON;$4 = 擋下的是第幾題
  local want=$1 name=$2 out rc=0
  out=$(printf '%s' "$3" | node "$hooks/lib/ask-route.mjs" --items --questions 2>&1) || rc=$?
  if [ "$rc" != "$want" ] || [ "$(printf '%s' "$out" | jq -r '[(.problems // [])[].paragraph] | join(",")')" != "${4:-}" ];then
    printf 'FAIL tool %s: expected %s %s, got %s %s\n' "$name" "$want" "${4:-}" "$rc" "$out" >&2
    exit 1
  fi
  items=$((items+1))
}
tool 2 '第 2 題定過的又問' '{"tool_input":{"questions":[{"question":"空白頁要不要放插圖？"},{"question":"側欄寬度:'"$settled"'"}]}}' 2
tool 0 '一般題目' '{"tool_input":{"questions":[{"title":"空白頁要不要放插圖？","options":["放","不放"]}]}}'
for unread in null '' '{}' '{"tool_input":{"questions":[]}}' '{"tool_input":{"questions":[{"question":"空白頁要不要放插圖？"},{"question":" "}]}}';do tool 66 "讀不到題目:$unread" "$unread";done
echo "PASS $count question checks including provider adapter replays, $items reply-item checks"
