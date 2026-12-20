#!/bin/bash
set -uo pipefail
# UserPromptSubmit hook: 把上 turn Stop hook 累積的 warnings inject 到 next turn additionalContext.
# @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M20 「next-turn UserPromptSubmit `inject_pending_self_audit.sh` 注入 BLOCKER prompt」 sha:92ada94b52ab
# @implements-reviewed 2026-12-20: M20 這版只改 Sub-rule M33 的 Rule 句:「WARN + next-turn inject(stop_self_audit.sh Mechanism 11;提醒寫在功能狀態、下一回合注入,不需遙測)」改成「寫的當下自查:真 prereq 寫出缺的 deliverable,否則照做」,機器只擋拿額度當砍範圍理由的 Mechanism 11b(0.1.0-beta.168 hook3b,BL-760);本檔宣告實作的「next-turn UserPromptSubmit `inject_pending_self_audit.sh` 注入 BLOCKER prompt」那一句沒變,判定不用改
#
# 修補 known issue:Stop hook silent-log 沒 inject → AI 看不到 self-audit warnings → reactive 模式持續。
# 對齊 canonical meta-patterns M14 / M20「auto-inject corrective prompt」原意。
#
# Reads:
#   $GOVERNANCE_STATE_DIR/self-audit-warnings.jsonl(stop_self_audit 寫入,behavioral check)
#   $GOVERNANCE_STATE_DIR/score-history.jsonl(stop_passive_logging.sh R5 寫入,infra-score regression;原 stop_meta_self_audit 已於 2026-05-13 折入)
#   $GOVERNANCE_STATE_DIR/audit-post-report-validator.jsonl(check_audit_post_report_validator 寫入,
#                                                           prune-chain-trigger signal;寫入端仍綁遙測開關)
# State:
#   $GOVERNANCE_STATE_DIR/last-inject-ts.txt — 上次 inject 的 timestamp
#
# 讀 pending、寫 cursor 都是功能狀態(_log-fire.sh「兩種寫入、兩道開關」;2026-11-21 WP-06):
#   adapter 啟動(有 GOVERNANCE_RUNTIME_ROOT)且非 GOVERNANCE_READ_ONLY=1 就讀寫,不看遙測開關;
#   READ_ONLY=1(CI replay、hooks:test)或直接手動跑(沒有 adapter)→ 不讀也不寫。
#   以前綁遙測、預設關 = 上面兩支 Stop hook 的提醒預設永遠送不到下一回合(M20 / M33 的注入失效)。
#
# Logic:
#   1. 讀 LAST_TS,撈兩個 log 中 ts > LAST_TS 的條目
#   2. 有條目 → format 成 additionalContext,inject 給 AI
#   3. 不論有無條目,更新 LAST_TS = NOW(避免 stuck on 舊 warnings)

source "$(dirname "$0")/_log-fire.sh" 2>/dev/null && log_hook_fire
# 確認偵測只認 user 本人說的話:判斷住 lib/_turn_boundary.sh(載不到 → 不認任何確認,照常注入)
source "$(dirname "$0")/lib/_turn_boundary.sh" 2>/dev/null || governance_human_texts() { return 0; }

set -uo pipefail

PROJECT_DIR="${GOVERNANCE_PROJECT_DIR:-$(pwd)}"
cd "$PROJECT_DIR" || exit 0
STATE_DIR="$(governance_prepare_enforcement_state_dir 2>/dev/null)" || exit 0

LAST_TS_FILE="$(governance_runtime_file_path last-inject-ts.txt "$STATE_DIR" 2>/dev/null)" || exit 0
BEHAVIORAL_LOG="$(governance_runtime_file_path self-audit-warnings.jsonl "$STATE_DIR" 2>/dev/null)" || exit 0
SCORE_LOG="$(governance_runtime_file_path score-history.jsonl "$STATE_DIR" 2>/dev/null)" || exit 0
AUDIT_VALIDATOR_LOG="$(governance_runtime_file_path audit-post-report-validator.jsonl "$STATE_DIR" 2>/dev/null)" || exit 0
NOW=$(date -u +%Y-%m-%dT%H:%M:%SZ)
# Default LAST_TS: 30 分鐘前(防呆 — session cutoff,老 warning 自動 expire 避免 echo)
# 之前 24h 太寬,session 跨 hour 仍 inject 老 warning。30m sliding window 讓 fresh
# warning 進 inject,old warning 自動老化。Cross-platform GNU + BSD date。
DEFAULT_AGO=$(date -u -d '30 minutes ago' +%Y-%m-%dT%H:%M:%SZ 2>/dev/null || \
              date -u -v-30M +%Y-%m-%dT%H:%M:%SZ 2>/dev/null || \
              date -u -d '24 hours ago' +%Y-%m-%dT%H:%M:%SZ 2>/dev/null || \
              echo "1970-01-01T00:00:00Z")
LAST_TS="$DEFAULT_AGO"
if [ -f "$LAST_TS_FILE" ]; then
  STORED=$(cat "$LAST_TS_FILE" 2>/dev/null)
  # 用 stored OR 30m-ago 較新者(避免被重置成 1970)
  [ -n "$STORED" ] && [[ "$STORED" > "$LAST_TS" ]] && LAST_TS="$STORED"
fi

# ── Acknowledge detection(防呆)──────────────────────────────────────────
# 若 last user msg(transcript)含 acknowledge keyword,stop inject 該類 warning
# 這 turn — 表示 user 已 see + 接受該 warning,持續 inject 是 spam。
# 只讀對話紀錄、不讀 stdin 的 prompt(BL-694 二擇一選 (1),2026-12-20):stdin 的 prompt 當下確認不了是誰送的,
# 拿它解除提醒 = 排程提示、背景通知送來的「收到」也能關掉提醒(Test 10 擋的那一類);紀錄裡的每一筆才分得出來源(lib/_turn_boundary.sh)。
# 代價照實寫:hook 跑的當下,紀錄可能還沒寫進這一則(headless claude -p 實測晚約 0.7 秒才寫進;桌面打字路徑沒量到,
# 核對者讀桌面紀錄看到 prompt 那一筆比 hook 輸出早 1–3.5 秒)→ 這一則說「收到」,要到紀錄看得到它的那一則
#(最晚下一則)才停。本則照常注入時游標(last-inject-ts.txt)照樣前進,同一批提醒不會在下一則重送。Test 12 釘住這個行為。
ACK_DETECTED=0
TRANSCRIPT_PATH=$(echo "${1:-}" | jq -r '.transcript_path // ""' 2>/dev/null || echo "")
if [ -z "$TRANSCRIPT_PATH" ]; then
  # UserPromptSubmit hook 從 stdin JSON 讀 transcript_path
  TRANSCRIPT_PATH=$(cat 2>/dev/null | jq -r '.transcript_path // ""' 2>/dev/null || echo "")
fi
if [ -n "$TRANSCRIPT_PATH" ] && [ -f "$TRANSCRIPT_PATH" ]; then
  # 2026-12-18:只認 user 本人說的話(lib/_turn_boundary.sh governance_human_texts)。先前 role=user 全收,
  # 背景通知、排程提示、子代理報告裡的「收到」「了解」也會被當成 user 確認、關掉這一回合的提醒。
  LAST_USER=$(governance_human_texts "$TRANSCRIPT_PATH" 50 2>/dev/null | tail -3)
  ACK_RE='(收到|知道了|了解|acknowledged|ok 撤回|不用再 inject|停止 inject|skip warning|不要再警告)'
  if grep -qiE "$ACK_RE" <<<"$LAST_USER"; then
    ACK_DETECTED=1
  fi
fi

# ── Aggregate warnings 去重 + 計數(extract_warnings_dedup helper)─────────
# Reads stdin JSONL, filters by ts > LAST_TS, extracts .warnings, dedups bullet lines, prepends count.
extract_warnings_dedup() {
  awk -v cutoff="$LAST_TS" '
    BEGIN { in_str=0; for(k in seen) delete seen[k]; for(k in count) delete count[k]; n=0 }
    {
      # crude jsonl ts extract
      if (match($0, /"ts":"[^"]+"/)) {
        ts=substr($0, RSTART+6, RLENGTH-7)
        if (ts <= cutoff) next
      }
      # extract warnings field(may contain \n escape)
      if (match($0, /"warnings":"[^"]*"/)) {
        w=substr($0, RSTART+12, RLENGTH-13)
        # split by \\n
        nlines=split(w, lines, "\\\\n")
        for (i=1; i<=nlines; i++) {
          line=lines[i]
          gsub(/^[[:space:]]+/, "", line)
          # strip leading "• " from source(避免 double bullet)
          gsub(/^•[[:space:]]*/, "", line)
          if (line == "") continue
          if (!(line in seen)) {
            seen[line] = 1
            count[line] = 1
            order[++n] = line
          } else {
            count[line]++
          }
        }
      }
    }
    END {
      for (i=1; i<=n; i++) {
        l = order[i]
        c = count[l]
        if (c > 1) printf "  • [×%d] %s\n", c, l
        else printf "  • %s\n", l
      }
    }
  '
}

WARNINGS_BEHAVIORAL=""
WARNINGS_SCORE=""
LATEST_SCORE=""
PRUNE_CHAIN_TRIGGER=0
PRUNE_CHAIN_REASONS=""

# ── Read behavioral warnings since LAST_TS ─────────────────────────────────
if [ -f "$BEHAVIORAL_LOG" ]; then
  WARNINGS_BEHAVIORAL=$(extract_warnings_dedup < "$BEHAVIORAL_LOG")
fi

# ── Read infra-score warnings since LAST_TS ─────────────────────────────────
if [ -f "$SCORE_LOG" ]; then
  WARNINGS_SCORE=$(extract_warnings_dedup < "$SCORE_LOG")
  # Latest score(取 file 最後一行 ts > cutoff 的)
  LATEST_SCORE=$(awk -v cutoff="$LAST_TS" '
    {
      if (match($0, /"ts":"[^"]+"/)) {
        ts=substr($0, RSTART+6, RLENGTH-7)
        if (ts <= cutoff) next
      }
      if (match($0, /"score":[0-9]+/)) {
        s=substr($0, RSTART+8, RLENGTH-8)
        last_s=s
      }
    }
    END { print last_s }
  ' "$SCORE_LOG")
fi

# ── Read prune-chain-trigger signal(2026-05-27 v2 ship per user directive)──
# check_audit_post_report_validator.sh emit signal to validator jsonl when audit
# completes with retire candidates(audit-prompts coverage < 100% OR @benchmark-
# unverified-blanket > 0 OR design-system-audit Phase 4.5 9-trigger conditions met).
# Without this handler the signal is half-shipped — emitted but no one listens.
if [ -f "$AUDIT_VALIDATOR_LOG" ]; then
  PRUNE_SIGNAL=$(awk -v cutoff="$LAST_TS" '
    {
      if (match($0, /"ts":"[^"]+"/)) {
        ts=substr($0, RSTART+6, RLENGTH-7)
        if (ts <= cutoff) next
      }
      if (match($0, /"trigger_prune":1/)) {
        if (match($0, /"warnings":"[^"]*"/)) {
          w=substr($0, RSTART+12, RLENGTH-13)
          gsub(/\\\\n/, " | ", w)
          print w
        } else {
          print "trigger_prune=1"
        }
      }
    }
  ' "$AUDIT_VALIDATOR_LOG" 2>/dev/null | tail -1)
  if [ -n "$PRUNE_SIGNAL" ]; then
    PRUNE_CHAIN_TRIGGER=1
    PRUNE_CHAIN_REASONS="$PRUNE_SIGNAL"
  fi
fi

# Update LAST_TS regardless(若 inject 失敗,下 turn 會重看到 — 但 jq 出錯就靜默)
echo "$NOW" > "$LAST_TS_FILE"

# Silent exit if nothing accumulated
if [ -z "$WARNINGS_BEHAVIORAL" ] && [ -z "$WARNINGS_SCORE" ] && [ "$PRUNE_CHAIN_TRIGGER" -eq 0 ]; then
  exit 0
fi

# 防呆 layer 2:user 已 acknowledge → silent skip inject 本 turn
if [ "$ACK_DETECTED" = "1" ]; then
  exit 0
fi

# ── Format additionalContext ────────────────────────────────────────────────
CTX_PARTS=""
if [ -n "$WARNINGS_BEHAVIORAL" ]; then
  CTX_PARTS="${CTX_PARTS}## Behavioral self-audit(stop_self_audit):
${WARNINGS_BEHAVIORAL}

"
fi
if [ -n "$WARNINGS_SCORE" ]; then
  SCORE_LABEL=""
  [ -n "$LATEST_SCORE" ] && SCORE_LABEL=" current=${LATEST_SCORE}/100"
  CTX_PARTS="${CTX_PARTS}## Infra-score audit(stop_passive_logging R5,${SCORE_LABEL}):
${WARNINGS_SCORE}

"
fi

# ── 偵測 directive 觸發類型,加 explicit 指示 ─────────────────────────────
DIRECTIVE=""
if grep -q "trigger-phrase 累計" <<<"${WARNINGS_BEHAVIORAL}${WARNINGS_SCORE}"; then
  DIRECTIVE="${DIRECTIVE}
🚨 **DIRECTIVE — M19 trigger phrase auto-pipeline 啟動**:
  當 user 反覆問「確保 / 一定 / 不會 / 是否能 / 永遠 / 是否符合原則」之類問題時(本 case 已累計多次),你**必須立刻 invoke \`/ensure-canonical\` skill** 跑 5-layer pipeline,不可只給 verbal 答覆 / 不可只 quote score / 不可只「下次承諾」。
  不確定主題 → 就用最近 user 提到的關鍵字當 ensure-canonical args。"
fi
if grep -q "Topic.*repeated" <<<"${WARNINGS_BEHAVIORAL}${WARNINGS_SCORE}"; then
  DIRECTIVE="${DIRECTIVE}
🚨 **DIRECTIVE — M10 proactive exhaustive scan**:
  Topic 重複表示 prior turns 落地不徹底。**必須 grep DS-wide 同 pattern 批量修**(不只 user 點到的那個 case),否則持續 reactive。"
fi
if grep -q "Claim-verify gap" <<<"${WARNINGS_BEHAVIORAL}${WARNINGS_SCORE}"; then
  DIRECTIVE="${DIRECTIVE}
🚨 **DIRECTIVE — Claim-verify gap**:
  你說 done / verified / 通過 但本 turn 沒跑真驗證(型別證明 = \`npm run build:lib\`,本 repo 的 \`tsc -b\` 不算;hook test / 閘 / 稽核)。**現在立刻跑驗證**或在回答中明撤回 claim。"
fi
if [ "$PRUNE_CHAIN_TRIGGER" -eq 1 ]; then
  DIRECTIVE="${DIRECTIVE}
🚨 **DIRECTIVE — Prune-chain-trigger fire(2026-05-17 user directive)**:
  上一 audit cycle(via /design-system-audit --deep Phase 4.5 OR /deep-audit-cross-codex Phase A.1 → Phase 4.5 transitive chain)post-report validator E 偵測到 retire 候選 signal。**立刻 invoke \`/knowledge-prune\` scope=full** via \`Skill\` tool(SSOT-direct,不重寫 prune logic)。
  Reasons: ${PRUNE_CHAIN_REASONS}"
  # Add to CTX_PARTS so it shows in self-audit section
  CTX_PARTS="${CTX_PARTS}## Prune-chain-trigger signal(audit-post-report-validator E):
  • ${PRUNE_CHAIN_REASONS}

"
fi

ADDITIONAL_CONTEXT=$(printf '⚠️ 來自上 turn(s) 的 governance self-audit warnings — M14/M20 auto-inject:

%s%s

→ 這些是 stop hook 偵測到、應該主動處理的事項。在你回答 user prompt 前先處理(grep / fix / invoke skill / 跑驗證),不要等 user 提醒。' "$CTX_PARTS" "$DIRECTIVE")

# Safety cap:max 3KB(避免 inject context 過大)
MAX_LEN=3000
CTX_LEN=${#ADDITIONAL_CONTEXT}
if [ "$CTX_LEN" -gt "$MAX_LEN" ]; then
  ADDITIONAL_CONTEXT="${ADDITIONAL_CONTEXT:0:$MAX_LEN}

[truncated — 原 ${CTX_LEN}B,顯示前 ${MAX_LEN}B。如要看全文請查看 provider-neutral governance runtime state 中的 self-audit-warnings.jsonl + score-history.jsonl]"
fi

# Output provider-neutral JSON; the boundary adapter selects the native transport.
jq -n --arg ctx "$ADDITIONAL_CONTEXT" '{
  governanceContext: {
    hookEventName: "UserPromptSubmit",
    message: $ctx
  }
}'

exit 0
