#!/bin/bash
set -uo pipefail
# SessionStart hook:governance hygiene 超標時,把提示注入 session context,讓當下的 provider 先處理。
# @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M14 「**Governance auto-trigger**:`session_start_governance_check.sh` 檢查 hook / memory / AGENTS.md / 上次 prune 達標 → 自動 inject /knowledge-prune directive」
#
# Why: M10 — silent tech debt violates。開場檔總行數超過 800、上次 /knowledge-prune 超過 180 天、
# 待處理的 user-corrections 超過 40 筆…… → 要在 session 開始時就知道,不是等東西壞了才發現。
#
# 輸出只有三條通道(2026-04-26 降噪;第三條 2026-11-21 PROC-H 加):
#   • BLOCKERS —— 訊息以 🚨 BLOCKER / REQUIRED_FIRST_ACTION 開頭。SessionStart hook 擋不了 session,
#     靠這個前綴讓模型把它當成「必須先處理」。
#   • PRUNE_TRIGGERS —— 不擋,但要求 AI 自動跑 /knowledge-prune。
#   • FIRST_REPLY —— 不擋、也不是 prune;要 AI 在第一則回覆就轉告 user 的事(Check 13 主資料夾落後、Check 14 略過寫入的檔不在硬碟上)。
#   三條都空 → 不輸出任何東西。
#
# Checks + thresholds(只列真的會輸出的;數值以下方各 Check 的判斷式為準,本檔即 SSOT):
#    1. 開場檔總行數(provider entry + shared entry,去重)> 800 → BLOCKER
#    2. 距上次 knowledge-prune commit > 180 天 → BLOCKER
#    3. 待處理 user-corrections > 40 筆 → BLOCKER
#    7. hook 數 > 60 → BLOCKER;> 上次有證據的 prune 收尾時的 hook 數(最近一個 prune commit 的 Phase0-After 第二格)→ PRUNE_TRIGGERS;
#       hook 數或基準量不到(hook 根目錄不存在、shallow clone 看不到、格式壞、git 讀不到)→ PRUNE_TRIGGERS 印「量不到」
#    8. MEMORY.md 索引條數 > contract.json 的 maxIndexEntries → BLOCKER;≥ 上限 − 2 且 > 上次 prune 記下的條數(最近一個
#       prune commit 最後一行 Phase0-After 的第四格)→ PRUNE_TRIGGERS;那一行沒有第四格、或完整歷史沒有 prune commit → 只看
#       ≥ 上限 − 2;基準量不到(shallow 看不到、git 讀不到、第四格不是數字)→ 印「量不到」
#       (數法與上限都在 scripts/tools/validate-memory-contract.mjs,和 CI 同一個函式)
#    9. provider 分支 > 1(本機、遠端各算)、本機 main 與 origin/main 分叉 → PRUNE_TRIGGERS
#   10. sync-governance-counters 抓到寫死數字漂移 → PRUNE_TRIGGERS
#   12. provider 檢視有 hook 群組沒有派工入口 → PRUNE_TRIGGERS
#   11. 環境健檢(plugin 完整性 / node / consumer 安裝 / 長駐 bypass env / 雲端 session 的 Node 沒釘上)→ PRUNE_TRIGGERS;
#       雲端 session 另有一個動作:把 scripts/.node-version 那版 Node 的 bin 前插進 session 環境檔(見 Check 11 (f))
#   13. 主資料夾 HEAD 沒包含遠端 main(git ls-remote origin refs/heads/main,逾時 5 秒)→ FIRST_REPLY:由 AI 自己用兩樹更新
#       同步(reference_auto_mode_sandbox_boundaries.md 第一節);有未提交改動 → 不丟棄、先停下列出;不把指令交給 user
#       (stop_self_audit.sh Mechanism 10,BL-282);量不到(網路不通、逾時、origin 讀不到或沒有 main)→ 改用本機已有的紀錄比
#       (不需要網路,BL-542):已發布的 v* tag 不在 HEAD 裡 → FIRST_REPLY 要先同步;本機 origin/main 比 HEAD 新 → 點名並附同步做法;
#       都沒有 → 印「量不到」,不當成已同步;沒設 origin 的 repo(測試 fixture、還沒推過的新專案)不適用、不輸出。
#   14. 標了略過寫入(skip-worktree)、硬碟上卻沒有的檔 → FIRST_REPLY:點名缺的資料夾、各缺幾檔與每組正本位置,不交指令
#       (BL-282);sparse checkout(缺是刻意的)不適用;git ls-files 量不到不輸出。
#   單檔行數上限(AGENTS.md、CLAUDE.md、SKILL、spec、memory 各檔)不在本檔:SSOT 是 check_file_size_budget.sh
#   的 case 表(寫入當下判:寫完超過 transition cap 而且這次變長就擋,其餘只提醒)。

# Per-hook fire logging(enables /knowledge-prune D2 dead-hook detection)
source "$(dirname "$0")/_log-fire.sh" 2>/dev/null && log_hook_fire

# 2026-05-30:移除 -e(對齊 L2 set -uo)。本 hook = 非阻塞 governance reminder,必永遠 exit 0;
# set -e 會讓任何未 guard 的 command(eg. L38 grep no-match pipeline 在 node-missing degraded env)
# 殺掉整個 session-start hook。fail-open > fail-closed。adversarial-verify 2026-05-30 抓出此真 bug。
set -uo pipefail

# 誰在開場(2026-12-14,BL-497):hook 輸入的 agent_id(子代理裡觸發才有)與 source(startup / resume / clear / compact / fork)
# 由 scripts/run-provider-hook.mjs 轉交。讀不到(直接呼叫、沒有 stdin、舊入口)= 當成協調者開場,輸出與改前相同。
HOOK_INPUT=""
[ -t 0 ] || HOOK_INPUT=$(cat 2>/dev/null || true)
START_AGENT_ID=$(printf '%s' "$HOOK_INPUT" | jq -r '.agent_id // "" | strings' 2>/dev/null || true)
START_SOURCE=$(printf '%s' "$HOOK_INPUT" | jq -r '.source // "" | strings' 2>/dev/null || true)

PROJECT_DIR="${GOVERNANCE_PROJECT_DIR:-$(pwd)}"
cd "$PROJECT_DIR" || exit 0
INSTRUCTION_ENTRY="${GOVERNANCE_INSTRUCTION_ENTRY:-AGENTS.md}"
SHARED_INSTRUCTION_ENTRY="${GOVERNANCE_SHARED_INSTRUCTION_ENTRY:-AGENTS.md}"
MEMORY_SYNC_SCRIPT="${GOVERNANCE_MEMORY_SYNC_SCRIPT:-}"
CANONICAL_HOOK_ROOT="${GOVERNANCE_CANONICAL_HOOK_ROOT:-packages/design-system/ds-canonical/hooks}"

# Runtime feedback is shared across providers and is never read from a provider discovery tree.
# The main adapter has already validated these paths; direct invocations still have to prove the
# exact Git-owned runtime root and reject every existing symlink component.
RUNTIME_STATE_DIR=""
GIT_DIR="$(git -C "$PROJECT_DIR" rev-parse --absolute-git-dir 2>/dev/null || true)"
if [ -n "$GIT_DIR" ] && declare -F _governance_safe_runtime_path >/dev/null 2>&1; then
  GIT_DIR="$(cd "$GIT_DIR" 2>/dev/null && pwd -P)" || GIT_DIR=""
  EXPECTED_RUNTIME_ROOT="${GIT_DIR:+$GIT_DIR/governance-runtime}"
  if [ -n "$EXPECTED_RUNTIME_ROOT" ] && [ "${GOVERNANCE_RUNTIME_ROOT:-}" = "$EXPECTED_RUNTIME_ROOT" ] && [ -n "${GOVERNANCE_STATE_DIR:-}" ]; then
    RUNTIME_STATE_DIR="$(_governance_safe_runtime_path "$EXPECTED_RUNTIME_ROOT" "$GOVERNANCE_STATE_DIR" 2>/dev/null || true)"
  fi
fi

# 2026-05-26 folded auto_sync_memory.sh in here(retire that hook for D8a budget):
# Per hook count budget(SSOT = 本檔 Check 7),SessionStart-only utility helper inline
# under main governance hook 比 separate hook 更合 anti-bloat。
# Memory sync = committed repo SSOT → an explicitly declared provider cache. Providers without
# a registry binding (Codex today) must never inherit or guess another provider's private HOME.
case "$MEMORY_SYNC_SCRIPT" in
  ""|/*|*..*) MEMORY_SYNC_SCRIPT="" ;;
esac
if [ -n "$MEMORY_SYNC_SCRIPT" ] && [ "${GOVERNANCE_READ_ONLY:-0}" != "1" ] && [ -f "$MEMORY_SYNC_SCRIPT" ]; then
  # 同步本身是目的;同步了幾份不輸出給模型(只有檔頭列的三條通道會輸出)。
  node "$MEMORY_SYNC_SCRIPT" >/dev/null 2>&1 || true
fi

# 要新增提示就放進 BLOCKERS、PRUNE_TRIGGERS 或 FIRST_REPLY(見檔頭「輸出只有三條通道」);
# 不要另開「只收集、不輸出」的變數 —— 2026-11-18 刪掉的舊提醒變數就是這種死碼:Check 1 的 500 / 600 段、
# Check 2 / 3 的 soft 段、Check 4 / 5 / 6 全段與 memory 同步註記都寫進它,卻從沒送到模型(M37④)。
# 測試 test_session_start_governance_check.sh 有一格靜態檢查,抓「只累加、從不讀」的變數。
BLOCKERS=""

# Check 1: bootstrap size(provider entry + shared entry,unique and registry-resolved).
LINES=0
BOOTSTRAP_LABELS=""
for ENTRY in "$INSTRUCTION_ENTRY" "$SHARED_INSTRUCTION_ENTRY"; do
  case "$ENTRY" in ""|/*|*..*) continue ;; esac
  case "|$BOOTSTRAP_LABELS|" in *"|$ENTRY|"*) continue ;; esac
  BOOTSTRAP_LABELS="${BOOTSTRAP_LABELS:+$BOOTSTRAP_LABELS|}$ENTRY"
  [ -f "$ENTRY" ] && LINES=$((LINES + $(wc -l < "$ENTRY" | tr -d ' ')))
done
if [ "$LINES" -gt 0 ]; then
  # 本 Check 只看兩份 entry 去重後的總行數:> 800 出 BLOCKER(本檔即 SSOT)。
  # 單檔(AGENTS.md、CLAUDE.md 各自)的 400 警告 / 800 上限在 check_file_size_budget.sh 的 case 表(寫完超過 800 而且這次變長就擋)。
  # AGENTS.md「# 治理 canonical」的行數預算句不寫數值,只指向這兩處。
  if [ "$LINES" -gt 800 ]; then
    BLOCKERS="${BLOCKERS}\n- Bootstrap instructions(${BOOTSTRAP_LABELS}) total ${LINES} lines(hard cap 800 breached). /knowledge-prune REQUIRED FIRST ACTION this session."
  fi
fi

# Check 2: 上一次真的跑過 /knowledge-prune(> 180 天 → BLOCKER)
# 認執行紀錄、不認字樣:要同時有 (a) prune commit 的標題行(type 是 prune 或 scope 含 knowledge-prune;squash 合回時是內文的「* 」行,
# 判法同 validate-knowledge-prune-run.mjs isPruneSubject)與 (b) 量過的 `Phase0-After: <數字>`。只是提到 prune、
# 或一般 commit 照抄一行 Phase0-After(2026-12-20 有十筆 docs(stories))都不會把時鐘歸零。Check 7 / 8 用同一支。
last_prune_commit() {  # $1 = git log 的 --format;其餘 = 再加的條件
  git -C "$PROJECT_DIR" log -1 -E --all-match --format="$1" \
    --grep='^([*] )?(prune(\([^)]*\))?!?:|[A-Za-z]+\([^)]*knowledge-prune[^)]*\)!?:)' \
    --grep='^Phase0-After:[[:space:]]*[0-9]' "${@:2}" 2>/dev/null
}
# 180 天只算全盤輪:收尾 commit 多帶一行 `Prune-Scope: full`(knowledge-prune SKILL「Phase 3」)。只整理一兩項的局部輪不歸零;
# 歷史裡還沒有這一行時才退回上面的查法。Check 7 / 8 的基準照舊讀最近一筆,局部輪沒量的格照抄上次的值。
LAST_PRUNE=$(last_prune_commit '%ct' --grep='^Prune-Scope:[[:space:]]*full[[:space:]]*$' || echo "")
[ -n "$LAST_PRUNE" ] || LAST_PRUNE=$(last_prune_commit '%ct' || echo "")
if [ -n "$LAST_PRUNE" ]; then
  NOW=$(date +%s)
  DAYS=$(( (NOW - LAST_PRUNE) / 86400 ))
  if [ "$DAYS" -gt 180 ]; then
    BLOCKERS="${BLOCKERS}\n- Last /knowledge-prune was ${DAYS} days ago(HARD THRESHOLD 180 breached). /knowledge-prune REQUIRED FIRST ACTION this session."
  fi
fi

# Check 3: user-corrections pending(> 40 → BLOCKER)
CORRECTIONS_LOG="${RUNTIME_STATE_DIR:+$RUNTIME_STATE_DIR/user-corrections.jsonl}"
if [ -f "$CORRECTIONS_LOG" ]; then
  CORRECTION_COUNT=$(wc -l < "$CORRECTIONS_LOG" | tr -d ' ')
  if [ "$CORRECTION_COUNT" -gt 40 ]; then
    BLOCKERS="${BLOCKERS}\n- ${CORRECTION_COUNT} user-corrections pending(HARD THRESHOLD 40 breached). /codify-corrections REQUIRED FIRST ACTION this session."
  fi
fi

# Check 4 / 5 / 6 已刪(2026-11-18):benchmark 新鮮度、fire-weighted test gap、fix 後漏跑 /scan-similar-bugs
# 三者的結果都只寫進不輸出的舊提醒變數。編號不重排 —— Check 2 / 3 / 7 / 8 / 12 有外部文件按編號引用。

# Check 7: hook 數(> 60 → BLOCKER;比上次有證據的 prune 收尾時多 → PRUNE_TRIGGERS)。真值見下方判斷式,本檔即 SSOT。
# 數法:lib/_hook_count.sh 的 governance_hook_count(canonical hook 根目錄含 lib/ 的 *.sh / *.py,排 retired/、tests/、_* helper)。
#   2026-05-09 起數到 lib/(只數根目錄會把 helper 藏起來);2026-05-13 起 `_*` = 內部 helper,不是 first-class hook。
#   2026-12-06 D6-B90:不再讀 GOVERNANCE_REGISTERED_HOOK_COUNT(某個 provider 實際註冊的支數,Claude 比檔數少 3)——
#   基準是 /knowledge-prune 量的檔數,現況必須同一種數,否則棘輪比的是兩種東西。
# soft 門檻 = 增量棘輪(2026-12-06 D6-B90 取代寫死的 26):基準 = 最近一個帶 `Phase0-After:` 的 commit 裡最後一行的
#   第二格(<bootstrap 行數>/<hook 數>/<meta-patterns 字數>)。誰更新:/knowledge-prune 每個 prune commit 都必須帶這一行
#   (knowledge-prune SKILL「Phase 3」、scripts/gates/static/validate-knowledge-prune-run.mjs 驗格式),本檔只讀不寫。
#   為什麼不是固定值:26 是 2026-05-15 某次 audit 的庫存數,之後 hook 數長期停在 50 上下,固定門檻每個 session 都響 =
#   沒有訊號;棘輪只在「比上次有證據的 prune 收尾時多」才響,prune 後收斂到新基準。
#   量不到不當成沒超標(M37):hook 根目錄不存在、shallow clone 看不到 prune commit、最後一行格式壞、git log 失敗 → 印「量不到」;
#   完整歷史裡從沒有 prune commit(新專案、測試 fixture)、不是 git repo、還沒有 commit = 沒有基準可比,soft 不適用,hard cap 照判。
PRUNE_TRIGGERS=""
# 「最近一個 prune commit」的最後一行 Phase0-After(Check 7 讀第二格 hook 數、Check 8 讀第四格 memory 索引條數;
# 兩個 Check 共用這一份讀法)。設 PHASE0_LINE(空 = 完整歷史裡沒有 prune commit)與 PHASE0_PROBLEM(非空 = 量不到)。
read_last_phase0() {
  PHASE0_LINE=""; PHASE0_PROBLEM=""
  local msg
  if msg=$(last_prune_commit '%B'); then
    if [ -n "$msg" ]; then
      PHASE0_LINE=$(printf '%s\n' "$msg" | grep -E '^Phase0-After:' | tail -n 1)
    elif [ "$(git -C "$PROJECT_DIR" rev-parse --is-shallow-repository 2>/dev/null)" = "true" ]; then
      PHASE0_PROBLEM="shallow clone 看不到最近一個 prune commit(git fetch --unshallow 後重開 session 才量得到)"
    fi
  else
    PHASE0_PROBLEM="git log 讀不到 commit 歷史"
  fi
}
case "$CANONICAL_HOOK_ROOT" in ""|/*|*..*) CANONICAL_HOOK_ROOT="packages/design-system/ds-canonical/hooks" ;; esac
HOOKS_DIR="$PROJECT_DIR/$CANONICAL_HOOK_ROOT"
HOOK_COUNT=""
if source "$(dirname "$0")/lib/_hook_count.sh" 2>/dev/null; then
  HOOK_COUNT=$(governance_hook_count "$HOOKS_DIR") || HOOK_COUNT=""
fi
if [ -z "$HOOK_COUNT" ]; then
  # 量不到 ≠ 0 支(M37;2026-12-06 前這裡默默當 0,hard 60 也就沒判到)
  PRUNE_TRIGGERS="${PRUNE_TRIGGERS}\n- Hook count 量不到(hook 根目錄 ${CANONICAL_HOOK_ROOT} 不在 ${PROJECT_DIR} 底下,或 lib/_hook_count.sh 載不到);量不到 ≠ 0 支,hard 60 也沒判到 —— 先修好量具再判斷。"
  HOOK_COUNT=0
fi
# 60 是邊界不是基準(現值不在此硬寫;`npm run sync-counters` 會跑出):下一支 first-class hook 必先由
# /knowledge-prune retire / consolidate 既有 hook 騰出空間。scripts/tools/sync-governance-counters.mjs 讀下面第一個
# `HOOK_COUNT" -gt <數字>` 當 hard cap —— soft 那支比的是變數,不得寫成數字。
if [ "$HOOK_COUNT" -gt 60 ]; then
  BLOCKERS="${BLOCKERS}\n- Hook count ${HOOK_COUNT}(hard 60;含 root + lib/,排 retired/tests/ 與 _* helper)。超 60 = 先跑 /knowledge-prune 評估 retire / consolidate,不直接 re-raise。"
elif [ "$HOOK_COUNT" -ne 0 ] && git -C "$PROJECT_DIR" rev-parse -q --verify HEAD >/dev/null 2>&1; then
  # 不是 git repo、或還沒有任何 commit = 沒有歷史可讀,soft 不適用(hard cap 已在上面判)
  HOOK_BASELINE=""; HOOK_BASELINE_PROBLEM=""
  read_last_phase0
  if [ -n "$PHASE0_PROBLEM" ]; then
    HOOK_BASELINE_PROBLEM="$PHASE0_PROBLEM"
  elif [ -n "$PHASE0_LINE" ]; then
    HOOK_BASELINE=$(printf '%s\n' "$PHASE0_LINE" \
      | sed -nE 's#^Phase0-After:[[:space:]]*[0-9][0-9,]*[[:space:]]*/[[:space:]]*([0-9][0-9,]*)[[:space:]]*/[[:space:]]*[0-9][0-9,]*.*$#\1#p' | tr -d ',')
    [ -n "$HOOK_BASELINE" ] || HOOK_BASELINE_PROBLEM="最近一個 prune commit 的最後一行 Phase0-After 讀不出 hook 數(${PHASE0_LINE:0:60})"
  fi
  if [ -n "$HOOK_BASELINE_PROBLEM" ]; then
    PRUNE_TRIGGERS="${PRUNE_TRIGGERS}\n- Hook count ${HOOK_COUNT}:增量基準量不到 —— ${HOOK_BASELINE_PROBLEM};量不到 ≠ 沒有變多,先修好量具再判斷。"
  elif [ -n "$HOOK_BASELINE" ] && [ "$HOOK_COUNT" -gt "$HOOK_BASELINE" ]; then
    PRUNE_TRIGGERS="${PRUNE_TRIGGERS}\n- Hook count ${HOOK_COUNT} > 上次 prune 收尾時的 ${HOOK_BASELINE}(最近一個 prune commit 的 Phase0-After;含 root + lib/,排 retired/tests/ 與 _* helper)。/knowledge-prune 評估 retire / consolidate 新增的那幾支。"
  fi
fi

# Check 8: memory 索引條數(> 上限 → BLOCKER;≥ 上限 − 2 且比上次 prune 記下的條數多 → PRUNE_TRIGGERS)
# 只數 committed 的 governance/memory(provider-neutral SSOT);home 底下的快取不影響判定。
# 數法與上限都住在 scripts/tools/validate-memory-contract.mjs。CI 用它的 validateMemoryContract 判紅;這裡叫同一支的
# --index-budget —— 同一個 memoryIndexLinks 數 MEMORY.md 的索引條目,上限讀 contract.json 的 maxIndexEntries。
# 還有誰用同一個函式,清單只寫在該檔 memoryIndexLinks 上方(本檔不重列)。
# 本檔不另寫數法(M17)。改前數的是 governance/memory 的 .md 檔數,和 CI 判的不是同一個東西(2026-11-18 改)。
# soft = 上限 − 2:改前寫死 18 / 20,現在跟著 contract 的上限走,數值不變。
# soft 再加增量棘輪(BL-017,2026-12-06;同 Check 7 的 D6-B90):基準 = 最近一個 prune commit 最後一行 Phase0-After 的第四格
#   (<bootstrap 行數>/<hook 數>/<meta-patterns 字數>/<memory 索引條數>;/knowledge-prune 在 prune commit 改完後用
#   validate-memory-contract.mjs --index-budget 量、寫進訊息,本檔只讀不寫)。為什麼要棘輪:0.1.0-beta.160 的 /knowledge-prune
#   逐筆判過 19 條沒有重複、沒有過期(D8-B01 / B02),≥ 18 的固定門檻之後每個 session 都響、沒有訊號;棘輪只在 prune 之後又多了才響。
#   為什麼讀訊息、不讀那個 commit 的樹:release 用 squash 合回,squash commit 的樹是整版收尾的樹,同一版在 prune 之後才加、
#   沒被 prune 判過的條目會被吃進基準(0.1.0-beta.161 規格核對必修 1,探針兩面);訊息裡的數字是 prune 當下量的,squash 後照樣
#   是那個值 —— 與 Check 7 讀第二格同理。
#   那一行沒有第四格(本規則之前的 prune commit)/ 完整歷史沒有 prune commit / 不是 git repo / 還沒有 commit = 沒有基準,照舊只看
#   ≥ 上限 − 2(會響,不會漏)。基準量不到(shallow clone 看不到 prune commit、git log 失敗、第四格不是數字)→ 印「量不到」(M37)。
#   仍會放行的(棘輪本性,Check 7 同):條數不變的替換(判過的刪一條、沒判過的加一條);prune commit 自己記錯數字(validator 只驗格式)。
# 沒有 contract.json = 這個專案沒有 memory 契約,本 Check 不適用;node 不在 PATH 由 Check 11 報。
# 量不到(腳本缺、輸出不是預期的 JSON)不得當成「沒超標」:進 PRUNE_TRIGGERS 點名量具失效(M37 第八種形狀)。
MEMORY_CONTRACT="$PROJECT_DIR/governance/memory/contract.json"
if [ -f "$MEMORY_CONTRACT" ] && command -v node >/dev/null 2>&1; then
  MEM_BUDGET_OUT=$(node scripts/tools/validate-memory-contract.mjs --index-budget 2>&1 || true)
  MEM_BUDGET=$(printf '%s' "$MEM_BUDGET_OUT" \
    | jq -r 'if (.entries | type) == "number" and (.maxIndexEntries | type) == "number" then "\(.entries) \(.maxIndexEntries)" else empty end' 2>/dev/null || true)
  if [[ "$MEM_BUDGET" =~ ^([0-9]+)\ ([1-9][0-9]*)$ ]]; then
    MEM_ENTRIES="${BASH_REMATCH[1]}"
    MEM_MAX="${BASH_REMATCH[2]}"
    if [ "$MEM_ENTRIES" -gt "$MEM_MAX" ]; then
      BLOCKERS="${BLOCKERS}\n- Memory index entries ${MEM_ENTRIES}(hard ${MEM_MAX} = governance/memory/contract.json maxIndexEntries;CI 的 validate-memory-contract 會紅). /knowledge-prune REQUIRED FIRST ACTION."
    elif [ "$MEM_ENTRIES" -ge $((MEM_MAX - 2)) ]; then
      MEM_BASELINE=""; MEM_BASELINE_PROBLEM=""
      if git -C "$PROJECT_DIR" rev-parse -q --verify HEAD >/dev/null 2>&1; then
        read_last_phase0
        if [ -n "$PHASE0_PROBLEM" ]; then
          MEM_BASELINE_PROBLEM="$PHASE0_PROBLEM"
        elif [ -n "$PHASE0_LINE" ]; then
          # 第四格:前三格照 Check 7 的寫法,後面接「/」才算有第四格(三格的舊 commit → 沒有基準)
          MEM_CELL4=$(printf '%s\n' "$PHASE0_LINE" \
            | sed -nE 's#^Phase0-After:[[:space:]]*[0-9][0-9,]*[[:space:]]*/[[:space:]]*[0-9][0-9,]*[[:space:]]*/[[:space:]]*[0-9][0-9,]*[[:space:]]*/(.*)$#\1#p')
          if [ -n "$MEM_CELL4" ]; then
            MEM_BASELINE=$(printf '%s\n' "$MEM_CELL4" | sed -nE 's#^[[:space:]]*([0-9][0-9,]*)[[:space:]]*$#\1#p' | tr -d ',')
            [ -n "$MEM_BASELINE" ] || MEM_BASELINE_PROBLEM="最近一個 prune commit 的最後一行 Phase0-After 第四格讀不出 memory 索引條數(${PHASE0_LINE:0:80})"
          fi
        fi
      fi
      if [ -n "$MEM_BASELINE_PROBLEM" ]; then
        PRUNE_TRIGGERS="${PRUNE_TRIGGERS}\n- Memory index entries ${MEM_ENTRIES}(soft $((MEM_MAX - 2)) trigger,${MEM_MAX} = hard cap):增量基準量不到 —— ${MEM_BASELINE_PROBLEM};量不到 ≠ 沒有變多,先修好量具再判斷。"
      elif [ -z "$MEM_BASELINE" ]; then
        PRUNE_TRIGGERS="${PRUNE_TRIGGERS}\n- Memory index entries ${MEM_ENTRIES}(soft $((MEM_MAX - 2)) trigger,${MEM_MAX} = hard cap). /knowledge-prune 建議排程."
      elif [ "$MEM_ENTRIES" -gt "$MEM_BASELINE" ]; then
        PRUNE_TRIGGERS="${PRUNE_TRIGGERS}\n- Memory index entries ${MEM_ENTRIES}(soft $((MEM_MAX - 2)) trigger,${MEM_MAX} = hard cap)> 上次 prune 記下的 ${MEM_BASELINE} 條(最近一個 prune commit 最後一行 Phase0-After 的第四格). /knowledge-prune 評估新增的那幾條."
      fi
    fi
  else
    MEM_BUDGET_FIRST=$(printf '%s\n' "$MEM_BUDGET_OUT" | sed -n '1p' | cut -c1-160)
    PRUNE_TRIGGERS="${PRUNE_TRIGGERS}\n- Memory index 量不到(node scripts/tools/validate-memory-contract.mjs --index-budget 回:${MEM_BUDGET_FIRST:-空});量不到 ≠ 沒超標,先修好量具再判斷。"
  fi
fi

# Check 9: Branch sprawl(M28 — solo work = 1 chat = 1 branch / 0-1 active feature).
# Count every registered provider namespace; adding a model is registry data,not a hook rewrite.
BRANCH_NAMESPACES=$(printf '%s' "${GOVERNANCE_BRANCH_NAMESPACES_JSON:-[]}" \
  | jq -r '.[]? | select(type=="string" and test("^[a-z][a-z0-9-]*/$"))' 2>/dev/null || true)
if [ -n "$BRANCH_NAMESPACES" ]; then
  BRANCH_NAMESPACE_RE=$(printf '%s' "$BRANCH_NAMESPACES" | paste -sd'|' -)
  LOCAL_PROVIDER_BRANCHES=$(git -C "$PROJECT_DIR" branch --format='%(refname:short)' 2>/dev/null \
    | grep -cE "^(${BRANCH_NAMESPACE_RE})" || true)
  REMOTE_PROVIDER_BRANCHES=$(git -C "$PROJECT_DIR" branch -r --format='%(refname:short)' 2>/dev/null \
    | grep -cE "^[^/]+/(${BRANCH_NAMESPACE_RE})" || true)
  LOCAL_PROVIDER_BRANCHES=${LOCAL_PROVIDER_BRANCHES:-0}
  REMOTE_PROVIDER_BRANCHES=${REMOTE_PROVIDER_BRANCHES:-0}
  BRANCH_LABEL=$(printf '%s' "$BRANCH_NAMESPACES" | paste -sd, -)
  if [ "$LOCAL_PROVIDER_BRANCHES" -gt 1 ]; then
    PRUNE_TRIGGERS="${PRUNE_TRIGGERS}\n- Local branch sprawl ${LOCAL_PROVIDER_BRANCHES} active provider branches(namespaces:${BRANCH_LABEL};M28:1 session = 1 branch). Delete merged branches and keep only the active feature."
  fi
  if [ "$REMOTE_PROVIDER_BRANCHES" -gt 1 ]; then
    PRUNE_TRIGGERS="${PRUNE_TRIGGERS}\n- Remote branch sprawl ${REMOTE_PROVIDER_BRANCHES} stale provider branches(namespaces:${BRANCH_LABEL}). Delete merged remote branches."
  fi
fi
# Local main divergent from origin/main(sandbox commits 殘留 / 未 merge)
if git -C "$PROJECT_DIR" rev-parse origin/main >/dev/null 2>&1; then
  AHEAD_BEHIND=$(git -C "$PROJECT_DIR" rev-list --left-right --count main...origin/main 2>/dev/null || echo "0	0")
  AHEAD=$(echo "$AHEAD_BEHIND" | cut -f1)
  BEHIND=$(echo "$AHEAD_BEHIND" | cut -f2)
  if [ -n "$AHEAD" ] && [ -n "$BEHIND" ]; then
    if [ "$AHEAD" -gt 0 ] || [ "$BEHIND" -gt 0 ]; then
      PRUNE_TRIGGERS="${PRUNE_TRIGGERS}\n- Local main divergent (ahead ${AHEAD} / behind ${BEHIND} vs origin/main). 先跑 \`git fetch\` 並檢視 ahead/behind；只有可 fast-forward 時才用 \`git switch main && git pull --ff-only\` 對齊。若 history 已分叉，保留 refs/worktree 與 before-image，依 Standing Authorization 建 recovery branch 並走 protected PR／forward recovery + external readback；禁止 reset、force rewrite 或 ruleset bypass。"
    fi
  fi
fi

# Check 10: SSOT auto-sync drift(2026-05-23 — sync-governance-counters drift report)
SSOT_DRIFT=""
if command -v node >/dev/null 2>&1 && [ -f scripts/tools/sync-governance-counters.mjs ]; then
  DRIFT_OUT=$(node scripts/tools/sync-governance-counters.mjs --check --quiet 2>&1 || true)
  if grep -q "Hardcoded drift detected" <<<"$DRIFT_OUT"; then
    SSOT_DRIFT=$(sed -n '/Hardcoded drift detected/,/^Log:/p' <<<"$DRIFT_OUT" | grep '^  - ' | awk 'NR <= 8')
    if [ -n "$SSOT_DRIFT" ]; then
      PRUNE_TRIGGERS="${PRUNE_TRIGGERS}\n- SSOT drift detected:\n${SSOT_DRIFT}\n  → 跑 node scripts/tools/sync-governance-counters.mjs 看完整 + 對齊 SSOT 數字 / npm scope / plugin manifest。"
    fi
  fi
fi

# Check 12: Provider 檢視群組可達性(2026-09-24 —— 這個 session 的 hook 是不是真的有人叫)
#
# 為什麼要在 SessionStart 查:Claude Code 在 session 開始就把 settings.json 讀進去凍住了。
# 2026-09-24:P0 批准前置閘從 PreToolUse 第 7 群搬到第 8 群,registrations.json 與 git index
# 都對了,工作樹那份還停在 7 群 —— 整個 session 零覆蓋且零訊號,11 個受治理檔案被編輯後
# 還被寫成「都過了 P0 閘」。CI 那支閘(test:provider-view-group-reachability)擋的是「送出去的東西」,
# 這裡擋的是「你現在這個 session 手上的東西」—— 兩者不同,缺一不可。
VIEW_REACH=""
if command -v node >/dev/null 2>&1 && [ -f scripts/gates/static/provider-view-group-reachability-invariant.mjs ]; then
  REACH_OUT=$(node scripts/gates/static/provider-view-group-reachability-invariant.mjs 2>&1 || true)
  if grep -q "沒有派工入口" <<<"$REACH_OUT"; then
    VIEW_REACH=$(grep -E "^  \[|^      " <<<"$REACH_OUT" | awk 'NR <= 8')
    PRUNE_TRIGGERS="${PRUNE_TRIGGERS}\n- ⚠️  本 session 有 hook 群組沒有派工入口(= 那些 hook 這個 session 完全不會被呼叫):\n${VIEW_REACH}\n  → 跑 npm run governance:generate 並**重開 session**;在那之前不得宣稱這些閘有覆蓋到任何改動。"
  fi
fi

# Check 13: 主資料夾落後遠端 main(2026-11-21 PROC-H,CG0-BEHIND-CHECK)
# 11-17 對 user 的承諾:「之後我會讓開場檢查自動提醒落後幾版,不會每次另外麻煩你」(session 96d711a5 01:53:14);
# 交接 logs/efficiency/synthesis.md F0 第 4 點:比對主資料夾 HEAD 和 `git ls-remote origin refs/heads/main`。hook 都從主資料夾跑,
# 主資料夾沒同步 = 新的 hook / 規則全都沒生效(根因 1)。
# BL-282(2026-12-06):原本要 AI 在第一則回覆把 git 指令交給 user 打,與 stop_self_audit.sh Mechanism 10(交出 git / npm /
# node / sh 指令一律擋)正面衝突 —— 照開場提示做就被 Stop 擋。現在:AI 自己用兩樹更新同步(memory 第一節),有未提交改動才停下。
# 兩面:HEAD 已包含遠端 main(同一個 commit,或在它之上)→ 不提醒;沒包含 → 提醒;量不到 → 印「量不到」,不當同步(M37)。
# 這是唯一會連網的 Check:perl alarm 限 5 秒,GIT_TERMINAL_PROMPT=0 不讓 git 卡在帳密提示。
FIRST_REPLY=""
if git -C "$PROJECT_DIR" remote get-url origin >/dev/null 2>&1; then
  REMOTE_MAIN_LINE=$(GIT_TERMINAL_PROMPT=0 perl -e 'alarm shift; exec @ARGV' 5 \
    git -C "$PROJECT_DIR" ls-remote origin refs/heads/main 2>/dev/null </dev/null || true)
  REMOTE_MAIN="${REMOTE_MAIN_LINE%%[[:space:]]*}"
  LOCAL_HEAD=$(git -C "$PROJECT_DIR" rev-parse --verify -q 'HEAD^{commit}' 2>/dev/null || true)
  SYNC_HOW="由 AI 自己同步,不把 git 指令交給 user(stop_self_audit.sh Mechanism 10):主資料夾沒有未提交改動 → 照 governance/memory/reference_auto_mode_sandbox_boundaries.md 第一節的兩樹更新同步到遠端 main(平台鎖住的路徑只改 index);有未提交改動 → 不丟棄,先停下,在回覆列出是哪些改動、由 user 決定怎麼處理;被分類器擋下 → 停在該處,在回覆寫明擋在哪一步(M36(b''))。"
  if [ -z "$LOCAL_HEAD" ]; then
    FIRST_REPLY="${FIRST_REPLY}\n- 主資料夾有沒有落後 GitHub main 這次量不到(主資料夾讀不到 HEAD)。量不到 ≠ 已同步。"
  elif ! [[ "$REMOTE_MAIN" =~ ^[0-9a-f]{40}$ ]]; then
    # BL-542 第 2 點(2026-12-15):連不上 GitHub 時改用本機已有的紀錄比(不需要網路)—— 已發布的 v* tag 有沒有不在 HEAD 裡、
    # refs/remotes/origin/main 有沒有比 HEAD 新。錨例:12-15 開場 ls-remote 逾時,只印「量不到…不用為此停下」,主資料夾停在
    # 908917564(163 之前)落後 164、165 兩版,協調者照著不停下 → 已出貨的 BL-515 在這個 session 沒生效、同一個傳訊錯誤重犯。
    # 落後一個已發布版本以上 → 注入「先同步再開工」;本機紀錄只新到上次 fetch,所以紀錄沒有更新的版本時仍寫「量不到 ≠ 已同步」。
    OFFLINE_TAGS=$(git -C "$PROJECT_DIR" for-each-ref --sort=-v:refname --format='%(refname:short)' \
      --no-merged "$LOCAL_HEAD" 'refs/tags/v*' 2>/dev/null || true)
    OFFLINE_TAG_COUNT=$(grep -c . <<< "$OFFLINE_TAGS" || true)
    OFFLINE_TRACK=$(git -C "$PROJECT_DIR" rev-parse --verify -q 'refs/remotes/origin/main^{commit}' 2>/dev/null || true)
    OFFLINE_TRACK_BEHIND=0
    if [ -n "$OFFLINE_TRACK" ] && ! git -C "$PROJECT_DIR" merge-base --is-ancestor "$OFFLINE_TRACK" "$LOCAL_HEAD" 2>/dev/null; then
      OFFLINE_TRACK_BEHIND=$(git -C "$PROJECT_DIR" rev-list --count "${LOCAL_HEAD}..${OFFLINE_TRACK}" 2>/dev/null || echo "?")
    fi
    if [ "${OFFLINE_TAG_COUNT:-0}" -ge 1 ]; then
      FIRST_REPLY="${FIRST_REPLY}\n- 主資料夾落後已發布版本,**先同步再開工**:GitHub 這次連不上(git ls-remote origin refs/heads/main 失敗或逾時 5 秒),改看本機紀錄 —— 已發布的 $(head -n 1 <<< "$OFFLINE_TAGS")(共 ${OFFLINE_TAG_COUNT} 個已發布版本)不在主資料夾 HEAD ${LOCAL_HEAD:0:8} 裡。新的 hook 與規則要等主資料夾同步才生效。\n  ${SYNC_HOW}"
    elif [ "$OFFLINE_TRACK_BEHIND" != "0" ]; then
      FIRST_REPLY="${FIRST_REPLY}\n- 主資料夾有沒有落後 GitHub main 這次量不到(git ls-remote 失敗或逾時 5 秒);本機紀錄的 origin/main(上次 fetch 的 ${OFFLINE_TRACK:0:8})比 HEAD ${LOCAL_HEAD:0:8} 多 ${OFFLINE_TRACK_BEHIND} 個 commit,其中沒有已發布的 v* tag。新的 hook 與規則要等主資料夾同步才生效。\n  ${SYNC_HOW}"
    else
      FIRST_REPLY="${FIRST_REPLY}\n- 主資料夾有沒有落後 GitHub main 這次量不到(git ls-remote origin refs/heads/main 失敗、逾時 5 秒,或遠端沒有 main)。改看本機紀錄(refs/remotes/origin/main 與 v* tag,只新到上次 fetch):沒有比 HEAD 新的已發布版本。量不到 ≠ 已同步,下次開場會再量。"
    fi
  elif [ "$REMOTE_MAIN" != "$LOCAL_HEAD" ] \
    && ! { git -C "$PROJECT_DIR" cat-file -e "${REMOTE_MAIN}^{commit}" 2>/dev/null \
           && git -C "$PROJECT_DIR" merge-base --is-ancestor "$REMOTE_MAIN" "$LOCAL_HEAD" 2>/dev/null; }; then
    if git -C "$PROJECT_DIR" cat-file -e "${REMOTE_MAIN}^{commit}" 2>/dev/null; then
      BEHIND_COUNT=$(git -C "$PROJECT_DIR" rev-list --count "${LOCAL_HEAD}..${REMOTE_MAIN}" 2>/dev/null || echo "?")
      BEHIND_TEXT="落後 ${BEHIND_COUNT} 個 commit"
    else
      BEHIND_TEXT="遠端 main 有本機還沒抓下來的 commit"
    fi
    FIRST_REPLY="${FIRST_REPLY}\n- 主資料夾沒有包含 GitHub 最新的 main(本機 HEAD ${LOCAL_HEAD:0:8},遠端 main ${REMOTE_MAIN:0:8},${BEHIND_TEXT})。新的 hook 與規則要等主資料夾同步才生效。\n  ${SYNC_HOW}"
  fi
fi

# Check 14: 標了略過寫入(skip-worktree)、硬碟上卻沒有的檔(2026-12-03,BL-206)
# 平台沙箱鎖住主資料夾的 .claude/skills(不在自家設定裡,governance/memory/reference_auto_mode_sandbox_boundaries.md 第一節),
# 切分支時新技能寫不進去、只能標 skip-worktree;git status 對這種檔不報刪除 → 0.1.0-beta.157 / 158 新增的兩個技能資料夾
# 缺了兩版沒人發現(user 2026-12-02「為何npm 目前安裝最新版的地方找不到做影片的skill?」)。
# 直接量那個性質(M37):index 標 skip-worktree 的每一個檔,硬碟上在不在 —— 不是數資料夾、也不是只看 .claude/skills。
# sparse checkout 的 skip-worktree 是刻意不放 → 不適用。git ls-files 量不到 → 不輸出(這一格不是同步判斷)。
# BL-282(2026-12-06):原本給一行 checkout-index 要 user 在自己的終端機打,與 stop_self_audit.sh Mechanism 10 衝突。缺的是生成的
# provider view(平台鎖住、AI 寫不進),正本在 repo 裡:改成點名缺哪些 + 每組的正本位置(.claude/<類>/<名稱> →
# packages/design-system/ds-canonical/<類>/<名稱>,不在就指 owner 分類表),AI 需要時直接讀正本;不交指令、不解鎖、不換路繞。
SPARSE_14=$(git -C "$PROJECT_DIR" config --bool core.sparseCheckout 2>/dev/null || true)
if [ "$SPARSE_14" != "true" ] && SKIP_MISSING_14=$(git -C "$PROJECT_DIR" ls-files -v -z 2>/dev/null \
  | while IFS= read -r -d '' entry; do
      { [ "${entry:0:2}" = "S " ] || [ "${entry:0:2}" = "s " ]; } || continue
      path_14="${entry:2}"
      [ -e "$PROJECT_DIR/$path_14" ] || [ -L "$PROJECT_DIR/$path_14" ] || printf '%s\n' "$path_14"
    done) && [ -n "$SKIP_MISSING_14" ]; then
  MISSING_COUNT_14=$(printf '%s\n' "$SKIP_MISSING_14" | wc -l | tr -d ' ')
  # 依前三層路徑分組(.claude/skills/<名稱>;較淺的檔照原路徑),每組附缺幾個檔
  GROUPS_14=$(printf '%s\n' "$SKIP_MISSING_14" \
    | awk -F/ '{ n = (NF > 3 ? 3 : NF); out = $1; for (i = 2; i <= n; i++) out = out "/" $i; print out }' \
    | sort | uniq -c | while read -r count_14 group_14; do
        canon_14=""
        case "$group_14" in
          (.claude/*/*) [ -e "$PROJECT_DIR/packages/design-system/ds-canonical/${group_14#.claude/}" ] \
            && canon_14="packages/design-system/ds-canonical/${group_14#.claude/}" ;;
        esac
        if [ -n "$canon_14" ]; then
          printf '    %s(缺 %d 檔;正本 %s)\n' "$group_14" "$count_14" "$canon_14"
        else
          printf '    %s(缺 %d 檔;正本:查 infra/governance/protected-root-classification.json 的 owner)\n' "$group_14" "$count_14"
        fi
      done)
  FIRST_REPLY="${FIRST_REPLY}\n- 有 ${MISSING_COUNT_14} 個檔在 git 裡、標了略過寫入(skip-worktree),硬碟上卻沒有 —— git status 不會報,在這個資料夾開的 session 看不到它們(例:技能):\n${GROUPS_14}\n  原因是平台沙箱鎖住這些路徑,AI 寫不進去:不解鎖、不換路繞,也不把指令交給 user(stop_self_audit.sh Mechanism 10)。它們是生成的 provider view,需要時直接讀上面列的正本;在回覆照實說缺哪些、正本在哪。"
fi

# Check 11: Cross-repo env smoke(2026-05-30 — NON-BLOCKING:只進 PRUNE_TRIGGERS soft channel,
# 永不進 BLOCKER 路徑、永不非零退出。set -uo pipefail(無 -e)→ 探針非零返回不殺 script;
# 但 set -u 下 unset var 必 ${VAR:-} guard。每探針獨立、無 network、無 blocking subshell。
ENV_SMOKE=""
# (a) plugin-mode 完整性 — GOVERNANCE_PLUGIN_ROOT 在 ds-repo native mode 可能 UNSET → 先 guard 才用
if [ -n "${GOVERNANCE_PLUGIN_ROOT:-}" ] && [ ! -d "${GOVERNANCE_PLUGIN_ROOT:-}/hooks" ]; then
  ENV_SMOKE="${ENV_SMOKE}\n    - Plugin mode:\$GOVERNANCE_PLUGIN_ROOT 有設但 hooks/ 找不到 → plugin install 可能不完整(C-prime 主路徑 = committed-config + \`npm run sync-all\`〔npm-only〕;刻意用 plugin 才跑 /plugin marketplace update)。"
fi
# (b) node 在 PATH — audit scripts 依賴
if ! command -v node >/dev/null 2>&1; then
  ENV_SMOKE="${ENV_SMOKE}\n    - node 不在 PATH → audit scripts(dispatch-audit-dims / content-quality)在此環境跑不動。"
fi
# (d) consumer-mode DS resolution — fork repo 引 npm DS 但未安裝
if [ -f package.json ] && grep -q '"@qijenchen/design-system"' package.json 2>/dev/null && [ ! -d node_modules/@qijenchen/design-system ]; then
  ENV_SMOKE="${ENV_SMOKE}\n    - Consumer repo 引用 @qijenchen/design-system 但 node_modules 沒裝(跑 npm install)。"
fi
# (e) 長駐 bypass env 偵測(2026-07-16 加):GOVERNANCE_BYPASS_* 設計為單次 audit-logged escape,
# session 進程繼承殘留(export 後沒 unset / shell profile 誤設)= 對應 approval / anchor / solo-workflow
# 閘每次 edit 都靜默放行 = 治理失效。泛掃 GOVERNANCE_BYPASS_ prefix(機械生成精神,新 bypass var 自動涵蓋;
# 已知住戶:DESIGN_APPROVAL / SOLO_WORKFLOW / DS_ANCHOR / MAIN_WORKBENCH / ESCAPE_MARKER_AUDIT 等)。
LINGERING_BYPASS=$(env 2>/dev/null | grep -E '^GOVERNANCE_BYPASS_[A-Z_]+=' | grep -vE '=0?$' | cut -d= -f1 | sort | paste -sd, -)
if [ -n "${LINGERING_BYPASS:-}" ]; then
  ENV_SMOKE="${ENV_SMOKE}\n    - ⚠ bypass env 長駐,approval 閘失效中:${LINGERING_BYPASS}(bypass 應單次使用即 unset;跑 \`unset ${LINGERING_BYPASS%%,*}\` 或檢查 shell profile / 啟動環境是否誤 export)。"
fi
# (f) 雲端 session 的 Node 釘到 scripts/.node-version(2026-11-29,workspace 回報 0.1.0-beta.153:Claude Code 雲端映像的
# session PATH 把預裝的 /opt/node22/bin 排在 /usr/local/bin 前面,cloud-setup.sh 的連結與 export 都到不了之後的指令)。
# 官方做法:SessionStart hook 把 export 行附加進 provider 給的 session 環境檔,之後每個 Bash 指令先跑它
# (code.claude.com/docs/en/hooks.md「Persist environment variables」)。provider 的原生變數由 registry 的 environmentMap
# 對到 GOVERNANCE_CLOUD_SESSION / GOVERNANCE_SESSION_ENV_FILE(Claude:CLAUDE_CODE_REMOTE / CLAUDE_ENV_FILE)。
# 版本、安裝位置、寫哪一行都只住受管的 scripts/cloud-setup.sh(--pin-session-path),本檔不另寫;它失敗(那版 Node 不在)
# 時印的那一行放進這裡的 env-smoke —— Claude 看不到 exit 0 hook 的 stderr,runner 也不准成功的 hook 寫 stderr。不擋 session。
# 唯讀重播不寫檔(同 memory sync)。經 runner 時 CLOUD_SETUP_NODE_ROOT 不在子環境白名單,一律用 cloud-setup.sh 的預設位置
# (雲端 Setup script 本來就讀不到環境設定的變數)。
if [ "${GOVERNANCE_CLOUD_SESSION:-}" = "true" ] && [ -n "${GOVERNANCE_SESSION_ENV_FILE:-}" ] && [ "${GOVERNANCE_READ_ONLY:-0}" != "1" ]; then
  if [ ! -f scripts/cloud-setup.sh ]; then
    ENV_SMOKE="${ENV_SMOKE}\n    - ⚠ 雲端 session 的 Node 沒釘上:scripts/cloud-setup.sh 不在,之後的指令用的是映像預裝的 Node。"
  elif ! NODE_PIN_ERR=$("${BASH:-/bin/bash}" scripts/cloud-setup.sh --pin-session-path "$GOVERNANCE_SESSION_ENV_FILE" 2>&1 >/dev/null); then
    ENV_SMOKE="${ENV_SMOKE}\n    - ⚠ 雲端 session 的 Node 沒釘上,之後的指令用的是映像預裝的 Node(跟 CI 不等價):$(printf '%s' "${NODE_PIN_ERR:-cloud-setup.sh --pin-session-path 失敗、沒有訊息}" | sed -n '1p' | cut -c1-300)"
  fi
fi
if [ -n "$ENV_SMOKE" ]; then
  PRUNE_TRIGGERS="${PRUNE_TRIGGERS}\n- 🩺 env-smoke(non-blocking,環境健檢):${ENV_SMOKE}"
fi

# 只給協調者 session 的開場(2026-12-14,BL-497;governance/planning/2026-12-13-bl488-repo-and-harness-slimming-research.md 第 4 節 C5):
#   子代理(輸入帶 agent_id)→ 三條通道都不輸出:prune 指令、主資料夾同步、門檻 BLOCKER 都是協調者的事,子代理照做只會偏離派工
#     (12 天 433 次注入、447,867 字元,每次都含「AI 必 AUTO-RUN /knowledge-prune」)。Check 11 (f) 釘 Node 是動作、不是輸出,照跑。
#   壓縮後重跑(source = compact)→ PRUNE_TRIGGERS / FIRST_REPLY 不再輸出(同一個 session 開場已經說過;2026-12-13 一晚壓縮 18 次,
#     每次重注入整段);BLOCKERS 照輸出(門檻破了要一直擋在前面)。
if [ -n "$START_AGENT_ID" ]; then
  exit 0
fi
if [ "$START_SOURCE" = "compact" ]; then
  PRUNE_TRIGGERS=""
  FIRST_REPLY=""
fi

# 三條通道都空 → 不輸出。季度到期由 Check 2 從 committed Git history 算(> 180 天進 BLOCKERS);
# 舊的季度變數恆為空字串、它專用的第三種訊息永遠走不到,2026-11-18 一併刪除。
[ -z "$BLOCKERS" ] && [ -z "$PRUNE_TRIGGERS" ] && [ -z "$FIRST_REPLY" ] && exit 0

MSG=""
if [ -n "$BLOCKERS" ]; then
  MSG="🚨 BLOCKER — governance hard thresholds breached (SessionStart):${BLOCKERS}\n\n"
  MSG="${MSG}⚠️ REQUIRED_FIRST_ACTION:先 invoke 上述 skill(/knowledge-prune 或 /codify-corrections)"
  MSG="${MSG}把 governance 帶回健康區間,再處理 user 的實際請求。"
  [ -n "$PRUNE_TRIGGERS" ] && MSG="${MSG}\n\n附 soft prune triggers:${PRUNE_TRIGGERS}"
elif [ -n "$PRUNE_TRIGGERS" ]; then
  MSG="⚙️ Auto-prune triggers fired (SessionStart):${PRUNE_TRIGGERS}\nAI 必 AUTO-RUN /knowledge-prune(禁問 user 要不要跑；P0/P1/P2E 工程治理自主執行，只有產品／UI／UX SSOT 真取捨的 P2H 才列拍板清單 — per design-system-audit SKILL「Phase 4.5」Deep mode)."
fi
if [ -n "$FIRST_REPLY" ]; then
  MSG="${MSG:+${MSG}\n\n}📌 主資料夾同步檢查(SessionStart):${FIRST_REPLY}"
fi
# jq 不在時不再由各 hook 自己靜默 exit 0(G4,2026-10-07):唯一入口 scripts/run-provider-hook.mjs 在 hook 的
# PATH 放探針(CLOSED_HOOK_TOOL_LABELS),本 hook 一呼叫 jq 就被標成「沒有跑完」並列名給模型,同組其他 hook 照常。
ESCAPED=$(printf '%b' "$MSG" | jq -Rs .)
printf '{"governanceContext":{"hookEventName":"SessionStart","message":%s}}\n' "$ESCAPED"
exit 0
