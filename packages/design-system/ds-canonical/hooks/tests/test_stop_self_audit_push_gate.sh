#!/bin/bash
# ═══════════════════════════════════════════════════════════════════════════
# stop_self_audit.sh 的 M6(PushNotification gap)—— 偵測必須看「真的呼叫」而不是「字串出現」
# ═══════════════════════════════════════════════════════════════════════════
#
# 病根(2026-09-10 user:「為何推播又沒了?到底是什麼時侯才能永遠修好?」):
#   M6 原本用 `grep -ciE 'PushNotification|"name":"PushNotification"'` 掃本 turn 的 transcript 片段。
#   那會被三種東西騙過,而且三種在真實 session 裡天天發生:
#     (1) **本 hook 自己寫進 transcript 的警告文字**就含「PushNotification gap」→ 警告過一次之後,
#         往後每一 turn 都被自己的輸出遮蔽;
#     (2) `ToolSearch` 的回傳把整份工具 schema(含 "name": "PushNotification")貼進 transcript;
#     (3) 我自己在回覆裡提到「PushNotification」也算。
#   實測後果:2026-09-10 07:17(UTC)之後連續五小時的 substantive turn 零 call,gate 全程靜音。
#
# 修法:解析 transcript 的 content block,type=tool_use 且 name=PushNotification 才算呼叫過。
# 本測試四個情境,其中 c / d 就是舊寫法會靜音的那兩種。
set -u
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOOK="$SCRIPT_DIR/../stop_self_audit.sh"
# 不寫在測試樹裡:CI 同一台同時跑好幾片,旁邊那一片的「有沒有寫進 repo」會把這裡的暫存檔算到自己頭上(run-all.sh「Repository-write detector」)
WORK=$(mktemp -d "${TMPDIR:-/tmp}/ht.XXXXXXXX")
if [ -z "$WORK" ] || [ ! -d "$WORK" ]; then echo "mktemp -d failed" >&2; exit 1; fi
trap 'rm -rf "$WORK"' EXIT

python3 - "$WORK" <<'PY'
import json, os, sys
work = sys.argv[1]
long_text = "已修好那個 bug 並 commit,測試 PASS。" + "這一段刻意夠長以觸發 substantive 判定,讓 M6 真的走進檢查分支。" * 4
def line(kind, content, ts):
    role = "user" if kind == "user" else "assistant"
    return json.dumps({"type": kind, "message": {"role": role, "content": content}, "timestamp": ts},
                      ensure_ascii=False, separators=(",", ":"))
user = line("user", [{"type": "text", "text": "請修好那個 bug"}], "2026-09-10T12:00:00.000Z")
schema = line("user", [{"type": "tool_result", "content": [{"type": "text",
    "text": '<functions><function>{"description":"送推播","name":"PushNotification","parameters":{}}</function></functions>'}]}],
    "2026-09-10T12:00:01.000Z")
call = line("assistant", [{"type": "tool_use", "id": "toolu_1", "name": "PushNotification", "input": {"message": "完成"}}],
    "2026-09-10T12:00:02.000Z")
prose = line("assistant", [{"type": "text", "text": "我等一下會用 PushNotification 通知你。"}], "2026-09-10T12:00:02.500Z")
final = line("assistant", [{"type": "text", "text": long_text}], "2026-09-10T12:00:03.000Z")
user2 = line("user", [{"type": "text", "text": "繼續"}], "2026-09-10T12:00:04.000Z")
final2 = line("assistant", [{"type": "text", "text": long_text}], "2026-09-10T12:00:05.000Z")
cases = {"a": [user, call, final], "b": [user, final], "c": [user, schema, final], "d": [user, prose, final],
         # e/f:**環境變數不存在**時的能力判定(2026-09-11 補;舊測試永遠帶著變數跑,從沒覆蓋到這個洞)
         "e": [user, call, final, user2, final2],   # 同一份 transcript 稍早真的呼叫過 = 能力被觀察證明
         "f": [user, final]}                        # 整份 transcript 從沒呼叫過 = 不能假設有這個 tool
# g–k(2026-12-14,BL-338 evidence[14]):能力看「這一個 agent」的工具清單(deferred_tools_delta),不是 provider 宣告。
# 紀錄形狀照 2026-12-13 協調者 / 子代理對話紀錄的 attachment(addedNames 只留幾個名字,其餘是合成的)。
def surface(names, sidechain=False, agent=None):
    record = {"type": "attachment", "isSidechain": sidechain,
              "attachment": {"type": "deferred_tools_delta", "addedNames": names, "removedNames": []},
              "timestamp": "2026-09-10T11:59:59.000Z"}
    if agent:
        record["agentId"] = agent
    return json.dumps(record, ensure_ascii=False, separators=(",", ":"))
with_push = surface(["Monitor", "PushNotification", "SendMessage"])
without_push = surface(["Monitor", "SendMessage", "WebFetch"], sidechain=True, agent="a1b2c3")
cases.update({"g": [with_push, user, final],      # 協調者:清單有 PushNotification、沒呼叫 → 照舊擋
              "h": [without_push, user, final],   # 清單沒有 PushNotification(子代理 / headless)→ 就算 provider 宣告有也不擋
              "i": [with_push, user, final]})     # 主紀錄有;hook 輸入帶 agent_id → 子代理,一律不要求(2027-01-01)
# j–l(2026-12-15,BL-533 A#3):主 session(isSidechain=false)的清單「沒提到」≠「沒有」。
main_without_push = surface(["Monitor", "SendMessage", "WebFetch"])                       # 一開始就載入的工具不會出現在延遲清單
main_removed = surface(["Monitor", "PushNotification"])
main_removed_later = json.dumps({"type": "attachment", "isSidechain": False,
    "attachment": {"type": "deferred_tools_delta", "addedNames": [], "removedNames": ["PushNotification"]},
    "timestamp": "2026-09-10T11:59:59.500Z"}, ensure_ascii=False, separators=(",", ":"))
missing_call = line("assistant", [{"type": "tool_use", "id": "toolu_9", "name": "PushNotification", "input": {"message": "完成"}}],
    "2026-09-10T11:59:58.000Z")
missing_result = line("user", [{"type": "tool_result", "tool_use_id": "toolu_9", "is_error": True,
    "content": "<tool_use_error>Error: No such tool available: PushNotification</tool_use_error>"}], "2026-09-10T11:59:58.500Z")
prior_user = line("user", [{"type": "text", "text": "先試推播"}], "2026-09-10T11:59:57.000Z")
cases.update({"j": [main_without_push, user, final],                     # 主 session:清單沒提到 → 照 provider 宣告擋(改前靜默不擋)
              "k": [main_removed, main_removed_later, user, final],      # 主 session:清單明寫移除 → 直接證據,不擋
              "l": [main_without_push, prior_user, missing_call, missing_result, user, final]})  # 呼叫過、平台回 No such tool → 不擋
# m–s(2027-01-01;user:「你可以請你的子session若沒有要我決定的事情不要一直傳手機推播通知給我嗎？」):派出去的工作階段不要求推播,
# 使用者直接對話的照舊。判法在真實入口(scripts/run-provider-hook.mjs dispatchedSessionEvidence),所以只走端到端。
MARK = "共用規則:work-process.md「派工單」"
def human(text, **extra):
    return json.dumps({"type": "user", **extra, "message": {"role": "user", "content": text}, "timestamp": "2026-09-10T11:59:00.000Z"},
                      ensure_ascii=False, separators=(",", ":"))
brief = os.path.join(work, "派工-brief.md")
with open(brief, "w", encoding="utf-8") as fh:
    fh.write("# 這一批\n\n" + MARK + "。\n")
ticked = os.path.join(work, "ticked-brief.md")
with open(ticked, "w", encoding="utf-8") as fh:
    fh.write("# 這一批\n\n先讀這份。" + MARK.replace("work-process.md", "`rules/work-process.md` ") + "。\n")
handoff = os.path.join(work, "handoff.md")
with open(handoff, "w", encoding="utf-8") as fh:
    fh.write("# 協調者交接\n\n- 每張派工單都要寫一行「" + MARK + "」。\n")
filler = [line("assistant", [{"type": "text", "text": "第 %d 步" % n}], "2026-09-10T11:59:30.000Z") for n in range(1300)]
dispatched = human("你是驗證台。" + MARK + "。預算 1 小時。")
cases.update({"m": [dispatched, final],                                  # 派出去的(第一則訊息有派工單那一行)
              "n": [dispatched] + filler + [user, final],                # 同上,對話長到尾端視窗看不到第一則、後面還有別的使用者訊息
              "o": [human("幫我看表格")] + filler + [dispatched, final],   # 第一則是使用者自己的;那一行出現在後面(貼派工單來問)→ 照舊擋
              "p": [human("照 `" + brief + "` 做。"), final],               # 那一行在它指到的派工檔、自成一行
              "q": [human("先讀 " + handoff + ",接手。"), final],            # 協調者自己的交接檔在句子裡提到那一行 → 不是派出去的,照舊擋
              "r": [human("開工", isMeta=True, turnOrigin="peer", origin={"kind": "peer"}), user, final],  # 第一則是別的代理送的
              "s": [human("系統注入 " + MARK, isMeta=True), user, final],   # 系統注入提到那一行不算 → 照舊擋
              # t–w(2027-01-01 核對):使用者那一台開場只是提到 / 引用那一行、或紀錄從壓縮摘要開始 → 照舊要推;檔名加反引號的派工檔 → 不要求
              "t": [human("為什麼 work-process.md「派工單」沒有寫不要推播?root cause?"), final],
              "u": [human("請接手下一版,先讀交接。你是協調者。派工時每張都要寫一行「" + MARK + "」。做完推播給我。"), final],
              "v": [human("前情摘要:使用者要修表格", isCompactSummary=True, turnOrigin="peer", origin={"kind": "peer"}), user, final],
              "w": [human("照 `" + ticked + "` 做。"), final]})
for name, lines in cases.items():
    with open(os.path.join(work, name + ".jsonl"), "w", encoding="utf-8") as fh:
        fh.write("\n".join(lines) + "\n")
PY

run_case() {
  GOVERNANCE_PUSH_NOTIFICATION_AVAILABLE=1 \
  GOVERNANCE_SELF_PROVIDER=claude \
  GOVERNANCE_STATE_DIR="$WORK/state-$1" \
  CLAUDE_PROJECT_DIR="$(cd "$SCRIPT_DIR/../../../../.." && pwd)" \
  bash "$HOOK" <<< "{\"transcript_path\":\"$WORK/$1.jsonl\",\"hook_event_name\":\"Stop\"}" 2>&1 \
    | grep -c "PUSH-NOTIFICATION BLOCKER"
}

FAIL=0
check() { # $1=case $2=期望次數 $3=說明
  local got; got=$(run_case "$1")
  if [ "$got" = "$2" ]; then echo "  ✓ $3(BLOCKER $got)"; else echo "  ✗ $3:期望 $2、實得 $got"; FAIL=$((FAIL+1)); fi
}
echo "▶ M6 PushNotification gap:偵測「真的呼叫」而不是「字串出現」"
check a 0 "本 turn 真的呼叫過 → 安靜"
check b 1 "本 turn 沒呼叫 → 擋下"
check c 1 "只有工具 schema 提到字串(ToolSearch 回傳)→ 仍要擋(舊寫法會靜音)"
check d 1 "只有我自己在文字裡提到 → 仍要擋(舊寫法會靜音)"

run_case_no_env() {  # 不設 GOVERNANCE_PUSH_NOTIFICATION_AVAILABLE —— 真實 Claude Code session 就是這樣
  GOVERNANCE_SELF_PROVIDER=claude \
  GOVERNANCE_STATE_DIR="$WORK/state-noenv-$1" \
  CLAUDE_PROJECT_DIR="$(cd "$SCRIPT_DIR/../../../../.." && pwd)" \
  bash "$HOOK" <<< "{\"transcript_path\":\"$WORK/$1.jsonl\",\"hook_event_name\":\"Stop\"}" 2>&1 \
    | grep -c "PUSH-NOTIFICATION BLOCKER"
}
check_no_env() { local got; got=$(run_case_no_env "$1"); if [ "$got" = "$2" ]; then echo "  ✓ $3(BLOCKER $got)"; else echo "  ✗ $3:期望 $2、實得 $got"; FAIL=$((FAIL+1)); fi; }
run_case_agent() {  # $1 = case 名、$2 = agent_id(空 = 協調者)
  GOVERNANCE_PUSH_NOTIFICATION_AVAILABLE=1 \
  GOVERNANCE_SELF_PROVIDER=claude \
  GOVERNANCE_STATE_DIR="$WORK/state-agent-$1-$2" \
  CLAUDE_PROJECT_DIR="$(cd "$SCRIPT_DIR/../../../../.." && pwd)" \
  bash "$HOOK" <<< "{\"transcript_path\":\"$WORK/$1.jsonl\",\"hook_event_name\":\"Stop\",\"agent_id\":\"$2\"}" 2>&1 \
    | grep -c "PushNotification"
}
check_agent() { local got; got=$(run_case_agent "$1" "$2"); if [ "$got" = "$3" ]; then echo "  ✓ $4(提到 PushNotification $got 次)"; else echo "  ✗ $4:期望 $3、實得 $got"; FAIL=$((FAIL+1)); fi; }
echo "▶ M6 能力看這一個 agent 的工具清單(BL-338 evidence[14]:沒有該工具的子代理不收警告)"
check g 1 "協調者:工具清單有 PushNotification、本 turn 沒呼叫 → 照舊擋"
check h 0 "工具清單沒有 PushNotification(provider 宣告有)→ 不擋"
check_agent h "" 0 "同上,輸出裡連警告字樣都沒有"
check_agent i "a1b2c3" 0 "帶 agent_id(子代理):主紀錄的清單有 PushNotification 也不要求 → 不擋也不警告"
check_agent i "" 1 "同一份主紀錄、不帶 agent_id(協調者)→ 照舊擋(兩面對照)"
check_agent b "zz9" 0 "帶 agent_id、清單讀不到 → 不擋"
echo "▶ M6 主 session:延遲載入清單「沒提到」≠「沒有」(BL-533 A#3;只認直接證據關閘)"
check j 1 "主 session 清單沒提到 PushNotification(平台改成一開始就載入時就是這樣)→ 照 provider 宣告擋(改前靜默不擋)"
check k 0 "主 session 清單明寫移除過 PushNotification → 直接證據,不擋"
check l 0 "主 session 呼叫過、平台回 No such tool available → 直接證據,不擋(這次呼叫也不算「能力已證明」)"
check_no_env l 0 "同上、沒有環境變數:失敗的呼叫不能把閘打開"
echo "▶ M6 能力判定:環境變數不存在時,用「這份 transcript 真的呼叫過」當證據"
check_no_env e 1 "沒有環境變數、但稍早真的呼叫過 → 能力已證明,本 turn 沒叫就要擋(舊寫法全程靜音)"
check_no_env f 0 "沒有環境變數、整份 transcript 從沒呼叫過 → 不假設有這個 tool,維持安靜"
# ── 端到端:走真實的 provider hook 入口,不是直接跑 hook 檔 ──────────────────
#
# **上面六個情境全綠,生產環境卻整整一個月零推播。** 原因是它們都直接 `bash "$HOOK"`,
# 自己把 GOVERNANCE_PUSH_NOTIFICATION_AVAILABLE=1 塞進去 —— 而真實路徑是
# Claude Code → hooks.json → scripts/run-provider-hook.mjs → hook。那條路上有兩道關卡,
# 兩道都把這個閘關掉了,測試卻永遠看不到:
#   (1) registrations.json 給這支 hook 標了 `requires: ["peer-cli"]`,沒有 peer CLI 的
#       session 整支 hook 直接被判不適用、靜默跳過(2026-09-18 拆除);
#   (2) scripts/lib/provider-hook-output-transport.mjs 的子程序環境白名單漏了
#       GOVERNANCE_PUSH_NOTIFICATION_AVAILABLE,wrapper 算好之後又被消毒器丟掉,
#       hook 裡永遠讀到 <unset>(2026-09-18 補上)。
# 教訓:**單元層的綠燈不能代替端到端**。這一段就是那條對照組。
echo "▶ M6 端到端:真實 provider hook 入口(hooks.json 走的那條)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../../../../.." && pwd)"
RUNNER="$REPO_ROOT/scripts/run-provider-hook.mjs"
if [ ! -f "$RUNNER" ]; then
  echo "  ✗ 找不到 $RUNNER —— 端到端無法驗證"; FAIL=$((FAIL+1))
else
  # 入口只在開遙測時收 GOVERNANCE_STATE_DIR,而且要在 runtime 根底下:每格給自己的子目錄,用完刪,不寫進真的狀態檔。
  E2E_STATE_ROOT="$(git -C "$REPO_ROOT" rev-parse --absolute-git-dir)/governance-runtime/push-gate-test-$$"
  trap 'rm -rf "$WORK" "$E2E_STATE_ROOT"' EXIT
  run_e2e() {  # $1 = case 名;不自己塞能力變數,一切交給真實入口決定
    ( cd "$REPO_ROOT" && CLAUDE_PLUGIN_ROOT="$REPO_ROOT" GOVERNANCE_TELEMETRY_OPT_IN=1 \
        GOVERNANCE_STATE_DIR="$E2E_STATE_ROOT/$1${2:+-$2}" node "$RUNNER" \
        --provider claude --event Stop --group 0 --target-role ds-author \
        <<< "{\"transcript_path\":\"$WORK/$1.jsonl\",\"hook_event_name\":\"Stop\"}" 2>&1 ) \
      | grep -c "PUSH-NOTIFICATION BLOCKER"
  }
  check_e2e() { local got; got=$(run_e2e "$1"); if [ "$got" = "$2" ]; then echo "  ✓ $3(BLOCKER $got)"; else echo "  ✗ $3:期望 $2、實得 $got"; FAIL=$((FAIL+1)); fi; }
  check_e2e b 1 "沒呼叫過 → 真實入口必須擋(這一條紅過整整一個月沒人知道)"
  check_e2e a 0 "本 turn 真的呼叫過 → 真實入口安靜"
  check_e2e h 0 "工具清單沒有 PushNotification → 真實入口也不擋"
  run_e2e_agent() {  # 真實入口要把 agent_id 轉交給 hook(scripts/run-provider-hook.mjs);沒轉交 → hook 看主紀錄 → 擋
    ( cd "$REPO_ROOT" && CLAUDE_PLUGIN_ROOT="$REPO_ROOT" GOVERNANCE_TELEMETRY_OPT_IN=1 \
        GOVERNANCE_STATE_DIR="$E2E_STATE_ROOT/$1${2:+-$2}" node "$RUNNER" \
        --provider claude --event Stop --group 0 --target-role ds-author \
        <<< "{\"transcript_path\":\"$WORK/$1.jsonl\",\"hook_event_name\":\"Stop\",\"agent_id\":\"$2\"}" 2>&1 ) \
      | grep -c "PUSH-NOTIFICATION BLOCKER"
  }
  echo "▶ M6 端到端:派出去的工作階段不要求推播,使用者直接對話的照舊(2027-01-01)"
  check_e2e m 0 "第一則訊息有派工單那一行 → 不擋"
  check_e2e n 0 "同上、對話超過尾端視窗(1200 筆)→ 仍不擋(判的是整份紀錄的第一則,不是 hook 拿到的那一段)"
  check_e2e o 1 "使用者開的工作階段、後來才貼那一行 → 照舊擋"
  check_e2e p 0 "那一行在第一則訊息指到的派工檔 → 不擋"
  check_e2e q 1 "第一則訊息指到的交接檔只在句子裡提到那一行 → 照舊擋"
  check_e2e r 0 "第一則訊息是別的代理送的 → 不擋"
  check_e2e s 1 "系統注入提到那一行 → 照舊擋"
  check_e2e t 1 "使用者開場只是提到「work-process.md「派工單」」→ 照舊擋(誤認 = 使用者收不到推播)"
  check_e2e u 1 "使用者開場引用那一行、叫它做完推播 → 照舊擋"
  check_e2e v 1 "紀錄從壓縮摘要開始、摘要的來源欄位是別的代理 → 判不出,照舊擋"
  check_e2e w 0 "派工檔的那一行:檔名加反引號、後面多一格 → 不擋(兩邊同一支判斷)"
  got=$(run_e2e_agent i a1b2c3); if [ "$got" = 0 ]; then echo "  ✓ 真實入口轉交 agent_id → 子代理不擋(BLOCKER 0)"; else echo "  ✗ 真實入口帶 agent_id 仍擋:BLOCKER $got"; FAIL=$((FAIL+1)); fi
fi

[ "$FAIL" -eq 0 ] && echo "✅ test_stop_self_audit_push_gate: 31/31" || { echo "❌ test_stop_self_audit_push_gate: $FAIL 項未過"; exit 1; }
