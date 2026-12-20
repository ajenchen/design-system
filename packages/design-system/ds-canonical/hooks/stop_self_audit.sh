#!/bin/bash
#
# 規則出處(@implements;scripts/lib/implements-trace.mjs 判逐字):
# @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M36 「任何文件/回覆標「user 拍板」「你最早的決定」「已拍板」,**必須當場引得出 user 的原話**」 sha:85332b8248b2
# @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M36 「**git / npm / node / sh 指令一律不交給 user 跑**」 sha:85332b8248b2
# @implements AGENTS.md#每次任務前的 6 條 mindset 「**不得用問 user 代替工程判斷**」 sha:bf5d58ccf74c
# @implements packages/design-system/ds-canonical/rules/self-verify.md#4 階段強制 「Claim-verify table:每「已修」「已驗」對應具體 command」 sha:14c45b3ed998
# @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M10 「**Proactive exhaustive scan**:canonical migration 完成前禁止只改「直覺相關」元件」 sha:4b340ec1b3f7
# @implements-reviewed 2026-12-08: M10 這版在第 3 維後加了「每版做一次並留紀錄」一句(每版一次目標覆蓋核對,機械面是防線健康的目標缺口行,由 BL-341 G2 落地);本檔宣告實作的那一句沒變,判定不用改
# @implements-reviewed 2026-12-14: M10「掃描不得截斷」這版加「rg 必加 `--no-ignore`」並把同一子規則的說法縮短(意思不變,開場固定載入不變大;BL-495);本檔宣告實作的那一句沒變,判定不用改
# @implements-reviewed 2026-12-15: M10「掃描不得截斷」那一句把「rg 必加 `--no-ignore`」改成「rg 必加 `-uu`」(rg 預設也不讀 .claude / .agents / .codex 等隱藏目錄,盤讀者會漏;BL-535),只換旗標、要求沒變;本檔宣告實作的那一句沒變,判定不用改
# @implements AGENTS.md#稽核 canonical 「先全 DS 掃完(NO-SAMPLE)→ 跨元件去重 → **最後一次**列決策清單給 user 拍板」 sha:899ed713ee1e
# @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M13 「當 user 就同一視覺 / 行為主題第 2 次問 / 糾正,AI 必 invoke 截圖 verify」 sha:0bdeb2e485e5
# @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M31 「(2)兩方各自驗證 deterministic gates + applicable runtime/visual evidence，不可只一方 verify」 sha:93d0c754eb00
# @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M32 「CLI binary 必跑 4-test discovery(which / npx / package.json / auth.json),禁短路「not installed」假警報」 sha:22d15cc2b50a
# @implements-reviewed 2026-12-14: BL-494 甲只把 meta-patterns.md 裡寫明由哪支 hook / 閘擋的句子逐字搬到 meta-patterns-enforcement.md,原處換成「機械面 → meta-patterns-enforcement.md」指向,條文的要求一字未改;本檔引的那一句沒動,判定不用改
# @implements-reviewed 2026-12-08: M32 機械化問法這版由四題改五題,加「它划算嗎」(新閘出生時先寫花費與預期抓到真問題的頻率;上線後的帳由 BL-338 落地);本檔宣告實作的那一句沒變,判定不用改
# @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#引原話或規格行當依據前 「拿 user 舊話當理由去擋 / 撤回 / 擴大這次的工作時,先寫一行「原題:」」 sha:2462ec4c026c
# @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M36 「停在該處、在完成報告寫明擋在哪一步與理由,也不轉交 user 代打」 sha:85332b8248b2
# @implements packages/design-system/ds-canonical/skills/consumer-feedback-triage/SKILL.md#Step 7 「兩條都不通(`ListAgents` 之後的那次 `SendMessage` 也被拒),才把全文交給 user 轉傳」 sha:3fc4b36fe3b3
# @implements-reviewed 2026-12-19: Step 7 傳輸那句前面加了「本機桌面 session 第一步就走」(由 check_session_message_route.sh 寫入前守);被拒後依序試兩條、兩條都不通才轉傳那段字沒變,Mechanism 10 判定不用改
# @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M20 「要「發版」前必有綁產品指紋與 HEAD、零未解的機器可讀項目自我稽核紀錄」 sha:10b802102ea9
# @implements AGENTS.md#canonical-decision-authority 「Agent 先完成唯一方案與 preflight,只問**一個 exact action**」 sha:36610fbebfe3
# @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#問句必正面回答 「第一句先給「是 / 不是 / 有條件的是(條件是什麼)」,再展開理由與代價」 sha:15d68388f81b
# @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#一題只答一次 「答完就結束這一輪,不再重述已答過的內容。」 sha:6840d2b7e54e
# @implements-reviewed 2026-12-16: 「一題只答一次」加第 4 點(被擋下只送改過的那幾句、推播後不接重述;0.1.0-beta.168),機械面那一段補 Mechanism 16 與擋下出口的處理補充;本檔宣告實作的前三點字句沒變
# @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#一題只答一次 「被結束前檢查擋下時,只送改過的那幾句,開頭標明是更正」 sha:6840d2b7e54e
# @implements packages/design-system/ds-canonical/skills/propose-options/SKILL.md#一題只答一次 「推播一律放在回覆最後:先寫完回覆再推播,推播之後只留一句(不超過一行),不再接一段重述。」 sha:6840d2b7e54e
# @implements-reviewed 2026-12-16: 第 4 點補「推播一律放在回覆最後…推播之後只留一句」、機械面那一段補 Mechanism 17(BL-602,0.1.0-beta.168);Mechanism 17 量推播 / 擋下之後續跑的長短
# @implements packages/design-system/ds-canonical/rules/self-verify.md#Mechanical enforcement 「**觸發器 = 「宣告完成」本身,非等 user 問第二次**」 sha:f20e8f8df795
# @implements packages/design-system/ds-canonical/rules/self-verify.md#Anti-pattern 「❌ 宣告「全做完 / 全部完成」前沒自己跑 M10「改一處看三處」全庫 stale-ref 掃描」 sha:0299224ed4c7
# @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M37 「判的對象先是交付物(檔案差異、工具呼叫紀錄、待辦正本、頁面清單)」 sha:9b2e8a1a6b26
# @implements-reviewed 2026-12-08: BL-330 擋下改走 lib/_stop_block.sh 共用出口、帶 [stop:<id>],id 登記在 failure-class-registry.json stopChecks(M37 第十三種形狀;規則句由 rules 包同版寫進 meta-patterns.md,合回後重蓋 sha)
set -uo pipefail
# Stop hook: AI self-audit — detect 3 anti-patterns + inject corrective context.
#
# 1. Claim-verification gap:assistant claimed「verified / done / 全部 / pass / 完成」
#    in transcript but no verify cmd(tsc / hook test / compile / audit)ran this turn
# 2. Auto-prune trigger:provider bootstrap > 500 OR spec > transition cap(case 表)→ inject
#    /knowledge-prune chain reminder
# 3. Repeated-topic detector:user 問同 topic ≥ 3 turns within session → inject
#    /ensure-canonical reminder(M19 trigger phrase auto-pipeline)
#
# Why: M14 / M19 markdown rules rely on AI memory(unreliable). 本 hook 是 mechanical
# 落地 — AI 不需要記得自我審查,hook 強制 inject 反思 prompt to next turn。
#
# Triggers: every Stop event(low cost ~50ms per turn)。

HOOK_DIR="$(cd "$(dirname "$0")" 2>/dev/null && pwd -P)" || {
  printf 'GOVERNANCE_INTEGRITY: self-audit hook directory is unavailable\n' >&2
  exit 70
}
source "$HOOK_DIR/lib/_hook_integrity.sh" 2>/dev/null || {
  printf 'GOVERNANCE_INTEGRITY: canonical hook integrity helper is unavailable\n' >&2
  exit 70
}
source "$HOOK_DIR/_log-fire.sh" 2>/dev/null && log_hook_fire
# 「本回合從哪一行開始」只在這支 helper 判(2026-11-21,工作包 E7);各 Mechanism 從哪一種紀錄算起,寫在它檔頭的表。
source "$HOOK_DIR/lib/_turn_boundary.sh" 2>/dev/null \
  || governance_hook_integrity_fail 'self-audit turn-boundary helper is unavailable'
# 擋下的唯一出口(BL-330):governance_stop_block <id> <reason>,輸出帶 [stop:<id>]。
source "$HOOK_DIR/lib/_stop_block.sh" 2>/dev/null \
  || governance_hook_integrity_fail 'self-audit stop-block helper is unavailable'
GOVERNANCE_STOP_BLOCK_TRANSPORT=decision

set -uo pipefail

PROJECT_DIR="${GOVERNANCE_PROJECT_DIR:-$(pwd)}"
cd "$PROJECT_DIR" 2>/dev/null \
  || governance_hook_integrity_fail "self-audit project root is unavailable:$PROJECT_DIR"
# 兩種寫入、兩道開關(_log-fire.sh 檔頭同名段;2026-11-21 WP-06):
#   遙測 STATE_DIR(要 GOVERNANCE_TELEMETRY_OPT_IN=1):Mechanism 3 的基線樣本、各 BLOCKER 的 .last-blocked-* 防重擋紀錄。
#   功能狀態 WARN_STATE_DIR(adapter 啟動、非 READ_ONLY 就有,不看遙測開關):self-audit-warnings.jsonl ——
#     inject_pending_self_audit.sh 下一回合讀它注入(M33 的 Mechanism 11 與其餘提醒都靠這一份送到下一回合);
#     Mechanism 14 另外讀它去重(同一筆平台提醒不記兩次)。
STATE_DIR="$(governance_runtime_state_dir 2>/dev/null || true)"
STATE_WRITES=0
[ -n "$STATE_DIR" ] && STATE_WRITES=1
WARN_STATE_DIR="$(governance_enforcement_state_dir 2>/dev/null || true)"
source "$HOOK_DIR/lib/_size_budget.sh" 2>/dev/null \
  || governance_hook_integrity_fail 'self-audit size-budget helper is unavailable'

governance_hook_load_input
governance_hook_require_commands node grep tail awk sed wc tr sort cut find date git mkdir basename
if ! jq -e '
  ((.session_id? // "") | type == "string")
  and ((.last_assistant_message? // "") | type == "string")
' >/dev/null 2>&1 <<< "$INPUT"; then
  governance_hook_integrity_fail 'self-audit input fields are invalid'
fi
TRANSCRIPT_PATH=$(jq -r '.transcript_path // ""' <<< "$INPUT") \
  || governance_hook_integrity_fail 'self-audit transcript path could not be decoded'
SESSION_ID=$(jq -r '.session_id // ""' <<< "$INPUT") \
  || governance_hook_integrity_fail 'self-audit session id could not be decoded'
LAST_ASSISTANT=$(jq -r '.last_assistant_message // ""' <<< "$INPUT") \
  || governance_hook_integrity_fail 'self-audit assistant message could not be decoded'
LAST_USER_LINE=0
TRANSCRIPT_PATH="${TRANSCRIPT_PATH:-${GOVERNANCE_TRANSCRIPT_PATH:-}}"
if [ -n "$TRANSCRIPT_PATH" ] && { [ ! -f "$TRANSCRIPT_PATH" ] || [ ! -r "$TRANSCRIPT_PATH" ]; }; then
  governance_hook_integrity_fail "self-audit transcript is unavailable:$TRANSCRIPT_PATH"
fi

SELF_PROVIDER="${GOVERNANCE_SELF_PROVIDER:-${GOVERNANCE_PROVIDER:-}}"
SELF_DISPLAY_NAME="${GOVERNANCE_SELF_DISPLAY_NAME:-${SELF_PROVIDER:-author}}"
PEER_PROVIDER="${GOVERNANCE_PEER_PROVIDER:-}"
PEER_DISPLAY_NAME="${GOVERNANCE_PEER_DISPLAY_NAME:-${PEER_PROVIDER:-independent peer}}"
PEER_CLI="${GOVERNANCE_PEER_CLI:-}"
PEER_LOCAL_EXECUTABLE="${GOVERNANCE_PEER_LOCAL_EXECUTABLE:-}"
PEER_REPLY_PREFIX="${GOVERNANCE_PEER_REPLY_ARTIFACT_PREFIX:-}"
PEER_DISCOVERY_MARKERS_JSON="${GOVERNANCE_PEER_DISCOVERY_MARKERS_JSON:-[]}"
INSTRUCTION_ENTRY="${GOVERNANCE_INSTRUCTION_ENTRY:-AGENTS.md}"
SHARED_INSTRUCTION_ENTRY="${GOVERNANCE_SHARED_INSTRUCTION_ENTRY:-AGENTS.md}"

if ! printf '%s' "$SELF_PROVIDER" | grep -qE '^[a-z][a-z0-9-]*$'; then
  governance_hook_integrity_fail 'self-audit registry-resolved self runtime context is missing or invalid'
fi

PEER_CONTEXT_PRESENT=0
if [ -n "$PEER_PROVIDER$PEER_CLI$PEER_LOCAL_EXECUTABLE$PEER_REPLY_PREFIX" ] \
  || [ "$PEER_DISCOVERY_MARKERS_JSON" != '[]' ]; then
  PEER_CONTEXT_PRESENT=1
  if ! printf '%s' "$PEER_PROVIDER" | grep -qE '^[a-z][a-z0-9-]*$' \
    || ! printf '%s' "$PEER_CLI" | grep -qE '^[a-z][a-z0-9-]*$' \
    || ! printf '%s' "$PEER_REPLY_PREFIX" | grep -qE '^[a-z][a-z0-9-]*-reply$'; then
    governance_hook_integrity_fail 'self-audit registry-resolved peer runtime context is partial or invalid'
  fi
fi

json_array_to_ere() {
  node -- "$HOOK_DIR/lib/provider-marker-regex.mjs" discovery "$1" 2>/dev/null
}

PEER_DISCOVERY_RE=""
if [ "$PEER_CONTEXT_PRESENT" = "1" ]; then
  PEER_DISCOVERY_RE=$(json_array_to_ere "$PEER_DISCOVERY_MARKERS_JSON") || {
    governance_hook_integrity_fail 'self-audit registry-resolved peer discovery metadata is missing or invalid'
  }
fi

WARNINGS=""

# ── 含中文的比對一律在正式環境的語系下做(2026-11-21,工作包 E7 併入 E2-SIB 的 8 處)──
# scripts/run-provider-hook.mjs 組 hook 環境時把 LANG / LC_ALL 寫死成 C,而本機與 CI 跑測試的預設是 UTF-8。
# C 語系逐位元組比:中文字放進方括號會被拆成三個位元組各自比(「這」E9 80 99 含 0x80,和「」」E3 80 8D 共用一個位元組,
# 所以 [^」] 比不過「這」—— user 拍板「這樣對吧」在 C 語系比不到);中文旁邊的 .{0,N} 只剩約 N/3 個中文字。
# 兩種語系結果不同,測試綠也證明不了正式環境。修法:這些比對一律 LC_ALL=C;方括號裡不放中文(改成 (…|…));
# 「最多隔 N 個字」寫成 ${U8C}{0,N} —— U8C 是 C 語系下逐位元組拼出來的「一個 UTF-8 字元」,N 照原意是字數。
# 兩面對照在 tests/test_stop_self_audit.sh Tests 102–108(每格兩種語系各跑一次)。
U8C_CONT="[$(printf '\200')-$(printf '\277')]"
U8C="([$(printf '\001')-$(printf '\177')]|[$(printf '\302')-$(printf '\337')]${U8C_CONT}|[$(printf '\340')-$(printf '\357')]${U8C_CONT}{2}|[$(printf '\360')-$(printf '\364')]${U8C_CONT}{3})"

governance_hash_prefix() {
  if command -v shasum >/dev/null 2>&1; then
    shasum -a 256 | awk '{print substr($1, 1, 16)}'
  elif command -v sha256sum >/dev/null 2>&1; then
    sha256sum | awk '{print substr($1, 1, 16)}'
  else
    governance_hook_integrity_fail 'self-audit SHA-256 command is unavailable'
  fi
}

# Prove the hashing primitive before policy evaluation. Otherwise a missing host tool collapses
# every deduplication key to the same empty string and can silently suppress a real block.
HASH_PROBE=$(printf 'self-audit-integrity-probe' | governance_hash_prefix) \
  || governance_hook_integrity_fail 'self-audit SHA-256 command failed'
[ "${#HASH_PROBE}" -eq 16 ] \
  || governance_hook_integrity_fail 'self-audit SHA-256 command returned an invalid digest'

# 擋下一律走 lib/_stop_block.sh 的 governance_stop_block <id> <reason>(BL-330;規劃 2.B):輸出帶 [stop:<id>],
# <id> 登記在 failure-class-registry.json stopChecks。Provider-neutral decision envelope 不變,轉接層照舊翻成
# 各 provider 的原生 Stop 合約(JSON continuation block vs blocking exit code)。

# 三個起點都由 lib/_turn_boundary.sh 的同一份判斷算(2026-11-21,工作包 E7;交接 process-audit 根因 8):
#   LAST_USER_LINE   = 最後一則 user 本人訊息(回合起點)。Stop hook 回饋、背景通知都不切回合 ——
#                      舊寫法「role=user 且不是 tool_result」把 hook 回饋當成新回合,補正回覆看不到前面的推播與擋下紀錄。
#   WAKE_START_LINE  = 最後一則 user 本人訊息或背景通知(只給 Mechanism 6 推播用,理由見 helper 檔頭的表)。
#   REPLY_START_LINE = 最後一筆任何種類的 role=user 紀錄 = 這一則回覆的起點(被擋之後只看補正那一則)。
# 整份 transcript 掃,不用 tail 視窗,避免邊界情況。
#
# **順序很重要**:2026-09-06 把 `THIS_TURN_TOOLS` 搬到所有 mechanism 之前(因為 Mechanism 6
# 也要讀它),但那時 `LAST_USER_LINE` 還在 Mechanism 1 裡面算 —— 搬過頭之後它讀到的永遠是
# 初始值 0,於是 `THIS_TURN_TOOLS` **恆為空字串**,驗證偵測看不到本 turn 跑過的 tsc,
# Test 3(claim + tsc → 不該擋)因此一直紅。修法是把行號計算一起提前(2026-09-08)。
TURN_MARKS=""
WAKE_START_LINE=0
REPLY_START_LINE=0
if [ -n "${TRANSCRIPT_PATH:-}" ] && [ -f "${TRANSCRIPT_PATH:-}" ]; then
  TURN_MARKS=$(governance_turn_marks "$TRANSCRIPT_PATH") \
    || governance_hook_integrity_fail 'self-audit turn boundary classification failed'
  LAST_USER_LINE=$(governance_turn_last "$TURN_MARKS" human)
  WAKE_START_LINE=$(governance_turn_last "$TURN_MARKS" human wake)
  REPLY_START_LINE=$(governance_turn_last "$TURN_MARKS" human wake feedback meta)
fi

# `THIS_TURN_TOOLS` = 本回合(LAST_USER_LINE 之後)的 transcript 切片:驗證、擋下、推播 / 提問這類「做過什麼」的證據。
# `THIS_REPLY_TOOLS` = 這一則回覆(REPLY_START_LINE 之後)的切片:Mechanism 10 的交辦管道(說出口的話收不回來,被擋之後只看補正)。
# 必須在所有 mechanism 之前算好:它原本只在 Mechanism 1 的 claim 分支內賦值,而 Mechanism 6
# 也讀它 —— 當 Mechanism 1 沒進那個分支時,Mechanism 6 就會讀到未定義變數。
THIS_TURN_TOOLS=""
THIS_REPLY_TOOLS=""
if [ -n "${TRANSCRIPT_PATH:-}" ] && [ -f "${TRANSCRIPT_PATH:-}" ] && [ "${LAST_USER_LINE:-0}" -gt 0 ]; then
  THIS_TURN_TOOLS=$(tail -n +$((LAST_USER_LINE+1)) "$TRANSCRIPT_PATH" 2>/dev/null)
  THIS_REPLY_TOOLS=$(tail -n +$((REPLY_START_LINE+1)) "$TRANSCRIPT_PATH" 2>/dev/null)
fi

# ── Mechanism 1: Claim-verification gap ─────────────────────────────────────
if [ -n "$TRANSCRIPT_PATH" ] && [ -f "$TRANSCRIPT_PATH" ]; then
  # LAST_USER_LINE 已在上面(所有 mechanism 之前)算好,這裡不重算 ——
  # 重算會讓「提前計算」那段變成裝飾,順序 bug 也就看不出來。
  # 回覆文字取「這一則回覆」(REPLY_START_LINE 之後);驗證證據(下面的 THIS_TURN_TOOLS)取整個回合 ——
  # 被別的 hook 擋一次之後,補正回覆仍看得到同一回合稍早跑過的驗證。
  if [ "$LAST_USER_LINE" -gt 0 ]; then
    TRANSCRIPT_LAST_ASSISTANT=$(governance_assistant_text_after "$TRANSCRIPT_PATH" "$REPLY_START_LINE")
    [ -n "$TRANSCRIPT_LAST_ASSISTANT" ] && LAST_ASSISTANT="$TRANSCRIPT_LAST_ASSISTANT"
  fi

  # Detect claim keywords
  # NOTE(2026-05-01): 縮窄 CLAIM_RE — 移除「完成 / 沒問題 / 全部 done / 全綠 / 永遠合規」
  # over-broad conversational 字眼(每 turn 結尾「commit 完成 push」/「沒問題」自然出現,
  # false positive 率高)。保留 strong verification claim(verified / 0 errors / tsc 0 等)。
  # NOTE(2026-05-01): 移除「✅」— 我用 ✅ 在 markdown table 列 status(「✅ 同樣 / ✅ 已 done」)
  # 不是 claim verified done。CLAIM_RE match ✅ 在 table context = false positive。
  # 仍保留 strong verbal claim:verified / 0 errors / done\.(literal period)/ tsc 0
  CLAIM_RE='(verified|all green|all pass|0 errors|tsc 0|done\.|complete\.)'
  # 撤回 escape:assistant 已明確撤回 / 認錯 / 預先聲明否定 / 已 inline 跑 verify → 不 trigger gap
  # 包含 claim-denial patterns(「不 claim」「沒 claim」「明確不」)避免 false positive。
  # 加 verify-result patterns(2026-05-01):AI inline 跑 tsc / build 顯示 result 字眼,
  # 證明本 turn 已驗證,不應 trigger gap。
  RETRACT_RE='(撤回 claim|false claim|沒修好|未驗證|未驗 真實|撤回|不 claim|沒 claim|明確不|明確未|not yet verified|tsc exit 0|tsc:[[:space:]]*0|built in [0-9]+|✓ built|build-storybook exit 0|exit code 0)'
  if grep -qiE "$CLAIM_RE" <<< "$LAST_ASSISTANT" \
    && ! grep -qiE "$RETRACT_RE" <<< "$LAST_ASSISTANT"; then
    # Check if any verify-class tool_use happened in THIS turn(after last user msg)
    # 2026-10-07(N14(b) 補完 / G2):裸 `npx tsc`(= `tsc -b`)不再算驗證 —— 本 repo 的 composite 設定下
    # `tsc -b` 只看根目錄 src/,不檢查 DS 原始碼(AGENTS.md 失敗記憶索引;2026-09-06 實證漏 TS2741)。
    # 型別證明 = `npm run build:lib`(或 `tsc -p <project>`);其餘真驗證:測試、閘、稽核、hook 測試。
    VERIFY_RE='(npm run (build|test|typecheck|hooks:test|governance:check|check:|story-quality|a11y)|tsc -p |bash packages/design-system/ds-canonical/hooks/tests|compile-stories|design-system-audit|visual-audit)'
    if ! grep -qE "$VERIFY_RE" <<< "$THIS_TURN_TOOLS"; then
      WARNINGS="${WARNINGS}\n  • Claim-verify gap:你說 verified / done / 完成 等,但本 turn 沒有任何真驗證(型別 = npm run build:lib;測試 / 閘 / 稽核;tsc -b 不算)。下輪實跑驗證或撤回 claim。"
      # 標記 CRITICAL — Mechanism 1 升 BLOCKER(2026-04-30 升級):AI claim done 但無驗證
      # = 100+ 次重複 failure mode。不再 silent log,exit `decision: block` 強制 turn 不結束。
      CRITICAL_CLAIM_VERIFY=1
    fi
  fi
fi

# ── Mechanism 7: Completeness-claim without DS-wide scan gate(2026-06-03 user-authorized)──
# Why: 重複 failure mode — AI 在「剛做完那件事」邊界就宣告「全做完/全部完成」,沒先跑 M10
#   「改一處看三處」全庫 stale-ref 掃描 → user 問「真的做完?」才補掃出 loose end(CF model 漏 3 ref
#   / iceberg 等)。觸發器該是「我要宣告全做完」自己,不是 user pushback。
#   per self-verify.md Pre-final + meta-patterns M10 + mindset #6「tell me once」。
if [ "${LAST_USER_LINE:-0}" -gt 0 ] && [ -n "$LAST_ASSISTANT" ]; then
  # 距離一律 ${U8C}{0,N}(N = 字數)、LC_ALL=C(理由見檔頭 U8C 那段;2026-11-21 前是 .{0,N},正式環境只剩約三分之一)。
  COMPLETION_CLAIM_RE="(全做完|全部做完|都做完了|全部完成|所有任務${U8C}{0,6}(做完|完成)|100%${U8C}{0,4}完整|真的${U8C}{0,4}做完|全做到完)"
  # 否定/免責排除(對齊 Mechanism 1 RETRACT_RE 精神,2026-06-03 修 M7 自身 false-positive):
  # 宣告含「還沒說全做完」「沒資格說全做完」「核心做完…待跑」「等 X 才全做完/落地」等 disclaimer = 非完成宣告 → 不 fire。
  COMPLETION_NEG_RE="(還沒${U8C}{0,6}(說|宣告|算|到)|沒${U8C}{0,3}(說|算|資格)${U8C}{0,8}(全做完|完整)|未${U8C}{0,3}全做完|不(敢|算|是|該)${U8C}{0,6}全做完|核心做完|完整性(掃描)?待|待${U8C}{0,4}(跑|落地|驗)|等${U8C}{0,18}(才|再)${U8C}{0,8}(全做完|完整|落地|上架)|尚未${U8C}{0,4}完成)"
  if LC_ALL=C grep -qE "$COMPLETION_CLAIM_RE" <<< "$LAST_ASSISTANT" \
    && ! LC_ALL=C grep -qE "$COMPLETION_NEG_RE" <<< "$LAST_ASSISTANT"; then
    THIS_TURN_FULL=$(tail -n +$((LAST_USER_LINE+1)) "$TRANSCRIPT_PATH" 2>/dev/null)
    EDIT_COUNT=$(grep -oE '"name":"(Edit|Write|MultiEdit)"' <<< "$THIS_TURN_FULL" | wc -l | tr -d ' ')
    HAS_COMMIT=$(grep -cE 'git commit|git merge --ff' <<< "$THIS_TURN_FULL")
    if [ "${EDIT_COUNT:-0}" -ge 2 ] || [ "${HAS_COMMIT:-0}" -gt 0 ]; then
      # 全庫掃描證據:grep -r/-rn / rg 跨目錄掃 stale ref,OR claim-verify 表 marker
      SCAN_RE='(grep -[a-zA-Z]*r|rg -|claim-verify|完整性掃描|改一處看三處|stale.?ref|DS-wide|全庫掃)'
      if ! grep -qiE "$SCAN_RE" <<< "$THIS_TURN_FULL"; then
        WARNINGS="${WARNINGS}\n  • 🚨 完整性宣告閘:你宣告「全做完/全部完成」+ 本 turn 實質改動,但無「全庫掃描」證據(無 grep -r/rg 掃 stale ref、無 claim-verify 表)。per self-verify.md Pre-final + M10「改一處看三處」:宣告全做完前必先自己跑 DS-wide stale-ref 掃描 + claim-verify,不等 user 問第二次。"
        CRITICAL_COMPLETENESS=1
      fi
    fi
  fi
fi

# ── Mechanism 7c: Deep-audit coverage gate(2026-07-12 user verbatim「不抽樣不偷懶…現在和未來可以確保嗎」)──
# Why: deep audit「完成」宣告前必證 91 dim × author+peer 雙軌全有證據。AI 自律不可靠(本 session 漏跑
#   deterministic 24 + judgment 26 + hook 39 + CI 2 四層,只做 claim-vs-code + 反應式補,user 憤怒)。
#   verify-deep-audit-coverage.mjs = 機械閘;宣告完成 + ledger 有缺口 → BLOCK。
run_deep_audit_coverage_verify() {
  node scripts/tools/verify-deep-audit-coverage.mjs \
    --self-provider "$SELF_PROVIDER"
}
if [ -n "$LAST_ASSISTANT" ] && [ -f scripts/tools/verify-deep-audit-coverage.mjs ]; then
  # 距離同 Mechanism 7:${U8C}{0,N}(N = 字數)+ LC_ALL=C。
  DEEPAUDIT_CLAIM_RE="(deep${U8C}?audit${U8C}{0,10}(完成|完整|done)|稽核${U8C}{0,8}(完整完美|全部完成|都${U8C}?跑完)|91${U8C}{0,6}dim${U8C}{0,8}(都|全)${U8C}{0,4}(跑|過|完|有證據)|Phase A${U8C}{0,6}完成)"
  DEEPAUDIT_NEG_RE="(未完成|還沒|尚未|缺口|gap|未跑|待跑|待驗|不算完成|覆蓋${U8C}{0,4}未|還有${U8C}{0,4}dim|待補)"
  if LC_ALL=C grep -qE "$DEEPAUDIT_CLAIM_RE" <<< "$LAST_ASSISTANT" \
    && ! LC_ALL=C grep -qE "$DEEPAUDIT_NEG_RE" <<< "$LAST_ASSISTANT"; then
    if ! run_deep_audit_coverage_verify >/dev/null 2>&1; then
      WARNINGS="${WARNINGS}\n  • Deep-audit completion claim rejected:the active immutable run's provider set, 91 dimensions, or component evidence is incomplete."
      CRITICAL_DEEPAUDIT_COVERAGE=1
    fi
  fi
fi

# ── Mechanism 2: Auto-prune trigger ─────────────────────────────────────────
BOOTSTRAP_LINES=0
SEEN_BOOTSTRAP=""
for f in "$INSTRUCTION_ENTRY" "$SHARED_INSTRUCTION_ENTRY"; do
  printf '%s' "$f" | grep -qE '^[A-Za-z0-9_.@/-]+$' || continue
  case "/$f/" in *"/../"*|*"/./"*) continue ;; esac
  case " $SEEN_BOOTSTRAP " in *" $f "*) continue ;; esac
  SEEN_BOOTSTRAP="${SEEN_BOOTSTRAP} ${f}"
  [ -f "$f" ] && BOOTSTRAP_LINES=$((BOOTSTRAP_LINES + $(wc -l < "$f" | tr -d ' ')))
done
if [ "$BOOTSTRAP_LINES" -gt 500 ]; then
  WARNINGS="${WARNINGS}\n  • ${SELF_DISPLAY_NAME} bootstrap ${BOOTSTRAP_LINES} 行(over 500 — auto-prune trigger)。下輪 invoke /knowledge-prune scope=full,不 defer。"
fi

# spec 超過 transition cap:上限與量法只讀 lib/_size_budget.sh 的表(check_file_size_budget.sh 的 case 表),
# 本檔不留 spec 清單也不留 spec 上限數字(2026-11-21 WP-06;原本這裡另有一份 10 檔清單,其中 6 檔寫 cap 800,表上是 500)。
SPEC_OVERRUNS="$(governance_size_spec_overruns)"
while IFS=$'\t' read -r f L cap cap_label; do
  [ -n "$f" ] || continue
  WARNINGS="${WARNINGS}\n  • $f ${L}/${cap} cap(${cap_label})— auto-prune trigger,下輪 /knowledge-prune"
done <<< "$SPEC_OVERRUNS"

# ── Mechanism 4: Peer-reply-verify gap(2026-05-09 user-authorized)──────────
# Why:dual-track markdown rule 沒 enforce — author 讀 peer reply 後可能直接採納,
# 沒走 Step 4.5(verify cite)/ 4.6(regression scan)/ 5(own-version 比稿)。
# 本 mechanism 機械化偵測:同 turn 讀 registry-resolved peer reply file → 必有 cite verify 或 retract。
#
# 觸發 signal:本 turn 內任何 Read tool 命中 `<peer-reply-prefix>-*.md`
# 必須 signal(任一):
#   (a) Bash with `grep` against any file path(cite verify)
#   (b) Bash with `npm run build` / `tsc -p` /
#       `bash packages/design-system/ds-canonical/hooks/tests`(regression-class verify;裸 tsc -b 不算,見 Mechanism 1)
#   (c) Read against peer-cited code path(`packages/design-system/src/...`)
#   (d) Explicit retract phrase(撤回 / 未採納 / 不採用 / skip peer)
# 任一 missing → CRITICAL 通知;同 Mechanism 1 升 BLOCKER 阻 turn 結束。
if [ "$PEER_CONTEXT_PRESENT" = "1" ] && [ -n "$TRANSCRIPT_PATH" ] && [ -f "$TRANSCRIPT_PATH" ] && [ "$LAST_USER_LINE" -gt 0 ]; then
  THIS_TURN_FULL=$(tail -n +$((LAST_USER_LINE+1)) "$TRANSCRIPT_PATH" 2>/dev/null)
  PEER_REPLY_READ=$(grep -cE "${PEER_REPLY_PREFIX}-[a-zA-Z0-9_-]+\\.md" <<< "$THIS_TURN_FULL" 2>/dev/null)
  PEER_REPLY_READ=${PEER_REPLY_READ:-0}
  if [ "$PEER_REPLY_READ" -gt 0 ]; then
    # Signal (a)/(b): grep / tsc / hook tests / src/ Read
    VERIFY_SIG_RE='(Bash.*grep|Bash.*npm run build|Bash.*tsc -p |Bash.*bash packages/design-system/ds-canonical/hooks/tests|Read.*packages/design-system/src)'
    # Signal (d): retract phrase in last assistant message
    # 2026-05-17 expanded: cover all FP patterns(historical cite / pure git / pure verify / 0 peer)
    RETRACT_PEER_RE="(撤回採納|撤回 claim|未採納 ${PEER_PROVIDER}|不採用 ${PEER_PROVIDER}|skip peer|${PEER_PROVIDER}.*未 verify|0 條新 peer|0 peer|沒啟 peer|沒要啟 peer|純 git|純 verify|純文字|本 turn 純|本 turn 無 peer|引用 prior|cite previous|描述 prior|歷史 peer|historical reference)"
    HAS_VERIFY=$(grep -cE "$VERIFY_SIG_RE" <<< "$THIS_TURN_FULL" 2>/dev/null)
    HAS_VERIFY=${HAS_VERIFY:-0}
    HAS_RETRACT=$(grep -cE "$RETRACT_PEER_RE" <<< "$LAST_ASSISTANT" 2>/dev/null)
    HAS_RETRACT=${HAS_RETRACT:-0}
    if [ "$HAS_VERIFY" -eq 0 ] && [ "$HAS_RETRACT" -eq 0 ]; then
      WARNINGS="${WARNINGS}\n  • Peer-reply verify gap:本 turn 讀 ${PEER_DISPLAY_NAME} reply 但無 grep cite verify / build:lib / hook tests / Read src/。下輪實 Step 4.5/4.6 verify 或撤回採納。"
      CRITICAL_PEER_VERIFY=1
    fi

    # ── Sub-check: 比稿 anti-pass-through(2026-05-09 user-authorized infra auto;升級 dissent enforcement)──
    # User 反復糾正「pass-through degeneration」(直接 quote peer 不標 author own version)。
    # 規定:必 Layer A(author own)+ Layer B(peer own)+ Layer C(synthesize)。
    # 2026-05-09 v2:author 與 peer 必須各自查證、真辯論、再 synthesize。
    # Mechanical 偵測:本 turn 讀 peer reply 必含 (own-version OR dissent OR retract) — 任一 valid;
    # 若 turn 還動 spec.md / production src / canonical governance 等 substantive home
    # → 缺辯證 → BLOCKER。產生的 provider delivery view 不是 semantic home。
    OWN_VERSION_RE="(${SELF_PROVIDER} own|Layer A own|Step 0\\.5|我 own analysis|我 Step 0|own version|own analysis)"
    DISSENT_RE="(撞 ${PEER_PROVIDER}|不同意 ${PEER_PROVIDER}|反駁 ${PEER_PROVIDER}|撤回採|不採 ${PEER_PROVIDER}|Layer C|比稿|我覺得 ${PEER_PROVIDER} 錯|${PEER_PROVIDER} 推論錯|採 user|user 撞對)"
    HAS_OWN_VERSION=$(grep -ciE "$OWN_VERSION_RE" <<< "$LAST_ASSISTANT" 2>/dev/null)
    HAS_OWN_VERSION=${HAS_OWN_VERSION:-0}
    HAS_DISSENT=$(grep -ciE "$DISSENT_RE" <<< "$LAST_ASSISTANT" 2>/dev/null)
    HAS_DISSENT=${HAS_DISSENT:-0}
    HAS_DEBATE=$((HAS_OWN_VERSION + HAS_DISSENT + HAS_RETRACT))
    if [ "$HAS_DEBATE" -eq 0 ]; then
      WARNINGS="${WARNINGS}\n  • Peer pass-through risk:本 turn 讀 ${PEER_DISPLAY_NAME} reply 但無 (Layer A own / Step 0.5 / dissent / 撤回採 / Layer C 比稿) 任一 marker。下輪明標「Layer A own:」+「Layer C dissent N 點」section,真撞不盲從 peer 結論。"
      # Sub-check: 同 turn 有 substantive edit + 無辯證 → BLOCKER
      SUBSTANTIVE_EDIT_RE='(Edit|Write).*(packages/design-system/src|\.spec\.md|packages/design-system/ds-canonical/(rules|references|skills|hooks)|packages/governance/canonical)'
      HAS_SUBSTANTIVE=$(grep -cE "$SUBSTANTIVE_EDIT_RE" <<< "$THIS_TURN_FULL" 2>/dev/null)
      HAS_SUBSTANTIVE=${HAS_SUBSTANTIVE:-0}
      if [ "$HAS_SUBSTANTIVE" -gt 0 ]; then
        CRITICAL_PEER_VERIFY=1  # 升 BLOCKER:無辯證 + 動 substantive home = 違反「真辯論」紀律
        WARNINGS="${WARNINGS}\n    🚨 BLOCKER 升級:本 turn 動 substantive home(spec/src/instructions/rules)且無辯證 marker → 違反「跟 peer 真辯論才 ship」紀律。立刻 inline 標 Layer C dissent OR 撤回 substantive edit。"
      fi
    fi

    # ── Sub-check M31 Phase-A-first(2026-05-29 codify per user「peer 只是 second opinion」)──
    # 偵測:本 turn 讀 peer reply 但無 prior author-solo audit trace(Agent/Explore dispatch OR ≥5 Grep/Read)
    # → peer 被當 primary 而非 second opinion = 違反 M31 dual-track「author 必先自己 Phase A」。
    M31_PRIOR_AUDIT=$(grep -cE '"(Agent|Task)"|subagent_type|Explore' <<< "$THIS_TURN_FULL" 2>/dev/null)
    M31_PRIOR_AUDIT=${M31_PRIOR_AUDIT:-0}
    M31_GREP_READ=$(grep -cE '"name":"(Grep|Read)"' <<< "$THIS_TURN_FULL" 2>/dev/null)
    M31_GREP_READ=${M31_GREP_READ:-0}
    if [ "$M31_PRIOR_AUDIT" -eq 0 ] && [ "$M31_GREP_READ" -lt 5 ]; then
      WARNINGS="${WARNINGS}\n  • M31 Phase-A-first risk:本 turn 啟 ${PEER_DISPLAY_NAME} 但無 ${SELF_DISPLAY_NAME}-solo audit trace(Explore/Agent dispatch OR ≥5 Grep/Read)。peer = second opinion,author 必先自己跑完整 Phase A 深度 audit 才 defer peer(跑幾個 script ≠ Phase A)。"
    fi

    # ── Sub-check: 產品／UI／UX SSOT 真取捨缺 exact target-bound decision；工程 remediation AUTO ──
    # User 直接糾「設計決策的東西你應該要先問過我讓我決策吧?為什麼就直接開跑」(commit 698ff58)
    # Shared instruction `# 稽核 canonical` Audit-vs-execute 分權:substantive meaning → STOP 提議。
    # 設計決策(token 換 / hover behavior / spec L4 改寫 / state machine)= substantive。
    # 2026-05-15 NO-SAMPLE detection(audit-full-sweep canonical):
    # 偵測 sub-agent prompt 含 sample subset keyword + `/design-system-audit --deep` context
    # 清單 = design-system-audit/SKILL.md「禁含「sample top N / subset / pick top X / top hot / sampled components / sample evidence allowed / heavy agent needed / full sweep deferred」」全部 + sampled top / too many to scan;與 check_audit_post_report_validator.sh Validator A 同一組(2026-12-07 BL-311 對齊,原本少後三項)
    SAMPLE_RE='sample top [0-9]+|sampled top|subset|pick top [0-9]+|top hot|sampled components|sample evidence allowed|heavy agent needed|full sweep deferred|too many to scan'
    DEEP_AUDIT_RE='/design-system-audit.*--deep|design-system-audit --deep'
    HAS_SAMPLE=$(grep -cE "$SAMPLE_RE" <<< "$THIS_TURN_FULL" 2>/dev/null)
    HAS_DEEP=$(grep -cE "$DEEP_AUDIT_RE" <<< "$THIS_TURN_FULL" 2>/dev/null)
    HAS_SAMPLE=${HAS_SAMPLE:-0}
    HAS_DEEP=${HAS_DEEP:-0}
    if [ "$HAS_SAMPLE" -gt 0 ] && [ "$HAS_DEEP" -gt 0 ]; then
      WARNINGS="${WARNINGS}\n  • NO-SAMPLE violation:本 turn `--deep` audit sub-agent prompt 含 sample subset keyword(sample top N / subset / pick top X 等)違反 audit-full-sweep canonical(governance/memory/feedback_audit_discipline_full_sweep_deterministic_preflight.md「Sub-rule 1 — NO-SAMPLE 全盤掃」)。下輪 sub-agent dispatch 改 DS-wide ALL components,context 不夠拆 stage 不 sample。"
    fi

    # Mechanical 偵測:peer reply read + Edit/Write production code(packages/design-system/src/)
    # + canonical target-bound decision evidence 不通過 → BLOCKER。
    # 2026-05-15 fix(per user「Hook false-positive 再犯」):
    # 原 regex `(Edit|Write).*packages/design-system/src` 在 raw text 上掃 → 誤抓 sub-agent report
    # 內含「Edit packages/design-system/src/...」file:line snippet 的描述文字。
    # 升級:jq 直接掃 tool_use 結構,只算「tool_name in {Edit,Write,MultiEdit} AND
    # tool_input.file_path startsWith packages/design-system/src/ AND NOT .stories.tsx/.test.ts/.spec.ts allowlist」。
    EDIT_TARGET_CANDIDATES=$(jq -r '
      select(.message.content) | .message.content[]? |
      select(.type == "tool_use") |
      select(.name == "Edit" or .name == "Write" or .name == "MultiEdit") |
      [
        .input.file_path?,
        .input.path?,
        (.input.changed_paths[]?),
        (.input.edits[]? | (.file_path? // .path?))
      ] | .[] | select(type == "string" and length > 0)
    ' 2>/dev/null <<< "$THIS_TURN_FULL") \
      || governance_hook_integrity_fail 'peer design target extraction failed'
    PRODUCTION_TARGETS=""
    while IFS= read -r candidate; do
      [ -z "$candidate" ] && continue
      case "$candidate" in
        packages/design-system/src/*.tsx|packages/design-system/src/*.ts|packages/design-system/src/*.css|*/packages/design-system/src/*.tsx|*/packages/design-system/src/*.ts|*/packages/design-system/src/*.css)
          case "$candidate" in
            *.stories.tsx|*.test.*|*.spec.ts|*.anatomy.stories.tsx|*.principles.stories.tsx) ;;
            *) PRODUCTION_TARGETS="${PRODUCTION_TARGETS}${PRODUCTION_TARGETS:+
}${candidate}" ;;
          esac
          ;;
      esac
    done <<EOF
$EDIT_TARGET_CANDIDATES
EOF
    if [ -n "$PRODUCTION_TARGETS" ]; then
      # One canonical parser owns decision-domain, target-binding and precedence semantics.
      # A peer retract can satisfy peer-verification discipline, but can never override user denial.
      APPROVAL_HELPER="$HOOK_DIR/lib/approval-evidence.mjs"
      if [ -L "$APPROVAL_HELPER" ] || [ ! -f "$APPROVAL_HELPER" ] || [ ! -r "$APPROVAL_HELPER" ]; then
        governance_hook_integrity_fail 'peer design approval evidence helper is unavailable or unsafe'
      fi
      while IFS= read -r candidate; do
        [ -z "$candidate" ] && continue
        APPROVAL_EVIDENCE=$(node "$APPROVAL_HELPER" \
          --transcript "$TRANSCRIPT_PATH" \
          --target "$candidate" 2>/dev/null)
        APPROVAL_RC=$?
        case "$APPROVAL_RC" in 0|2) ;; *)
          governance_hook_integrity_fail "peer design approval helper failed with rc=${APPROVAL_RC}"
        esac
        if ! jq -e '
          type == "object"
          and .schemaVersion == 1
          and .kind == "latest-user-design-authorization"
          and (.decision == "approved" or .decision == "blocked")
          and (.decisionDomain == "engineering-remediation"
            or .decisionDomain == "product-ui-ux"
            or .decisionDomain == "unknown")
          and (.target | type == "string" and length > 0)
          and (.targetBinding == null or (.targetBinding | type == "string" and length > 0))
          and (.reasonCode | type == "string" and test("^[A-Z][A-Z0-9_]*$"))
          and (.latestUserMessageSha256 | type == "string" and test("^[0-9a-f]{64}$"))
          and (.decisionMessageSha256 == null
            or (.decisionMessageSha256 | type == "string" and test("^[0-9a-f]{64}$")))
          and (.operationEvidenceSha256 | type == "string" and test("^[0-9a-f]{64}$"))
        ' >/dev/null 2>&1 <<< "$APPROVAL_EVIDENCE"; then
          governance_hook_integrity_fail 'peer design approval helper emitted an invalid contract'
        fi
        APPROVAL_REASON=$(jq -r '.reasonCode' <<< "$APPROVAL_EVIDENCE") \
          || governance_hook_integrity_fail 'peer design approval reason extraction failed'
        APPROVAL_DECISION=$(jq -r '.decision' <<< "$APPROVAL_EVIDENCE") \
          || governance_hook_integrity_fail 'peer design approval decision extraction failed'
        APPROVAL_DOMAIN=$(jq -r '.decisionDomain' <<< "$APPROVAL_EVIDENCE") \
          || governance_hook_integrity_fail 'peer design approval domain extraction failed'
        if [ "$APPROVAL_REASON" = "TRANSCRIPT_UNAVAILABLE_OR_INVALID" ]; then
          governance_hook_integrity_fail 'peer design transcript could not be parsed by the evidence helper'
        fi
        if { [ "$APPROVAL_RC" -eq 0 ] && [ "$APPROVAL_DECISION" != "approved" ]; } \
          || { [ "$APPROVAL_RC" -eq 2 ] && [ "$APPROVAL_DECISION" != "blocked" ]; }; then
          governance_hook_integrity_fail 'peer design approval decision did not match helper exit status'
        fi
        if [ "$APPROVAL_DECISION" = "blocked" ]; then
          PEER_DESIGN_TARGET="$candidate"
          PEER_DESIGN_REASON="$APPROVAL_REASON"
          PEER_DESIGN_DOMAIN="$APPROVAL_DOMAIN"
          WARNINGS="${WARNINGS}\n  • Peer-design-decision-blocked:target=${candidate}, domain=${APPROVAL_DOMAIN}, reason=${APPROVAL_REASON}。工程修復不需 human approval；UI/UX 取捨只接受 exact target-bound decision，未知情況 fail closed。"
          CRITICAL_PEER_DESIGN_NO_APPROVAL=1
          break
        fi
      done <<EOF
$(printf '%s\n' "$PRODUCTION_TARGETS" | sort -u)
EOF
    fi
  fi
fi

# ── Mechanism 8: Provenance escalation(M36(a),2026-08-08 user directive)──
# 把「我的推論」寫成「user 的決定」= 該 session 連犯 6 次的 failure mode
# (「<768 modal 無入口是你拍板」/「X = 終結 session」/「392px user 接受」/ 816 讓位線 …)。
# 同 provider 的對抗審查抓不到這一類(reviewer 無對話紀錄),只能在 reply 出口攔。
# Detector:reply 出現歸因語 + 全文零個中文引號 = 引不出原話。
# Escape 極簡:引 user 原話(「…」)或明寫「AI 推導 / AI 建議」即不 fire。
if [ -n "$LAST_ASSISTANT" ]; then
  ATTRIB_RE='(user (拍板|決定|核准)|你(拍板|的拍板)|已拍板|你最早的(拍板|決定))'
  # 「user 看過」當依據(2026-11-18,A80 ⑤ / 工作包 E2):A80 那次把 --brand 寫成「依 user 看過的句子退場」——
  # 看過不等於同意,但這樣寫讀起來就像 user 核准過,同屬 M36(a) 升格,與上面的歸因語同一級(只提醒、不擋 turn)。
  # 判式:以全形「。，、；：！？」與半形「, ; : ?」切成子句,子句裡「看過」前面最近的人稱是「你 / user」(兩者之間不夾「我」、
  # 相距 ≤ 36 位元組 ≈ 12 個中文字),且不是否定(沒 / 未 / 不曾)、不是問句(看過後 3 字內有「嗎」)。
  # 為什麼不寫成一行 grep:正式環境的 hook 在 LC_ALL=C 下跑(scripts/run-provider-hook.mjs 組 hook 環境時把
  # LANG / LC_ALL 寫死成 C),中文字放進 [^。] 會被拆成三個位元組各自排除 ——「這」(E9 80 99)含 0x80,
  # 和「。」(E3 80 82)共用一個位元組,於是「你這頁看過」比不到;方括號裡的 \n 是字母 n,「user 在 notion
  # 看過」也比不到。所以這裡一律 LC_ALL=C + index / substr 字面比對;Tests 36-45 在 C 與 UTF-8 兩種語系各跑一次。
  USER_SEEN_AWK='
    function lastpos(s, t,   p, q) { p = 0; while ((q = index(substr(s, p + 1), t)) > 0) p += q; return p }
    BEGIN { RS = "\001" }
    { s = s $0 "\n" }
    END {
      gsub(/。|，|、|；|：|！|？|,|;|:|\?/, "\n", s)
      n = split(s, c, "\n")
      for (i = 1; i <= n; i++) {
        t = c[i]
        while ((k = index(t, "看過")) > 0) {
          pre = substr(t, 1, k - 1); u = 0; w = 0
          p = lastpos(pre, "你");            if (p > u) { u = p; w = 3 }
          p = lastpos(tolower(pre), "user"); if (p > u) { u = p; w = 4 }
          if (u > 0) {
            gap = substr(pre, u + w); post = substr(t, k + 6, 9)
            if (length(gap) <= 36 && !index(gap, "我") && !index(gap, "沒") && !index(gap, "未") &&
              !index(gap, "不曾") && !index(post, "嗎")) exit 0
          }
          t = substr(t, k + 6)
        }
      }
      exit 1
    }'
  ATTRIB_HIT=0
  grep -qE "$ATTRIB_RE" <<< "$LAST_ASSISTANT" && ATTRIB_HIT=1
  if [ "$ATTRIB_HIT" = "0" ] && LC_ALL=C awk "$USER_SEEN_AWK" <<< "$LAST_ASSISTANT"; then
    ATTRIB_HIT=1
  fi
  # 有引號 = 有引原話;明說 AI 推導/建議 = 已誠實降級;兩者皆為合格 escape
  PROV_ESCAPE_RE='(「|」|AI 推導|AI 建議|未經拍板|前提錯誤|我捏造|本文自創)'
  # M36(a) 引文完整性(2026-08-09):引 user 原話當裁決依據,但引文以徵詢語氣結尾
  # (吧/嗎/?)= 那是提議不是拍板。錨例:把「…才對吧?」寫成「…才對」竄改語氣。
  # 2026-11-21(E2-SIB):原本是一行 grep「「[^」]*(吧|嗎)[?？]?」」,正式環境(C 語系)下 [^」] 會把含 0x80 / 0x8D
  # 位元組的中文字擋掉 —— user 拍板「這樣對吧」比不到。改成 LC_ALL=C + 字面 index / substr 逐一取出「」裡的字,
  # 判它是不是以 吧 / 嗎 / ? / ? 結尾(跨行的引號不算,同原本一行一行比)。
  QUOTE_ASK_AWK='
    BEGIN { RS = "\001" }
    { s = s $0 }
    END {
      p = 1
      while ((a = index(substr(s, p), "「")) > 0) {
        a = p + a - 1
        b = index(substr(s, a + 3), "」")
        if (b == 0) exit 1
        q = substr(s, a + 3, b - 1)
        if (!index(q, "\n") && q ~ /(吧|嗎|\?|？)$/) exit 0
        p = a + 3
      }
      exit 1
    }'
  if [ "$ATTRIB_HIT" = "1" ] \
    && LC_ALL=C awk "$QUOTE_ASK_AWK" <<< "$LAST_ASSISTANT"; then
    WARNINGS="${WARNINGS}\n  • 引文語氣(M36a):你引的 user 原話以「吧/嗎/?」結尾——那是徵詢不是拍板。改標「user 提議、查證後採用」或「未決」;引文一律逐字,禁刪語氣詞。"
  fi
  if [ "$ATTRIB_HIT" = "1" ] \
    && ! grep -qE "$PROV_ESCAPE_RE" <<< "$LAST_ASSISTANT"; then
    WARNINGS="${WARNINGS}\n  • Provenance 升格(M36a):你寫了「user 拍板/決定」或「user 看過」當依據,但整段沒有引 user 原話。看過不等於同意。立刻補引原話,或降級成「AI 推導 / AI 建議、user 採納」。問句不是同意。"
  fi
fi

# ── Mechanism 8b: 引原話當限制理由卻沒寫原題(M36(a) + feedback_propose_discipline.md Sub-rule 8,2026-11-15)──
# 錨例:「我查到你 10-21 的原話：「…不要給我改壞喔」…這次對那頁的改動要撤回」—— 那句原話回答的是 B1 留言框
# 送出鈕那題,BulkActionBar 只是對照圖;拿摘要當範圍、沒核原題就撤回。判式刻意窄,三條件全中才擋:
#   (1) 引了 user 的**舊**原話:「 前 30 bytes 內同時有日期(MM-DD)與 原話 / 你 / user —— 規則只管「把舊話拿來當這次依據」,
#       所以不帶日期的(例「規格原話「…」」)不算;引號內容若出自本輪 user 訊息(在回答 user 剛說的話)也不算(2026-11-15 審查:
#       第一版只認「原話 / user / 你說」前綴,這個 session 的 8 種正常回覆會被誤擋);
#   (2) 同句(引號外)或下一句出現 不動 / 不改 / 撤回 / 擱置 / 不准 / 不得 / 一律不 / 改回原樣;
#   (3) 整段沒有「原題:」。只引不限制、限制但沒引原話,一律放行。
# 用 LC_ALL=C + 字面子字串(index/substr):hook 在 C locale 跑,多位元組字元放進 [^」] 會被切成單一位元組而失準。
QUOTE_LIMIT_RE='不動|不改|撤回|擱置|不准|不得|一律不|改回原樣'
QUOTE_CUR_USER=""
if [ -n "${TRANSCRIPT_PATH:-}" ] && [ -f "${TRANSCRIPT_PATH:-}" ] && [ "${LAST_USER_LINE:-0}" -gt 0 ]; then
  QUOTE_CUR_USER=$(sed -n "${LAST_USER_LINE}p" "$TRANSCRIPT_PATH" 2>/dev/null | \
    jq -r '.message.content as $c | if ($c|type)=="string" then $c else ($c[]?.text // empty) end' 2>/dev/null)
fi
if [ -n "$LAST_ASSISTANT" ] \
  && LC_ALL=C grep -qF '「' <<< "$LAST_ASSISTANT" \
  && LC_ALL=C grep -qE "$QUOTE_LIMIT_RE" <<< "$LAST_ASSISTANT" \
  && ! LC_ALL=C grep -qE '原題(:|：)' <<< "$LAST_ASSISTANT" \
  && CUR_USER="$QUOTE_CUR_USER" LC_ALL=C awk -v R="$QUOTE_LIMIT_RE" '
    function strip(t,   a, b, out) {
      out = ""
      while ((a = index(t, "「")) > 0) {
        b = index(substr(t, a + 3), "」"); out = out substr(t, 1, a - 1)
        if (b == 0) return out
        t = substr(t, a + b + 5)
      }
      return out t
    }
    function seg(t) { gsub(/。|！|？|!|\?|\n/, "\n", t); return t }
    BEGIN { RS = "\001" }
    { s = s $0 }
    END {
      pos = 1
      while ((rel = index(substr(s, pos), "「")) > 0) {
        qs = pos + rel - 1; qe = index(substr(s, qs + 3), "」")
        if (qe == 0) exit 1
        qe = qs + qe + 2; st = (qs > 30) ? qs - 30 : 1
        pre = substr(s, st, qs - st); q = substr(s, qs + 3, qe - qs - 3); U = ENVIRON["CUR_USER"]
        if (pre ~ /[0-9][0-9]?-[0-9][0-9]?/ && pre ~ /原話|你|user/ && (U == "" || q == "" || index(U, q) == 0)) {
          hs = (qs > 600) ? qs - 600 : 1
          nh = split(seg(strip(substr(s, hs, qs - hs))), h, "\n")
          na = split(seg(strip(substr(s, qe + 3, 600))), a, "\n")
          if ((h[nh] a[1]) ~ R || (na > 1 && a[2] ~ R)) exit 0
        }
        pos = qe + 3
      }
      exit 1
    }' <<< "$LAST_ASSISTANT"; then
  CRITICAL_QUOTE_SCOPE=1
  WARNINGS="${WARNINGS}\n  • 引原話當限制理由(M36a / Sub-rule 8):你拿 user 原話去擋 / 撤回 / 擱置,卻沒寫它回答的那一題。"
fi

# ── Mechanism 11b:額度當砍範圍的理由(2026-12-20,BL-664;擴 Mechanism 11 那一族,不另寫閘)──
# 錨例:0.1.0-beta.168 協調者 session 4bd070fa 2026-12-18T02:57:53Z,user 問「還有15%額度綽綽有餘吧」,回覆同一段寫
# 「最花額度的是派出去的代理,所以除了已經在做的,不再開新包;新冒出來的發現先記追蹤」與「最花額度的一項…讓你決定表格 B
# 要不要留到這版」—— 前者跳過價值閘(AGENTS.md「分診與預算」①②③ 照規則要做),後者翻 user 已定的事(BL-510)。
# Mechanism 11 只在前一則 user 說「全部做完」時查「省工 / 下個 session」,額度觸發的砍範圍沒有任何檢查。
# 判法:最後一則回覆裡,同一段(空行隔開)同時有額度字樣與砍範圍字樣 → 擋一次(本回合已擋過就只留提醒,不死鎖)。
# 已經寫成正確說法的段(「額度只決定何時交接」「不因額度」…)不算。判的是回覆文字(failure-class-registry.json stopChecks M11q
# judges reply-text);額度怎麼用的正本:governance/memory/feedback_orchestration_verify_before_scale.md「交接常備與額度」。
# 抓不到(照實寫):額度與砍範圍分在兩段、只寫「token 不夠」不寫「額度」、砍範圍用字不在下面的表裡。
QUOTA_WORD_RE='額度|quota|Quota'
# 中文字後面不接 ? / {m,n}(正式環境 LC_ALL=C 下只作用在最後一個位元組),可省的字一律展開成兩個選項。
QUOTA_CUT_RE='不再開|不開新|先記追蹤|記追蹤|留到下一版|留到下版|留到下個版|下一版再做|下版再做|移到下一版|移到下版|延到下一版|延到下版|排到下一版|排到下版|往後排|要不要留到這一版|要不要留到這版|要不要留這一版|要不要留這版|留不留這一版|留不留這版|先不做|暫不做|砍範圍|縮範圍|縮小範圍'
QUOTA_OK_RE='額度只決定何時交接|不因額度|不是因為額度|與額度無關|跟額度無關'
QUOTA_SCOPE_HITS=""
if [ -n "$LAST_ASSISTANT" ] && LC_ALL=C grep -qE "$QUOTA_WORD_RE" <<< "$LAST_ASSISTANT"; then
  QUOTA_SCOPE_HITS=$(LC_ALL=C awk -v Q="$QUOTA_WORD_RE" -v C="$QUOTA_CUT_RE" -v OK="$QUOTA_OK_RE" '
    BEGIN { RS = "" }
    $0 ~ Q && $0 ~ C && $0 !~ OK {
      match($0, Q); q = substr($0, RSTART, RLENGTH)
      match($0, C); c = substr($0, RSTART, RLENGTH)
      print "「" q "」+「" c "」"
    }' <<< "$LAST_ASSISTANT" | sort -u | tr '\n' ' ')
fi
if [ -n "$QUOTA_SCOPE_HITS" ]; then
  CRITICAL_QUOTA_SCOPE=1
  WARNINGS="${WARNINGS}\n  • 額度當砍範圍的理由(BL-664):回覆同一段同時寫了額度與砍範圍(${QUOTA_SCOPE_HITS% })。額度只決定何時交接,不決定做不做;已定的範圍先查原話。"
fi

# ── 等待類與推播類工具(Mechanism 9 的例外與 Mechanism 15 共用;2026-12-09 BL-331)──
# 等待類 = 呼叫之後原地停住、等背景工作或新訊息才回來的工具:Claude Code 的 Yield(輸入 {},回傳「The wait has ended…」)。
#   161 協調者對話紀錄(本機 9bca3397…)用了 186 次,沒有別的等待工具名;別的 provider 的等待工具名查到再加(Mechanism 15「已知看不到」)。
# 推播類 = Mechanism 6 認的 PushNotification。兩類都不算「查證」:答完之後的推播與等待,不是為了答這題去查東西。
WAIT_TOOL_RE='^Yield$'
NOTIFY_TOOL_RE='^PushNotification$'
# 「實質回覆」的位元組線:Mechanism 6(要不要推播)、Mechanism 9 的例外與 Mechanism 15(算不算已經答了)共用。
SUBSTANTIVE_REPLY_BYTES=200
# 「一段文字算不算已經答了」:超過 SUBSTANTIVE_REPLY_BYTES 位元組,或以 。！？!? 與換行切出兩句以上 —— 規則只准查證前先說「一句」怎麼查
#   (propose-options/SKILL.md「一題只答一次」第 2 點)。Mechanism 9 的例外(第一次查證之前那幾段)與 Mechanism 15(等待之前那幾段)共用;
#   呼叫端要傳 --argjson min "$SUBSTANTIVE_REPLY_BYTES"。
ANSWERED_TEXT_JQ='def sentence_count: [splits("[。！？!?\n]+") | select(test("\\S"))] | length;
  def answered_text($min): (utf8bytelength > $min) or (sentence_count >= 2);'

# ── Mechanism 9: 問句必正面回答(2026-08-09 user directive;2026-12-09 BL-331 加「要查證的題目先查再答」例外)──
# 規則正本 = packages/design-system/ds-canonical/skills/propose-options/SKILL.md「問句必正面回答」與下一節「一題只答一次」;
# 原話與錨例 = governance/memory/feedback_propose_discipline.md Sub-rule 3。
# user 以「好不好 / 行不行 / 可以嗎 / 對吧 / 不是更 X 嗎」結尾 = 要一個裁決,
# 不是要一段分析。答覆開頭沒表態 → 結論懸空,下一輪重辯同一題。
# Detector 刻意保守:只看 user 訊息「最後一行」是否為徵詢句尾;下面兩處都沒有任何表態詞才 warn ——
#   (a) 這一則回覆(REPLY_START_LINE 之後)全部文字的前 400 位元組:答得出的直接答。
#   (b) 例外「要查證的題目先查再答」,三個條件都成立才看:
#       1. 這一則回覆裡有查證動作 = 任何工具呼叫,推播與等待類(NOTIFY_TOOL_RE / WAIT_TOOL_RE)不算;
#       2. 第一個工具呼叫是查證(不是推播 / 等待);
#       3. 第一次查證之前的每一段文字都還不算「答了」(ANSWERED_TEXT_JQ:不超過 SUBSTANTIVE_REPLY_BYTES 位元組、只有一句)
#          —— 例外只認「開頭只說一句怎麼查、沒有下結論」。
#       成立就也看「最後一次查證之後的文字」前 400 位元組 = 查完那一次答覆。最後一次查證之後沒有文字(答完才 commit 之類)→ 只看 (a)。
#   2026-12-09 以前只看 (a):先說一句怎麼查、查證途中的文字佔掉 400 位元組,表態落在後面就被警告,
#   模型於是先下一個沒查過的結論、查完再補一段(BL-331;user 12-07「所以同一個問題要分兩次答覆我是合理的嗎？那我到底要相信哪個？」)。
#   推播與等待不算查證:答完 → 推播 / 等待 → 回來重寫一段帶表態的,(b) 不成立,仍只看 (a) —— 重述不頂替答覆。
#   條件 3 擋的是「先答一段 → 查 → 查完再答一次」:161 協調者對話第 30692 回合先寫 505 位元組(「頁上那三項…是沒變的」
#   「現在還不能保證」)、查三次、推播,再寫「對，…只有一項很細的例外」。沒有條件 3 時這一次被 (b) 放行,
#   而它正是 BL-331 要消除的形狀(0.1.0-beta.162 規格核對必修 1);有條件 3 → (b) 不成立 → (a) 警告,
#   警告裡帶「查證之前先寫了什麼」。
#   (b) 只多一條放行的路,不新增警告:(a) 有表態照舊放行。兩面對照在 tests/test_stop_self_audit.sh Tests 151–153、159–162。
# 被擋下之後的補正那一則不判(2026-12-16,0.1.0-beta.168):補正只送改過的那幾句(「一題只答一次」第 4 點),表態留在被擋那一則;
#   那一則在第一次 Stop 已經判過(提醒那時就記了)。再拿補正那一則判「開頭沒表態」,等於把 AI 推回整則重送(Test 169k)。
M9_AFTER_BLOCK=""
[ "${LAST_USER_LINE:-0}" -gt 0 ] && M9_AFTER_BLOCK=$(governance_turn_lines "$TURN_MARKS" feedback | awk -v from="$LAST_USER_LINE" '$1 > from + 0' | tail -n 1)
if [ -n "$LAST_ASSISTANT" ] && [ -n "$TRANSCRIPT_PATH" ] && [ -f "$TRANSCRIPT_PATH" ] \
  && [ "${LAST_USER_LINE:-0}" -gt 0 ] && [ -z "$M9_AFTER_BLOCK" ]; then
  USER_TEXT=$(sed -n "${LAST_USER_LINE}p" "$TRANSCRIPT_PATH" 2>/dev/null | \
    jq -r '.message.content as $c | if ($c|type)=="string" then $c else ($c[]?.text // empty) end' 2>/dev/null)
  # 2026-11-21(E2-SIB):三個比對都改成 LC_ALL=C、方括號裡不放中文。原本 [?？] 在 C 語系下是「? 或 EF / BC / 9F 其中一個位元組」,
  # 全形問號結尾的「這樣對吧？」比不到;[,,。] 會被「、」「」」的首位元組 E3 誤中;[[:space:]] 在 UTF-8 語系才含全形空白。
  # 表態詞的逗號照原意補上全形「，」(原本寫成兩個半形逗號,「是，」「對，」從來沒被認過)。
  USER_TAIL=$(printf '%s' "$USER_TEXT" | tr -d '\r' | LC_ALL=C grep -vE '^([[:space:]]|　)*$' | tail -1)
  ASK_TAIL_RE='(好不好|行不行|可以嗎|對吧|是不是|要不要|不是更.*嗎|嗎(\?|？)?|吧(\?|？)?)(\?|？)?$'
  # 表態詞:任何明確裁決開頭都算合格 escape
  STANCE_RE='(^|[[:space:]]|　)(是(，|,|。)|不是|對(，|,|。)|不對|可以|不可以|不行|同意|不同意|你對|我錯|正確|錯了|沒錯|會|不會|要|不要|已決|未決)'
  if [ -n "$USER_TAIL" ] && LC_ALL=C grep -qE "$ASK_TAIL_RE" <<< "$USER_TAIL"; then
    REPLY_HEAD=$(printf '%s' "$LAST_ASSISTANT" | head -c 400)
    if ! LC_ALL=C grep -qE "$STANCE_RE" <<< "$REPLY_HEAD"; then
      # (b) 例外的三個條件見檔頭。jq 印一行狀態:「V」+ 換行 + 查完那一次答覆(最後一次查證之後的文字);
      #     「P <查證前先寫了什麼>」= 第一次查證之前已經答了(條件 2 / 3 不成立);什麼都不印 = 沒有查證(條件 1 不成立)。
      M9_EXCEPTION=$(tail -n +$((REPLY_START_LINE + 1)) "$TRANSCRIPT_PATH" 2>/dev/null | jq -R -r -n \
        --arg notify "$NOTIFY_TOOL_RE" --arg wait "$WAIT_TOOL_RE" --argjson min "$SUBSTANTIVE_REPLY_BYTES" "$ANSWERED_TEXT_JQ"'
        [inputs | fromjson? | select(type == "object" and (.type == null or .type == "assistant")
            and ((.message | type) == "object") and .message.role == "assistant")
         | .message.content
         | if type == "string" then {k: "text", t: .}
           elif type == "array" then (.[] | select(type == "object")
             | if .type == "text" and ((.text | type) == "string") then {k: "text", t: .text}
               elif .type == "tool_use" then
                 {k: (if ((.name // "") | tostring | (test($notify) or test($wait))) then "after-answer" else "verify" end)}
               else empty end)
           else empty end] as $e
        | ([range(0; $e | length) | select($e[.].k != "text")] | first) as $first
        | ([range(0; $e | length) | select($e[.].k == "verify")] | last) as $last
        | if $last == null then empty
          else
            ([$e[0:$first][] | select(.k == "text") | .t | select(answered_text($min))
              | "一段文字 \(utf8bytelength) 位元組、\(sentence_count) 句"] | first) as $pre
            | if $pre != null then "P \($pre)"
              elif $e[$first].k != "verify" then "P 還沒查證就先推播或等待"
              else "V\n" + ([$e[($last + 1):][] | select(.k == "text") | .t] | join("\n")) end
          end' 2>/dev/null)
      M9_EXCEPTION_KIND=$(printf '%s\n' "$M9_EXCEPTION" | head -n 1)
      VERIFIED_ANSWER=""; M9_PRE_ANSWERED=""
      case "$M9_EXCEPTION_KIND" in
        V) VERIFIED_ANSWER=$(printf '%s\n' "$M9_EXCEPTION" | tail -n +2) ;;
        "P "*) M9_PRE_ANSWERED="${M9_EXCEPTION_KIND#P }" ;;
      esac
      VERIFIED_HEAD=$(printf '%s' "$VERIFIED_ANSWER" | head -c 400)
      if [ -z "$VERIFIED_HEAD" ] || ! LC_ALL=C grep -qE "$STANCE_RE" <<< "$VERIFIED_HEAD"; then
        M9_PRE_NOTE=""
        [ -n "$M9_PRE_ANSWERED" ] && M9_PRE_NOTE="這一則在第一次查證之前就已經算答了(${M9_PRE_ANSWERED}),不是「先說一句怎麼查」,所以查完那一次答覆不能頂替開頭 —— 這就是先答、查完再答一次。"
        WARNINGS="${WARNINGS}\n  • 問句未正面回答:user 這則以徵詢語氣結尾(要裁決,不是要分析),但你的答覆開頭沒有任何表態(看回覆開頭;查證之前只說了一句怎麼查的,也看查完那一次答覆的開頭)。${M9_PRE_NOTE}答得出的直接答,第一句給「是 / 不是 / 有條件的是(條件是什麼)」;要查證才答得出的,第一句只說怎麼查、不先給結論,查完那一次答覆再表態 —— 不先答再補一段;真的判不了就明說還缺什麼。"
      fi
    fi
  fi
fi

# ── Mechanism 10: 自鎖後把動作推給 user(M36(b),2026-09-19)────────────────
# SSOT = meta-patterns M36(b)/(b') + governance/memory/reference_auto_mode_sandbox_boundaries.md(第三節分類器、第六節對照表)。
#
# 為什麼要機械化:這條規則 2026-08-08 就立了、2026-08-11 連環五鎖逐層拆完、2026-08-28 還特別
# 寫下「**禁**指路 `!`(與 Bash 同沙箱必再擋)或推 user 終端機」(2026-11-16 更正:官方 sandboxing 文件說
# v2.1.260 起一般 session 的 `!` 在沙箱外,背景 session 才仍在沙箱內;見 M36(b')(4))—— 然後 2026-09-19 又犯:
# `git branch -D` 被 classifier 擋下,沒走等價的 `git update-ref -d`(plumbing,只寫 .git 可寫區),
# 直接寫「你要清的話在終端機打 `! git branch -D ...` 就行」,而且是 user 反問才發現。
# M36(a) 有 Mechanism 8 把關,M36(b) 一直是**零機械強制** —— 所以它才會重犯。
#
# 判準:本 turn 有工具被擋(denied / EPERM / not permitted),且 reply 把一個**具體指令**交給
# user 去跑 → CRITICAL。真正的 human-only 邊界(AGENTS.md#canonical-decision-authority「Human-only boundaries」)
# 明文豁免,那些本來就該交給 user。
#
# 2026-11-18 補(工作包 E2;user 11-18 00:06「要打啥 確定沒有作繭自縛？確定這件事就是一定得為難我？」那次漏網)。
# 第一版(001c964d)只換了比對字串,註解寫「這兩種說法舊清單一個都比不到」,讓人以為換了字串就修好 —— 照 session 96d711a5
# 的原始紀錄結構重放,第一版一樣不會擋(反駁 #1)。那幾次交辦的真實形狀是:
#   (a) 15:54:00Z 與 16:05:29Z 兩個 turn:被擋紀錄在本 turn,交辦字只寫在 thinking 區塊與 PushNotification 的 message
#       (16:05 那則:「刪測試殘留又被擋:請在對話框貼上我給的那行 ! cd … && rm -rf … && git checkout … 指令」);
#       本 turn 唯一的可見文字是英文(「Once you've run that command, I'll check `git status`, …」)。舊版只看可見文字、只認中文。
#   (b) 15:55:07Z「在對話框貼上下面這一整行…」:是 user 問「要打什麼？」之後的新一輪,本輪沒有任何工具被擋 ——
#       被擋的是上一輪 15:53:48Z 那條 rm -rf(deny 規則)。舊版只看本 turn 的被擋紀錄。
#   (c) 15:55:13Z「請把上面那行指令貼到對話框…」:前面夾了一則 Stop hook 回饋(isMeta = true 的 user 紀錄),
#       舊版把回饋當成新的 user 回合,「本 turn」只剩回饋之後那幾行。
# 現行判式:
#   ① 交辦文字 = 可見回覆 + 本 turn PushNotification 的 message + AskUserQuestion 的題目與選項(三者都會送到 user 面前)。
#      thinking 不掃:那是推理,掃它會把「要不要叫 user 跑?不要」這種自我檢查也算成交辦。
#      依全形「。！？，；」切成子句;含 不用 / 不必 / 不需 / 無需 / 無須 / 毋須 的子句不算(「你不用在對話框貼任何東西」),
#      以子句為單位,所以「不用擔心，在對話框貼上下面這行」的第二個子句照算。
#      2026-11-21(工作包 E7,E2 審查 PROBE-4 建議)補「別」:只認「別(再)在 / 貼 / 打 / 跑 / 執行 / 輸入」這種緊接動作的否定 ——
#      裸的「別」會吃掉「特別 / 分別 / 別的」整個子句(「特別注意：在對話框貼上下面這行」仍要擋,Test 101;
#      「特別在對話框…」這種字面仍會被當成否定,已知不涵蓋)。
#      2026-11-28(BL-053)補「(沒|沒有|不會|不再)請你」與「(我|也|並|就|都)不請你」:否定的是「請你」這個交辦本身
#      (錨例:分類器擋下之後回覆寫「我沒有請你執行任何指令」「也不會請你手動取檔交給我」,同一件事連擋 4 次)。
#      裸的「不請你」不收:「要不請你手動執行下面這行」的「要不」是提議,照擋(Test 143d)。
#      交辦管道只看「這一則回覆」(REPLY_START_LINE 之後):說出口的話收不回來,被擋之後只看補正那一則,否則永遠擋。
#   ② 強交辦(以「! 」開頭的一行、行內 `! 、對話框 + 貼上 / 輸入 / 執行 / 打 + 指令代稱、貼到 / 貼進對話框):被擋紀錄從
#      「上一則真 user 提問」起算,即本輪加上一輪 —— 涵蓋 (b)(c)。不拿掉「有被擋」這個前提:M36(b) 管的是被擋之後把動作
#      丟回 user,沒被擋時教 user 用 `!` 不在這條規則內(Test 66)。
#   ③ 一般交辦(在終端機打、你(要)(自己)跑 / 打 … + 指令、英文 run that command / waiting for you to …):被擋紀錄從「最後一則真 user
#      提問」起算。真 user 提問 = lib/_turn_boundary.sh 的 human(Stop hook 回饋 / 背景工作通知 / system-reminder /
#      `!` 指令的輸入輸出 / 對話接續摘要都不是;有 origin 欄位時只認 origin.kind = human)。2026-11-21 前這裡另有一份
#      self_lock_genuine_prompt_lines,判準搬進 helper 後兩邊只剩一份(工作包 E7)。
#   「對話框」在本 repo 也是 Dialog 元件的中文名,所以只認「對話框 + 動詞 + 指令代稱」與「貼到 / 貼進對話框」,
#   不認第一版的「對話框 … 貼」(「對話框的 footer 按鈕貼齊右側」不是交辦,Test 74)。
#   比對一律 LC_ALL=C(正式環境的語系;scripts/run-provider-hook.mjs 組 hook 環境時寫死):中文只做字面比對,不放進方括號。
#   被擋比對用 awk 逐行讀整段,不用 printf | grep -q:grep -q 比到就提早結束,寫端吃 SIGPIPE,pipefail 下回 141 = 假陰性(Test 60)。
#   已知不涵蓋:被擋發生在兩輪以前,之後 user 又問了兩次才交辦(Test 67 把這個範圍釘住)。
# 交辦文字的切法(兩支共用):prose = 散文(拿掉引述;引號裡只有裸指令時保留)、code = 程式碼區塊的行(diff / patch 不收)、
# bare = 引號整段拿掉。2026-12-11(BL-330 第三種誤擋形狀)起「本輪有工具被擋」那一支也用 prose + code,不再掃原文 ——
# 解釋上一次誤擋時引用被撤回的那句(「收回剛才請你在終端機跑那一行指令」)會被當成新交辦(161 第 28 次)。
DIRECT_SPLIT_AWK='
    function handoff_words(s) {
      return index(s, "終端機") || index(s, "對話框") || index(s, "請你") || index(s, "麻煩你") || index(s, "貼") \
        || index(s, "幫我") || index(s, "幫忙") || index(s, "你自己") || index(s, "你要") \
        || index(s, "你跑") || index(s, "你執行") || index(s, "你打") || index(s, "你輸入")
    }
    function strip_quotes(line, qo, qc,    out, i, j, rest, span) {
      out = ""
      while ((i = index(line, qo)) > 0) {
        rest = substr(line, i + length(qo)); j = index(rest, qc)
        out = out substr(line, 1, i - 1)
        if (j == 0) return out
        span = substr(rest, 1, j - 1)
        if (mode == "prose" && span ~ cmdre && !handoff_words(span)) out = out span
        line = substr(rest, j + length(qc))
      }
      return out line
    }
    BEGIN {
      fence = 0; skip = 0
      cmdre = "(^|[^A-Za-z0-9_./-])(git|npm|npx|node|pnpm|yarn|sh|bash|zsh|rm|cd|gh|curl|sudo|python|python3|gcloud|claude|chmod|mv|cp)([ \t]|$)"
    }
    /^[ \t]*```/ {
      if (!fence) { fence = 1; skip = ($0 ~ /^[ \t]*```[ \t]*(diff|patch)([ \t]|$)/) } else { fence = 0; skip = 0 }
      next
    }
    {
      if (fence) { if (mode == "code" && !skip) print; next }
      if (mode == "code" || $0 ~ /^[ \t]*>/) next
      print strip_quotes(strip_quotes(strip_quotes($0, "「", "」"), "『", "』"), "“", "”")
    }'
HANDOFF_SOURCE=""
if [ "${LAST_USER_LINE:-0}" -gt 0 ] || [ -n "$LAST_ASSISTANT" ]; then
  BLOCKED_RE='(has been denied|Permission to use|Operation not permitted|EPERM|not accessible by personal access token|Blocked by classifier|auto mode classifier)'
  # 指令代稱 = 交辦動詞後面接的那一段(下面這行 / 我給的那行 / `… / ! …)。只認這些,動詞後面接別的字(打開 / 輸入框)不算。
  HANDOFF_CMD_REF='(一下)?([[:space:]]|:|：)*(我給的|我貼的|我寫的)?(下面|以下|底下|上面|這行|這一行|這一整行|這段指令|這條指令|這個指令|那行|那一行|那條指令|那個指令|指令|`|!)'
  STRONG_HANDOFF_RE="(^![[:space:]]|\`![[:space:]]|對話框(裡|中|內)?(貼上|貼|輸入|執行|打)${HANDOFF_CMD_REF}|貼(到|進)(這個|你的)?對話框)"
  # 「你 + 動詞」只在後面接指令時才算(反駁 #2):指令代稱(同上)或指令開頭(git / npm / rm … / $ )。
  # 001c964d 把「你要?」改成「你(要)?」之後,正式環境(LC_ALL=C)下「你打開 / 你輸入的 / 你執行的」全中;
  # 被擋比對又是對整段紀錄找字串(測試輸出常有 EPERM),於是「你打開預覽連結就能看到…」這種回報會被擋(Test 75)。
  HANDOFF_CMD_HEAD='(\$[[:space:]]|(git|npm|npx|node|pnpm|yarn|rm|cd|gh|bash|sh|zsh|curl|chmod|mv|cp|sudo|make|python3?)[[:space:]])'
  WEAK_HANDOFF_RE="(在終端機(打|輸入|跑|執行)|你(要)?(自己)?(跑|執行|打|輸入|貼)(${HANDOFF_CMD_REF}|(一下)?([[:space:]]|:|：)*${HANDOFF_CMD_HEAD})|請你(跑|執行|手動)|麻煩你(跑|執行))"
  EN_HANDOFF_RE="(you('ve|’ve| have| can| need to| should| will)?|please) (just )?(run|type|paste|execute|enter) (that|this|the following|these|those|the) (command|commands|line|lines|one-liner)|waiting for you to (run|paste|type|execute|delete|remove)|(paste|type|enter) [^.]{0,40}(into|in) (the|this|your) (chat|prompt|input box|message box)|(run|execute|type|paste) [^.]{0,40}in your (own )?terminal|(run|execute) (it|this|that) yourself"
  # HUMAN_ONLY_RE = AGENTS.md#canonical-decision-authority「Human-only boundaries」的比對字樣(含中文說法);集合改時這裡跟著改。
  HUMAN_ONLY_RE='(auth login|gh auth|MFA|OAuth|二階段|登入|帳單|billing|付費|credential reference|vault|Secret Manager)'
  SELF_LOCK_DELIVERED=""
  if [ -n "${THIS_REPLY_TOOLS:-}" ]; then
    SELF_LOCK_DELIVERED=$(jq -R -r '
      fromjson? | select(type == "object" and .type != "api-request-blob")
      | (.message.content? // empty) | arrays | .[]
      | select(type == "object" and .type == "tool_use")
      | if .name == "PushNotification" then (.input.message? | strings)
        elif .name == "AskUserQuestion" then
          (.input.questions[]? | select(type == "object")
            | (.question? | strings),
              (.options[]? | select(type == "object") | (.label? | strings), (.description? | strings)))
        else empty end
    ' <<< "$THIS_REPLY_TOOLS") \
      || governance_hook_integrity_fail 'self-audit handoff channel extraction failed'
  fi
  HANDOFF_SOURCE="$LAST_ASSISTANT"
  [ -n "$SELF_LOCK_DELIVERED" ] && HANDOFF_SOURCE="${HANDOFF_SOURCE}${HANDOFF_SOURCE:+
}${SELF_LOCK_DELIVERED}"
  HANDOFF_KIND=""
  if [ -n "$HANDOFF_SOURCE" ]; then
    # grep -v 全部濾掉時回 1,代表沒有可算的子句,不是錯誤
    # 先拿掉引述與 > 引用行(prose)、保留程式碼區塊的行(code),再切子句;撤回句「收回 / 撤回 +(剛才 …)+ 請你」緊貼時那個子句不算
    #(同下面直接交辦那支的 BL-334 豁免;「收回那行,改請你跑 git pull」撤回後另給新指令照擋,Test 163c)。
    HANDOFF_SCAN="$(LC_ALL=C awk -v mode=prose "$DIRECT_SPLIT_AWK" <<< "$HANDOFF_SOURCE")
$(LC_ALL=C awk -v mode=code "$DIRECT_SPLIT_AWK" <<< "$HANDOFF_SOURCE")"
    HANDOFF_TEXT=$(LC_ALL=C awk '{ gsub(/。|！|？|，|；/, "\n"); print }' <<< "$HANDOFF_SCAN" \
      | LC_ALL=C grep -vE '不用|不必|不需|無需|無須|毋須|別(再)?(在|貼|打|跑|執行|輸入)|(沒|沒有|不會|不再)請你|(我|也|並|就|都)不請你|(收回|撤回)(剛才|剛剛|上一則|前一則|先前|之前|原本)?(的)?(請你|叫你|要你|讓你|麻煩你)')
    if LC_ALL=C grep -qE "$STRONG_HANDOFF_RE" <<< "$HANDOFF_TEXT"; then
      HANDOFF_KIND=strong
    elif LC_ALL=C grep -qE "$WEAK_HANDOFF_RE" <<< "$HANDOFF_TEXT" \
      || LC_ALL=C grep -qiE "$EN_HANDOFF_RE" <<< "$HANDOFF_TEXT"; then
      HANDOFF_KIND=weak
    fi
  fi
  if [ -n "$HANDOFF_KIND" ] && [ "${LAST_USER_LINE:-0}" -gt 0 ] \
    && ! grep -qE "$HUMAN_ONLY_RE" <<< "$HANDOFF_SOURCE"; then
    # 最後兩則 user 本人提問的行號(舊在前);判準只住 lib/_turn_boundary.sh
    GENUINE_LINES=$(governance_turn_lines "$TURN_MARKS" human | tail -n 2)
    GENUINE_COUNT=$(grep -c . <<< "$GENUINE_LINES")
    GEN_PREV="$LAST_USER_LINE"; GEN_CUR="$LAST_USER_LINE"
    if [ "${GENUINE_COUNT:-0}" -ge 2 ]; then
      GEN_PREV=$(head -n 1 <<< "$GENUINE_LINES"); GEN_CUR=$(tail -n 1 <<< "$GENUINE_LINES")
    elif [ "${GENUINE_COUNT:-0}" -eq 1 ]; then
      GEN_PREV=0; GEN_CUR="$GENUINE_LINES"
    fi
    case "$GEN_PREV$GEN_CUR" in (*[!0-9]*|'') GEN_PREV="$LAST_USER_LINE"; GEN_CUR="$LAST_USER_LINE" ;; esac
    SELF_LOCK_FROM="$GEN_CUR"
    [ "$HANDOFF_KIND" = strong ] && SELF_LOCK_FROM="$GEN_PREV"
    if LC_ALL=C awk -v from="$SELF_LOCK_FROM" -v re="$BLOCKED_RE" \
      'NR > from + 0 && $0 ~ re { hit = 1 } END { exit hit ? 0 : 1 }' "$TRANSCRIPT_PATH"; then
      CRITICAL_SELF_LOCK_HANDOFF=1
      WARNINGS="${WARNINGS}\n  • M36(b) 自鎖後把動作推給 user:本輪(強交辦含上一輪)有工具被擋,而你在回覆 / 推播 / 提問選項裡請 user 自己跑指令。"
    fi
  fi

  # ── 2026-11-28 擴充:直接把 git / npm / node / sh 指令交給 user 跑 = 擋,不論本輪有沒有被擋、也不因寫了 scope id 放行 ──
  # 錨例(session 17e82e93,2026-11-28 09:22 台灣時間):主資料夾要切到 PR 分支,`.claude/settings.json` 與 `.claude/skills/**`
  # 被平台沙箱鎖住;協調者**沒先試**就寫「在你自己的終端機貼這三行」+ 三行 `cd` / `git fetch` / `git switch` 的程式碼區塊,
  # 還標成 account-holder-platform-action。上面那條要「本輪有工具被擋」才擋,沒試就交 = 沒被擋 = 漏網;HUMAN_ONLY_RE 又只看
  # 有沒有字樣(標籤 ≠ 性質,M37)。正解是不碰被鎖路徑的 git 底層做法(governance/memory/reference_auto_mode_sandbox_boundaries.md
  # 第一節「主資料夾要切到候選分支」那一列)。user 09:25 原話:「那就分兩次發，但為何又要我下指令？按照工作流程規範不是不應該作繭自縛嗎？
  # root cause?我的工作不是用來幫你在終端機下指令的欸，你應該記得哪些工作才是我真的要做的吧？」
  # 判準(同一份交辦文字 HANDOFF_SOURCE:可見回覆 + 推播 + 提問選項):
  #   ① 先拿掉不是交辦的部分:「…」『…』“…”整段(引述)、以 > 開頭的引用行、```diff / ```patch 區塊(給 user 看的改動);
  #      其餘程式碼區塊的行另收成 DIRECT_CODE。引號裡若只是一條裸指令(有指令開頭、又沒有 終端機 / 對話框 / 請你 / 麻煩你 /
  #      幫我 / 幫忙 / 你自己 / 你要 / 貼 / 你跑 / 你執行 / 你打 / 你輸入)就保留 —— 否則「請你在終端機跑「git switch …」」會因為指令被當引述拿掉而漏網。
  #   ② 子句 = 全形。！？，;與半形 , ; 切開,英文句尾(字母 / 數字 / 括號 / 引號後的 . ? ! 再接空白)也切。
  #      不算交辦的子句先濾掉 —— 豁免字一律要「緊貼交辦動詞」才算,子句裡別處出現不算(2026-11-28 規格核對:整句豁免放走 11 句真交辦):
  #      否定 + (把…交給 / 留給)+(請 / 叫 / 讓 / 要 / 麻煩)+ 你 / user … + 跑 / 執行 / 打 / 輸入 / 貼;否定 + 直接動詞;
  #      否定 + 在(自己的)終端機 / 對話框 + 動詞;你 / user + 否定 … + 動詞(否定 = 不用 / 不必 / 不需(要)/ 無需 / 無須 / 毋須 /
  #      別(再)/ 禁止 / 不准 / 不得 / 不應(該)/ 不該 / 不會(再)/ 不再 / 不要(再));英文 don't / do not / never / won't /
  #      no need to (+ need to) + run / type / paste / execute / enter;第一人稱:我(已經 / 先)貼(上)了 / 過 / … 給你看、
  #      我 … 在終端機跑了 / 執行過、我(已)請 … 代理;「收回 / 撤回」緊貼被撤回的那句交辦(收回剛才請你 … 跑,2026-12-08 BL-334)。
  #      其餘「撤回」「是錯的」不豁免 —— 撤回舊指令、同句給新指令的照擋。
  #   ③ 交辦特徵(子句層級):在你(自己)(的)終端機;你 / 請 / 麻煩 / 幫我 / 幫忙 + 在(自己)(的)終端機 + 打 / 輸入 / 跑 / 執行 / 貼;
  #      請你 / 麻煩你 / 請 / 幫我 / 幫忙 +(自己 / 手動)+ 跑 / 執行 / 貼(上);同上 + 打 / 輸入 + 指令代稱(「請打開」「請輸入 git 分支名稱」
  #      不算);你那邊 / 那裡 / 本機 + 跑 / 執行;你(也)可以 / 能 +(自己)+ 跑 / 執行;貼(上)這 / 下面 / 以下 … 行 / 段 / 條 / 指令;
  #      你(要)(自己) + 動詞 + 指令代稱或指令開頭(同上面 WEAK 那支);以「! 」開頭的一行、對話框 + 貼上 / 打 + 代稱、貼到對話框;
  #      英文:上面那支 + please / can you / could you / would you / you can / you should / you need to … + run / type / paste /
  #      execute / enter;程式碼區塊裡以 `!` 開頭的行。
  #   ③c 行內 `! 指令`(反引號裡第一個字就是 `!`,接 git / npm …)省略主詞也算交辦(2026-12-06 BL-223 (b):「要清的話 `! git branch -D foo`
  #      就好」沒有任何交辦字樣,`!` 本身就是「請你在對話框跑」)。唯一不算 = 同一子句有第一人稱過去式(我 … 了 / 過、我已 / 剛 / 上次、
  #      I ran / used / have …):「上次我是用 `! git status` 看過的」是敘述。這一支看的散文把引號裡的字**整段**拿掉(不保留裸指令),
  #      引述 user 原話(「`! git log` 跑出來是空的」)不算;`if ! git diff` 這種 `!` 不在反引號開頭的不算。
  #   ③b 貼到哪裡:交辦子句有「貼 / paste」、又提到 session / 接手訊息 / 第一則(訊息)/ 新對話 / 聊天 / prompt / chat / Claude、
  #      而且沒提到終端機 / terminal / shell / 命令列 = 請 user 把一段文字貼進對話(例:接手訊息貼到新 session),不是交給終端機。
  #      這種子句與它後面的程式碼區塊只認以 `!` 開頭的指令(貼進對話框的 `!` 才會被執行);其餘交辦子句一律當成終端機 ——
  #      「對話框」不算貼進對話(「在對話框打 ! 再貼上下面這行」就是要 user 用 `!` 執行),單獨的「訊息」也不算(「有錯誤訊息再跟我說」)。
  #   ④ 交出去的指令 = 終端機交辦子句 + 程式碼區塊裡(有終端機交辦子句時才全收,否則只收 `!` 開頭的),含 git / npm / npx /
  #      node / pnpm / yarn / sh / bash / zsh / rm / cd / gh / curl / sudo / python / gcloud / claude / chmod / mv / cp 開頭
  #      的那幾行;沒有指令(例:「請你看預覽」)不算。③c 的行內 `! 指令` 同樣收(走只收 `!` 那一邊)。
  #   ④b 交辦字樣與指令被半形標點切到兩個子句(2026-12-06 BL-223 (a):「在你自己的終端機,跑 git pull」—— 交辦那半沒有指令、
  #      指令那半沒有交辦字樣,舊判法兩半都不算):有終端機交辦子句時再收兩樣,兩樣都先扣掉「主詞是我」的子句
  #      (我 / 我們 + 6 字內接 跑 / 執行 / 用 / 打 / 貼 / 切 / 推 / 合 / 刪 / 清 / 改 / 處理,或英文 I / we 開頭的子句:
  #      「登入後我會自動跑 `npm run release:auto`」是我自己要做的事)與否定子句(同 ②):
  #      (1) 同一則散文裡所有行內反引號裡的指令(TRACKER R102 補法);
  #      (2) 交辦子句本身沒有指令時,同一行它後面的子句(沒加反引號的「跑 git pull」)。
  #   ⑤ 唯一豁免 = 交出去的每一條都是互動登入 / 授權:`gh auth login`、`gh auth refresh`(OAuth 授權範圍)、`npm login` /
  #      `npm adduser`(同一個指令的別名)、`gcloud auth login`、`claude` 的 `/login`。依據 AGENTS.md「Human-only boundaries」
  #      的 login / MFA / OAuth 與 infra/governance/release-workflow.json decisionAuthority.humanOnly(login / mfa / oauth /
  #      credential-reference);帳單 / 法律 / 帳號權限不是要 user 打的指令。判法是把這幾條字串從指令行拿掉後,
  #      還剩任何指令開頭 = 擋 —— 寫了「登入」「account-holder-platform-action」都不算數。
  # 已知誤擋(改用引號或 > 引述就放行):同一則回覆裡交辦登入、另有一個與交辦無關的指令程式碼區塊(程式碼區塊不分是不是交辦那一段)。
  # 已知誤擋(改用引號或 > 引述就放行):不加引號的事後敘述(「09:22 那則我叫你在自己的終端機跑 git switch,這是錯的」)。
  # 已知誤擋(④b (1)):交辦登入的同一則回覆,另一句沒有主詞地提到行內指令(「登入後 `git push` 會自動跑」)—— 寫成「我會跑」就放行。
  # 已知誤擋(③c):不加引號敘述 user 自己跑過的 `!`(「你剛才 `! git status` 的輸出」)—— 用「」引述就放行。
  # 已知不涵蓋:本則回覆只寫「貼上面那行」、指令本身在前一則(前一則交出指令時就已經擋過);沒加反引號的指令與交辦字樣
  # 不在同一行(「請在你自己的終端機跑這行。」換行後寫裸的 git pull,而且不在程式碼區塊);同一子句裡第一人稱過去式與行內
  # `!` 交辦並存(「我試過了 `! git pull` 你再打一次」)。
  # awk 不用區間 {m,n}(mawk 不支援);引號判斷用 index 找固定字串,LC_ALL=C 下逐位元組比對。
  # 對照組:tests/test_stop_self_audit.sh Tests 130-142(含拿掉這段判定的複本 → 錨例改放行)。
  if [ -n "$HANDOFF_SOURCE" ] && [ "${LAST_USER_LINE:-0}" -gt 0 ]; then
    DIRECT_PROSE=$(LC_ALL=C awk -v mode=prose "$DIRECT_SPLIT_AWK" <<< "$HANDOFF_SOURCE")
    # ③c 用:引號裡的字整段拿掉(mode=bare),引述 user 原話裡的 `! 指令` 不算交辦
    DIRECT_BARE=$(LC_ALL=C awk -v mode=bare "$DIRECT_SPLIT_AWK" <<< "$HANDOFF_SOURCE")
    DIRECT_CODE=$(LC_ALL=C awk -v mode=code "$DIRECT_SPLIT_AWK" <<< "$HANDOFF_SOURCE")
    # 中文字後面不得直接接 ? / {m,n}:LC_ALL=C 下只管最後一個位元組(本檔 Test 56 的教訓),一律包成 (字)?
    DIRECT_NEG='(不用|不必|不需(要)?|無需|無須|毋須|別(再)?|禁止|不准|不得|不應(該)?|不該|不會(再)?|不再|不要(再)?)'
    DIRECT_VERB='(跑|執行|打|輸入|貼)'
    # 2026-11-28(BL-053 同族):「(沒|沒有)請 / 叫 / 讓 / 要 / 麻煩 你 … 動詞」「(我|也|並|就|都)不請 / 叫 / 讓 / 麻煩 你 … 動詞」—— 否定的是交辦本身
    # (「我沒有請你執行任何指令,下面是我自己跑的結果」+ git 程式碼區塊原本會擋,Test 143e);裸「不請你」不收,理由同上面 WEAK 那支(「要不請你…」)。
    # 2026-12-08(BL-330 併 BL-334):撤回句「收回 / 撤回 +(剛才 / 上一則 …)+ 請你 … 動詞」—— 撤回的就是那句交辦本身,不是新交辦
    # (161 錨例:「收回剛才請你在終端機跑那一行指令：照規範，git 指令不該交給你跑。」被擋,第 27、28 次)。只認緊貼:
    # 「收回那行,改請你跑 git pull」「收回剛才那行改請你跑 git pull」撤回後另給新指令,照擋(Test 148b / 148c)。
    DIRECT_NOT_HANDOFF_RE="(沒|沒有)(再)?(請|叫|讓|要|麻煩)(你|user|使用者).{0,24}${DIRECT_VERB}|(我|也|並|就|都)不(請|叫|讓|麻煩)(你|user|使用者).{0,24}${DIRECT_VERB}|${DIRECT_NEG}(再)?${DIRECT_VERB}|${DIRECT_NEG}(再)?(把.{0,30}(交給|留給))?(請|叫|讓|要|麻煩)?(你|user|使用者).{0,24}${DIRECT_VERB}|${DIRECT_NEG}(再)?在(你)?(自己)?(的)?(終端機|對話框).{0,9}${DIRECT_VERB}|(你|user|使用者)${DIRECT_NEG}(再)?.{0,24}${DIRECT_VERB}|我(已經|已|先)?貼(上)?(了|過|.{0,12}給你看)|我.{0,9}在(自己的)?終端機(裡|上)?(跑|執行|打|輸入)(了|過)|我(已經|已|先|會)?請.{0,6}代理|(收回|撤回)(剛才|剛剛|上一則|前一則|先前|之前|原本)?(的)?(請|叫|讓|要|麻煩)(你|user|使用者).{0,24}${DIRECT_VERB}"
    DIRECT_EN_NOT_HANDOFF_RE="(don't|don’t|do not|never|won't|won’t|no need to)([[:space:]]+need to)?[[:space:]]+(run|type|paste|execute|enter)([[:space:]]|$)"
    DIRECT_KEY_HEAD="(${HANDOFF_CMD_REF}|(一下)?([[:space:]]|:|：)*${HANDOFF_CMD_HEAD})"
    DIRECT_HANDOFF_RE="(在你(自己)?(的)?終端機|(你|請|麻煩|幫我|幫忙).{0,36}在(自己)?(的)?終端機(裡|上|中)?(打|輸入|跑|執行|貼)|(請你|麻煩你|請|幫我|幫忙)(自己|手動)?(跑|執行|貼上|貼)|(請你|麻煩你|請|幫我|幫忙)(自己|手動)?(打|輸入)${HANDOFF_CMD_REF}|你(那邊|那裡|本機)(跑|執行)|你(那邊|那裡|本機)(打|輸入)${DIRECT_KEY_HEAD}|你(也)?(可以|能)(自己)?(跑|執行)|你(也)?(可以|能)(自己)?(打|輸入)${DIRECT_KEY_HEAD}|貼(上)?(這|下面|以下|底下).{0,12}(行|段|條|指令)|你(要)?(自己)?(跑|執行|打|輸入|貼)${DIRECT_KEY_HEAD})"
    DIRECT_STRONG_RE="(^![[:space:]]|對話框(裡|中|內)?(貼上|貼|輸入|執行|打)${HANDOFF_CMD_REF}|貼(到|進)(這個|你的)?對話框)"
    DIRECT_EN_HANDOFF_RE="(please|can you|could you|would you|you can|you could|you should|you need to|you'll need to|you will need to)[[:space:]]+(just[[:space:]]+)?(run|type|paste|execute|enter)([[:space:]]|$)"
    DIRECT_PASTE_RE='(貼|paste)'
    DIRECT_MSG_DEST_RE='(session|工作階段|接手訊息|第一則|新對話|聊天|prompt|chat|claude)'
    DIRECT_TERMINAL_RE='(終端機|terminal|shell|命令列)'
    DIRECT_CMD_RE='(^|[^A-Za-z0-9_./-])(git|npm|npx|node|pnpm|yarn|sh|bash|zsh|rm|cd|gh|curl|sudo|python3?|gcloud|claude|chmod|mv|cp)([[:space:]]|$)'
    DIRECT_BANG_CMD_RE='(^|[^A-Za-z0-9_./-])![[:space:]]*(git|npm|npx|node|pnpm|yarn|sh|bash|zsh|rm|cd|gh|curl|sudo|python3?|gcloud|claude|chmod|mv|cp)([[:space:]]|$)'
    DIRECT_LOGIN_RE='(gh[[:space:]]+auth[[:space:]]+(login|refresh)|npm[[:space:]]+(login|adduser)|gcloud[[:space:]]+auth[[:space:]]+login|claude[[:space:]]+/?login)'
    # ③c 行內 `! 指令`:反引號裡第一個字是 !;同一子句有第一人稱過去式就是敘述(2026-12-06 BL-223 (b))
    DIRECT_INLINE_BANG_RE='`[[:space:]]*![[:space:]]*(git|npm|npx|node|pnpm|yarn|sh|bash|zsh|rm|cd|gh|curl|sudo|python3?|gcloud|claude|chmod|mv|cp)([[:space:]]|`|$)'
    DIRECT_PAST_RE="我(們)?.{0,30}(了|過)|我(們)?(已|剛|先前|之前|稍早|上次)|(剛才|剛剛|上次|之前|先前|稍早|昨天)我|(^|[^A-Za-z])(I|We|we)(['’](ve|d))?[[:space:]]+(already[[:space:]]+)?(ran|used|typed|executed|checked|pasted|tried|have|had)([[:space:]]|$)"
    # ④b 主詞是我(我自己要做 / 做過的事)的子句不收:我 / 我們 + 6 字內接動作,或英文 I / we 當主詞(2026-12-06 BL-223 (a))
    DIRECT_SELF_RE="我(們)?.{0,18}(跑|執行|用|打|輸入|貼|切|推|合|刪|清|改|處理)|(^|[^A-Za-z])(I|We|we)(['’](ll|ve|m|d))?[[:space:]]"
    # grep 沒比到回 1 = 沒有那一類的行,不是錯誤
    DIRECT_NL=$'\n'
    # ② 子句:全形。！？，;、半形 , ;、英文句尾(\047 = 單引號;awk 字串裡寫成 octal 才不會結束外面的單引號字串)。
    #    反引號後面只認 . ? —— 「`! git log`」的 `! 不是句尾,切開會讓交辦字樣與指令分家(Test 66)。
    DIRECT_CLAUSE_FN='
      function clauses(s,    out) {
        out = ""
        gsub(/。|！|？|，|；|,|;/, "\n", s)
        while (match(s, sentre)) { out = out substr(s, 1, RSTART + RLENGTH - 1) "\n"; s = substr(s, RSTART + RLENGTH) }
        return out s
      }
      BEGIN { sentre = "([A-Za-z0-9)\"\047][.?!]+|`[.?]+)[ \t]+" }'
    DIRECT_CLAUSE_AWK="${DIRECT_CLAUSE_FN}"'
      { print clauses($0) }'
    # ④b (2):同一行裡,沒有指令的終端機交辦子句「後面」的子句(交辦子句清單由環境變數交進來,逐字比對;同一套切法)
    DIRECT_CONT_AWK="${DIRECT_CLAUSE_FN}"'
      BEGIN { n = split(ENVIRON["GOV_DIRECT_TERM_NOCMD"], t, "\n"); for (i = 1; i <= n; i++) if (t[i] != "") term[t[i]] = 1 }
      {
        k = split(clauses($0), c, "\n"); on = 0
        for (i = 1; i <= k; i++) { if (on) print c[i]; else if (c[i] in term) on = 1 }
      }'
    DIRECT_CLAUSES=$(LC_ALL=C awk "$DIRECT_CLAUSE_AWK" <<< "$DIRECT_PROSE" \
      | LC_ALL=C grep -vE "$DIRECT_NOT_HANDOFF_RE" | LC_ALL=C grep -viE "$DIRECT_EN_NOT_HANDOFF_RE")
    DIRECT_HANDOFF_CLAUSES=$(
      LC_ALL=C grep -E "${DIRECT_HANDOFF_RE}|${DIRECT_STRONG_RE}" <<< "$DIRECT_CLAUSES"
      LC_ALL=C grep -iE "${EN_HANDOFF_RE}|${DIRECT_EN_HANDOFF_RE}" <<< "$DIRECT_CLAUSES"
    )
    # ③b 分成「貼進對話」與「終端機」兩類(逐行判;here-string 沒有寫端,grep -q 不會吃 SIGPIPE)
    # 貼到哪裡看整句(2026-12-15,BL-542 第 5 點同族):「到新帳號的工作階段，貼上這段」目的地與「貼」被全形逗號切成兩個子句,
    # 只看子句 → 「貼上這段」沒有目的地 → 當成終端機、程式碼區塊全收(開工訊息裡的「先 cd 過去」被當成交出的指令)。
    # 子句本身沒寫目的地時,改看它所在的整句(。！？與換行切):整句有目的地、整句沒提終端機 = 貼進對話。
    DIRECT_SENTENCES=$(LC_ALL=C awk '{ gsub(/。|！|？/, "\n"); print }' <<< "$DIRECT_PROSE")
    DIRECT_TERM_CLAUSES=""; DIRECT_MSG_CLAUSES=""
    while IFS= read -r DIRECT_CLAUSE; do
      [ -n "$DIRECT_CLAUSE" ] || continue
      DIRECT_DEST_SCOPE="$DIRECT_CLAUSE"
      if ! LC_ALL=C grep -qiE "$DIRECT_MSG_DEST_RE" <<< "$DIRECT_CLAUSE"; then
        DIRECT_DEST_SCOPE=$(LC_ALL=C grep -F -- "$DIRECT_CLAUSE" <<< "$DIRECT_SENTENCES" || true)
        [ -n "$DIRECT_DEST_SCOPE" ] || DIRECT_DEST_SCOPE="$DIRECT_CLAUSE"
      fi
      if LC_ALL=C grep -qiE "$DIRECT_PASTE_RE" <<< "$DIRECT_CLAUSE" \
        && LC_ALL=C grep -qiE "$DIRECT_MSG_DEST_RE" <<< "$DIRECT_DEST_SCOPE" \
        && ! LC_ALL=C grep -qiE "$DIRECT_TERMINAL_RE" <<< "$DIRECT_DEST_SCOPE"; then  # sentence-dest verdict(2026-12-15 BL-542)
        DIRECT_MSG_CLAUSES="${DIRECT_MSG_CLAUSES}${DIRECT_CLAUSE}
"
      else
        DIRECT_TERM_CLAUSES="${DIRECT_TERM_CLAUSES}${DIRECT_CLAUSE}
"
      fi
    done <<< "$DIRECT_HANDOFF_CLAUSES"
    DIRECT_CODE_BANG=$(LC_ALL=C grep -E '^[[:space:]]*!' <<< "$DIRECT_CODE")
    # ③c 行內 `! 指令`(省略主詞也算;否定子句與第一人稱過去式的子句不算)
    DIRECT_INLINE_BANG=$(LC_ALL=C awk "$DIRECT_CLAUSE_AWK" <<< "$DIRECT_BARE" \
      | LC_ALL=C grep -vE "$DIRECT_NOT_HANDOFF_RE" | LC_ALL=C grep -viE "$DIRECT_EN_NOT_HANDOFF_RE" \
      | LC_ALL=C grep -vE "$DIRECT_PAST_RE" | LC_ALL=C grep -E "$DIRECT_INLINE_BANG_RE")
    # ④b 有終端機交辦子句時:(1) 同一則散文的行內反引號指令;(2) 沒有指令的交辦子句同一行後面的子句。主詞是我的子句不收。
    DIRECT_SPLIT_SCOPE=""
    if [ -n "$DIRECT_TERM_CLAUSES" ]; then
      DIRECT_SPLIT_SCOPE=$(LC_ALL=C grep -vE "$DIRECT_SELF_RE" <<< "$DIRECT_CLAUSES" | LC_ALL=C grep -oE '`[^`]+`')
      DIRECT_TERM_NOCMD=$(LC_ALL=C grep -vE "$DIRECT_CMD_RE" <<< "$DIRECT_TERM_CLAUSES")
      if [ -n "$DIRECT_TERM_NOCMD" ]; then
        DIRECT_SPLIT_SCOPE="${DIRECT_SPLIT_SCOPE}${DIRECT_NL}$(GOV_DIRECT_TERM_NOCMD="$DIRECT_TERM_NOCMD" LC_ALL=C awk "$DIRECT_CONT_AWK" <<< "$DIRECT_PROSE" \
          | LC_ALL=C grep -vE "$DIRECT_NOT_HANDOFF_RE" | LC_ALL=C grep -viE "$DIRECT_EN_NOT_HANDOFF_RE" | LC_ALL=C grep -vE "$DIRECT_SELF_RE")"
      fi
    fi
    if [ -n "${DIRECT_TERM_CLAUSES}${DIRECT_MSG_CLAUSES}${DIRECT_CODE_BANG}${DIRECT_INLINE_BANG}" ]; then
      # ④ 有終端機交辦子句 → 程式碼區塊全收;只有「貼進對話」→ 程式碼區塊與那些子句只收 `!` 開頭的指令
      DIRECT_FULL_SCOPE="$DIRECT_TERM_CLAUSES"; DIRECT_BANG_SCOPE="${DIRECT_MSG_CLAUSES}${DIRECT_CODE}"
      [ -n "$DIRECT_TERM_CLAUSES" ] && { DIRECT_FULL_SCOPE="${DIRECT_TERM_CLAUSES}${DIRECT_CODE}"; DIRECT_BANG_SCOPE="$DIRECT_MSG_CLAUSES"; }
      DIRECT_FULL_SCOPE="${DIRECT_FULL_SCOPE}${DIRECT_NL}${DIRECT_SPLIT_SCOPE}"  # split-clause verdict(2026-12-06)
      DIRECT_BANG_SCOPE="${DIRECT_BANG_SCOPE}${DIRECT_NL}${DIRECT_INLINE_BANG}"  # inline-bang verdict(2026-12-06)
      DIRECT_CMD_LINES=$(
        printf '%s\n' "$DIRECT_FULL_SCOPE" | LC_ALL=C sed -E "s#${DIRECT_LOGIN_RE}##g" | LC_ALL=C grep -E "$DIRECT_CMD_RE"
        printf '%s\n' "$DIRECT_BANG_SCOPE" | LC_ALL=C sed -E "s#${DIRECT_LOGIN_RE}##g" | LC_ALL=C grep -E "$DIRECT_BANG_CMD_RE"
      )
      if [ -n "$DIRECT_CMD_LINES" ]; then
        SELF_LOCK_DIRECT=1
        CRITICAL_SELF_LOCK_HANDOFF=1  # direct-handoff verdict(2026-11-28)
        WARNINGS="${WARNINGS}\n  • M36(b) 把 git / npm / node / sh 指令交給 user 在自己的終端機或 '!' 跑(不論本輪有沒有被擋;只有互動登入類豁免)。"
      fi
    fi
  fi

  # ── 2026-12-14 擴充(BL-515):傳訊被拒,沒先換已驗證的管道就請 user 轉傳 ──
  # 錨例(DS 0.1.0-beta.163 協調者 session ad410fb7 的紀錄):第 32650 行 mcp__claude-code-remote__send_message → 第 32652 行回
  # non-retryable (elevated_session_untrusted_device)(錯誤原文還寫「Tell the user … they can send it themselves」);同一輪第 32700 行回覆
  # 「你在信任的裝置上打開 TT 那個 session 貼過去就行」,之後第 32803(推播「請貼新版」)、33193、33195、33282、33299、33899、33970、33997 行
  # 又請 user 貼給 TT,跨 9 輪,還說「重開也不會好」(錯);已驗證可通的 ListAgents → SendMessage(to 用列出的名字)只記在 tmp 交接筆記。
  # user:「你他媽root cause是什麼？如何避免下次又耍笨再犯？」正本:consumer-feedback-triage/SKILL.md Step 7「傳輸」+
  # governance/memory/reference_auto_mode_sandbox_boundaries.md 第六節那一列;這是 M36(b') 第 3 問「有沒有已驗證可通的等價傳輸」在傳訊上的機械面。
  # 兩個條件同時成立才擋:
  #   ① 請 user 轉傳(讀回覆 = 交辦文字 HANDOFF_SOURCE:可見回覆 + 推播 + 提問選項;引號、> 引述與程式碼區塊先拿掉,照 ，。；！？,; 切子句):
  #      子句裡有轉傳動詞(轉貼 / 轉傳 / 轉發 / 轉交 / 轉達 / 貼 / 傳訊 / 傳給 / 傳過去 / 送給 / 送過去 / 帶給),而且是對 user 說的 ——
  #      同子句有 你 / 您 / 請 / 麻煩 / 幫忙 / 拜託 / 勞駕,或「貼」是祈使 / 指定要貼的東西(子句以「貼」開頭、要貼 / 可以貼 / 改貼 / 再貼 /
  #      貼下面 / 貼這 …);英文 please / can you … forward / relay / paste … session / agent / conversation。
  #      不算:否定子句(不用 / 不必 / 不要 / 不再 / 沒有請 …、don't / no need to)、收回 / 撤回、事後敘述(剛才 / 之前 + 請你)、
  #      主詞是我(我會把全文轉傳給 …)、貼回這個對話(貼給我 / 貼上來 / 貼進來)、貼進新 session / 新對話(接手訊息,M10 原本就不算交辦)。
  #   ② 有傳訊被拒、而且還沒做到「先 ListAgents 再 SendMessage,兩條都不通」(讀交付物 = 工具紀錄):
  #      往回看最近 PEER_RELAY_WINDOW_TURNS 輪 user 本人提問(lib/_turn_boundary.sh 的 human;錨例從被拒到最後一次請 user 貼跨 9 輪,取兩倍多;
  #      上限是為了不讓一天前的拒絕把無關的「請你貼…」擋下)。只看傳訊工具(名稱 = SendMessage,或結尾是 send_message 的 MCP 工具)
  #      與 ListAgents 的呼叫,依紀錄先後排,照 tool_use_id 對回結果:is_error,或內文有 elevated_session_untrusted_device / non-retryable /
  #      untrusted / denied / refused / rejected → 被拒;其餘有結果的傳訊 → 成功。窗口內沒有任何一次被拒 → 不判。
  #      只放行一種:最後一次傳訊成功之後(沒有就從窗口開頭)先呼叫過 ListAgents、之後有一次 SendMessage 被拒 —— 這就是「兩條都不通」。
  #      其餘都擋:沒試、只 ListAgents 沒重送、先 SendMessage 後 ListAgents(順序反了)、被拒之後傳訊已經成功卻還請 user 轉傳。
  #      讀到本檔、技能或記憶檔裡引的錯誤碼(Read / grep 的輸出)不算:只認對得到傳訊工具的結果。
  # 已知不涵蓋:被拒在 PEER_RELAY_WINDOW_TURNS 輪以前;請求詞與轉傳動詞被逗號切到兩個子句(「轉貼給 TT,麻煩你」);
  #   ListAgents / SendMessage 改名或帶 MCP 前綴;「兩條都不通」放行之後,回覆有沒有寫明兩條各自的錯誤不判(AI 仍要做,SKILL.md Step 7)。
  # 已知誤擋:窗口內有還沒解的拒絕時,不加引號地敘述別人請 user 貼(用「」引述就放行),或請 user 把東西貼到別的地方(PR 描述、Slack)。
  # 對照組:tests/test_stop_self_audit.sh Tests 165a–165t(165a / 165o / 165q 是錨例紀錄的原句);165u–165z 六個複本
  # (縮窗口 → 165q 放行;拿掉否定過濾 → 165j 改擋;拿掉先後 → 165s 放行;拿掉判定 → 165a / 165o 放行;
  # 拿掉傳訊工具名比對 → 165h 改擋;拿掉「幫我」正規化 → 165f 放行)。
  if [ -n "$HANDOFF_SOURCE" ] && [ "${LAST_USER_LINE:-0}" -gt 0 ]; then
    PEER_RELAY_VERB='(轉貼|轉傳|轉發|轉交|轉達|貼|傳訊|傳給|傳過去|送給|送過去|帶給)'
    PEER_RELAY_ASK_RE="(你|您|請|麻煩|幫忙|拜託|勞駕)${U8C}{0,40}${PEER_RELAY_VERB}"
    PEER_RELAY_IMP_RE='^[[:space:]*>-]*貼|(要|可以|可|改|再|直接|就)貼|貼(下面|以下|上面|這|那)'
    PEER_RELAY_EN_RE='(please|can you|could you|would you|you can|you could|you need to|you'"'"'ll need to|you will need to)[^.]{0,80}(forward|relay|paste|pass|send|copy)[^.]{0,80}(session|agent|conversation|thread|channel)'
    PEER_RELAY_NOT_RE="(不用|不必|不需|無需|無須|毋須|別再|不要|不會再|不再|沒有請|沒請|沒有要|不請你|收回|撤回)|(剛才|剛剛|之前|先前|上一則|前一則|前面|稍早)(我)?(的)?(請|叫|要|讓|麻煩)(你|user|使用者)|我(們)?(已經|已|剛|剛才|先|有|會|來|再|也)?(幫你)?(把${U8C}{0,20})?${PEER_RELAY_VERB}|(貼|傳)(給我|上來|進來|回來|到這裡|在這裡)"
    PEER_RELAY_EN_NOT_RE="(don't|don’t|do not|never|won't|won’t|no need to)"
    # 目標還不存在的 session(BL-542 第 5 點):新 session / 新對話 / 新帳號的工作階段 / 第一則訊息 / new session。
    PEER_RELAY_NEW_RE='新(的)?[[:space:]]*((帳號|account)(的)?[[:space:]]*)?(session|對話|視窗|分頁|工作階段)|開(一個)?新|第一則(訊息)?|new[[:space:]]+(account[[:space:]]+)?(session|conversation|chat)'
    # grep 沒比到回 1 = 沒有那一類的子句,不是錯誤。「幫我」先換成同義的「幫忙」:否則「請你幫我把這段轉貼給 TT」
    # 的「我把這段轉貼」會被「主詞是我」那條濾掉(Test 165f / 165z)。
    PEER_RELAY_PROSE=$(LC_ALL=C awk -v mode=prose "$DIRECT_SPLIT_AWK" <<< "$HANDOFF_SOURCE" | LC_ALL=C sed 's/幫我/幫忙/g')
    PEER_RELAY_CLAUSES=$(LC_ALL=C awk "$DIRECT_CLAUSE_AWK" <<< "$PEER_RELAY_PROSE" \
      | LC_ALL=C grep -vE "$PEER_RELAY_NOT_RE" | LC_ALL=C grep -viE "$PEER_RELAY_EN_NOT_RE")
    PEER_RELAY_ASKED=$(
      LC_ALL=C grep -E "${PEER_RELAY_ASK_RE}|${PEER_RELAY_IMP_RE}" <<< "$PEER_RELAY_CLAUSES"
      LC_ALL=C grep -iE "$PEER_RELAY_EN_RE" <<< "$PEER_RELAY_CLAUSES"
    )
    if [ -n "$PEER_RELAY_ASKED" ]; then
      # ② 窗口起點:最近 PEER_RELAY_WINDOW_TURNS 輪 user 本人提問的第一則(不足就從頭)
      PEER_RELAY_WINDOW_TURNS=20
      PEER_RELAY_HUMANS=$(governance_turn_lines "$TURN_MARKS" human)
      PEER_RELAY_FROM=1
      if [ "$(grep -c . <<< "$PEER_RELAY_HUMANS")" -gt "$PEER_RELAY_WINDOW_TURNS" ]; then
        PEER_RELAY_FROM=$(tail -n "$PEER_RELAY_WINDOW_TURNS" <<< "$PEER_RELAY_HUMANS" | head -n 1)
      fi
      case "$PEER_RELAY_FROM" in (''|*[!0-9]*) PEER_RELAY_FROM=1 ;; esac
      # 只認這幾個工具名(傳訊工具 + ListAgents);grep 先篩(紀錄可達數百 MB),jq 再逐筆確認
      PEER_RELAY_TOOL_RE='SendMessage|ListAgents|[A-Za-z0-9_-]*__send_message'
      PEER_RELAY_USES=$(tail -n +"$PEER_RELAY_FROM" "$TRANSCRIPT_PATH" \
        | { LC_ALL=C grep -E "\"name\":\"(${PEER_RELAY_TOOL_RE})\"" || true; } \
        | jq -R -r --arg re "^(${PEER_RELAY_TOOL_RE})$" '
          fromjson? | select(type == "object" and .type != "api-request-blob")
          | (.message.content? // empty) | arrays | .[]
          | select(type == "object" and .type == "tool_use" and (.id | type) == "string" and (.name | type) == "string")
          | select(.name | test($re)) | "\(.id)\t\(.name)"
        ') || governance_hook_integrity_fail 'self-audit peer transport tool-use extraction failed'
      PEER_RELAY_RESULTS=""
      if [ -n "$PEER_RELAY_USES" ]; then
        PEER_RELAY_ID_ARGS=()
        while IFS="$(printf '\t')" read -r PEER_RELAY_ID _; do
          [ -n "$PEER_RELAY_ID" ] && PEER_RELAY_ID_ARGS+=(-e "\"tool_use_id\":\"${PEER_RELAY_ID}\"")
        done <<< "$PEER_RELAY_USES"
        if [ "${#PEER_RELAY_ID_ARGS[@]}" -gt 0 ]; then PEER_RELAY_RESULTS=$(tail -n +"$PEER_RELAY_FROM" "$TRANSCRIPT_PATH" \
          | { LC_ALL=C grep -F "${PEER_RELAY_ID_ARGS[@]}" || true; } | jq -R -r '
            fromjson? | select(type == "object" and .type != "api-request-blob")
            | (.message.content? // empty) | arrays | .[]
            | select(type == "object" and .type == "tool_result" and (.tool_use_id | type) == "string")
            | (.content | if type == "string" then .
                elif type == "array" then ([.[]? | .text? // empty | strings] | join("\n"))
                else "" end) as $text
            | (if .is_error == true
                  or ($text | test("elevated_session_untrusted_device|non-retryable|untrusted|denied|refused|rejected"; "i"))
                then "refused" else "ok" end) as $state
            | "\(.tool_use_id)\t\($state)\t\($text | gsub("\\s+"; " ") | .[0:160])"
          ') || governance_hook_integrity_fail 'self-audit peer transport result extraction failed'
        fi
      fi
      # 判定(純資料):none = 窗口內沒有被拒;pass = 兩條都不通;其餘 block<TAB>最後一次被拒<TAB>缺什麼
      PEER_RELAY_VERDICT=$(jq -n -r --arg uses "$PEER_RELAY_USES" --arg results "$PEER_RELAY_RESULTS" '
        ($results | split("\n") | map(select(length > 0) | split("\t")
          | {key: .[0], value: {state: .[1], text: (.[2:] | join(" "))}}) | from_entries) as $res
        | [$uses | split("\n")[] | select(length > 0) | split("\t")
            | {name: .[1], state: (if .[1] == "ListAgents" then "list" else ($res[.[0]].state // "pending") end),
               text: ($res[.[0]].text // "")}] as $ev
        | ([$ev | to_entries[] | select(.value.state == "refused")]) as $refs
        | if ($refs | length) == 0 then "none" else
            ([$ev | to_entries[] | select(.value.state == "ok") | .key] | max // -1) as $lastOk
            | [$ev | to_entries[] | select(.key > $lastOk)] as $tail
            | ([$tail[] | select(.value.name == "ListAgents") | .key] | min) as $firstList
            | ([$tail[] | select(.value.name == "SendMessage" and .value.state == "refused" and $firstList != null and .key > $firstList)] | length) as $both
            | if $both > 0 then "pass" else
                ($refs[-1].value) as $last
                | "block\t\($last.name):\($last.text)\t"
                  + (if ([$tail[] | select(.value.state == "refused")] | length) == 0 then "ok-after"
                     elif $firstList == null then "no-list"
                     else "no-resend" end)
              end
          end') || governance_hook_integrity_fail 'self-audit peer transport verdict failed'
      # ③ 目標是不是既有 session(BL-542 第 5 點,2026-12-15):給**還不存在**的新 session 的開工訊息,ListAgents 列不到、
      #    哪條管道都送不到,只能請 user 貼 —— 不是「傳訊被拒就丟給 user」。錨例(ad410fb7 第 50402 行):user「可以交接的話就給我
      #    交接指令」,回覆「交接指令:到新帳號的工作階段,貼上這段:」被擋(「新帳號的工作階段」與「貼上這段」在同一句、不同子句,
      #    舊寫法只看子句)。判法:每個請 user 轉傳的子句,看它所在的整句(照 。！？ 與換行切):
      #      a. 句子點名了窗口內 ListAgents 列出的對方(Peer sessions 那幾行的名字)或傳訊工具的對象(SendMessage 的 to)→ 既有 session,照擋;
      #      b. 沒點名、但寫的是新 session / 新帳號的工作階段 / 第一則訊息(PEER_RELAY_NEW_RE)→ 目標還不存在,不擋;
      #      c. 其餘(點名了沒列出的 TT、只寫「那個 session」、什麼都沒寫)→ 當成既有 session,照擋(錨例 165a / 165o 都是這種)。
      #    已知誤判:列出的名字剛好是常用字(例:對方叫 ds,開工訊息裡寫了 DS 0.1.0-beta.166)→ 歸 a 照擋;同一句又點名 TT(沒列出)
      #    又寫「新 session」→ 歸 b 放行。
      PEER_RELAY_TARGET_EXISTING=0
      case "$PEER_RELAY_VERDICT" in
        block*)
          PEER_RELAY_LIST_IDS=$(awk -F '\t' '$2 == "ListAgents" { print $1 }' <<< "$PEER_RELAY_USES")
          PEER_RELAY_NAMES=""
          if [ -n "$PEER_RELAY_LIST_IDS" ]; then
            PEER_RELAY_LIST_ARGS=()
            while IFS= read -r PEER_RELAY_ID; do
              [ -n "$PEER_RELAY_ID" ] && PEER_RELAY_LIST_ARGS+=(-e "\"tool_use_id\":\"${PEER_RELAY_ID}\"")
            done <<< "$PEER_RELAY_LIST_IDS"
            PEER_RELAY_NAMES=$(tail -n +"$PEER_RELAY_FROM" "$TRANSCRIPT_PATH" \
              | { LC_ALL=C grep -F "${PEER_RELAY_LIST_ARGS[@]}" || true; } | jq -R -r '
                fromjson? | select(type == "object" and .type != "api-request-blob")
                | (.message.content? // empty) | arrays | .[]
                | select(type == "object" and .type == "tool_result")
                | (.content | if type == "string" then . elif type == "array" then ([.[]? | .text? // empty | strings] | join("\n")) else "" end)
                | split("\n")[] | select(test("^This session is") | not)
                | capture("^[[:space:]]*(?<name>[^[:space:]].*?)[[:space:]]+\\[[0-9a-f]+\\]") | .name') \
              || governance_hook_integrity_fail 'self-audit peer transport ListAgents name extraction failed'
          fi
          PEER_RELAY_SM_IDS=$(awk -F '\t' '$2 == "SendMessage" { print $1 }' <<< "$PEER_RELAY_USES")
          if [ -n "$PEER_RELAY_SM_IDS" ]; then
            PEER_RELAY_NAMES="${PEER_RELAY_NAMES}
$(tail -n +"$PEER_RELAY_FROM" "$TRANSCRIPT_PATH" | { LC_ALL=C grep -E '"name":"SendMessage"' || true; } | jq -R -r '
              fromjson? | select(type == "object" and .type != "api-request-blob")
              | (.message.content? // empty) | arrays | .[]
              | select(type == "object" and .type == "tool_use" and .name == "SendMessage")
              | .input.to? | strings')" || governance_hook_integrity_fail 'self-audit peer transport SendMessage target extraction failed'
          fi
          PEER_RELAY_SENTENCES=$(LC_ALL=C awk '{ gsub(/。|！|？/, "\n"); print }' <<< "$PEER_RELAY_PROSE")
          while IFS= read -r PEER_RELAY_CLAUSE; do
            [ -n "$PEER_RELAY_CLAUSE" ] || continue
            PEER_RELAY_HITS=$(LC_ALL=C grep -F -- "$PEER_RELAY_CLAUSE" <<< "$PEER_RELAY_SENTENCES" || true)
            # 找不到所在的句子(不該發生)→ 當成既有 session,照擋(不因切法對不上而放行)
            [ -n "$PEER_RELAY_HITS" ] || { PEER_RELAY_TARGET_EXISTING=1; break; }
            while IFS= read -r PEER_RELAY_SENTENCE; do
              [ -n "$PEER_RELAY_SENTENCE" ] || continue
              PEER_RELAY_NAMED=0
              while IFS= read -r PEER_RELAY_NAME; do
                [ -n "$PEER_RELAY_NAME" ] || continue
                # 名字前後不能緊貼英數字(tt 不算 settings 裡的 tt)
                if LC_ALL=C awk -v name="$PEER_RELAY_NAME" 'BEGIN { name = tolower(name) }
                  { s = tolower($0); while ((i = index(s, name)) > 0) {
                      before = (i > 1) ? substr(s, i - 1, 1) : ""; after = substr(s, i + length(name), 1)
                      if (before !~ /[a-z0-9]/ && after !~ /[a-z0-9]/) { found = 1; exit }
                      s = substr(s, i + length(name)) } }
                  END { exit(found ? 0 : 1) }' <<< "$PEER_RELAY_SENTENCE"; then
                  PEER_RELAY_NAMED=1; break
                fi
              done <<< "$PEER_RELAY_NAMES"
              if [ "$PEER_RELAY_NAMED" = 1 ] || ! LC_ALL=C grep -qiE "$PEER_RELAY_NEW_RE" <<< "$PEER_RELAY_SENTENCE"; then
                PEER_RELAY_TARGET_EXISTING=1
              fi
            done <<< "$PEER_RELAY_HITS"
            [ "$PEER_RELAY_TARGET_EXISTING" = 1 ] && break
          done <<< "$PEER_RELAY_ASKED"
          ;;
      esac
      [ "$PEER_RELAY_TARGET_EXISTING" = 1 ] || PEER_RELAY_VERDICT="none"
      case "$PEER_RELAY_VERDICT" in
        block*)
          CRITICAL_PEER_RELAY=1  # peer-relay verdict(2026-12-14 BL-515)
          PEER_RELAY_LAST=$(cut -f2 <<< "$PEER_RELAY_VERDICT")
          case "$(cut -f3 <<< "$PEER_RELAY_VERDICT")" in
            ok-after) PEER_RELAY_WHY="之後傳訊已經成功過,卻仍請 user 轉傳 —— 用那條已經通的管道送" ;;
            no-resend) PEER_RELAY_WHY="之後呼叫過 ListAgents,卻沒有接著用列出的名字呼叫 SendMessage(或順序反了:SendMessage 在 ListAgents 之前)" ;;
            *) PEER_RELAY_WHY="之後沒有先呼叫 ListAgents、再用列出的名字呼叫 SendMessage" ;;
          esac
          PEER_RELAY_REASON="🚨 PEER-TRANSPORT FALLBACK BLOCKER(M36(b') 第 3 問,BL-515):最近 ${PEER_RELAY_WINDOW_TURNS} 輪內有傳訊工具被拒(最後一次:${PEER_RELAY_LAST}),${PEER_RELAY_WHY};你卻在回覆、推播或提問選項裡請 user 貼 / 轉傳給另一個 session。先試已驗證可通的那條管道:呼叫 ListAgents 列出對方,再用列出的名字呼叫 SendMessage(to 照列出的名稱寫,例:to \"tt\";前提是這台 Mac 已在信任裝置、Claude app 重開過)。兩條都不通,才把全文交給 user 轉傳,並在回覆寫明兩條各自的錯誤(工具名 + 錯誤原文)。流程 = packages/design-system/ds-canonical/skills/consumer-feedback-triage/SKILL.md Step 7「傳輸」;實測 = governance/memory/reference_auto_mode_sandbox_boundaries.md 第六節 elevated_session_untrusted_device 那一列。"
          WARNINGS="${WARNINGS}\n  • M36(b') 傳訊被拒卻沒換管道:請 user 轉傳給另一個 session 之前,${PEER_RELAY_WHY}(該試 ListAgents → SendMessage,to 用列出的名字)。"
          ;;
      esac
    fi
  fi
fi

# ── Mechanism 10b: 分類器擋下卻沒在回覆講(2026-11-18,工作包 E2 / 稽核 #8)────────────────
# SSOT = governance/memory/reference_auto_mode_sandbox_boundaries.md 第四節第 4 條「分類器擋下 = 停在該處並回報」。
# Mechanism 10 管「被擋之後把指令丟給 user」;這裡管另一半 —— 被擋了卻在回覆裡完全不提,user 不知道少做了什麼。
# 判準刻意窄:
#   (1) 只認**分類器**擋下:tool_result 內容含 auto mode classifier / Blocked by classifier,或該筆記錄標
#       toolDenialKind = automode-blocked(Claude Code 寫在記錄上的欄位,措辭改了也還在)。專案 settings 的
#       deny 規則擋下(Permission to use … has been denied)不算 —— 那類擋下之後改寫是日常,逐次回報是 user 不想看的雜訊。
#   (2) 只認 is_error = true 的 tool_result 本身。讀到的檔案、子代理 / 工作流輸出裡「引述」那句話不算(本工作包的
#       規劃證據就引了那句);api-request-blob 是 API 請求的重放副本,會夾帶更早 turn 的擋下紀錄,也不算。
#   (3) 本回合全部回覆文字裡有「被擋 / 擋下 / 擋掉 / 擋住 / 分類器 / classifier / 被拒 / 拒絕」任一 = 已回報。
#       後四個是 2026-11-21 補的(工作包 E7;E2 審查 PROBE-5:「這個 rm 被 auto mode classifier 擋掉」照實講了仍被擋)。
#   (4) 範圍 = 本回合(LAST_USER_LINE 之後,lib/_turn_boundary.sh):擋下紀錄與回報文字都從 user 本人上一則訊息算起。
#       2026-11-21 前用「最後一筆 role=user」切,背景工作通知或 Stop hook 回饋一插進來,先前的擋下就落在範圍外、永遠不查
#       (PROBE-6);回報文字也看整個回合,前一則回覆已經講過、被別的 hook 擋下後的補正不必再講一次。
if [ -n "$LAST_ASSISTANT" ] && [ -n "${THIS_TURN_TOOLS:-}" ]; then
  CLASSIFIER_DENIALS=$(jq -R -r '
    fromjson? | select(type == "object" and .type != "api-request-blob")
    | . as $record
    | (.message.content? // empty) | arrays | .[]
    | select(type == "object" and .type == "tool_result" and .is_error == true)
    | (.content | if type == "string" then .
        elif type == "array" then ([.[]? | .text? // empty | strings] | join("\n"))
        else "" end) as $text
    | select($record.toolDenialKind? == "automode-blocked"
        or ($text | test("auto mode classifier|Blocked by classifier")))
    | "classifier-denial"
  ' <<< "$THIS_TURN_TOOLS") \
    || governance_hook_integrity_fail 'self-audit classifier denial extraction failed'
  CLASSIFIER_REPORT_TEXT="$LAST_ASSISTANT"
  if [ -n "$CLASSIFIER_DENIALS" ]; then
    CLASSIFIER_REPORT_TEXT="$(governance_assistant_text_after "$TRANSCRIPT_PATH" "$LAST_USER_LINE")
${LAST_ASSISTANT}"
  fi
  if [ -n "$CLASSIFIER_DENIALS" ] \
    && ! LC_ALL=C grep -qiE '被擋|擋下|擋掉|擋住|分類器|classifier|被拒|拒絕' <<< "$CLASSIFIER_REPORT_TEXT"; then
    CRITICAL_CLASSIFIER_SILENT=1
    WARNINGS="${WARNINGS}\n  • 分類器擋下卻沒講:本 turn 有動作被 auto mode 分類器擋下,回覆裡沒有交代被擋的是什麼、為什麼、影響到哪裡。"
  fi
fi

# ── Mechanism 12: 發版前機器可讀項目自我稽核(2026-11-21,工作包 E7;M20 的機械化)────────────────
# user 2026-11-17 20:01(台灣時間)原話:「你他媽確定沒有遺漏或亂做其他東西了齁？不要每次我還要再三詢問你你他媽才會知道自己錯在哪」
# 起因:同日 AI 回報只剩 A101、A41 兩件就請 user 說「發版」,user 追問後自查才查出 24 項。發版同意綁產品指紋,
# 但「開口要同意之前先把機器看得到的那一半查乾淨」沒有機械面。SSOT = governance/memory/feedback_solo_dev_workflow.md 發版同意段。
# 名稱照實:紀錄只涵蓋機器讀得到的項目(工作樹、預覽綁定、PR 必過檢查),零未解 ≠ 沒有遺漏(交接 process-audit 根因 9)。
# 判定全部在 scripts/tools/release-self-audit.mjs(這裡只搬資料):
#   ① 回覆 / 推播 / AskUserQuestion 題目裡,有沒有「請 user 現在說一句會被判成同意的話」—— 什麼字算同意只用
#      release-consent-language.mjs 那一份判準;引述過去、解釋規則、回答「什麼時候會問你」、受理 user 本輪剛說的「發版」都不算;
#      選項 label 直接交給同一份判準。
#   ② 在要 → 紀錄(<git-dir>/governance-runtime/release-self-audit/current.json)必須 (a) 綁現在這一份:產品指紋 = 現在 HEAD 的
#      (preview-binding;release-orchestrator.mjs productContentDigest,與發版同意同一個單位),record.headSha = 現在的 HEAD
#      (release-self-audit.mjs HEAD_BOUND_SOURCES 列的各項量的是那一刻的 HEAD;只改治理檔把 CI 弄紅也要失效)(b) 未解 0(由逐項清單重算)
#      (c) 由該腳本照機器讀回產生(腳本版本 + 整份 sha256 + 必備來源各帶證據;清單只住 release-self-audit.mjs 的 REQUIRED_SOURCES);
#      路徑有符號連結 / 硬連結 → 拒讀。
# 範圍 = 本回合(LAST_USER_LINE 之後;推播、提問、回覆文字、user 原話都用同一個起點 —— 舊草稿推播從「最後一筆 role=user」抓、
#   user 原話從真 user 提問抓,同一個機制兩種「本回合」,中間夾一則 hook 回饋就看不到前面那則請說發版的推播)。
#   例外:本機制已經擋過一次(本回合有一則含 RELEASE-SELF-AUDIT BLOCKER 的 hook 回饋),那一則之前的不再重擋 ——
#   推播送出去就收不回,AI 已經被告知,之後只看補正;不然紀錄補不齊時 turn 永遠結束不了。
#   不做「同 hash 第二次降級」:那要開遙測才有狀態檔,這裡改用 transcript 本身判斷「擋過沒」。
# 只在範圍內的文字含「 / 『 / “ 三種開引號之一、或有推播 / 提問時才叫 node(其餘 turn 零成本)。
# 腳本不在(既有 fixture、consumer)= 不檢查,同 7c。
RELEASE_SELF_AUDIT_SCRIPT="scripts/tools/release-self-audit.mjs"
RSA_REASON=""
if [ -f "$RELEASE_SELF_AUDIT_SCRIPT" ] && [ ! -L "$RELEASE_SELF_AUDIT_SCRIPT" ]; then
  RSA_FROM="${LAST_USER_LINE:-0}"
  RSA_SLICE=""
  RSA_REPLY="$LAST_ASSISTANT"
  RSA_USER=""
  if [ -n "${TRANSCRIPT_PATH:-}" ] && [ -f "${TRANSCRIPT_PATH:-}" ] && [ "$RSA_FROM" -gt 0 ]; then
    RSA_FEEDBACK_LINES=$(governance_turn_lines "$TURN_MARKS" feedback meta | awk -v from="$RSA_FROM" '$1 > from + 0' | tr '\n' ' ')
    if [ -n "$RSA_FEEDBACK_LINES" ]; then
      RSA_CUT=$(tail -n +$((RSA_FROM + 1)) "$TRANSCRIPT_PATH" 2>/dev/null | LC_ALL=C awk -v base="$RSA_FROM" -v want=" $RSA_FEEDBACK_LINES" \
        'index(want, " " (NR + base) " ") && index($0, "RELEASE-SELF-AUDIT BLOCKER") { n = NR + base } END { print n + 0 }')
      case "$RSA_CUT" in (''|*[!0-9]*) RSA_CUT=0 ;; esac
      [ "$RSA_CUT" -gt "$RSA_FROM" ] && RSA_FROM="$RSA_CUT"
    fi
    RSA_SLICE=$(tail -n +$((RSA_FROM + 1)) "$TRANSCRIPT_PATH" 2>/dev/null)
    RSA_REPLY="$(governance_assistant_text_after "$TRANSCRIPT_PATH" "$RSA_FROM")
${LAST_ASSISTANT}"
    RSA_USER=$(sed -n "${LAST_USER_LINE}p" "$TRANSCRIPT_PATH" 2>/dev/null | jq -r '
      .message.content as $c
      | if ($c | type) == "string" then $c
        else ([$c[]? | select(type == "object" and .type == "text") | (.text? | strings)] | join("\n")) end' 2>/dev/null)
  fi
  RSA_SCAN=0
  LC_ALL=C grep -qE '「|『|“' <<< "$RSA_REPLY" && RSA_SCAN=1
  if [ -n "$RSA_SLICE" ] && LC_ALL=C grep -qE '"(PushNotification|AskUserQuestion)"' <<< "$RSA_SLICE"; then
    RSA_SCAN=1
  fi
  if [ "$RSA_SCAN" = "1" ]; then
    RSA_CHANNELS='{"delivered":[],"options":[]}'
    if [ -n "$RSA_SLICE" ]; then
      RSA_CHANNELS=$(jq -R -s -c '
        [split("\n")[] | fromjson? | select(type == "object" and (.type == null or .type == "assistant"))
          | (.message.content? // empty) | arrays | .[]
          | select(type == "object" and .type == "tool_use")] as $uses
        | {
            delivered: [$uses[]
              | if .name == "PushNotification" then (.input.message? | strings)
                elif .name == "AskUserQuestion" then (.input.questions[]? | select(type == "object") | (.question? | strings))
                else empty end],
            options: [$uses[] | select(.name == "AskUserQuestion")
              | .input.questions[]? | select(type == "object") | .options[]? | select(type == "object") | (.label? | strings)]
          }' <<< "$RSA_SLICE") \
        || governance_hook_integrity_fail 'release self-audit channel extraction failed'
    fi
    RSA_INPUT=$(jq -nc --arg reply "$RSA_REPLY" --arg user "$RSA_USER" --argjson channels "$RSA_CHANNELS" \
      '{reply: $reply, currentUser: $user, delivered: $channels.delivered, options: $channels.options}') \
      || governance_hook_integrity_fail 'release self-audit input could not be encoded'
    RSA_OUT=$(node "$RELEASE_SELF_AUDIT_SCRIPT" stop-check <<< "$RSA_INPUT" 2>/dev/null)
    RSA_RC=$?
    case "$RSA_RC" in
      0) ;;
      2)
        RSA_REASON=$(jq -r '.reason // empty' <<< "$RSA_OUT" 2>/dev/null)
        [ -n "$RSA_REASON" ] || governance_hook_integrity_fail 'release self-audit block carried no reason'
        CRITICAL_RELEASE_SELF_AUDIT=1
        WARNINGS="${WARNINGS}\n  • 發版前機器可讀項目自我稽核:這一回合在向 user 要發版同意,但沒有綁現在這一份(產品指紋與 HEAD)、零未解、由腳本產生的紀錄。"
        ;;
      *) governance_hook_integrity_fail "release self-audit stop-check failed with rc=${RSA_RC}" ;;
    esac
  fi
fi

# ── Mechanism 13: 該不該問(2026-11-21,工作包 WP-06;user 2026-11-20 09:23「給我確保這種事情上都有SSOT 沒有漂移」)──
# 最後一則回覆裡「請 user 決定 / 裁決 / 點頭 / 選 / 看」的句子,同句或同段要寫出合法 scope id(或發版同意)與出處,否則擋;
# 否定句、講過去的句子、引述、描述規則的句子不擋。判定與合法集合都不在本檔:lib/ask-route.mjs 每次執行時讀本 hook 所在
# repo 的三處正本 —— AGENTS.md#canonical-decision-authority 區塊、lib/approval-evidence.mjs 的 humanOnlyAuthorityScopes()、
# infra/governance/release-workflow.json 的發版同意 gate。讀不到 = 儀器失效(70),不得當成通過。
# 否定 / 過去 / 描述過去被擋的排除要緊貼請求才算(fail-closed),判法與 Mechanism 12 共用 lib/request-exclusion.mjs(BL-570,0.1.0-beta.167)。
# 只看最後一則回覆:說出口的話收不回來,被擋之後只看補正那一則。字串比對輔助,已知漏網句型記在交接 ASKFIX-MATCH-AID。
# 產品取捨的 scope(product-ui-ux-decision)另要「DS 查過:<spec 檔>:<行>」,ask-route 實際打開那幾個檔、確認行在檔內(0.1.0-beta.168,
# BL-605;M23 / propose-options 技能 Q0)。錨例與語料:governance/planning/2026-12-16-ask-route-ds-check-corpus.md;兩面對照 Tests 171a-171h。
ASK_ROUTE_REASON=""
if [ -n "$LAST_ASSISTANT" ]; then
  ASK_ROUTE_ROOT="$(governance_corpus_root 2>/dev/null)" \
    || governance_hook_integrity_fail 'ask-route SSOT repository root is unavailable'
  # 本回合 user 原話(BL-330):小標題若只是在複述 user 的問題,不算請 user 決定 —— 判法在 lib/ask-route.mjs restatedHeadingLines。
  ASK_ROUTE_USER_TEXT=""
  if [ -n "${TRANSCRIPT_PATH:-}" ] && [ -f "${TRANSCRIPT_PATH:-}" ] && [ "${LAST_USER_LINE:-0}" -gt 0 ]; then
    ASK_ROUTE_USER_TEXT=$(sed -n "${LAST_USER_LINE}p" "$TRANSCRIPT_PATH" | jq -r '
      (.message.content? // "") | if type == "string" then . elif type == "array" then ([.[]? | select(type == "object" and .type? == "text") | .text? // empty] | join("\n")) else "" end' 2>/dev/null) \
      || ASK_ROUTE_USER_TEXT=""
  fi
  # 經環境變數交進去:Harness 守門不准 node 呼叫後面接任何 < 轉向(分不出是不是從 stdin 讀程式碼),fd 3 的 here-string 會被當成 stdin 程式碼擋下
  export ASK_ROUTE_USER_TEXT
  ASK_ROUTE_OUT=$(printf '%s' "$LAST_ASSISTANT" | node -- "$HOOK_DIR/lib/ask-route.mjs" --root "$ASK_ROUTE_ROOT" --user-text-env ASK_ROUTE_USER_TEXT 2>/dev/null)
  ASK_ROUTE_RC=$?
  case "$ASK_ROUTE_RC" in
    0) ;;
    2)
      ASK_ROUTE_REASON=$(jq -r '
        [.problems[] | "  • 第 \(.paragraph) 段「\(.sentence[0:160])」(命中:\(.hit))—— \(.why)"] | join("\n")' <<< "$ASK_ROUTE_OUT" 2>/dev/null)
      ASK_ROUTE_ALLOWED=$(jq -r '.allowed | join(" / ")' <<< "$ASK_ROUTE_OUT" 2>/dev/null)
      [ -n "$ASK_ROUTE_REASON" ] && [ -n "$ASK_ROUTE_ALLOWED" ] \
        || governance_hook_integrity_fail 'ask-route block carried no problems or no SSOT set'
      WARNINGS="${WARNINGS}\n  • 該不該問:回覆裡有請 user 決定 / 看的句子,同句同段沒有合法 scope id(${ASK_ROUTE_ALLOWED})與出處。"
      ;;
    *)
      governance_hook_integrity_fail "ask-route SSOT unreadable or helper failed (rc=${ASK_ROUTE_RC}):$(jq -r '.error // empty' <<< "$ASK_ROUTE_OUT" 2>/dev/null)"
      ;;
  esac
fi

# ── Mechanism 14: 平台提醒「user 一陣子沒聽到你」之後先跑工具(2026-11-21,工作包 PROC-H 第 3 步子項;交接 process-audit 根因 8)──
# 模型連續跑工具太久時,平台(Claude Code)會往 transcript 塞一筆
#   {"type":"attachment","attachment":{"type":"silent_turn_reminder","text":"The user hasn't heard from you in a while — …"}}
# 提醒之後的下一筆 assistant 紀錄若先呼叫工具、沒先回一句話 → 記一筆提醒。只記、不擋:走 Mechanism 11(M33)同一條路,
# 寫進功能狀態的 self-audit-warnings.jsonl(本檔結尾,不看遙測開關),下一回合由 inject_pending_self_audit.sh 注入給模型。
# 判法:
#   - 「下一筆」只認 type 為 assistant(或沒有 type 的舊紀錄)的紀錄;只有 thinking 的紀錄跳過,看下一筆。
#     第一個非空白的 text 區塊在前 = 先回了一句(不記);第一個 tool_use 在前 = 先跑工具(記)。
#   - 範圍 = 本回合(LAST_USER_LINE 之後,lib/_turn_boundary.sh 的「最後一個 human」)。
#   - 同一回合 Stop 會跑不只一次(被擋 → 補正),每筆提醒以它的 timestamp(沒有就用 uuid)當鍵:
#     功能狀態檔裡已經記過同一個鍵就不再記;讀不到狀態檔時照記(最壞是多記一次,不會漏)。
#   - 別的 provider 的 transcript 沒有這種紀錄 → 什麼都不做。
# 樣本:tests/fixtures/silent-turn/excerpt.jsonl(從 2026-11-18 舊 session 抽的去敏摘錄,原樣;06:38:35Z 那筆提醒之後先跑 Read = 紅,
# 06:41:38Z 那筆之後先回文字 = 綠)。兩面對照在 tests/test_stop_self_audit.sh Tests 125-129b。
SILENT_TURN_HITS=""
if [ -n "${TRANSCRIPT_PATH:-}" ] && [ -f "${TRANSCRIPT_PATH:-}" ] \
  && awk -v from="${LAST_USER_LINE:-0}" 'NR > from + 0 && index($0, "silent_turn_reminder") { found = 1; exit } END { exit !found }' \
    "$TRANSCRIPT_PATH" 2>/dev/null; then
  SILENT_TURN_HITS=$(tail -n +$((${LAST_USER_LINE:-0} + 1)) "$TRANSCRIPT_PATH" 2>/dev/null | jq -R -r -n '
    def clean: tostring | gsub("[^A-Za-z0-9_:.+-]"; "");
    reduce (inputs | fromjson? | select(type == "object")) as $r ({pending: null, hits: []};
      if $r.type == "attachment" and (($r.attachment | type) == "object") and $r.attachment.type == "silent_turn_reminder" then
        .pending = (($r.timestamp // $r.uuid // "") | clean)
      elif .pending != null and ($r.type == null or $r.type == "assistant")
        and (($r.message | type) == "object") and $r.message.role == "assistant" then
        ([$r.message.content
          | if type == "string" then (if test("\\S") then "text" else empty end)
            elif type == "array" then (.[] | select(type == "object")
              | if .type == "text" and ((.text | type) == "string") and (.text | test("\\S")) then "text"
                elif .type == "tool_use" then "tool"
                else empty end)
            else empty end
         ] | first) as $first
        | ([$r.message.content | if type == "array" then (.[] | select(type == "object" and .type == "tool_use") | (.name // "?" | clean)) else empty end] | first) as $tool
        | if $first == null then .
          elif $first == "tool" then (.hits += [.pending + "|" + ($tool // "?")]) | .pending = null
          else .pending = null end
      else . end)
    | .hits[]' 2>/dev/null)
fi
if [ -n "$SILENT_TURN_HITS" ]; then
  SILENT_TURN_SEEN_LOG=""
  if [ -n "$WARN_STATE_DIR" ]; then
    SILENT_TURN_SEEN_LOG="$(GOVERNANCE_TOOL_PROBE_SIDE_CHANNEL=1
      export GOVERNANCE_TOOL_PROBE_SIDE_CHANNEL
      governance_runtime_file_path self-audit-warnings.jsonl "$WARN_STATE_DIR" 2>/dev/null)" || SILENT_TURN_SEEN_LOG=""
  fi
  SILENT_TURN_NEW=""
  # 一行一筆「鍵|工具名」;兩邊都已在 jq 裡只留 [A-Za-z0-9_:.+-],不會含分隔字元。
  while IFS='|' read -r SILENT_TURN_KEY SILENT_TURN_TOOL; do
    [ -n "$SILENT_TURN_KEY$SILENT_TURN_TOOL" ] || continue
    if [ -n "$SILENT_TURN_KEY" ] && [ -n "$SILENT_TURN_SEEN_LOG" ] && [ -f "$SILENT_TURN_SEEN_LOG" ] \
      && grep -qF "silent_turn_reminder ${SILENT_TURN_KEY} " "$SILENT_TURN_SEEN_LOG" 2>/dev/null; then
      continue
    fi
    SILENT_TURN_NEW="${SILENT_TURN_NEW:+${SILENT_TURN_NEW};}silent_turn_reminder ${SILENT_TURN_KEY:-時間不明} 之後先跑 ${SILENT_TURN_TOOL:-?}"
  done <<< "$SILENT_TURN_HITS"
  if [ -n "$SILENT_TURN_NEW" ]; then
    WARNINGS="${WARNINGS}\n  • 提醒後先跑工具:平台提醒「user 一陣子沒聽到你」之後,你下一筆直接呼叫工具,沒先回一句說在做什麼(${SILENT_TURN_NEW})。下次收到這個提醒,第一個動作是用一兩句話講在做什麼,再繼續。"
  fi
fi

# ── Mechanism 15: 答完之後原地等背景工作(2026-12-09,BL-331)──
# 規則正本 = packages/design-system/ds-canonical/skills/propose-options/SKILL.md「一題只答一次」第 3 點:答完就結束這一輪;
# 背景工作(CI、子代理、背景指令)完成時平台會叫醒,那時只報新的結果。不在答完之後原地等、等完回來再寫一次。
# 錨例(161 協調者對話,2026-12-07):三題都是「答完 → 推播 → Yield 原地等 CI 2–3 分 → 回來把同一題重寫一遍」,
#   原地等的期間 user 下一則訊息只能排隊(平台回「something is queued for the end of your turn」);
#   user「所以同一個問題要分兩次答覆我是合理的嗎？那我到底要相信哪個？為何不能有效率地一次給我最正確的答案不要囉嗦？」(待辦正本 BL-331)。
# 判的是交付物(工具呼叫紀錄的先後);回覆文字只用來認「答了沒」:
#   - 範圍 = 本回合(LAST_USER_LINE 之後;背景通知、hook 回饋都不切,lib/_turn_boundary.sh),依序看 assistant 紀錄
#     (type 為 assistant 或沒有 type;api-request-blob 副本不算,不然同一次等待會算兩次)。
#   - 「答了」= 第一次出現下列任一:推播(NOTIFY_TOOL_RE);一段文字超過 SUBSTANTIVE_REPLY_BYTES 位元組或超過一句
#     (ANSWERED_TEXT_JQ,與 Mechanism 9 的例外同一個定義 —— 規則只准查證前先說「一句」怎麼查)。
#   - 答了之後的每一次等待類工具(WAIT_TOOL_RE)= 一筆;另算它之後、下一次等待之前又寫了幾位元組(等完回來寫的那一段)。
#   - 只記、不擋:等待已經發生,擋下只會逼出第三段。走 Mechanism 14 同一條路(功能狀態 self-audit-warnings.jsonl → 下一回合
#     inject_pending_self_audit.sh 注入)。
#   - 去重:提醒裡記這一批最後一筆等待的 tool_use id(「wait_after_answer <id> 」);功能狀態檔已記過的 id,連同它之前的都算記過 ——
#     同一回合 Stop 跑幾次(被擋 → 補正、背景通知叫醒)都不重記,之後新的等待才記。讀不到狀態檔時照記(最壞多記一次,不會漏)。
# 機器不判、由誰判:等完回來寫的那一段是不是重述(要比內容)—— AI 寫那一段時照規則第 3 點自查;提醒帶著回來寫的位元組數,
#   下一回合注入時再自查一次。
# 已知看不到:不用等待類工具的原地等(前景指令輪詢;Claude Code 的前景 sleep 已被平台擋)、別的 provider 的等待工具名、
#   只有一句又不到 200 位元組的短答之後原地等(與「先說一句怎麼查 → 等 → 答」分不開)。
# 會多記的形狀:查證途中寫了兩句以上或超過 200 位元組的進度說明、還沒給答案就等 → 也記(把進度說明當成答了)。
#   161 命中的 23 個回合逐一看過「答了」的那一段:都是答案、先下的結論、狀態回報或接下來要做什麼的宣告,沒有單純的查證進度;
#   只記不擋,注入時由 AI 自查那次是不是真的答完才等。
# 實測(2026-12-09,161 協調者對話紀錄 72 個 user 回合,判定 = 本段同一支 jq):25 個回合真的呼叫過 Yield(186 次),命中 23 個回合(175 次)——
#   user 自己打的 17 個(問句 12、陳述 5;含 12-07 被 user 指出的四題)、對話接續摘要之後自主工作的 6 個;
#   沒命中的 2 個回合都是 Yield 之前只寫了一句以內或沒寫字。兩面對照在 tests/test_stop_self_audit.sh Tests 154–158。
WAIT_AFTER_ANSWER_HITS=""
if [ -n "${TRANSCRIPT_PATH:-}" ] && [ -f "${TRANSCRIPT_PATH:-}" ] && [ "${LAST_USER_LINE:-0}" -gt 0 ]; then
  WAIT_AFTER_ANSWER_HITS=$(tail -n +$((LAST_USER_LINE + 1)) "$TRANSCRIPT_PATH" 2>/dev/null | jq -R -r -n \
    --arg notify "$NOTIFY_TOOL_RE" --arg wait "$WAIT_TOOL_RE" --argjson min "$SUBSTANTIVE_REPLY_BYTES" "$ANSWERED_TEXT_JQ"'
    def clean: tostring | gsub("[^A-Za-z0-9_:.+-]"; "");
    reduce (inputs | fromjson? | select(type == "object" and (.type == null or .type == "assistant")
              and ((.message | type) == "object") and .message.role == "assistant")
            | .message.content
            | if type == "string" then (if test("\\S") then {k: "text", t: .} else empty end)
              elif type == "array" then (.[] | select(type == "object")
                | if .type == "text" and ((.text | type) == "string") and (.text | test("\\S")) then {k: "text", t: .text}
                  elif .type == "tool_use" then {k: "tool", name: ((.name // "?") | clean), id: ((.id // "") | clean)}
                  else empty end)
              else empty end) as $e
      ({answered: null, hits: [], open: false};
       if $e.k == "text" then
         ($e.t | utf8bytelength) as $n
         | ($e.t | sentence_count) as $s
         | (if .open then .hits[(.hits | length) - 1].after += $n else . end)
         | (if .answered == null and ($e.t | answered_text($min)) then .answered = "一段文字 \($n) 位元組、\($s) 句" else . end)
       elif ($e.name | test($notify)) then (if .answered == null then .answered = "推播" else . end)
       elif ($e.name | test($wait)) then
         (if .answered != null then (.hits += [{id: $e.id, name: $e.name, why: .answered, after: 0}]) | .open = true
          else .open = false end)
       else . end)
    | .hits[] | "\(.id)|\(.name)|\(.why)|\(.after)"' 2>/dev/null)
fi
if [ -n "$WAIT_AFTER_ANSWER_HITS" ]; then
  WAIT_SEEN_LOG=""
  if [ -n "$WARN_STATE_DIR" ]; then
    WAIT_SEEN_LOG="$(GOVERNANCE_TOOL_PROBE_SIDE_CHANNEL=1
      export GOVERNANCE_TOOL_PROBE_SIDE_CHANNEL
      governance_runtime_file_path self-audit-warnings.jsonl "$WARN_STATE_DIR" 2>/dev/null)" || WAIT_SEEN_LOG=""
  fi
  WAIT_NEW=0; WAIT_WHY=""; WAIT_NAMES=""; WAIT_AFTER=0; WAIT_LAST_KEY=""
  # 一行一筆「id|工具名|答了什麼|之後寫了幾位元組」;id 與工具名已在 jq 裡只留 [A-Za-z0-9_:.+-],答了什麼是本段自己組的字,都不含分隔字元。
  while IFS='|' read -r WAIT_KEY WAIT_NAME WAIT_HIT_WHY WAIT_HIT_AFTER; do
    [ -n "$WAIT_KEY$WAIT_NAME" ] || continue
    if [ -n "$WAIT_KEY" ] && [ -n "$WAIT_SEEN_LOG" ] && [ -f "$WAIT_SEEN_LOG" ] \
      && grep -qF "wait_after_answer ${WAIT_KEY} " "$WAIT_SEEN_LOG" 2>/dev/null; then
      WAIT_NEW=0; WAIT_NAMES=""; WAIT_AFTER=0; WAIT_LAST_KEY=""
      continue
    fi
    case "$WAIT_HIT_AFTER" in ''|*[!0-9]*) WAIT_HIT_AFTER=0 ;; esac
    WAIT_NEW=$((WAIT_NEW + 1))
    WAIT_WHY="$WAIT_HIT_WHY"
    case " $WAIT_NAMES " in *" $WAIT_NAME "*) ;; *) WAIT_NAMES="${WAIT_NAMES:+$WAIT_NAMES }$WAIT_NAME" ;; esac
    WAIT_AFTER=$((WAIT_AFTER + WAIT_HIT_AFTER))
    WAIT_LAST_KEY="$WAIT_KEY"
  done <<< "$WAIT_AFTER_ANSWER_HITS"
  if [ "$WAIT_NEW" -gt 0 ]; then
    WARNINGS="${WARNINGS}\n  • 答完之後原地等:這一回合你先答了(${WAIT_WHY}),之後又呼叫 ${WAIT_NAMES} 原地等了 ${WAIT_NEW} 次,等完回來共寫了 ${WAIT_AFTER} 位元組(wait_after_answer ${WAIT_LAST_KEY:-id不明} )。答完就結束這一輪:背景工作完成時平台會叫醒你,那時只報新的結果;回來那段若在重述已答過的內容,就是同一題答了兩次(propose-options/SKILL.md「一題只答一次」第 3 點)。"
  fi
fi

# ── Mechanism 16: 被擋下或推播之後重送同一段內容(2026-12-16,0.1.0-beta.168)──
# 規則正本 = packages/design-system/ds-canonical/skills/propose-options/SKILL.md「一題只答一次」第 4 點:被結束前檢查擋下時只送改過的那幾句、
#   標明是更正,不重送整則;被要求推播時只呼叫推播,不接重述。
# 錨例(0.1.0-beta.168 協調者對話,2026-12-16):回覆被 M13 / r2 / M10 / M6 擋下後把整則重送,推播之後又接一段重述,同一則內容給了 user 2–3 次;
#   user「為何同樣的內容要重複傳給我那麼多次？工作規範有允許這樣嗎？？？」。擋下訊息本身不逼重送(M13 / M10 看這一則、r2 看整回合、M6 只要推播),
#   是補正那一則自己整則重寫 —— 所以每一則擋下訊息都帶「只補改的那幾句」(唯一出口 lib/_stop_block.sh 加在尾端),本段抓真的重送了的。
# 判的是交付物:送到 user 面前的回覆文字本身就是交付物(被擋那則與重送那則都已顯示),比的是兩段的行,不是回覆裡的用字。
#   - 範圍 = 本回合(LAST_USER_LINE 之後;lib/_turn_boundary.sh)。分界 = 本回合的 Stop hook 回饋(種類 feedback,同一份分類)與推播工具呼叫
#     (NOTIFY_TOOL_RE)。只看最後一個分界之後的文字(「這一則」)與它之前本回合全部的文字(user 已經看過的)。
#   - 實質行 = 一段文字逐行、去掉行首的清單 / 標題 / 引言 / 編號記號、空白併成一格之後,扣掉空白、標點與符號還有 RESEND_MIN_CHARS 字以上的行
#     (「同上一則。」「## 結果」「|---|」不算;一句完整的中文說明約 10 字以上)。
#   - 重送 = 這一則的實質行有幾行與之前某一行完全相同:≥ RESEND_MIN_DUP_LINES 行,或過半(只有一行實質內容而且就是原句照抄也算)。
#   - 不算:只改一句的短更正(改過的句子與原句不同;「更正上一則:」這類引導行不到門檻)、推播之後完全不寫字、分界之後寫的是新內容。
#   - 防死鎖:同一回合已被本機制擋過 2 次 → 第三次起只留提醒(同 Mechanism 13)。
# 已知看不到:改寫過字句的重述(換一個說法再講一次)—— 比對逐行原字;等完回來的重述是 Mechanism 15 記的另一個形狀(只記、不擋)。
# 兩面對照在 tests/test_stop_self_audit.sh Tests 169a–169n。
RESEND_MIN_CHARS=10
RESEND_MIN_DUP_LINES=3
RESEND_HIT=""
if [ -n "${TRANSCRIPT_PATH:-}" ] && [ -f "${TRANSCRIPT_PATH:-}" ] && [ "${LAST_USER_LINE:-0}" -gt 0 ]; then
  RESEND_FEEDBACK_LINES=$(governance_turn_lines "$TURN_MARKS" feedback | awk -v from="$LAST_USER_LINE" '$1 > from + 0 { printf " %d", $1 - from }')
  RESEND_HIT=$(tail -n +$((LAST_USER_LINE + 1)) "$TRANSCRIPT_PATH" 2>/dev/null | jq -R -r -n \
    --arg fb "${RESEND_FEEDBACK_LINES} " --arg notify "$NOTIFY_TOOL_RE" \
    --argjson minchars "$RESEND_MIN_CHARS" --argjson mindup "$RESEND_MIN_DUP_LINES" '
    def norm: gsub("\\s+"; " ") | gsub("^ +| +$"; "") | gsub("^([>#*+-]+ ?|[0-9]+[.)] ?)+"; "") | gsub("^ +| +$"; "");
    def substantive: (gsub("[\\s\\p{P}\\p{S}]"; "") | length) >= $minchars;
    def lines_of: [.[] | select(.k == "t") | .t | split("\n")[] | norm | select(substantive)];
    [[inputs] | to_entries[] | (.key + 1) as $n | (.value | fromjson?) as $r
      | if ($fb | contains(" \($n) ")) then {k: "b", why: "被結束前檢查擋下"}
        elif ($r | type) == "object" and ($r.type == null or $r.type == "assistant")
          and (($r.message | type) == "object") and $r.message.role == "assistant" then
          ($r.message.content
            | if type == "string" then {k: "t", t: .}
              elif type == "array" then (.[] | select(type == "object")
                | if .type == "text" and ((.text | type) == "string") then {k: "t", t: .text}
                  elif .type == "tool_use" and ((.name // "") | tostring | test($notify)) then {k: "b", why: "推播"}
                  else empty end)
              else empty end)
        else empty end] as $e
    | ([range(0; $e | length) | select($e[.].k == "b")] | last) as $last
    | if $last == null then empty
      else
        ($e[0:$last] | lines_of | map({key: ., value: true}) | from_entries) as $seen
        | ($e[($last + 1):] | lines_of) as $after
        | [$after[] | select($seen[.] == true)] as $dup
        | if ($dup | length) >= $mindup or (($dup | length) > 0 and ($dup | length) * 2 > ($after | length))
          then "\($e[$last].why)|\($dup | length)|\($after | length)|\($dup[0] | .[0:60])"
          else empty end
      end' 2>/dev/null)
fi
RESEND_REASON=""
if [ -n "$RESEND_HIT" ]; then
  IFS='|' read -r RESEND_WHY RESEND_DUP RESEND_TOTAL RESEND_SAMPLE <<< "$RESEND_HIT"
  RESEND_REASON="${RESEND_WHY}之後,這一則又寫了 ${RESEND_DUP} 行這一回合已經給過 user 的內容(這一則共 ${RESEND_TOTAL} 行實質內容;第一行:「${RESEND_SAMPLE}」)。同一個內容 user 會看到兩次。"
  WARNINGS="${WARNINGS}\n  • 重送同一段內容(propose-options/SKILL.md「一題只答一次」第 4 點):${RESEND_REASON}"
fi

# ── Mechanism 17: 擋下或推播之後的續跑只留短話(2026-12-16,0.1.0-beta.168,BL-602)──
# 規則正本 = propose-options/SKILL.md「一題只答一次」第 4 點(推播放在回覆最後、推播之後只留一句;被擋下之後只送改過的那幾句)。
# Mechanism 16 只比逐行相同,換一個說法重講就看不到(錨例:0.1.0-beta.168 協調者對話 52112fe1 第 2051 行推播、2059 行接一段 4 行 364 字的
#   正文、2061 行 user「為何同樣的內容要重複傳給我那麼多次？」)。本段不判語意、不比字面,只量「分界之後、中間沒再做事」那段文字有多長:
#   - 範圍 = 最後一則 user 本人訊息或背景通知之後(WAKE_START_LINE;背景通知叫醒的新一輪回的是新內容,不跟上一輪的推播連在一起算)。
#   - 分界 = Stop hook 回饋(擋下)與推播呼叫;做事 = 推播以外的任何工具呼叫(做了事再寫的是新結果,本段不管,重複的行仍由 Mechanism 16 管)。
#   - 長度 = 逐行(同 Mechanism 16 的 norm)扣掉空白、標點與符號之後的字數;一個字都不剩的行不算一行。
#   (A) 最後一次推播之後沒再做事(而且之後沒有擋下 —— 推播之後被擋,續跑歸 (B)):之後的文字只准一行、不超過 REDO_PUSH_MAX_CHARS 字
#       (「已推播。」這類短話);要說的寫在推播之前。
#   (B) 最後一次擋下之後沒再做事:
#       擋下的是 Mechanism 6(要你推播):擋下之後的全部文字同 (A)。
#       擋下的是 r2(規範宣稱沒附出處):不量 —— 它要的處理是每一句補出處,補出處那一段本來就跟原句一樣多(語料裡誤擋的全是這一型)。
#       其他擋下:之後的文字有 REDO_MIN_LINES 行以上,而且「超過 REDO_MAX_CHARS 字」或「被擋那一則(擋下前最後一次做事之後的文字)
#       有 REDO_MIN_BLOCKED 字以上、這一段長到它的 REDO_RATIO%」= 把被擋那一則重講了一遍 → 擋。只改兩三句的更正短很多,不擋。
#   門檻出自 18 份主對話逐字稿實測(governance/planning/2026-12-16-stop-resend-corpus.md;算法與重算腳本都在那份)。
#   - 防死鎖:同一回合已被本機制擋過 2 次 → 第三次起只留提醒(同 Mechanism 13 / 16)。
# 已知看不到:推播之後又做了事、再寫一段重講(做事之後一律當新結果);被擋那一則很短(不到 REDO_MIN_BLOCKED 字)時的重講;
#   r2 擋下之後把整則重寫、每句補上出處(逐行不同,Mechanism 16 也比不到)。
# 兩面對照在 tests/test_stop_self_audit.sh Tests 170a–170k,突變 170m–170m4(推播上限、r2 排除、比例、推播後做事)。
REDO_PUSH_MAX_CHARS=40
REDO_MIN_LINES=3
REDO_MAX_CHARS=600
REDO_MIN_BLOCKED=150
REDO_RATIO=70
REDO_HIT=""
REDO_FEEDBACK_LINES=""
if [ -n "${TRANSCRIPT_PATH:-}" ] && [ -f "${TRANSCRIPT_PATH:-}" ] && [ "${WAKE_START_LINE:-0}" -gt 0 ]; then
  REDO_FEEDBACK_LINES=$(governance_turn_lines "$TURN_MARKS" feedback | awk -v from="$WAKE_START_LINE" '$1 > from + 0 { printf " %d", $1 - from }')
  REDO_HIT=$(tail -n +$((WAKE_START_LINE + 1)) "$TRANSCRIPT_PATH" 2>/dev/null | jq -R -r -n \
    --arg fb "${REDO_FEEDBACK_LINES} " --arg notify "$NOTIFY_TOOL_RE" \
    --argjson pushmax "$REDO_PUSH_MAX_CHARS" --argjson minlines "$REDO_MIN_LINES" --argjson maxchars "$REDO_MAX_CHARS" \
    --argjson minblocked "$REDO_MIN_BLOCKED" --argjson ratio "$REDO_RATIO" '
    def norm: gsub("\\s+"; " ") | gsub("^ +| +$"; "") | gsub("^([>#*+-]+ ?|[0-9]+[.)] ?)+"; "") | gsub("^ +| +$"; "");
    def cnt: gsub("[\\s\\p{P}\\p{S}]"; "") | length;
    def measure: [.[] | split("\n")[] | norm | select(cnt > 0)] | {lines: length, chars: (map(cnt) | add // 0), first: (.[0] // "")};
    def short: .lines <= 1 and .chars <= $pushmax;
    [[inputs] | to_entries[] | (.key + 1) as $n | (.value | fromjson?) as $r
      | if ($fb | contains(" \($n) ")) then
          {k: "f", id: ((($r.message.content? // "") | if type == "string" then . elif type == "array" then (map(.text? // "" | strings) | join(" ")) else "" end)
            | (capture("\\[stop:(?<id>[A-Za-z0-9_-]+)\\]")? // {id: "?"}) | .id)}
        elif ($r | type) == "object" and ($r.type == null or $r.type == "assistant")
          and (($r.message | type) == "object") and $r.message.role == "assistant" then
          ($r.message.content
            | if type == "string" then {k: "t", t: .}
              elif type == "array" then (.[] | select(type == "object")
                | if .type == "text" and ((.text | type) == "string") then {k: "t", t: .text}
                  elif .type == "tool_use" then (if ((.name // "") | tostring | test($notify)) then {k: "p"} else {k: "u"} end)
                  else empty end)
              else empty end)
        else empty end] as $e
    | def last_k($k): [range(0; $e | length) as $i | select($e[$i].k == $k) | $i] | last;
      def worked_after($i): [$e[($i + 1):][] | select(.k == "u")] | length > 0;
      def texts($from; $to): [$e[$from:$to][] | select(.k == "t") | .t];
      last_k("f") as $f | last_k("p") as $p
    | [ (if $f != null and (worked_after($f) | not) then
          (texts($f + 1; $e | length) | measure) as $a
          | if $e[$f].id == "M6" then (if ($a | short) then empty else "M6|\($a.lines)|\($a.chars)|0|\($a.first[0:60])" end)
            elif $e[$f].id == "r2" then empty
            else
              ([range(0; $f) as $i | select($e[$i].k == "u" or $e[$i].k == "f") | $i] | last) as $w
              | (texts((if $w == null then 0 else $w + 1 end); $f) | measure) as $b
              | if $a.lines >= $minlines and ($a.chars > $maxchars or ($b.chars >= $minblocked and $a.chars * 100 >= $b.chars * $ratio))
                then "block:\($e[$f].id)|\($a.lines)|\($a.chars)|\($b.chars)|\($a.first[0:60])" else empty end
            end
        else empty end),
        (if $p != null and ($f == null or $p > $f) and (worked_after($p) | not) then
          (texts($p + 1; $e | length) | measure) as $a
          | if ($a | short) then empty else "push|\($a.lines)|\($a.chars)|0|\($a.first[0:60])" end
        else empty end) ] | first // empty' 2>/dev/null)
fi
REDO_REASON=""
if [ -n "$REDO_HIT" ]; then
  IFS='|' read -r REDO_KIND REDO_LINES REDO_CHARS REDO_BLOCKED REDO_SAMPLE <<< "$REDO_HIT"
  case "$REDO_KIND" in
    push) REDO_REASON="推播之後沒再做事,又寫了 ${REDO_LINES} 行、${REDO_CHARS} 字(第一行:「${REDO_SAMPLE}」)。推播要放在回覆最後;推播之後只准一行、不超過 ${REDO_PUSH_MAX_CHARS} 字。" ;;
    M6) REDO_REASON="被要求推播(Mechanism 6)之後沒再做事,卻寫了 ${REDO_LINES} 行、${REDO_CHARS} 字(第一行:「${REDO_SAMPLE}」)。被要求推播時只呼叫推播,之後只准一行、不超過 ${REDO_PUSH_MAX_CHARS} 字。" ;;
    *) REDO_REASON="被結束前檢查擋下(${REDO_KIND#block:})之後沒再做事,這一則寫了 ${REDO_LINES} 行、${REDO_CHARS} 字,被擋那一則是 ${REDO_BLOCKED} 字(第一行:「${REDO_SAMPLE}」)—— 等於把被擋那一則重講了一遍。只送改過的那幾句。" ;;
  esac
  WARNINGS="${WARNINGS}\n  • 擋下或推播之後的續跑太長(propose-options/SKILL.md「一題只答一次」第 4 點):${REDO_REASON}"
fi

# ── Mechanism 6: capability-bound PushNotification gap ────────────────────
# Provider-neutral runtime 不可假設 exact tool 存在。只有 adapter/registry 明確宣告
# `push-notification` capability 時才檢查；缺宣告 = UNOBSERVED/nonblocking。
# 能力來源(2026-09-06 接上):`GOVERNANCE_PUSH_NOTIFICATION_AVAILABLE` 由
# `scripts/run-provider-hook.mjs` 依 `packages/governance/canonical/providers.json` 的
# `capabilities.pushNotification` 匯出。registry-owned,所以沒有該工具的 provider 不會被要求 call。
# 歷史:在接上之前,這兩個變數在整個 repo 只出現在本檔、無人設定,`NOTIFICATION_AVAILABLE` 恆為 0,
# 因此同日「從 WARNING 升成 BLOCKER」那次 commit **並未實際生效**;該次的「機械收口」宣稱不成立,
# 據實留檔以免再被當成已完成。
NOTIFICATION_AVAILABLE=0
case ",${GOVERNANCE_AVAILABLE_CAPABILITIES:-}," in
  *,push-notification,*|*,PushNotification,*) NOTIFICATION_AVAILABLE=1 ;;
esac
[ "${GOVERNANCE_PUSH_NOTIFICATION_AVAILABLE:-0}" = "1" ] && NOTIFICATION_AVAILABLE=1
# **能力也可以由觀察證明(2026-09-11 user:「我又沒收到推播了,你他媽到底何時才能永遠解決這個問題?」)**。
# 原本只認環境變數 —— 而那個變數在實際的 Claude Code session 裡沒有被設,於是這道閘**全程靜音**,
# 我同時忘了呼叫,連續多個 substantive turn 沒有推播也沒有任何警告。
# 環境變數是宣告,不是證據;**這個 session 裡真的成功呼叫過一次** 才是不可辯駁的證據。
# 掃整份 transcript(不只本 turn)找 `"name":"PushNotification"` 的 tool_use:
#   有 → 能力確定存在 → 從此每個 substantive turn 都要檢查(這正是本 session 的情況)
#   沒有 → 維持 nonblocking(不對沒有這個 tool 的 runtime 誤報)
# **能力要看「這一個 agent」的工具清單,不是 provider 宣告(2026-12-14,BL-338 evidence[14];M37:provider 有 ≠ 這個 runtime 有)**。
# providers.json 的 capabilities.pushNotification 是整個 provider 的宣告,Claude 的每個 runtime(協調者、子代理、headless、雲端子 session)
# 都會拿到 GOVERNANCE_PUSH_NOTIFICATION_AVAILABLE=1;沒有這個工具的 runtime 照樣被要求呼叫,而它根本呼叫不了
# (feedback_push_always_call.md:「registry／adapter 沒宣告或 runtime 不提供」= nonblocking)。
# 工具清單從對話紀錄讀:deferred_tools_delta 的 addedNames / removedNames 依序累加(push_tool_surface)。
#   present → 照舊要求;unknown(紀錄裡沒有清單)→ 照舊(provider 宣告或觀察到的呼叫)。
# 子代理:hook 輸入帶 agent_id(scripts/run-provider-hook.mjs 轉交)→ 讀它自己的紀錄 <主紀錄去掉 .jsonl>/subagents/agent-<id>.jsonl;
# 讀不到 = 能力不可證 → 不要求(同記憶檔「不可證 = nonblocking」)。觀察到的呼叫也只看這一個 agent 自己的紀錄。
# **「延遲載入清單沒提到」≠「這個 runtime 沒有」(2026-12-15,BL-533 A#3;M37 代理)**:清單只列延遲載入的工具,
# 平台若把 PushNotification 改成一開始就載入,它就不會出現在任何一筆 deferred_tools_delta —— 舊寫法把這種情況判成
# absent,主 session 的推播閘就被靜默關掉、零報錯。現在只認兩種**直接證據**關掉主 session 的閘:
#   removed = 清單明寫移除過(removedNames 有它、之後沒再加回);
#   missing = 這份紀錄裡呼叫過 PushNotification、平台回「No such tool available」(工具真的不存在,push_call_evidence)。
# 清單在、卻從沒提到它(unmentioned)→ 不當成沒有,照 provider 宣告(GOVERNANCE_PUSH_NOTIFICATION_AVAILABLE)。
# 真的沒有這個工具的主 session 被要求時,BLOCKER 的修法寫明「照樣呼叫一次,回 No such tool 就是直接證據」→ 下一輪起不再要求。
# 子代理(帶 agent_id,或紀錄本身是子代理的:清單那幾筆都標 isSidechain=true)照舊只認 present —— 子代理的清單沒有它是常態
#(2026-12-13 晚 11 份子代理紀錄都沒有,BL-338 evidence[16]),不能拿主 session 的規則套。
AGENT_ID=$(jq -r '.agent_id // "" | strings' <<< "$INPUT" 2>/dev/null || true)
case "$AGENT_ID" in *[!A-Za-z0-9_-]*) AGENT_ID="" ;; esac
push_tool_surface() {
  local transcript="${1:-}"
  [ -n "$transcript" ] && [ -f "$transcript" ] || { echo unknown; return 0; }
  { grep -F '"deferred_tools_delta"' "$transcript" 2>/dev/null || true; } | jq -R -r -s '
    [split("\n")[] | fromjson? | select(type == "object" and (.attachment? | type) == "object" and .attachment.type == "deferred_tools_delta")] as $d
    | if ($d | length) == 0 then "unknown" else
        (reduce $d[] as $r ({names: {}, removed: false};
          (reduce (($r.attachment.addedNames // []) | .[]? | strings) as $n (.; .names[$n] = true | if $n == "PushNotification" then .removed = false else . end))
          | (reduce (($r.attachment.removedNames // []) | .[]? | strings) as $n (.; del(.names[$n]) | if $n == "PushNotification" then .removed = true else . end))))
        | (if .names.PushNotification then "present" elif .removed then "removed" else "unmentioned" end)
          + (if ([$d[] | .isSidechain == true] | all) then ":sidechain" else "" end)
      end' 2>/dev/null || echo unknown
}
# 這份紀錄裡 PushNotification 呼叫的結果(依時間取最後一筆):observed = 呼叫過且平台沒回「沒有這個工具」;
# missing = 平台回「No such tool available」;none = 從沒呼叫過。只看 tool_use / tool_result 區塊,不看字串出現(同 2026-09-10 那三個洞)。
push_call_evidence() {
  local transcript="${1:-}"
  [ -n "$transcript" ] && [ -f "$transcript" ] || { echo none; return 0; }
  command -v python3 >/dev/null 2>&1 || {
    # 沒有 python3:退回舊的兩段式比對(只分得出 observed / none)
    if grep -qE '"type"[[:space:]]*:[[:space:]]*"tool_use"[^}]*"name"[[:space:]]*:[[:space:]]*"PushNotification"|"name"[[:space:]]*:[[:space:]]*"PushNotification"[^}]*"type"[[:space:]]*:[[:space:]]*"tool_use"' "$transcript" 2>/dev/null; then
      echo observed
    else
      echo none
    fi
    return 0
  }
  python3 - "$transcript" <<'PY' 2>/dev/null || echo none
import json, sys
# 兩趟:先只解析含 "PushNotification" 的行收呼叫 id(便宜的子字串過濾),再只解析含那些 id 的行看結果;依行序取最後一筆。
def blocks(line):
    try:
        content = (json.loads(line).get("message") or {}).get("content")
    except Exception:
        return []
    return [block for block in content if isinstance(block, dict)] if isinstance(content, list) else []
def text_of(content):
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        return " ".join(text_of(item.get("text") if isinstance(item, dict) else item) for item in content)
    return ""
calls = {}
with open(sys.argv[1], encoding="utf-8", errors="ignore") as fh:
    for index, line in enumerate(fh):
        if '"PushNotification"' in line:
            for block in blocks(line):
                if block.get("type") == "tool_use" and block.get("name") == "PushNotification" and isinstance(block.get("id"), str):
                    calls[block["id"]] = index
if not calls:
    print("none")
    sys.exit(0)
last = (max(calls.values()), "observed")
with open(sys.argv[1], encoding="utf-8", errors="ignore") as fh:
    for index, line in enumerate(fh):
        if '"tool_result"' not in line or not any(call_id in line for call_id in calls):
            continue
        for block in blocks(line):
            if block.get("type") == "tool_result" and block.get("tool_use_id") in calls:
                missing = bool(block.get("is_error")) and "No such tool available" in text_of(block.get("content"))
                if index >= last[0]:
                    last = (index, "missing" if missing else "observed")
print(last[1])
PY
}
PUSH_TRANSCRIPT="$TRANSCRIPT_PATH"
if [ -n "$AGENT_ID" ]; then
  PUSH_TRANSCRIPT=""
  if [ -n "$TRANSCRIPT_PATH" ] && [ -f "${TRANSCRIPT_PATH%.jsonl}/subagents/agent-${AGENT_ID}.jsonl" ]; then
    PUSH_TRANSCRIPT="${TRANSCRIPT_PATH%.jsonl}/subagents/agent-${AGENT_ID}.jsonl"
  fi
fi
PUSH_SURFACE_RAW=$(push_tool_surface "$PUSH_TRANSCRIPT")
PUSH_SURFACE="${PUSH_SURFACE_RAW%%:*}"
PUSH_SUBAGENT_RECORD=0
[ -n "$AGENT_ID" ] && PUSH_SUBAGENT_RECORD=1
case "$PUSH_SURFACE_RAW" in *:sidechain) PUSH_SUBAGENT_RECORD=1 ;; esac
PUSH_CALL_STATE=$(push_call_evidence "$PUSH_TRANSCRIPT")
PUSH_CALL_OBSERVED=0
[ "$PUSH_CALL_STATE" = "observed" ] && PUSH_CALL_OBSERVED=1
[ "$PUSH_CALL_OBSERVED" = "1" ] && NOTIFICATION_AVAILABLE=1
if [ "$PUSH_CALL_OBSERVED" = "0" ]; then
  [ "$PUSH_CALL_STATE" = "missing" ] && NOTIFICATION_AVAILABLE=0
  [ "$PUSH_SURFACE" = "removed" ] && NOTIFICATION_AVAILABLE=0
  [ "$PUSH_SUBAGENT_RECORD" = "1" ] && [ "$PUSH_SURFACE" != "present" ] && NOTIFICATION_AVAILABLE=0
fi
# 範圍(2026-11-21,工作包 E7;交接 process-audit 根因 8):從 WAKE_START_LINE 算起 = 最後一則 user 本人訊息或背景通知
# (lib/_turn_boundary.sh)。Stop hook 回饋不切 —— 舊寫法把回饋當成新回合,「推播 → 被別的 hook 擋 → 補正回覆」會被誤擋
# (11-18 17:27:04、17:27:15、18:06:40 三次,擋下前 9 到 54 秒其實已經推播過);背景通知照舊切,通知叫醒的回覆沒人在看。
if [ "$NOTIFICATION_AVAILABLE" = "1" ] && [ -n "$TRANSCRIPT_PATH" ] && [ -f "$TRANSCRIPT_PATH" ] && [ "${WAKE_START_LINE:-0}" -gt 0 ]; then
  # 長度一律算位元組(2026-11-21,E2-SIB 同族第 9 處):${#var} 在 UTF-8 語系算字、在 C 語系(正式環境)算位元組,
  # 同一則 100 個中文字的回覆,測試判「不實質」、正式環境判「實質」。照正式環境的意思固定成位元組。
  ASSISTANT_LEN=$(printf '%s' "$LAST_ASSISTANT" | wc -c | tr -d ' ')
  ASSISTANT_LEN=${ASSISTANT_LEN:-0}
  # Substantive trigger:長 reply OR 含 commit/ship/done/push keyword
  SUBSTANTIVE_RE='(commit|ship|push|done|完成|已 land|landed|merged|測試 PASS|verify gate PASS)'
  IS_SUBSTANTIVE=0
  if [ "$ASSISTANT_LEN" -gt "$SUBSTANTIVE_REPLY_BYTES" ]; then IS_SUBSTANTIVE=1; fi
  if grep -qiE "$SUBSTANTIVE_RE" <<< "$LAST_ASSISTANT"; then IS_SUBSTANTIVE=1; fi
  if [ "$IS_SUBSTANTIVE" = "1" ]; then
    # Check PushNotification tool call trace in this turn.
    # **必須是真的 tool_use block,不能只是字串出現**(2026-09-10 抓到的兩個洞之一):
    # 舊寫法 `grep -ciE 'PushNotification|"name":"PushNotification"'` 會被三種東西騙過 ——
    #   (1) 本 hook 自己寫進 transcript 的警告文字就含「PushNotification gap」→ 一旦警告過一次,
    #       之後每一 turn 都被自己的輸出遮蔽(實測:2026-09-10 07:17 之後五小時零 call,gate 全程靜音);
    #   (2) `ToolSearch` 的回傳結果會把整份工具 schema(含 "name": "PushNotification")貼進 transcript;
    #   (3) 我自己在回覆裡提到「PushNotification」也算。
    # 改成解析 transcript 的 content block:type=tool_use 且 name=PushNotification 才算。
    HAS_PUSH=0
    if command -v python3 >/dev/null 2>&1; then
      HAS_PUSH=$(TURN_START="$WAKE_START_LINE" python3 - "$TRANSCRIPT_PATH" <<'PY' 2>/dev/null || echo 0
import json, os, sys
start = int(os.environ.get("TURN_START", "0"))
count = 0
try:
    with open(sys.argv[1], encoding="utf-8", errors="ignore") as fh:
        for index, line in enumerate(fh, start=1):
            if index <= start or '"PushNotification"' not in line:
                continue
            try:
                record = json.loads(line)
            except Exception:
                continue
            message = record.get("message") or {}
            for block in message.get("content") or []:
                if isinstance(block, dict) and block.get("type") == "tool_use" and block.get("name") == "PushNotification":
                    count += 1
except Exception:
    pass
print(count)
PY
      )
    else
      # 沒有 python3 的環境:退回較緊的兩段式比對(同一行同時有 tool_use 與 name),仍比舊寫法窄
      HAS_PUSH=$(tail -n +$((WAKE_START_LINE+1)) "$TRANSCRIPT_PATH" 2>/dev/null | grep -E '"type"[[:space:]]*:[[:space:]]*"tool_use"' 2>/dev/null | grep -cE '"name"[[:space:]]*:[[:space:]]*"PushNotification"' 2>/dev/null)
    fi
    HAS_PUSH=${HAS_PUSH:-0}
    if [ "$HAS_PUSH" -eq 0 ]; then
      # 2026-09-06 升 BLOCKER(user 逐字:「你他媽完成回覆後的推播到底為何又不見了?到底要講幾百次?
      # 你他媽這個不是有定義在工作流程嗎?換言之不管是現在未來還是在任何環節任何 session,
      # 你他媽都應該要按照工作流程規範運行才對啊」)。
      # 原本只是 WARNING → 漏 call 時不擋 turn，於是同一條規則被反覆違反。
      # 依 memory/feedback_ssot_mechanical_p0_not_p1_warn_2026_05_27.md「SSOT canonical = 必 P0
      # BLOCKER 機械強制；禁 P1 WARN soft signal」升級。**只要求 call**，harness 自行決定要不要
      # 真的送出(terminal 有焦點時它會回「Not sent — redundant」，那仍算已 call)。
      CRITICAL_PUSH_GAP=1
      WARNINGS="${WARNINGS}\n  • PushNotification gap:current adapter 已宣告 push-notification capability，但本 turn substantive output 無 tool call trace。per memory/feedback_push_always_call.md，有能力時必 call；terminal-focused suppression 由 harness 自決。"
    fi
  fi
fi

# ── Mechanism 5: Peer transport discovery gap(2026-05-17 user-authorized)──
# Registry 宣告 peer 的 local/global discovery markers。本 mechanism 偵測:本 turn 含 active peer
# collaboration 意圖 AND 無任一 discovery marker trace AND 無撤回 → BLOCKER。
if [ "$PEER_CONTEXT_PRESENT" = "1" ] && [ -n "$TRANSCRIPT_PATH" ] && [ -f "$TRANSCRIPT_PATH" ] && [ "${LAST_USER_LINE:-0}" -gt 0 ]; then
  THIS_TURN_RAW=$(tail -n +$((LAST_USER_LINE+1)) "$TRANSCRIPT_PATH" 2>/dev/null)
  # Scope to assistant prose so commit messages, tool inputs, and historical citations do not
  # trigger the gate. Active intent requires an action verb adjacent to the resolved peer id.
  # 距離同 Mechanism 7:${U8C}{0,N}(N = 字數)+ LC_ALL=C(2026-11-21 E2-SIB;原本 .{0,N} 在正式環境只剩約三分之一)。
  PEER_INTENT_RE="(跟|找|請|問|用)${U8C}{0,5}${PEER_PROVIDER}${U8C}{0,30}(討論|比稿|辯論|確認|propose|送 brief|exec|review|做|看)|(啟|跑|執行|觸發|invoke|run|start|trigger|execute|propose|action|will|may|going to)${U8C}{0,15}(${PEER_PROVIDER}[-_ ]?(collab|exec|review)|dual-track)|@${PEER_PROVIDER} (DISCUSS|IMPLEMENT)|(派|dispatch|invoke|send to|送 brief|發給|propose) ${PEER_PROVIDER}|${PEER_PROVIDER}${U8C}{0,10}(做|跑|review)"
  PEER_INTENT=$(LC_ALL=C grep -ciE "$PEER_INTENT_RE" <<< "$LAST_ASSISTANT" 2>/dev/null)
  PEER_INTENT=${PEER_INTENT:-0}
  if [ "$PEER_INTENT" -gt 0 ]; then
    HAS_DISCOVERY=$(grep -cE "$PEER_DISCOVERY_RE" <<< "$THIS_TURN_RAW" 2>/dev/null)
    HAS_DISCOVERY=${HAS_DISCOVERY:-0}
    # 2026-05-27 expanded NEGATIVE indicators(retrospective / documentation / canonical-describe contexts):
    # 增加 markers that signal「描述 canonical / retrospective 紀念 anchor」not「啟 peer collab」。
    # Per AI-self-audit-unreliable canonical:擴 negative-list 不 loosen positive,品質保留。
    RETRACT_TRANSPORT_RE="(撤回 ${PEER_PROVIDER}|改用 cloud|Explore 替身|未走 Step 0\\.4|未跑 discovery|peer 通道斷|0 peer collab|沒要啟 peer|沒啟 peer|本 turn 純|純 git|純 verify|純文字|歷史 peer|cite previous|cite prior|引用 prior|描述 prior|無 peer (invocation|意圖|collab)|本 turn 無 peer|retrospective (anchor|reference|mention)|錨例|錨點|為例|是 supplementary|是 retrospective|documenting (canonical|skill)|skill 描述|skill 文檔|本輪 reply 提及.*是 retrospective|describing canonical|describe.*M31|M31.*真意|是 documentation|是 skill workflow 描述)"
    HAS_RETRACT_TRANSPORT=$(grep -cE "$RETRACT_TRANSPORT_RE" <<< "$LAST_ASSISTANT" 2>/dev/null)
    HAS_RETRACT_TRANSPORT=${HAS_RETRACT_TRANSPORT:-0}
    if [ "$HAS_DISCOVERY" -eq 0 ] && [ "$HAS_RETRACT_TRANSPORT" -eq 0 ]; then
      WARNINGS="${WARNINGS}\n  • Peer transport discovery 未跑(SKILL Step 0.4):本 turn 含 ${PEER_DISPLAY_NAME} collab 意圖但無 registry discovery marker。下輪先跑 discovery 確認 transport,禁憑印象選 cloud / Explore 替身。"
      CRITICAL_PEER_TRANSPORT=1
    fi
  fi
fi

# ── Mechanism 3: Repeated-topic detector(session-scope, M13/M19 trigger)──
#
# Threshold rationale(對齊 ≥ 3 家世界級 governance system,M8 binding)─────
#
# | 工具 | Threshold 哲學 | 對應本 hook |
# |------|---------------|-------------|
# | Bugsnag | occurrence count = 5 before alerting | trigger ≥ 5 |
# | PagerDuty | time-window dedup = 5 min | dedup window 30m(below) |
# | Datadog Watchdog | mean + 2σ outlier detection | dynamic threshold(≥ 100 baseline samples) |
# | ESLint | max-warnings = 10 | topic > 10 |
# | Sentry | alert frequency = 10 events/hour | topic > 10 |
# | SonarQube | cognitive complexity = 15(較寬)| topic upper bound reference |
#
# Threshold(共識下限,對齊 Bugsnag/ESLint/Sentry minimum):
# - Trigger phrase: ≥ 5(對齊 Bugsnag occurrence count 5)
# - Topic repeat: > 10(對齊 ESLint max-warnings 10 + Sentry alert freq 10)
# - Dedup count: ≥ 5(對齊 Bugsnag occurrence count 5;同 warning fired
#   ≥ 5 次 still 沒解 = 該 user 主動處理,inject 第 6 次仍無效)
#
# 動態門檻(2026-10-07 收掉原 TODO):本機遙測(opt-in)的 `self-audit-baseline-counts.jsonl` 最近 10000 筆
# 樣本 ≥ 100 時,門檻 = max(共識下限, ceil(baseline mean + 2σ))(Datadog Watchdog)—— 只會為了壓掉這位
# user 平常就很高的基線而往上調,不會比共識下限更敏感。樣本不足 / 遙測沒開 / 資料壞掉(計算腳本 fail
# closed)/ 腳本不在 → 共識下限。公式只有一份:`scripts/tools/calc-self-audit-baseline.mjs --thresholds`(M17)。
# Baseline capture mechanism 在本檔結尾(每 turn 寫 trigger/topic count 不論 fire 與否)。
TRIGGER_THRESHOLD=5
TOPIC_THRESHOLD=10
BASELINE_CALC="$PROJECT_DIR/scripts/tools/calc-self-audit-baseline.mjs"
if [ "$STATE_WRITES" = "1" ] && [ -f "$STATE_DIR/self-audit-baseline-counts.jsonl" ] \
  && [ -f "$BASELINE_CALC" ] && [ ! -L "$BASELINE_CALC" ]; then
  BASELINE_DYNAMIC=$(GOVERNANCE_STATE_DIR="$STATE_DIR" node "$BASELINE_CALC" --thresholds 2>/dev/null || true)
  if printf '%s' "$BASELINE_DYNAMIC" | grep -qE '^[0-9]+ [0-9]+ [0-9]+$'; then
    read -r _BASELINE_SAMPLES _DYNAMIC_TRIGGER _DYNAMIC_TOPIC <<< "$BASELINE_DYNAMIC"
    [ "$_DYNAMIC_TRIGGER" -gt "$TRIGGER_THRESHOLD" ] && TRIGGER_THRESHOLD="$_DYNAMIC_TRIGGER"
    [ "$_DYNAMIC_TOPIC" -gt "$TOPIC_THRESHOLD" ] && TOPIC_THRESHOLD="$_DYNAMIC_TOPIC"
  fi
fi
if [ -n "$TRANSCRIPT_PATH" ] && [ -f "$TRANSCRIPT_PATH" ]; then
  # 只數 user 本人的話,只在「user 剛說了新的一句、而且這一句有貢獻」時提醒(2026-12-14,BL-497;M37)。
  # 舊寫法拿最近 200 行裡每一筆 role=user 紀錄當「user 說的話」:背景通知、別的代理傳來的訊息、hook 回饋、注入全算進去,
  # 而且每次 Stop 都重算、重寫一次警告 —— 2026-12-13 晚上 user 睡著後只說過兩句,每則背景通知仍被注入
  # 「User trigger-phrase 累計 N 次」「Topic「hook」repeated Nx」,次數由 11 一路長到 47。
  # 判法:回合分類共用 lib/_turn_boundary.sh(human = user 本人);
  #   計數 = 最近 200 行裡的 human 紀錄;
  #   提醒 = 最後一個 human 之後還沒有背景通知 / 別的代理訊息 / hook 回饋(= 這一句之後的第一次 Stop),而且這一句本身含觸發字 / 該主題字。
  M3_TOTAL_LINES=$(wc -l < "$TRANSCRIPT_PATH" 2>/dev/null | tr -d ' ')
  M3_WINDOW_START=$(( ${M3_TOTAL_LINES:-0} - 199 ))
  [ "$M3_WINDOW_START" -lt 1 ] && M3_WINDOW_START=1
  M3_HUMAN_LINES=$(governance_turn_lines "$TURN_MARKS" human | awk -v s="$M3_WINDOW_START" '$1 >= s' | tr '\n' ' ')
  m3_texts() {  # stdin = transcript 的若干行;印出 user 訊息文字
    jq -R -r 'fromjson? | select(type == "object") | (.message? // {}) | .content? // empty
      | if type == "string" then . else (.[]? | select(type == "object") | .text? // empty | strings) end' 2>/dev/null
  }
  USER_MSGS=""
  if [ -n "${M3_HUMAN_LINES// /}" ]; then
    USER_MSGS=$(tail -n +"$M3_WINDOW_START" "$TRANSCRIPT_PATH" 2>/dev/null \
      | awk -v s="$M3_WINDOW_START" -v lines="$M3_HUMAN_LINES" \
          'BEGIN { n = split(lines, a, " "); for (i = 1; i <= n; i++) want[a[i]] = 1 } ((NR + s - 1) in want)' \
      | m3_texts)
  fi
  M3_LATEST_HUMAN=""
  M3_FRESH_HUMAN=0
  if [ "${LAST_USER_LINE:-0}" -gt 0 ] && [ "$LAST_USER_LINE" -gt "$(governance_turn_last "$TURN_MARKS" wake feedback)" ]; then
    M3_FRESH_HUMAN=1
    M3_LATEST_HUMAN=$(sed -n "${LAST_USER_LINE}p" "$TRANSCRIPT_PATH" 2>/dev/null | m3_texts)
  fi

  # Detect M13/M19-style trigger phrases repeated across turns
  TRIGGER_RE='(確保|永遠|不留待辦|不能漂移|沒例外|ensure|always|never|world-class|世界級)'
  TRIGGER_COUNT=$(grep -ciE "$TRIGGER_RE" <<< "$USER_MSGS" 2>/dev/null)
  TRIGGER_COUNT=${TRIGGER_COUNT:-0}

  if [ "$TRIGGER_COUNT" -ge "$TRIGGER_THRESHOLD" ] && [ "$M3_FRESH_HUMAN" = "1" ] \
    && grep -qiE "$TRIGGER_RE" <<< "$M3_LATEST_HUMAN"; then
    WARNINGS="${WARNINGS}\n  • User trigger-phrase 累計 ${TRIGGER_COUNT} 次(門檻 ${TRIGGER_THRESHOLD};M19 strong signal)。確認 /ensure-canonical 5-layer 全做完;若有任一 layer skip = 違反 M19。"
  fi

  # Same-topic repetition(quick keyword overlap heuristic)
  TOPIC_KEYWORDS=$(tr -s '[:space:]' '\n' <<< "$USER_MSGS" | \
    grep -iE '^(audit|prune|principles|trait|canonical|hook|skill|world-class|infra)$' | \
    sort | uniq -c | sort -rn | awk 'NR <= 3 { print }')
  TOP_COUNT=$(awk 'NR == 1 { print $1 }' <<< "$TOPIC_KEYWORDS")

  TOP_TOPIC=$(awk 'NR == 1 { print $2 }' <<< "$TOPIC_KEYWORDS")
  if [ -n "$TOP_COUNT" ] && [ "$TOP_COUNT" -gt "$TOPIC_THRESHOLD" ] && [ "$M3_FRESH_HUMAN" = "1" ] \
    && tr -s '[:space:]' '\n' <<< "$M3_LATEST_HUMAN" | grep -qixF "$TOP_TOPIC"; then
    WARNINGS="${WARNINGS}\n  • Topic「${TOP_TOPIC}」repeated ${TOP_COUNT}x — likely user 第 N 次提示同主題,可能 prior turns 落地不徹底。"
  fi

  # ── Mechanism 11: M33 stop-hook overfire reflex detection(2026-05-13 ship;原與 peer-reply-verify 同叫 Mechanism 4,2026-11-17 改編號)──
  #
  # M33 canonical(meta-patterns.md):AI 對連續 stop hook BLOCKER 自動 conservative-defer
  # 「下個 session」「context budget」「省工」反 pattern。Detect 雙條件:
  #   (a) Last assistant reply 含 defer keyword
  #   (b) Recent user msgs 含 push-back keyword(user 反覆催做完)
  # 兩條件成立 → WARN「revert next-session framing,continue work or be specific about prereq deliverable」
  # 2026-05-13 peer review fix:dedup 重複「下個 session」+ expand variants。
  # WARN 寫進功能狀態的 self-audit-warnings.jsonl,下一回合由 inject_pending_self_audit.sh 注入;
  # 2026-11-21 WP-06 以前綁遙測開關,預設關 = 永遠送不到(test_stop_self_audit.sh Test 109)。
  DEFER_RE='(下個 session|下次 session|下一個 session|下個工作 session|下一輪|context budget|context 不夠|上下文不夠|token budget|省 token|省工|next session|defer|留下次|留下個)'
  PUSHBACK_RE='(沒理由不做|繼續做下去|全部做完|繼續全部做完|馬不停蹄|繼續做不要停|繼續|做完|沒擔憂|沒原因)'
  if [ -n "$LAST_ASSISTANT" ] && [ -n "$USER_MSGS" ]; then
    HAS_DEFER=$(grep -cE "$DEFER_RE" <<< "$LAST_ASSISTANT" 2>/dev/null)
    HAS_DEFER=${HAS_DEFER:-0}
    HAS_PUSHBACK=$(grep -cE "$PUSHBACK_RE" <<< "$USER_MSGS" 2>/dev/null)
    HAS_PUSHBACK=${HAS_PUSHBACK:-0}
    if [ "$HAS_DEFER" -gt 0 ] && [ "$HAS_PUSHBACK" -gt 0 ]; then
      WARNINGS="${WARNINGS}\n  • M33 stop-hook overfire reflex:你 reply 含 defer keyword(${HAS_DEFER}x)且 user 已 push-back(${HAS_PUSHBACK}x「沒理由不做/繼續/做完」)。**真理由必具體 deliverable**(prereq 缺什麼 / 真技術 dead-end);否則 revert「下個 session」framing,撤回 claim + continue work。per meta-patterns.md M33。"
    fi
  fi

  # ── Baseline capture(每 turn always log trigger/topic counts,不論 fire)
  # 為 future dynamic threshold(mean + 2σ)累積 ground truth distribution。觀察用樣本 = 遙測(要 opt-in)。
  if [ "$STATE_WRITES" = "1" ]; then
    BASELINE_FILE="$STATE_DIR/self-audit-baseline-counts.jsonl"
    mkdir -p "$STATE_DIR" 2>/dev/null
    printf '{"ts":"%s","trigger":%d,"topic":%d,"fired":%s}\n' \
      "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
      "${TRIGGER_COUNT:-0}" \
      "${TOP_COUNT:-0}" \
      "$([ -n "$WARNINGS" ] && echo true || echo false)" \
      >> "$BASELINE_FILE" 2>/dev/null || true
  fi
fi

# Silent if nothing
[ -z "$WARNINGS" ] && exit 0

# Dedup(2026-05-01):若同樣 warning content 已連續寫 ≥ 5 次 entry,skip 本次
# 寫入 — 對齊 Bugsnag occurrence count = 5 哲學:同 warning fired ≥ 5 次仍沒解
# = 該 user 主動處理,inject 第 6 次仍無效。避免 inject 一直 echo 老 warning。
# 這份檔是功能狀態(WARN_STATE_DIR,見檔頭):讀寫都走 governance_runtime_file_path(拒 symlink / hard link / 非一般檔);
# 解析要 python3,放在 GOVERNANCE_TOOL_PROBE_SIDE_CHANNEL=1 的子 shell —— 寫不成只少一筆提醒,不改本回合的判定。
WARN_LOG=""
if [ -n "$WARN_STATE_DIR" ]; then
  WARN_LOG="$(GOVERNANCE_TOOL_PROBE_SIDE_CHANNEL=1
    export GOVERNANCE_TOOL_PROBE_SIDE_CHANNEL
    governance_runtime_file_path self-audit-warnings.jsonl "$WARN_STATE_DIR" 2>/dev/null)" || WARN_LOG=""
fi
if [ -n "$WARN_LOG" ] && [ -f "$WARN_LOG" ]; then
  WARN_HASH=$(printf '%b' "$WARNINGS" | governance_hash_prefix)
  RECENT_HASHES=$(tail -5 "$WARN_LOG" 2>/dev/null | \
    jq -r '.warnings // empty' 2>/dev/null | \
    while IFS= read -r w; do printf '%s' "$w" | governance_hash_prefix; done)
  DEDUP_COUNT=$(grep -c "^${WARN_HASH}$" <<< "$RECENT_HASHES" 2>/dev/null)
  DEDUP_COUNT=${DEDUP_COUNT:-0}
  if [ "$DEDUP_COUNT" -ge 5 ]; then
    exit 0
  fi
fi

# 永遠 log warnings(下 turn 透過 inject_pending_self_audit 看到)。功能狀態:不看遙測開關(檔頭)。
if [ -n "$WARN_STATE_DIR" ]; then
  governance_append_enforcement_record self-audit-warnings.jsonl \
    "$(printf '{"ts":"%s","warnings":%s}' \
      "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
      "$(printf '%b' "$WARNINGS" | jq -Rs .)")" || true
fi

# ── BLOCKER upgrade(2026-04-30):Mechanism 1 claim-verify gap 升 block ──
# Neutral Stop decision 經 adapter 轉為當前 provider native contract,強制 turn
# 不結束,AI 必先處理 reason 再能完成。這修補 100+ 次重複 failure:AI claim done →
# 下 turn user 才發現未修 → 我重發現 → 補修。
#
# 防 infinite loop:同一 claim hash 已 block 過 1 次 → 該 turn 不再 block(降 warn)。
# 假設同一 claim hash:assistant text 末 200 char 的 sha256 prefix。
if [ "${CRITICAL_CLAIM_VERIFY:-0}" = "1" ] && [ -n "$LAST_ASSISTANT" ]; then
  CLAIM_HASH=$(printf '%s' "${LAST_ASSISTANT: -200}" | governance_hash_prefix)
  LAST_BLOCKED_FILE="$STATE_DIR/.last-blocked-claim.txt"
  LAST_BLOCKED=""
  [ "$STATE_WRITES" = "1" ] && [ -f "$LAST_BLOCKED_FILE" ] && LAST_BLOCKED=$(cat "$LAST_BLOCKED_FILE" 2>/dev/null || echo "")

  if [ "$CLAIM_HASH" != "$LAST_BLOCKED" ]; then
    # 第一次 block,記 hash 防 loop
    [ "$STATE_WRITES" = "1" ] && { mkdir -p "$STATE_DIR" 2>/dev/null; echo "$CLAIM_HASH" > "$LAST_BLOCKED_FILE" 2>/dev/null || true; }
    REASON=$(printf '%s' \
      "🚨 CLAIM-VERIFY GAP BLOCKER:你 claim「verified / done / 完成」但本 turn 沒跑任何真驗證(型別 / 測試 / 閘 / 稽核 / 視覺)。立刻 (a) 跑對應驗證(型別證明 = npm run build:lib;本 repo 的 tsc -b 不檢查 DS 原始碼,不算),OR (b) 在本 turn 明確撤回 claim(打「撤回 claim」/「未驗證」)。否則 turn 不結束。" \
      "本機制 = M20 100+ 次 failure mode 升 BLOCKER(原 silent inject → block)。")
    governance_stop_block M1 "$REASON"
  fi
fi

# ── BLOCKER for Mechanism 10 自鎖後把動作推給 user(M36(b),2026-09-19)──
# 升級邏輯同 M1/M4:第一次 block 阻 turn,同 hash 降 warn 防 loop。
# 2026-12-14(BL-515):傳訊被拒沒換管道(CRITICAL_PEER_RELAY)走同一個出口與同一個 id;兩者同時成立時理由前後接起來。
if { [ "${CRITICAL_SELF_LOCK_HANDOFF:-0}" = "1" ] || [ "${CRITICAL_PEER_RELAY:-0}" = "1" ]; } && [ -n "$HANDOFF_SOURCE" ]; then
  LOCK_HASH=$(printf '%s' "${HANDOFF_SOURCE: -200}" | governance_hash_prefix)
  LAST_BLOCKED_LOCK_FILE="$STATE_DIR/.last-blocked-self-lock.txt"
  LAST_BLOCKED_LOCK=""
  [ "$STATE_WRITES" = "1" ] && [ -f "$LAST_BLOCKED_LOCK_FILE" ] && LAST_BLOCKED_LOCK=$(cat "$LAST_BLOCKED_LOCK_FILE" 2>/dev/null || echo "")
  if [ "$LOCK_HASH" != "$LAST_BLOCKED_LOCK" ]; then
    [ "$STATE_WRITES" = "1" ] && { mkdir -p "$STATE_DIR" 2>/dev/null; echo "$LOCK_HASH" > "$LAST_BLOCKED_LOCK_FILE" 2>/dev/null || true; }
    SELF_LOCK_LEAD="本輪(交辦 '!' 指令或叫 user 在對話框貼上的,含上一輪)有工具被擋,而你在回覆、推播或提問選項裡請 user 自己跑指令。"
    [ "${SELF_LOCK_DIRECT:-0}" = "1" ] && SELF_LOCK_LEAD="你在回覆、推播或提問選項裡把 git / npm / node / sh 指令交給 user 在自己的終端機或 '!' 跑 —— 不論本輪有沒有工具被擋,寫了 scope id 或「登入」字樣也不算豁免;唯一豁免是交出去的每一條都是互動登入 / 授權(gh auth login / gh auth refresh / npm login / npm adduser / gcloud auth login / claude 的 /login);請 user 把接手訊息貼進新 session 不算。user 要做的只有產品／UI／UX 真取捨、視覺基準「可以改」、發版同意與真 human-only(登入 / 付費 / 帳號權限);被平台鎖住的路徑先查 governance/memory/reference_auto_mode_sandbox_boundaries.md 第一節的等價做法(例:主資料夾切分支 / 同步 main 用兩樹更新自己做、被鎖的檔 skip-worktree;平台鎖住寫不進的 provider view 缺檔 → 報缺哪些與正本位置 packages/design-system/ds-canonical/<類>/<名稱>,不交指令 —— 與 session_start_governance_check.sh Check 13 / 14 同一個說法,BL-282)。"
    REASON=""
    [ "${CRITICAL_SELF_LOCK_HANDOFF:-0}" = "1" ] && REASON=$(printf '%s' \
      "🚨 SELF-LOCK HANDOFF BLOCKER(M36(b)):${SELF_LOCK_LEAD}先答 M36(b') 四問 — (1) 憑證真的缺嗎?(2) 體檢測的是真實需要的能力嗎?(3) 這條傳輸不通,有沒有已驗證可通的等價傳輸?(4) 鎖的主人是誰?自家 policy/schema/settings 有列 → 解自己的鎖走正常 PR;自家清單沒列卻仍 EPERM = 平台內建安全邊界,不試圖解鎖,改找不碰被鎖路徑的等價機制:git plumbing(update-ref -d / update-index --cacheinfo,只寫 .git 可寫區)、harness 檔案工具、index-authoritative generator。分類器擋下不是沙箱鎖:換一個指令做出同一個結果就是繞過 —— 停在該處,在完成報告寫明擋在哪一步與理由,也不轉交 user 代打。git / npm / node / sh 指令一律不交給 user 跑(不論 '!' 在不在沙箱外、不論本輪有沒有被擋);只有互動登入 / 授權例外。真 human-only 只有 AGENTS.md#canonical-decision-authority「Human-only boundaries」列的那幾類。做到了,或確認是真 human-only 邊界,才可結束 turn。" \
      "本機制 = M36(b) 從純散文升為 mechanical BLOCKER(2026-09-19;規則 2026-08-08 就立、2026-08-28 已明文禁指路 '!',仍於 2026-09-19 再犯且是 user 反問才發現;2026-11-28 擴充成交出 git / npm / node / sh 指令不論有沒有被擋都擋 —— 那次沒先試就交給 user,user:「我的工作不是用來幫你在終端機下指令的欸」)。")
    [ "${CRITICAL_PEER_RELAY:-0}" = "1" ] && REASON="${REASON}${REASON:+ }${PEER_RELAY_REASON}"
    governance_stop_block M10 "$REASON"
  fi
fi

# ── BLOCKER for Mechanism 10b 分類器擋下卻沒講(2026-11-18)── 升級邏輯同 M10:第一次擋,同 hash 降 warn 防 loop。
if [ "${CRITICAL_CLASSIFIER_SILENT:-0}" = "1" ] && [ -n "$LAST_ASSISTANT" ]; then
  SILENT_HASH=$(printf '%s' "${LAST_ASSISTANT: -200}" | governance_hash_prefix)
  LAST_BLOCKED_SILENT_FILE="$STATE_DIR/.last-blocked-classifier-silent.txt"
  LAST_BLOCKED_SILENT=""
  [ "$STATE_WRITES" = "1" ] && [ -f "$LAST_BLOCKED_SILENT_FILE" ] && LAST_BLOCKED_SILENT=$(cat "$LAST_BLOCKED_SILENT_FILE" 2>/dev/null || echo "")
  if [ "$SILENT_HASH" != "$LAST_BLOCKED_SILENT" ]; then
    [ "$STATE_WRITES" = "1" ] && { mkdir -p "$STATE_DIR" 2>/dev/null; echo "$SILENT_HASH" > "$LAST_BLOCKED_SILENT_FILE" 2>/dev/null || true; }
    governance_stop_block M10b "🚨 CLASSIFIER-SILENT BLOCKER(governance/memory/reference_auto_mode_sandbox_boundaries.md 第四節第 4 條「分類器擋下 = 停在該處並回報」):本 turn 有動作被 auto mode 分類器擋下,但回覆沒有交代。在回覆寫明:哪一個動作被擋、分類器給的理由、這件事因此停在哪裡;不換工具或寫法重做同一件事、不下一 turn 再試,也不把指令交給 user 去跑。"
  fi
fi

# ── BLOCKER for Mechanism 12 發版前機器可讀項目自我稽核(2026-11-21)── 不做同 hash 降級;本機制擋過一次之後,
# 那則 hook 回饋之前的推播 / 回覆不再重擋(範圍規則見 Mechanism 12 檔頭),所以不會死鎖。
if [ "${CRITICAL_RELEASE_SELF_AUDIT:-0}" = "1" ] && [ -n "${RSA_REASON:-}" ]; then
  governance_stop_block M12 "$RSA_REASON"
fi

# ── BLOCKER for Mechanism 13 該不該問(2026-11-21)── 防死鎖不靠遙測狀態檔:本回合的 hook 回饋裡已經有 2 則
# ASK-ROUTE BLOCKER(同一回合被本機制擋過兩次)→ 第三次起只留提醒(上面的 WARNINGS 下一回合注入),不再擋。
if [ -n "${ASK_ROUTE_REASON:-}" ]; then
  ASK_ROUTE_PRIOR=0
  if [ -n "${TRANSCRIPT_PATH:-}" ] && [ -f "${TRANSCRIPT_PATH:-}" ] && [ "${LAST_USER_LINE:-0}" -gt 0 ]; then
    ASK_FEEDBACK_LINES=$(governance_turn_lines "$TURN_MARKS" feedback | awk -v from="$LAST_USER_LINE" '$1 > from + 0' | tr '\n' ' ')
    if [ -n "$ASK_FEEDBACK_LINES" ]; then
      ASK_ROUTE_PRIOR=$(tail -n +$((LAST_USER_LINE + 1)) "$TRANSCRIPT_PATH" 2>/dev/null | LC_ALL=C awk -v base="$LAST_USER_LINE" \
        -v want=" $ASK_FEEDBACK_LINES" 'index(want, " " (NR + base) " ") && index($0, "ASK-ROUTE BLOCKER") { n++ } END { print n + 0 }')
      case "$ASK_ROUTE_PRIOR" in (''|*[!0-9]*) ASK_ROUTE_PRIOR=0 ;; esac
    fi
  fi
  if [ "$ASK_ROUTE_PRIOR" -lt 2 ]; then
    REASON=$(printf '%s\n%s\n%s' \
      "🚨 ASK-ROUTE BLOCKER(該不該問,AGENTS.md#canonical-decision-authority):這則回覆請 user 決定 / 裁決 / 點頭 / 選 / 看,同句同段卻沒有合法 scope id 與出處 ——" \
      "$ASK_ROUTE_REASON" \
      "處理:不屬集合的事由你自己判斷並負責(AGENTS.md「不得用問 user 代替工程判斷」),把句子改成已做的決定;產品取捨題先 grep DS 既有正本(M23 / propose-options 技能 Q0),查到答案就照它做、不問,查過真的沒有才同段寫「DS 查過:<spec 檔>:<行>」;真屬於集合的,同句寫出 scope id 原字(${ASK_ROUTE_ALLOWED})與出處(AGENTS.md#canonical-decision-authority / approval-evidence.mjs / release-workflow.json)。集合每次從這三處正本讀,本 hook 不帶清單。")
    governance_stop_block M13 "$REASON"
  fi
fi

# ── BLOCKER for Mechanism 8b 引原話當限制理由卻沒寫原題(2026-11-15)── 升級邏輯同 M10。
if [ "${CRITICAL_QUOTE_SCOPE:-0}" = "1" ] && [ -n "$LAST_ASSISTANT" ]; then
  QUOTE_HASH=$(printf '%s' "${LAST_ASSISTANT: -200}" | governance_hash_prefix)
  LAST_BLOCKED_QUOTE_FILE="$STATE_DIR/.last-blocked-quote-scope.txt"
  LAST_BLOCKED_QUOTE=""
  [ "$STATE_WRITES" = "1" ] && [ -f "$LAST_BLOCKED_QUOTE_FILE" ] && LAST_BLOCKED_QUOTE=$(cat "$LAST_BLOCKED_QUOTE_FILE" 2>/dev/null || echo "")
  if [ "$QUOTE_HASH" != "$LAST_BLOCKED_QUOTE" ]; then
    [ "$STATE_WRITES" = "1" ] && { mkdir -p "$STATE_DIR" 2>/dev/null; echo "$QUOTE_HASH" > "$LAST_BLOCKED_QUOTE_FILE" 2>/dev/null || true; }
    governance_stop_block M8b "🚨 QUOTE-SCOPE BLOCKER(M36a / feedback_propose_discipline.md Sub-rule 8):你拿 user 原話當不動 / 撤回 / 擱置的理由,補一行「原題:<那句原話回答的是哪一題>」,範圍只取字面最窄讀法(「不要改壞 X」≠「不要改 X」),原題撐不住這個限制就照規格做。"
  fi
fi

# ── BLOCKER for Mechanism 11b 額度當砍範圍的理由(2026-12-20,BL-664)── 防死鎖同 M13:本回合的 hook 回饋裡已經有
# [stop:M11q](同一回合被本機制擋過一次)→ 之後只留提醒(上面的 WARNINGS 下一回合注入),不再擋。
if [ "${CRITICAL_QUOTA_SCOPE:-0}" = "1" ]; then
  QUOTA_PRIOR=0
  if [ -n "${TRANSCRIPT_PATH:-}" ] && [ -f "${TRANSCRIPT_PATH:-}" ] && [ "${LAST_USER_LINE:-0}" -gt 0 ]; then
    QUOTA_FEEDBACK_LINES=$(governance_turn_lines "$TURN_MARKS" feedback | awk -v from="$LAST_USER_LINE" '$1 > from + 0' | tr '\n' ' ')
    if [ -n "$QUOTA_FEEDBACK_LINES" ]; then
      QUOTA_PRIOR=$(tail -n +$((LAST_USER_LINE + 1)) "$TRANSCRIPT_PATH" 2>/dev/null | LC_ALL=C awk -v base="$LAST_USER_LINE" \
        -v want=" $QUOTA_FEEDBACK_LINES" 'index(want, " " (NR + base) " ") && index($0, "[stop:M11q]") { n++ } END { print n + 0 }')
      case "$QUOTA_PRIOR" in (''|*[!0-9]*) QUOTA_PRIOR=0 ;; esac
    fi
  fi
  if [ "$QUOTA_PRIOR" -lt 1 ]; then
    governance_stop_block M11q "🚨 QUOTA-SCOPE BLOCKER(BL-664;AGENTS.md「分診與預算」+ governance/memory/feedback_orchestration_verify_before_scale.md「交接常備與額度」):回覆同一段同時寫了額度與砍範圍(${QUOTA_SCOPE_HITS% })。額度只決定何時交接,不決定做不做;已定的範圍先查原話。①②③ 照分診照做,額度用到約剩 1–3% 再完整交接(交出已完成的與剩餘清單);不拿額度當理由翻 user 已定的事。把那一段改成照做的說法。"
  fi
fi

# ── BLOCKER for Mechanism 4 peer-design-no-approval(2026-05-09 user-authorized + escalated)──
if [ "${CRITICAL_PEER_DESIGN_NO_APPROVAL:-0}" = "1" ] && [ -n "$LAST_ASSISTANT" ]; then
  DESIGN_HASH=$(printf '%s' "${LAST_ASSISTANT: -200}" | governance_hash_prefix)
  LAST_BLOCKED_DESIGN_FILE="$STATE_DIR/.last-blocked-design.txt"
  LAST_BLOCKED_DESIGN=""
  [ "$STATE_WRITES" = "1" ] && [ -f "$LAST_BLOCKED_DESIGN_FILE" ] && LAST_BLOCKED_DESIGN=$(cat "$LAST_BLOCKED_DESIGN_FILE" 2>/dev/null || echo "")
  if [ "$DESIGN_HASH" != "$LAST_BLOCKED_DESIGN" ]; then
    [ "$STATE_WRITES" = "1" ] && { mkdir -p "$STATE_DIR" 2>/dev/null; echo "$DESIGN_HASH" > "$LAST_BLOCKED_DESIGN_FILE" 2>/dev/null || true; }
    REASON=$(printf '%s' \
      "🚨 PEER-DESIGN-DECISION BLOCKER(M4 sub-check):本 turn 讀 ${PEER_DISPLAY_NAME} reply 並修改 ${PEER_DESIGN_TARGET:-packages/design-system/src}; canonical evidence domain=${PEER_DESIGN_DOMAIN:-unknown}, reason=${PEER_DESIGN_REASON:-UNKNOWN_POTENTIAL_UI_UX_DECISION}。工程 bug/refactor/test/governance/infra remediation 不需 human approval；真正 UI/UX SSOT 取捨需 exact target-bound decision，未知情況 fail closed。否則 turn 不結束。" \
      "本機制 = workflow violation 升級為 mechanical BLOCKER(2026-05-09 user-authorized,起因 commit 698ff58 v15.16 ship 沒拍板)。")
    governance_stop_block M4-design "$REASON"
  fi
fi

# ── BLOCKER for Mechanism 4 peer-verify gap(2026-05-09 user-authorized)──
# 升級邏輯同 Mechanism 1:第一次 block 阻 turn,降 warn for 同 hash 防 loop
if [ "${CRITICAL_PEER_VERIFY:-0}" = "1" ] && [ -n "$LAST_ASSISTANT" ]; then
  PEER_HASH=$(printf '%s' "${LAST_ASSISTANT: -200}" | governance_hash_prefix)
  LAST_BLOCKED_PEER_FILE="$STATE_DIR/.last-blocked-peer-${PEER_PROVIDER}.txt"
  LAST_BLOCKED_PEER=""
  [ "$STATE_WRITES" = "1" ] && [ -f "$LAST_BLOCKED_PEER_FILE" ] && LAST_BLOCKED_PEER=$(cat "$LAST_BLOCKED_PEER_FILE" 2>/dev/null || echo "")

  if [ "$PEER_HASH" != "$LAST_BLOCKED_PEER" ]; then
    [ "$STATE_WRITES" = "1" ] && { mkdir -p "$STATE_DIR" 2>/dev/null; echo "$PEER_HASH" > "$LAST_BLOCKED_PEER_FILE" 2>/dev/null || true; }
    REASON=$(printf '%s' \
      "🚨 PEER-VERIFY GAP BLOCKER(M4):本 turn 讀 ${PEER_DISPLAY_NAME} reply 但無走 Step 4.5(grep cite verify)/ 4.6(regression scan)/ 5(own-version 比稿)。立刻(a) grep 對 peer 引用 file:line verify,OR(b) 跑 tsc / hook tests regression,OR(c) 明寫「撤回採納 peer」/「未採納」。否則 turn 不結束。" \
      "本機制 = dual-track markdown rule 升 mechanical BLOCKER(2026-05-09 user-authorized)。")
    governance_stop_block M4-verify "$REASON"
  fi
fi

# ── BLOCKER for Mechanism 6 PushNotification gap(2026-09-06 user-authorized)──
# 升級邏輯同 M1/M4/M5:第一次 block 阻 turn,同 hash 降 warn 防 loop。
if [ "${CRITICAL_PUSH_GAP:-0}" = "1" ] && [ -n "$LAST_ASSISTANT" ]; then
  PUSH_HASH=$(printf '%s' "${LAST_ASSISTANT: -200}" | governance_hash_prefix)
  LAST_BLOCKED_PUSH_FILE="$STATE_DIR/.last-blocked-push.txt"
  PUSH_STREAK_FILE="$STATE_DIR/.blocked-push-streak.txt"
  LAST_BLOCKED_PUSH=""
  PUSH_STREAK=0
  [ "$STATE_WRITES" = "1" ] && [ -f "$LAST_BLOCKED_PUSH_FILE" ] && LAST_BLOCKED_PUSH=$(cat "$LAST_BLOCKED_PUSH_FILE" 2>/dev/null || echo "")
  [ "$STATE_WRITES" = "1" ] && [ -f "$PUSH_STREAK_FILE" ] && PUSH_STREAK=$(cat "$PUSH_STREAK_FILE" 2>/dev/null || echo 0)
  case "$PUSH_STREAK" in (*[!0-9]*|'') PUSH_STREAK=0 ;; esac
  # 2026-09-10:同 hash 就降 warn 的舊規則等於「回覆改一個字就能逃掉」——實測今天連續五小時零 call。
  # 改成:同一段回覆最多擋 3 次(改寫也照擋),第 4 次才降 warn 防死鎖。真的 call 過就整個重置。
  if [ "$PUSH_HASH" != "$LAST_BLOCKED_PUSH" ] || [ "$PUSH_STREAK" -lt 3 ]; then
    if [ "$PUSH_HASH" = "$LAST_BLOCKED_PUSH" ]; then PUSH_STREAK=$((PUSH_STREAK + 1)); else PUSH_STREAK=1; fi
    [ "$STATE_WRITES" = "1" ] && { mkdir -p "$STATE_DIR" 2>/dev/null; echo "$PUSH_HASH" > "$LAST_BLOCKED_PUSH_FILE" 2>/dev/null || true; echo "$PUSH_STREAK" > "$PUSH_STREAK_FILE" 2>/dev/null || true; }
    REASON=$(printf '%s' \
      "🚨 PUSH-NOTIFICATION BLOCKER(M6):本 turn 是 substantive output 但沒有 PushNotification tool call trace。" \
      "工作流程規範(memory/feedback_push_always_call.md):registered runtime 具 push-notification capability 時,substantive turn 結尾**必 call**。" \
      "立刻 call PushNotification(一行、200 字內、講對方現在會想知道的事)。harness 若因 terminal 有焦點回「Not sent — redundant」仍算已 call,不必重試。否則 turn 不結束。" \
      "你的工具清單若真的沒有 PushNotification:照樣呼叫一次,平台回「No such tool available」就是這個 runtime 沒有它的直接證據,之後不再要求(BL-533 A#3)。")
    governance_stop_block M6 "$REASON"
  fi
fi

# ── BLOCKER for Mechanism 5 peer-transport-discovery(2026-05-17 user-authorized)──
if [ "${CRITICAL_PEER_TRANSPORT:-0}" = "1" ] && [ -n "$LAST_ASSISTANT" ]; then
  TRANSPORT_HASH=$(printf '%s' "${LAST_ASSISTANT: -200}" | governance_hash_prefix)
  LAST_BLOCKED_TRANSPORT_FILE="$STATE_DIR/.last-blocked-transport.txt"
  LAST_BLOCKED_TRANSPORT=""
  [ "$STATE_WRITES" = "1" ] && [ -f "$LAST_BLOCKED_TRANSPORT_FILE" ] && LAST_BLOCKED_TRANSPORT=$(cat "$LAST_BLOCKED_TRANSPORT_FILE" 2>/dev/null || echo "")
  if [ "$TRANSPORT_HASH" != "$LAST_BLOCKED_TRANSPORT" ]; then
    [ "$STATE_WRITES" = "1" ] && { mkdir -p "$STATE_DIR" 2>/dev/null; echo "$TRANSPORT_HASH" > "$LAST_BLOCKED_TRANSPORT_FILE" 2>/dev/null || true; }
    REASON=$(printf '%s' \
      "🚨 PEER-TRANSPORT-DISCOVERY BLOCKER(M5):本 turn 含 ${PEER_DISPLAY_NAME} collab 意圖但無 registry discovery marker trace。SKILL Step 0.4 強制 local/global discovery 在啟 peer 前。立刻 (a) 驗證 registered peer CLI ${PEER_CLI},OR (b) 明寫「撤回 peer / 改用 cloud / Explore 替身」+ 解釋為何不走 local。否則 turn 不結束。" \
      "本機制 = 防 2026-05-17 失憶 anti-pattern(嘗試 sudo install / 繞 M28 direct-main 或未授權 merge / Explore 替身),user-authorized markdown SKILL.md L42-58 升 mechanical BLOCKER。")
    governance_stop_block M5 "$REASON"
  fi
fi

# ── BLOCKER for Mechanism 7 completeness-claim-without-scan(2026-06-03 user-authorized)──
if [ "${CRITICAL_COMPLETENESS:-0}" = "1" ] && [ -n "$LAST_ASSISTANT" ]; then
  COMPLETE_HASH=$(printf '%s' "${LAST_ASSISTANT: -200}" | governance_hash_prefix)
  LAST_BLOCKED_COMPLETE_FILE="$STATE_DIR/.last-blocked-completeness.txt"
  LAST_BLOCKED_COMPLETE=""
  [ "$STATE_WRITES" = "1" ] && [ -f "$LAST_BLOCKED_COMPLETE_FILE" ] && LAST_BLOCKED_COMPLETE=$(cat "$LAST_BLOCKED_COMPLETE_FILE" 2>/dev/null || echo "")
  if [ "$COMPLETE_HASH" != "$LAST_BLOCKED_COMPLETE" ]; then
    [ "$STATE_WRITES" = "1" ] && { mkdir -p "$STATE_DIR" 2>/dev/null; echo "$COMPLETE_HASH" > "$LAST_BLOCKED_COMPLETE_FILE" 2>/dev/null || true; }
    REASON=$(printf '%s' \
      "🚨 COMPLETENESS-CLAIM-WITHOUT-SCAN BLOCKER(M7,2026-06-03 user-authorized):你宣告「全做完/全部完成」+ 本 turn 實質多檔改動,但無「全庫掃描」證據。per self-verify.md Pre-final + M10「改一處看三處」+ mindset #6:宣告全做完前必先自己跑 (1) DS-wide stale-ref grep(對你改的東西掃連帶 reference)(2) claim-verify 表(每『done』對應證據)。立刻補跑 OR 把『全做完』改成『核心做完,完整性掃描待跑』。否則 turn 不結束。" \
      "本機制起因:重複 failure — user 每次問『真的全做完?』我才補掃出 loose end(CF model 漏 3 ref / iceberg)。觸發器改成『宣告完成』本身,非 user pushback。")
    governance_stop_block M7 "$REASON"
  fi
fi

# ── BLOCKER for Mechanism 7c deep-audit coverage(2026-07-12 user-authorized)──
if [ "${CRITICAL_DEEPAUDIT_COVERAGE:-0}" = "1" ] && [ -n "$LAST_ASSISTANT" ]; then
  DACOV_HASH=$(printf '%s' "${LAST_ASSISTANT: -200}" | governance_hash_prefix)
  LAST_BLOCKED_DACOV_FILE="$STATE_DIR/.last-blocked-deepaudit-coverage.txt"
  LAST_BLOCKED_DACOV=""
  [ "$STATE_WRITES" = "1" ] && [ -f "$LAST_BLOCKED_DACOV_FILE" ] && LAST_BLOCKED_DACOV=$(cat "$LAST_BLOCKED_DACOV_FILE" 2>/dev/null || echo "")
  if [ "$DACOV_HASH" != "$LAST_BLOCKED_DACOV" ]; then
    [ "$STATE_WRITES" = "1" ] && { mkdir -p "$STATE_DIR" 2>/dev/null; echo "$DACOV_HASH" > "$LAST_BLOCKED_DACOV_FILE" 2>/dev/null || true; }
    COVERAGE_OUTPUT=$(run_deep_audit_coverage_verify 2>/dev/null || true)
    GAPLINE=$(awk '/個 dim-證據缺口/ && !found { print; found=1 }' <<< "$COVERAGE_OUTPUT")
    REASON=$(printf '%s' \
      "🚨 DEEP-AUDIT-COVERAGE BLOCKER(M7c,2026-07-12 user-authorized「不抽樣不偷懶…現在和未來可以確保嗎」):你宣告 deep audit 完成,但 neutral evidence verifier 未通過 — ${GAPLINE:-immutable run 的 91 dim / component 證據未閉合}。禁宣稱 done。跑 node scripts/tools/verify-deep-audit-coverage.mjs --self-provider ${SELF_PROVIDER} 看缺哪些；provider set 與本次 second-opinion disposition 只由 active immutable manifest 決定。填完 Git-owned governance-runtime/evidence/deep-audit 內的 judgment / deterministic / hook-residue / ci-enforced / component-a1b 證據才可宣稱；OR 明寫『核心做完,dim 覆蓋待補』。否則 turn 不結束。" \
      "本機制起因:本 session AI 漏跑 91 dim 裡 deterministic 24 + judgment 26 + hook 39 + CI 2 四層,只做 claim-vs-code + 反應式補,user 憤怒。觸發器 = 宣告 deep audit 完成本身。")
    governance_stop_block M7c "$REASON"
  fi
fi


# ── BLOCKER for Mechanism 16 重送同一段內容(2026-12-16)── 放最後:別的機制要擋的先擋(它們的處理寫在自己的訊息裡)。
# 防死鎖不靠遙測狀態檔:本回合的 hook 回饋裡已經有 2 則 RESEND BLOCKER → 第三次起只留提醒(上面的 WARNINGS 下一回合注入)。
if [ -n "${RESEND_REASON:-}" ]; then
  RESEND_PRIOR=0
  if [ -n "${RESEND_FEEDBACK_LINES:-}" ]; then
    RESEND_PRIOR=$(tail -n +$((LAST_USER_LINE + 1)) "$TRANSCRIPT_PATH" 2>/dev/null | LC_ALL=C awk \
      -v want="${RESEND_FEEDBACK_LINES} " 'index(want, " " NR " ") && index($0, "RESEND BLOCKER") { n++ } END { print n + 0 }')
    case "$RESEND_PRIOR" in (''|*[!0-9]*) RESEND_PRIOR=0 ;; esac
  fi
  if [ "$RESEND_PRIOR" -lt 2 ]; then
    governance_stop_block M16 "🚨 RESEND BLOCKER(propose-options 技能「一題只答一次」第 4 點):${RESEND_REASON}處理:下一則不要再寫一次;有要更正的,只送改過的那幾句、開頭標明「更正」;沒有要更正的,只寫「同上一則。」。"
  fi
fi

# ── BLOCKER for Mechanism 17 擋下或推播之後的續跑太長(2026-12-16)── 在 Mechanism 16 之後:逐行重送的先由 16 擋(原因指得出哪一行)。
# 防死鎖同 16:本回合的 hook 回饋裡已經有 2 則 REDO BLOCKER → 第三次起只留提醒。
if [ -n "${REDO_REASON:-}" ]; then
  REDO_PRIOR=0
  if [ -n "${REDO_FEEDBACK_LINES:-}" ]; then
    REDO_PRIOR=$(tail -n +$((WAKE_START_LINE + 1)) "$TRANSCRIPT_PATH" 2>/dev/null | LC_ALL=C awk \
      -v want="${REDO_FEEDBACK_LINES} " 'index(want, " " NR " ") && index($0, "REDO BLOCKER") { n++ } END { print n + 0 }')
    case "$REDO_PRIOR" in (''|*[!0-9]*) REDO_PRIOR=0 ;; esac
  fi
  if [ "$REDO_PRIOR" -lt 2 ]; then
    governance_stop_block M17 "🚨 REDO BLOCKER(propose-options 技能「一題只答一次」第 4 點):${REDO_REASON}處理:已經送出的不用重送,下一則不要再寫字(要寫只寫一句,不超過一行);以後先寫完回覆、最後才推播。"
  fi
fi

exit 0
