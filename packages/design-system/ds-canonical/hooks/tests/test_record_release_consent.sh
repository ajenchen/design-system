#!/bin/bash
# test_record_release_consent.sh — 發版同意 receipt hook
#
# 2026-09-20 第二次改寫。綁定對象的演進與理由見 hook 檔頭;本測試只釘住**行為**:
#   · 判準與 agent 手動落地共用同一份(infra/governance/release-workflow.json)
#   · 同意綁「預覽內容」,不綁 commit 也不綁分支 → 換分支、加 commit 都不必重講
#   · 問句不記錄**也不撤回**,而且必須出聲(靜默丟棄是 user 連續暴怒的直接原因)
#   · 否定詞要帶發版受詞:「不要發生問題」不得被當成撤回
#   · A-不-A 問句「要不要發版」字面內嵌「不要發版」,不得被當成撤回
#   · 只是提到發版(上次發版後的異動 / 已發布的元件)不落地也不撤回、要出聲;「先不發版」「延後發版」這類是撤回
#   · 不是 user 打的 prompt(排程、代理、別的 session)也會觸發本 hook:對話紀錄那一筆寫明不是 user 打的 → 不落地、要出聲;
#     那一筆還沒寫進紀錄(實測平常就是這樣)→ 只暫存,release:auto 對過才算;沒有 prompt_id → 不落地、要出聲(第 18 格,2026-12-18)
#
# **隔離**:先前版本 `TMP=$(mktemp -d)` 沒有守衛,沙箱裡 mktemp 失敗回空 → `cd ""` 留在真 repo
# → 測試把 user 真正的同意收據覆寫/刪除(2026-09-20 實際發生三次)。現在兩道:
#   1. mktemp 結果必須非空且是目錄,否則整支測試 fail(不是靜默繼續)
#   2. GOVERNANCE_RELEASE_CONSENT_DIR 導向沙箱,並在最後**驗證真 repo 的收據沒被動過**
set -u
HOOK="$(cd "$(dirname "$0")/.." && pwd)/record_release_consent.sh"
# tests → hooks → ds-canonical → design-system → packages → repo 根:五層。2026-12-03 前寫成四層(= packages/),
# 第 12 格比的是不存在的 packages/.git/…,真 repo 收據被動到也照樣綠(對照組零證據;BL-014 實作時發現)。
REPO_ROOT="$(cd "$(dirname "$0")/../../../../.." && pwd)"
[ -d "$REPO_ROOT/.git" ] || [ -f "$REPO_ROOT/.git" ] || { echo "  FAIL  REPO_ROOT 不是 repo 根($REPO_ROOT)—— 第 12 格的隔離對照會變成空比對"; exit 1; }
REAL_CONSENT="$REPO_ROOT/.git/governance-runtime/release-consent"
PASS=0; FAIL=0

# 帶明確樣板:macOS 的 mktemp 在無樣板時走 confstr 暫存目錄(不吃 TMPDIR),沙箱下會 EPERM
# 而回空字串 —— 那正是先前 `cd ""` 留在真 repo 的原因(失敗索引有記)。
TMP=$(mktemp -d "${TMPDIR:-/tmp}/consent-hook-test.XXXXXX" 2>/dev/null || echo "")
if [ -z "$TMP" ] || [ ! -d "$TMP" ]; then
  echo "  FAIL  mktemp -d 沒有給出可用目錄 —— 沒有隔離就不准往下跑(會動到真 repo 的同意收據)"
  exit 1
fi
export GOVERNANCE_RELEASE_CONSENT_DIR="$TMP/consent"
FILE="$GOVERNANCE_RELEASE_CONSENT_DIR/current.json"
# 對話紀錄的資料夾也導進沙箱(來源核對用;不得讀到本機真的對話紀錄)
export GOVERNANCE_TRANSCRIPT_ROOTS="$TMP/transcripts"
mkdir -p "$GOVERNANCE_TRANSCRIPT_ROOTS/proj"
SESSION="consent-hook-test-session"

# 真 repo 收據的事前指紋(最後要驗它沒被動過)
real_fingerprint() { ls -1 "$REAL_CONSENT" 2>/dev/null | sort | shasum -a 256 | cut -d' ' -f1; }
REAL_BEFORE=$(real_fingerprint)

cd "$TMP" && git init -q . && git config user.email t@t && git config user.name t \
  && git commit -q --allow-empty -m init && git switch -q -c claude/feature

# run_as <來源> <prompt>:照 Claude Code 的形狀送 stdin(prompt + prompt_id + session_id + transcript_path)。
#   human     = user 本人打的,而且快照裡已經有那一筆(來源欄位 turnOrigin human)—— 第 1–17 格都用這個,只驗語言判準與收據;
#   scheduled = 排程觸發(事故那一型:isMeta、promptSource system、turnOrigin scheduled、wakeupSource),快照裡有那一筆;
#   later     = 快照裡還沒有那一筆(2.1.347 實測:hook 跑完 harness 才寫那一筆;平常就是這樣);
#   noref     = stdin 沒有 prompt_id / session_id(舊版入口)。
#   紀錄的每一筆都帶 timestamp(Claude Code 紀錄的實際形狀):帶編號的落地對到那一則後,要靠它排出「之後 user 有沒有再撤回」
#   (release-orchestrator.mjs numberedConsentChecks;沒有時間 = 量不到、不放行)。
N=0
run_as() {
  N=$((N+1)); PID="prompt-$N-fixture"; SNAP="$TMP/snap-$N.jsonl"
  case "$1" in
    human) printf '%s' "$2" | jq -Rsc --arg id "$PID" \
      '. as $t | {type:"user",timestamp:(now|todate),promptId:$id,turnPromptId:$id,promptSource:"sdk",turnOrigin:"human",origin:{kind:"human"},message:{role:"user",content:$t}}' > "$SNAP" ;;
    scheduled) jq -cn --arg id "$PID" --arg t "$2" \
      '{type:"user",timestamp:(now|todate),isMeta:true,promptId:$id,turnPromptId:$id,promptSource:"system",turnOrigin:"scheduled",wakeupSource:"schedule_wakeup",message:{role:"user",content:$t}}' > "$SNAP" ;;
    *) : > "$SNAP" ;;
  esac
  if [ "$1" = noref ]; then
    printf '{"prompt":%s}' "$(printf '%s' "$2" | jq -Rs .)" | bash "$HOOK"
  else
    printf '%s' "$2" | jq -Rsc --arg id "$PID" --arg s "$SESSION" --arg tx "$SNAP" '{prompt:.,prompt_id:$id,session_id:$s,transcript_path:$tx}' | bash "$HOOK"
  fi
}
run() { run_as human "$1"; }
check() { if [ "$2" = "yes" ] && [ -f "$3" ]; then echo "  PASS  $1"; PASS=$((PASS+1));
          elif [ "$2" = "no" ] && [ ! -f "$3" ]; then echo "  PASS  $1"; PASS=$((PASS+1));
          else echo "  FAIL  $1"; FAIL=$((FAIL+1)); fi; }
assert() { if [ "$2" = "0" ]; then echo "  PASS  $1"; PASS=$((PASS+1)); else echo "  FAIL  $1"; FAIL=$((FAIL+1)); fi; }

# 1. A-不-A 問句:不記錄
run "要不要發版?" >/dev/null; check "1. 「要不要發版?」→ 不落地" no "$FILE"
# 2. 而且必須**出聲**(靜默丟棄 = user 以為自己授權了)
run "要不要發版?" 2>/dev/null | grep -q "未記錄為同意"; assert "2. 問句必須印出「未記錄為同意」" $?
# 3. 明確同意 → 落地
run "可以發版了" >/dev/null; check "3. 「可以發版了」→ 落地" yes "$FILE"
# 4. 綁的是預覽內容,不是 commit / 分支
grep -q '"schemaVersion": 3' "$FILE" 2>/dev/null && grep -q '"productDigest"' "$FILE" 2>/dev/null
assert "4. receipt 綁預覽內容指紋(schemaVersion 3 + productDigest)" $?
# 5. 否定 → 撤回
run "先不要發版,我再看看" >/dev/null; check "5. 「先不要發版」→ 撤回" no "$FILE"
# 5b–5d. 同一則後面還貼了 5 萬多字(超過 128 KiB = 單一參數上限):改前原話放參數、整支起不來 —— 同意記不下;
#   撤回沒做成,卻回「本來就沒有有效同意」(同意其實還在)。5d = 撤回那一步起不來時,不得再說成「沒有同意」。
LONG_PASTE="$(awk 'BEGIN { for (i = 1; i <= 1650; i++) print "這一列是貼上來的其他內容,跟這次要判的事沒有關係,第 " i " 列" }')"
run "$(printf '可以發版了\n\n%s' "$LONG_PASTE")" >/dev/null; check "5b. 「可以發版了」後面貼了 5 萬多字 → 落地" yes "$FILE"
run "可以發版了" >/dev/null  # 5c 的前提自己備好(5b 沒落地時,「沒有檔」會變成空證據)
OUT5=$(run "$(printf '先不要發版,我再看看\n\n%s' "$LONG_PASTE")")
check "5c. 「先不要發版」後面貼了 5 萬多字 → 撤回" no "$FILE"
grep -q "已撤回發版同意" <<<"$OUT5"; assert "5c-2. 而且說的是已撤回,不是「本來就沒有有效同意」" $?
printf 'process.exit(1)\n' > "$TMP/broken-orch.mjs"
sed -e "s#^REPO_ROOT=.*#REPO_ROOT=\"$REPO_ROOT\"#" -e "s#^ORCH=.*#ORCH=\"$TMP/broken-orch.mjs\"#" "$HOOK" > "$TMP/broken-hook.sh"
OUT5=$(HOOK="$TMP/broken-hook.sh"; run "先不要發版")
grep -q "撤回沒有做成" <<<"$OUT5" && ! grep -q "本來就沒有有效同意" <<<"$OUT5"; assert "5d. 撤回那一步起不來 → 說撤回沒有做成,不說「本來就沒有有效同意」" $?
# 6. 否定詞必須帶發版受詞:「不要發生問題」不是撤回
run "發版吧,但不要發生問題" >/dev/null; check "6. 「不要發生問題」不得被當成撤回" yes "$FILE"
# 7. A-不-A 問句不得撤回既有同意(字面內嵌「不要發版」)
run "要不要發版?" >/dev/null; check "7. 「要不要發版?」不得撤回既有同意" yes "$FILE"
# 8. 換一條分支:同一份預覽內容 → 同意仍然成立(**user 不必重講**)
git switch -q -c claude/another-branch
run "隨便講點別的" >/dev/null; check "8. 換分支後同意仍在(綁內容不綁分支)" yes "$FILE"
# 9. 主張早就同意過(帶問號)→ 仍算同意
rm -f "$FILE"
run "我他媽到底要講幾次發版?" >/dev/null; check "9. 「到底要講幾次發版?」→ 算同意" yes "$FILE"
# 9b. **detached HEAD**(GitHub Actions 的常態)—— 本機永遠在有名字的分支上,所以這一面
#     在本機永遠測不到。2026-09-20 就是這樣:本機 12/12 綠,hooks-linux 六格紅。
rm -f "$FILE"
git switch -q --detach HEAD
run "發版" >/dev/null; check "9b. detached HEAD 仍能落地(branch 只是出處紀錄)" yes "$FILE"
git switch -q claude/another-branch

# 9c. **條件 / 延後**的說法不得落地,而且必須出聲(2026-09-21 對抗稽核:
#     先前這類會被判成「現在就發版」並寫出有效收據 —— 連 SSOT 自己存的 userVerbatim 都會)
rm -f "$FILE"
run "等我看完預覽再發版" >/dev/null; check "9c. 「等我看完預覽再發版」→ 不落地" no "$FILE"
run "等我看完預覽再發版" 2>/dev/null | grep -q "條件或延後"; assert "9d. 條件句必須印出「條件或延後」" $?
# 9e. 純問句那條路(先前沒覆蓋,把 SSOT 的問句判準停用它照樣全綠)
run "現在可以發版嗎?" >/dev/null; check "9e. 「現在可以發版嗎?」→ 不落地" no "$FILE"
run "發版" >/dev/null; check "9f. 「發版」→ 落地" yes "$FILE"

# 9g–9k. 只是提到發版 / 否定 / 延後(2026-11-21 RC-LANG-FP:先前這幾句都判成同意,hook 會寫出有效收據)。
#   提到:不撤回既有同意、不落地,而且要出聲;句子取自 user 2026-09-26 / 10-27 原話(全文鎖在 scripts/tests/test-release-consent.mjs 5h)。
MENTION="確保所有包括自上次發版後的異動都是追根究柢的增刪改"
run "$MENTION" >/dev/null; check "9g. 只是提到「…自上次發版後的異動…」→ 不撤回既有同意" yes "$FILE"
run "$MENTION" 2>/dev/null | grep -q "只是提到.*未記錄為同意"; assert "9h. 只是提到必須印出「只是提到…未記錄為同意」" $?
rm -f "$FILE"
run "$MENTION" >/dev/null; check "9i. 只是提到 → 不落地" no "$FILE"
run "還原已發布的 Button tertiary xs" >/dev/null; check "9j. 「還原已發布的 Button tertiary xs」→ 不落地" no "$FILE"
for NEG in 先不發版 這次不發版 延後發版 還不能發版; do
  run "發版" >/dev/null; check "9k. 前置:「發版」→ 落地(下一格才不是空跑)" yes "$FILE"
  run "${NEG}" >/dev/null; check "9k. 「${NEG}」→ 撤回既有同意" no "$FILE"
done
run "發版" >/dev/null; check "9l. 「發版」→ 落地(後面的格子要用)" yes "$FILE"
# 9m. 照 mention 訊息「直接說「發版」即可」連引號一起打出來,必須落地 —— 否則 user 永遠在同一句訊息裡繞圈
#     (RC-LANG-FP 規格核對必修 2;判準兩面在 scripts/tests/test-release-consent.mjs 5h)。
rm -f "$FILE"
run "「發版」" >/dev/null; check "9m. 連引號打「發版」→ 落地(不得又判只是提到)" yes "$FILE"

# 10. 判準來自 SSOT,不是 hook 自己寫的 regex
grep -q "release-consent-language.mjs" "$HOOK"; assert "10. hook 消費共用判準(不自己寫 regex)" $?
grep -qE "grep -qE '\(發版\|" "$HOOK"; [ $? -ne 0 ]; assert "11. hook 內不得殘留自己的同意詞 regex" $?

# 11b. hook 落地的收據必須自報出處 —— 不得跟 agent 手動落地混為一談(2026-09-21)。
# 兩條路的判準相同,但可信度不同:前者是 user 當場打進對話的字,後者是 agent **宣稱** user 說過。
grep -q -- "--source hook-user-prompt" "$HOOK"; assert "11b. hook 落地自報出處(--source hook-user-prompt)" $?

# 13. 輸出外殼(BL-014 / BL-130,2026-12-03):registrations.json 登記本 hook 為 outputMode governance-context,
#     入口(scripts/run-provider-hook.mjs → interpretProviderHookChildResult)只收 {"governanceContext":{hookEventName,message}}。
#     改前直接 echo 中文 → 入口判 PROVIDER_HOOK_CHILD_RESULT_INTEGRITY_FAILURE:exit-0,提示沒送到、這次檢查記成沒做。
#     每一種會出聲的判定都拿同一支判定函式驗;改前這幾格全紅(交件報告附改前輸出)。
TRANSPORT="$REPO_ROOT/scripts/lib/provider-hook-output-transport.mjs"
# 判定腳本寫成檔再跑:harness 規定 canonical shell 不得用 node -e / stdin 程式碼(harness-source-inventory.mjs hasForbiddenNodeShellCode)
ENVELOPE_CHECK="$TMP/envelope-check.mjs"
cat > "$ENVELOPE_CHECK" <<'MJS'
import { readFileSync } from 'node:fs'
const { interpretProviderHookChildResult } = await import(process.argv[2])
const stdout = readFileSync(0, 'utf8')
const r = interpretProviderHookChildResult({ status: 0, outputMode: 'governance-context', event: 'UserPromptSubmit', stdout, stderr: '' })
if (r.kind !== 'governance-context' || !r.message.includes(process.argv[3])) process.exit(1)
MJS
envelope_ok() { # stdin = hook stdout;回 0 = 入口會把它當 governance-context 送出
  node "$ENVELOPE_CHECK" "$TRANSPORT" "$1" 2>/dev/null
}
rm -f "$FILE"
run "要不要發版?" 2>/dev/null | envelope_ok "未記錄為同意"; assert "13a. 問句的提示是合格的 governanceContext 外殼" $?
run "等我看完預覽再發版" 2>/dev/null | envelope_ok "條件或延後"; assert "13b. 條件句的提示是合格外殼" $?
run "$MENTION" 2>/dev/null | envelope_ok "只是提到"; assert "13c. 只是提到的提示是合格外殼" $?
run "發版" 2>/dev/null | envelope_ok "已記錄發版同意"; assert "13d. 落地成功的提示是合格外殼" $?
run "先不要發版" 2>/dev/null | envelope_ok "已撤回發版同意"; assert "13e. 撤回的提示是合格外殼" $?
run "今天天氣不錯" 2>/dev/null | wc -c | grep -qx ' *0'; assert "13f. 沒有發版字眼 → 完全安靜(入口判 clean)" $?

# 13g–13l. BL-455(2026-12-12):發版是目的不是指令 / 條件在 user 身上 / 沒有問號的問句 → 不落地、要出聲;明確同意照舊落地。
#   前三句是 user 原話逐字(判準兩面與逐詞對照組在 scripts/tests/test-release-consent.mjs 5j)。改前這三句都寫出收據。
rm -f "$FILE"
for TEXT in "照你建議，並確保所有待辦都有處理完，把該做或是現在可以做的待辦做一做準備發版" \
            "沒有我要確認的圖就可以發版" \
            "還要多久才能發版" \
            "準備發版" \
            "發版前先把待辦做完"; do
  rm -f "$FILE"; run "$TEXT" >/dev/null; check "13g. 「${TEXT}」→ 不落地" no "$FILE"
done
run "照你建議，並確保所有待辦都有處理完，把該做或是現在可以做的待辦做一做準備發版" 2>/dev/null | envelope_ok "條件或延後"
assert "13h. 「…準備發版」必須出聲(條件或延後,合格外殼)" $?
run "沒有我要確認的圖就可以發版" 2>/dev/null | envelope_ok "條件或延後"; assert "13i. 「沒有我要確認的圖就可以發版」必須出聲(條件或延後)" $?
run "還要多久才能發版" 2>/dev/null | envelope_ok "判為問句"; assert "13j. 「還要多久才能發版」必須出聲(問句)" $?
for TEXT in "發版" "可以發版了"; do
  rm -f "$FILE"
  run "$TEXT" >/dev/null; check "13k. 「${TEXT}」→ 仍落地(另一面)" yes "$FILE"
done
# 13l. 問句不撤回既有同意(上一格剛落地)
run "還要多久才能發版" >/dev/null; check "13l. 「還要多久才能發版」不撤回既有同意" yes "$FILE"

# 13m–13p. BL-458(2026-12-12 第三次修正;同日規格核對改寫實):提示照新規則說 —— 之後的改動,成品頁要你看、要你決定的
#   都是 0 項就不用再說一次,還有就停下列給你(細則 release-workflow.json bindingRationale;判定在 release-orchestrator.mjs
#   consentReviewCoverage,兩面在 test-release-consent.mjs 第 12 段)。條件句「沒有圖要確認就直接發版」照 BL-455 不落地;
#   事先直接說「發版」= 事先同意(13d / 13k)。13p:條件 / 延後的提示不再叫 user「確認完再說一次」(改前紅)。
rm -f "$FILE"
SAID_OK=$(run "發版" 2>/dev/null)
printf '%s' "$SAID_OK" | envelope_ok "成品頁要你看、要你決定的都是 0 項就不用再說一次"; assert "13m. 落地成功的提示寫新規則:成品頁 0 項就不用再說一次" $?
printf '%s' "$SAID_OK" | envelope_ok "還有就停下列給你"; assert "13n. 落地成功的提示寫新規則:還有項目就停下列出" $?
printf '%s' "$SAID_OK" | grep -q '逐項看圖確認過'; [ $? -ne 0 ]; assert "13n. 不寫成「逐項看圖確認過」(排除理由不只看過圖,說法要寫實)" $?
printf '%s' "$SAID_OK" | grep -q '只有預覽看得見的內容變了才需要重新確認'; [ $? -ne 0 ]; assert "13n. 舊說法(內容一變就要重新確認)不再出現" $?
for TEXT in "沒有圖要確認就直接發版" "有圖給我看就先給我，最後成品頁只放我沒確認過的，都沒有圖要確認就直接發版"; do
  rm -f "$FILE"; run "$TEXT" >/dev/null; check "13o. 「${TEXT}」→ 條件句不落地" no "$FILE"
done
run "沒有圖要確認就直接發版" 2>/dev/null | envelope_ok "條件或延後"; assert "13o. 「沒有圖要確認就直接發版」必須出聲(條件或延後)" $?
DEFERRED=$(run "等我看完預覽再發版" 2>/dev/null)
printf '%s' "$DEFERRED" | envelope_ok "要事先同意就直接說「發版」"; assert "13p. 條件 / 延後的提示:事先直接說「發版」即可" $?
printf '%s' "$DEFERRED" | grep -q '確認完再說一次'; [ $? -ne 0 ]; assert "13p. 條件 / 延後的提示不再叫 user「確認完再說一次」" $?

# 14. 代理訊息 / 背景通知 / 跨 session 訊息不是 user 打的字(BL-014):不落地、不撤回,判成同意或撤回時說一聲。
#     框內文字取自真實對話紀錄(全文與出處在 scripts/tests/test-release-consent.mjs「BL-014」段);不剝框時判準給 consent / withdraw。
CROSS='<cross-session-message from="bridge:session_FIXTURE" from-name="cloud" from-mode="prompting">
發布後我會再傳一則訊息給你 —— user 原話:「你發完版本之後剩下沒做完的事情直接交接給 '"'"'calendar'"'"' session,讓他一併處理再一起發版」。
</cross-session-message>'
TASK_WITHDRAW='[SYSTEM NOTIFICATION - NOT USER INPUT]
This is an automated background-task event, NOT a message from the user.

<task-notification>
<task-id>w8xwdhggv</task-id>
<status>completed</status>
<result>[{"item":"① 讀回檢查三段都在,沿用「讀回少一條就不發布」"}]</result>
</task-notification>'
rm -f "$FILE"
run "$CROSS" >/dev/null; check "14a. 跨 session 訊息轉述「…再一起發版」→ 不落地" no "$FILE"
run "$CROSS" 2>/dev/null | envelope_ok "不是 user 打的字"; assert "14b. 而且出聲(合格外殼)說這則不是 user 打的字" $?
run "發版" >/dev/null; check "14c. 前置:user 打「發版」→ 落地(下一格才不是空跑)" yes "$FILE"
run "$TASK_WITHDRAW" >/dev/null; check "14d. 子代理報告「…就不發布」→ 不撤回 user 的同意" yes "$FILE"
run "$TASK_WITHDRAW
先不要發版" >/dev/null; check "14e. 通知後面 user 自己打「先不要發版」→ 照常撤回" no "$FILE"
run "$CROSS
發版" >/dev/null; check "14f. 通知後面 user 自己打「發版」→ 照常落地" yes "$FILE"

# 15. 經正式入口跑一次(scripts/run-provider-hook.mjs,UserPromptSubmit 那一群):問句提示要送到、不得降級。
#     只用問句(不落地也不撤回 —— 改前改後都不會寫任何收據)。改前紅面:輸出含 record_release_consent.sh:…INTEGRITY_FAILURE:exit-0。
U_GROUP=$(jq -r '.hooks.UserPromptSubmit | to_entries[] | select(any(.value.hooks[]; .hook == "record_release_consent.sh")) | .key' \
  "$(dirname "$HOOK")/registrations.json" 2>/dev/null)
U_TX="$(cd "$TMP" && pwd -P)/u-transcript.jsonl"
printf '%s\n' '{"type":"user","message":{"role":"user","content":[{"type":"text","text":"要不要發版?"}]}}' > "$U_TX"
if [ -n "$U_GROUP" ]; then
  U_REPO="$(cd "$REPO_ROOT" && pwd -P)"
  U_OUT=$(jq -cn --arg tx "$U_TX" --arg cwd "$U_REPO" \
      '{hook_event_name:"UserPromptSubmit",prompt:"要不要發版?",transcript_path:$tx,session_id:"consent-runner-test",cwd:$cwd}' \
    | (cd "$U_REPO" && env -i HOME="$HOME" PATH="$PATH" TMPDIR="${TMPDIR:-/tmp}" GOVERNANCE_READ_ONLY=1 \
        node scripts/run-provider-hook.mjs --provider claude --event UserPromptSubmit --group "$U_GROUP") 2>&1)
  printf '%s' "$U_OUT" | grep -q "未記錄為同意" && ! printf '%s' "$U_OUT" | grep -q "record_release_consent.sh:PROVIDER_HOOK_CHILD_RESULT_INTEGRITY_FAILURE"
  assert "15. 經正式入口:問句提示送到、沒有 INTEGRITY_FAILURE 降級" $?
  # 15b(2026-12-18):正式入口要把 prompt_id 轉交給本 hook(scripts/run-provider-hook.mjs),來源核對才拿得到這一則的編號。
  #     用排程提示(改後一律拒收,不寫任何收據 —— 入口不轉交 GOVERNANCE_RELEASE_CONSENT_DIR,寫了就會寫進真 repo,第 12 格會抓到)。
  #     入口沒轉交 prompt_id → 印「收不到這一則在對話紀錄裡的編號」;轉交了、快照裡那一筆是排程 → 印「這則不是你打的字」。
  U_TX2="$(cd "$TMP" && pwd -P)/u-transcript-cron.jsonl"
  # 照語言判準是同意的排程提示(事故原文的列舉 2026-12-18 起照語言也只是提到,見第 19 格),這格才量得到來源核對
  U_CRON="排程巡檢:預覽沒有要擁有者看的,發版"
  jq -cn --arg t "$U_CRON" '{type:"user",timestamp:(now|todate),isMeta:true,promptId:"prompt-runner-cron",turnPromptId:"prompt-runner-cron",promptSource:"system",turnOrigin:"scheduled",wakeupSource:"schedule_wakeup",message:{role:"user",content:$t}}' > "$U_TX2"
  U_OUT2=$(jq -cn --arg tx "$U_TX2" --arg cwd "$U_REPO" --arg p "$U_CRON" \
      '{hook_event_name:"UserPromptSubmit",prompt:$p,prompt_id:"prompt-runner-cron",transcript_path:$tx,session_id:"consent-runner-test",cwd:$cwd}' \
    | (cd "$U_REPO" && env -i HOME="$HOME" PATH="$PATH" TMPDIR="${TMPDIR:-/tmp}" GOVERNANCE_READ_ONLY=1 \
        node scripts/run-provider-hook.mjs --provider claude --event UserPromptSubmit --group "$U_GROUP") 2>&1)
  # 結束碼先存下來:寫成 assert "…$(…)…" $? 的話,$? 拿到的是訊息裡那段指令替換的結束碼(恆 0),這格會永遠綠(改前實測抓到)
  printf '%s' "$U_OUT2" | grep -q "這則不是你打的字"; U_REFUSED=$?
  U_HINT=$(printf '%s' "$U_OUT2" | grep -o '收不到這一則在對話紀錄裡的編號\|已記錄發版同意' | head -1)
  assert "15b. 經正式入口:prompt_id 與快照轉交到 hook,排程提示被認出來、不落地(${U_HINT:-沒有落地字樣})" $U_REFUSED
else
  assert "15. 經正式入口:registrations.json 找不到本 hook 的 UserPromptSubmit 群組" 1
fi

# 16. 在 main 上(BL-228,2026-12-06):session 專案停在 main、工作在暫存副本時,user 就是在 main 上說「發版」。
#     改前一律印「目前在 main…請先切到工作分支」、什麼都不記(16a/16b 改前紅)。現在記待綁定 pending.json,
#     **不寫 current.json**(待綁定本身不覆蓋任何內容);問句 / 條件 / 否定與工作分支上同一套判準(16c–16f 改前改後都綠)。
PENDING="$GOVERNANCE_RELEASE_CONSENT_DIR/pending.json"
rm -f "$FILE" "$PENDING"
git switch -q -C main
run "發版" >/dev/null; check "16a. main 上「發版」→ 記待綁定 pending.json" yes "$PENDING"
check "16a'. main 上「發版」→ 不寫 current.json(待綁定不覆蓋任何內容)" no "$FILE"
run "發版" 2>/dev/null | envelope_ok "待綁定"; assert "16b. main 上落地待綁定的提示是合格外殼、說明待綁定" $?
run "發版" 2>/dev/null | envelope_ok "那時還沒有預覽 → 綁你說話當下 main 的內容"; assert "16b'. main 上的提示寫明還沒有預覽時綁說話當下 main 的內容(BL-458 規格核對必修 2)" $?
rm -f "$PENDING"
run "要不要發版?" >/dev/null; check "16c. main 上問句 → 不記待綁定" no "$PENDING"
run "等我看完預覽再發版" >/dev/null; check "16d. main 上條件句 → 不記待綁定" no "$PENDING"
run "$CROSS" >/dev/null; check "16e. main 上跨 session 訊息轉述發版 → 不記待綁定" no "$PENDING"
run "發版" >/dev/null; check "16f. 前置:main 上「發版」→ 待綁定(下一格才不是空跑)" yes "$PENDING"
run "先不要發版" >/dev/null; check "16f. main 上「先不要發版」→ 撤回待綁定" no "$PENDING"
git switch -q claude/another-branch

# 17(BL-521,2026-12-15):UserPromptSubmit 三支拆成各自一組並行;本支自成一組,而且登記表與生成的 Claude 設定都不准 async。
#     並行組由 harness 全部等完才把訊息交給模型,收據照樣在回合開始前落地;改成 async = 訊息先送出、收據晚到,
#     release:auto 在同一回合讀不到這次的「發版」(與 BL-498 test_stop_passive_logging.sh 第 19 格同一道理)。
C_REG="$(dirname "$HOOK")/registrations.json"
C_SETTINGS="$REPO_ROOT/.claude/settings.json"
C_GROUPS="$(jq -c '[.hooks.UserPromptSubmit[] | select(any(.hooks[]; .hook == "record_release_consent.sh")) | {hooks: [.hooks[].hook], async: (.async // false)}]' "$C_REG" 2>/dev/null)"
C_ASYNC="$(jq -r '[.hooks.UserPromptSubmit[]?.hooks[]? | select(.async == true or .asyncRewake == true)] | length' "$C_SETTINGS" 2>/dev/null)"
[ "$C_GROUPS" = '[{"hooks":["record_release_consent.sh"],"async":false}]' ] && [ "$C_ASYNC" = "0" ]
assert "17. 本支在 UserPromptSubmit 自成一組、同步(groups=${C_GROUPS:-<unreadable>} asyncPromptHandlers=${C_ASYNC:-<unreadable>})" $?


# 18(2026-12-18 事故;M37:「UserPromptSubmit 的 prompt」≠「user 打的字」):協調者的排程提示含「發版」→ 記成待綁定。
#     三面對照(改前:18a / 18c / 18e 紅 —— 改前 hook 不看來源,三格都寫出收據;18b / 18d / 18f 改前改後都綠)。
#     事故那一則(session 4bd070fa 第 15654 行)第 4 點的列舉,2026-12-18 起照語言判準也只是提到(頓號不算句尾,第 19 格);
#     這幾格量的是來源核對,所以改用照語言判準是「同意」的排程提示(前置格證明),只能靠來源擋。
INCIDENT='ds-168 協調者定時巡檢(擁有者睡覺中)。4. 需要擁有者決定的事(BL-507 A/B、發版、BL-634 的 4 張視覺基準圖)只記進「待擁有者」清單,不要停工'
CRON='ds-168 協調者定時巡檢(擁有者睡覺中):預覽沒有要擁有者看的,發版'
CANDIDATES="$GOVERNANCE_RELEASE_CONSENT_DIR/candidates"
SETTLE="$TMP/settle.mjs"
cat > "$SETTLE" <<'MJS'
const m = await import(process.argv[2])
for (const line of m.describeSettledConsent(m.settleConsentCandidates())) console.log(line)
MJS
settle() { node "$SETTLE" "$REPO_ROOT/scripts/tools/release-orchestrator.mjs" 2>/dev/null; }
printf '%s' "$CRON" | node "$REPO_ROOT/scripts/lib/release-consent-language.mjs" 2>/dev/null | grep -q '^consent'
assert "18. 前置:這則排程提示照語言判準是「同意」(下面幾格才不是空跑)" $?
for WHERE in claude/another-branch main; do
  git switch -q -C "$WHERE"
  rm -rf "$FILE" "$PENDING" "$CANDIDATES"
  # 18a. 排程提示含「發版」、對話紀錄那一筆寫明是排程 → 不落地(current.json / pending.json / 暫存都沒有),而且出聲
  SAID=$(run_as scheduled "$CRON" 2>/dev/null)
  [ ! -f "$FILE" ] && [ ! -f "$PENDING" ] && [ ! -d "$CANDIDATES" ]
  assert "18a(${WHERE}). 排程提示含「發版」→ 不落地" $?
  printf '%s' "$SAID" | envelope_ok "這則不是你打的字"; assert "18a(${WHERE}). 而且出聲:這則不是你打的字(合格外殼)" $?
  # 18b. 另一面:user 本人打「發版」→ 照常落地
  run_as human "發版" >/dev/null
  if [ "$WHERE" = main ]; then check "18b(main). user 打「發版」→ 待綁定" yes "$PENDING"; else check "18b. user 打「發版」→ 落地" yes "$FILE"; fi
  # 18c. 沒有 prompt_id(找不到這一則在紀錄裡的編號)→ 不落地(fail closed),而且出聲
  rm -rf "$FILE" "$PENDING" "$CANDIDATES"
  SAID=$(run_as noref "發版" 2>/dev/null)
  [ ! -f "$FILE" ] && [ ! -f "$PENDING" ] && [ ! -d "$CANDIDATES" ]
  assert "18c(${WHERE}). 沒有 prompt_id → 不落地" $?
  printf '%s' "$SAID" | envelope_ok "未記錄為同意"; assert "18c(${WHERE}). 而且出聲:確認不了是你打的、未記錄為同意" $?
done
git switch -q claude/another-branch
# 18d–18f. 實際時序:hook 當下那一筆還沒寫進紀錄 → 只暫存、不算同意;release:auto 每一輪開頭對紀錄(settleConsentCandidates)
rm -rf "$FILE" "$PENDING" "$CANDIDATES"
# 不用 $(…):子 shell 裡的 N / PID 帶不回來,下一格要用這一則的編號
run_as later "發版" > "$TMP/said.out" 2>/dev/null; SAID=$(cat "$TMP/said.out"); USER_PID="$PID"
[ ! -f "$FILE" ] && [ -f "$CANDIDATES/$USER_PID.json" ]
assert "18d. user 打「發版」、紀錄還沒寫 → 只暫存(不寫 current.json)" $?
printf '%s' "$SAID" | envelope_ok "先暫存"; assert "18d. 而且出聲:先暫存、對過才算" $?
settle >/dev/null; check "18d. 紀錄還沒有那一筆 → 對了也不轉正" no "$FILE"
jq -cn --arg id "$USER_PID" '{type:"user",timestamp:(now|todate),promptId:$id,turnPromptId:$id,promptSource:"sdk",turnOrigin:"human",origin:{kind:"human"},message:{role:"user",content:"發版"}}' \
  >> "$GOVERNANCE_TRANSCRIPT_ROOTS/proj/$SESSION.jsonl"
settle | grep -q "正式記下"; assert "18d. 那一筆寫進紀錄、是 user 打的 → 轉正並說出來" $?
check "18d. 轉正後 current.json 在" yes "$FILE"
AUTH=$(jq -r .authorizationId "$FILE")
# 18e. 同一個時序的排程:暫存 → 那一筆寫進紀錄是排程 → 丟掉並說原因;user 的同意不被蓋掉(改前排程直接寫成新的一份)
run_as later "$CRON" >/dev/null; CRON_PID="$PID"
[ -f "$CANDIDATES/$CRON_PID.json" ] && [ "$(jq -r .authorizationId "$FILE")" = "$AUTH" ]
assert "18e. 排程提示、紀錄還沒寫 → 只暫存,不蓋 user 的同意" $?
jq -cn --arg id "$CRON_PID" --arg t "$CRON" '{type:"user",timestamp:(now|todate),isMeta:true,promptId:$id,turnPromptId:$id,promptSource:"system",turnOrigin:"scheduled",wakeupSource:"schedule_wakeup",message:{role:"user",content:$t}}' \
  >> "$GOVERNANCE_TRANSCRIPT_ROOTS/proj/$SESSION.jsonl"
settle | grep -q "已丟掉、不算同意.*排程觸發"; assert "18e. 那一筆是排程 → 丟掉並說原因" $?
[ ! -f "$CANDIDATES/$CRON_PID.json" ] && [ "$(jq -r .authorizationId "$FILE")" = "$AUTH" ]
assert "18e. 丟掉之後 user 的同意原封不動" $?
# 18f. 「先不要發版」連暫存一起撤(不然撤回之前的暫存對過紀錄後照樣轉正)
run_as later "發版" >/dev/null
run "先不要發版" >/dev/null
[ ! -f "$FILE" ] && [ ! -d "$CANDIDATES" ]; assert "18f. 撤回連暫存一起撤" $?

# 18g(規格核對 r1 必修 1):AI 忙時 user 送來的「發版」被正在跑的回合吸收 —— 紀錄裡只有 attachment / queued_command、沒有 promptId,
#     hook 的 prompt_id 是那一回合的、當下紀錄只有回合開頭(2026-12-18 實測)。改前:回合開頭字對不上 → 當場拒(18g 紅);
#     回合是別的 session 開的 → 「這則不是你打的字」(18g'' 紅)。18g' 排隊訊息是別的 session 送的 → 丟掉(改前改後都不記)。
SESSION_FILE="$GOVERNANCE_TRANSCRIPT_ROOTS/proj/$SESSION.jsonl"
busy_turn() { # busy_turn <回合編號> <回合來源 human|peer> [回合開頭的字]:回合開頭寫進快照與紀錄,hook 收到「發版」與那一回合的 prompt_id
  case "$2" in
    peer) ORIGIN_JSON='{"turnOrigin":"peer","origin":{"kind":"peer"}}' ;;
    *) ORIGIN_JSON='{"promptSource":"sdk","turnOrigin":"human","origin":{"kind":"human"}}' ;;
  esac
  jq -cn --arg id "$1" --arg t "${3:-跑全套測試}" --argjson o "$ORIGIN_JSON" '{type:"user",timestamp:(now|todate),promptId:$id,turnPromptId:$id,message:{role:"user",content:$t}} + $o' > "$TMP/snap-$1.jsonl"
  cat "$TMP/snap-$1.jsonl" >> "$SESSION_FILE"
  jq -cn --arg id "$1" --arg s "$SESSION" --arg tx "$TMP/snap-$1.jsonl" '{prompt:"發版",prompt_id:$id,session_id:$s,transcript_path:$tx}' | bash "$HOOK"
}
absorbed() { # absorbed <回合編號> <排隊訊息來源 human|peer>:那一回合的工具結果 + 被吸收的排隊訊息寫進紀錄(形狀取自 ad1ba21e 第 28136 / 28138 行)
  jq -cn --arg id "$1" '{type:"user",timestamp:(now|todate),promptId:$id,message:{role:"user",content:[{type:"tool_result",tool_use_id:"toolu_x",content:"ok"}]}}' >> "$SESSION_FILE"
  jq -cn --arg k "$2" '{type:"attachment",timestamp:(now|todate),attachment:{type:"queued_command",prompt:[{text:"發版",type:"text"}],source_uuid:"984abd3f-a87d-8f08-b16a-5a5755b29924",commandMode:"prompt",origin:{kind:$k},timestamp:(now|todate),humanTurn:($k=="human")}}' >> "$SESSION_FILE"
}
rm -rf "$FILE" "$PENDING" "$CANDIDATES"
SAID=$(busy_turn prompt-busy-turn-0001 human 2>/dev/null)
[ ! -f "$FILE" ] && [ -f "$CANDIDATES/prompt-busy-turn-0001.json" ]
assert "18g. AI 忙時 user 送來「發版」(prompt_id 是回合的、回合開頭是別的字)→ 暫存,不當場拒" $?
printf '%s' "$SAID" | envelope_ok "先暫存"; assert "18g. 而且出聲:先暫存、對過才算" $?
absorbed prompt-busy-turn-0001 human
settle | grep -q "正式記下.*AI 忙時你送來的訊息"; assert "18g. 排隊訊息寫進紀錄、是 user 送的 → 轉正並說出來" $?
check "18g. 轉正後 current.json 在" yes "$FILE"
rm -rf "$FILE" "$PENDING" "$CANDIDATES"
busy_turn prompt-busy-turn-0002 human >/dev/null 2>&1
absorbed prompt-busy-turn-0002 peer
settle | grep -q "已丟掉、不算同意.*origin.kind=peer"; assert "18g'. 排隊訊息是別的 session 送的 → 丟掉並說原因" $?
check "18g'. 沒有寫成同意" no "$FILE"
rm -rf "$FILE" "$PENDING" "$CANDIDATES"
SAID=$(busy_turn prompt-busy-turn-0003 peer 2>/dev/null)
[ ! -f "$FILE" ] && [ -f "$CANDIDATES/prompt-busy-turn-0003.json" ]
assert "18g''. 回合是別的 session 開的、user 的「發版」在排隊訊息裡 → 暫存,不當場說「不是你打的」" $?
absorbed prompt-busy-turn-0003 human
settle | grep -q "正式記下"; assert "18g''. 寫進紀錄後轉正" $?
rm -rf "$FILE" "$PENDING" "$CANDIDATES"
# 18g'''(規格核對 r2 必修 1):別的 session 開的回合開頭也提到「發版」(不是整則等於)→ 改前當場說「這則不是你打的字…請你本人直接說「發版」」、
#     沒有暫存;改後暫存,user 的「發版」寫進紀錄後轉正。整則就是「發版」的排程提示照舊當場拒(18a)。
SAID=$(busy_turn prompt-busy-turn-0004 peer '進度回報:等擁有者說「發版」後合回' 2>/dev/null)
[ ! -f "$FILE" ] && [ -f "$CANDIDATES/prompt-busy-turn-0004.json" ]
assert "18g'''. 回合開頭提到「發版」的別的 session 回合吸收了 user 的「發版」→ 暫存" $?
printf '%s' "$SAID" | grep -q "不是你打的字"; [ $? -ne 0 ]; assert "18g'''. 而且不叫 user 再說一次(不說「不是你打的字」)" $?
absorbed prompt-busy-turn-0004 human
settle | grep -q "正式記下"; assert "18g'''. 寫進紀錄後轉正" $?
rm -rf "$FILE" "$PENDING" "$CANDIDATES"
# 19(2026-12-18 包 consentlist;M37:有標點 ≠ 說完一句):user 自己打列舉裡提到「發版」→ 先前判同意、記成收據。
#     頓號「、」只連接並列的項目,不算句尾(infra/governance/release-workflow.json directiveEndings)。
#     兩面:19a / 19b 改前落地(紅)、改後不落地且出聲;19c「發版」、19d 問句、19e 否定改前改後同判。
#     逗號 / 分號 / 換行 / 條列列的清單,「發版」在中間項也不算(release-workflow.json enumerationSeparators;19f 改前落地、改後不落地且出聲)。
rm -f "$FILE" "$GOVERNANCE_RELEASE_CONSENT_DIR/pending.json"
git switch -q claude/another-branch
LIST='需要我決定的事(BL-507 A/B、發版、4 張視覺基準圖)先列成清單'
run "$LIST" >/dev/null; check "19a. user 打列舉「…(BL-507 A/B、發版、4 張視覺基準圖)…」→ 不落地" no "$FILE"
run "$LIST" 2>/dev/null | envelope_ok "只是提到"; assert "19a. 而且出聲:只是提到、未記錄為同意(合格外殼)" $?
run "$INCIDENT" >/dev/null; check "19b. 事故原文就算是 user 打的,照語言判準也不落地" no "$FILE"
# 19f(規格核對必修 1):逗號列的清單,「發版」在中間項(前後都緊接列舉分隔、後面還有下一項)→ 不落地且出聲
LIST_COMMA='需要我決定的事(BL-507 A/B,發版,4 張視覺基準圖)先列成清單'
run "$LIST_COMMA" >/dev/null; check "19f. user 打逗號列舉「…(BL-507 A/B,發版,4 張視覺基準圖)…」→ 不落地" no "$FILE"
run "$LIST_COMMA" 2>/dev/null | envelope_ok "只是提到"; assert "19f. 而且出聲:只是提到、未記錄為同意(合格外殼)" $?
run "發版" >/dev/null; check "19c. user 打「發版」→ 落地(改前改後同判)" yes "$FILE"
run "要發版嗎?" >/dev/null; check "19d. 問句「要發版嗎?」→ 不撤回剛才的同意" yes "$FILE"
run "要發版嗎?" 2>/dev/null | grep -q "未記錄為同意"; assert "19d. 而且出聲:問句未記錄為同意" $?
run "先不要發版" >/dev/null; check "19e. 否定「先不要發版」→ 撤回" no "$FILE"

# 20(0.1.0-beta.168 包 consentrel ③):撤回要把這一則的編號與原話交給 orchestrator —— 本 hook 當下讀不到那一則的來源,
#     改前直接刪掉 user 的同意,排程 / 代理提示裡的「不要自己發版」也一樣(user 得再說一次「發版」)。改後同意先搬到撤回紀錄,
#     release:auto 對過紀錄:是排程送的 → 還原;是 user 打的 → 撤回成立。20a 改前紅(沒有撤回紀錄)、20b 改前紅(同意回不來)。
WITHDRAWN="$GOVERNANCE_RELEASE_CONSENT_DIR/withdrawn"
CRON_NO='排程巡檢:每小時看一次 CI,不要自己發版，需要擁有者決定的事只記進清單'
rm -rf "$FILE" "$PENDING" "$CANDIDATES" "$WITHDRAWN"
run "發版" >/dev/null; check "20. 前置:「發版」→ 落地(下一格才不是空跑)" yes "$FILE"
AUTH20=$(jq -r .authorizationId "$FILE")
run_as later "$CRON_NO" > "$TMP/said20.out" 2>/dev/null; CRON20_PID="$PID"
check "20a. 排程提示「…不要自己發版…」→ 撤回當場生效" no "$FILE"
[ "$(jq -r '.prompt.promptId + "|" + .prompt.sessionId + "|" + .quote + "|" + .files.current.authorizationId' "$WITHDRAWN/$CRON20_PID.json" 2>/dev/null)" = "$CRON20_PID|$SESSION|$CRON_NO|$AUTH20" ]
assert "20a. hook 把這一則的 prompt_id / session_id / 原話交給 withdraw(撤回紀錄記下編號與原本的同意)" $?
envelope_ok "已撤回發版同意" < "$TMP/said20.out"; assert "20a. 而且出聲:已撤回(合格外殼)" $?
jq -cn --arg id "$CRON20_PID" --arg t "$CRON_NO" '{type:"user",timestamp:(now|todate),isMeta:true,promptId:$id,turnPromptId:$id,promptSource:"system",turnOrigin:"scheduled",wakeupSource:"schedule_wakeup",message:{role:"user",content:$t}}' \
  >> "$SESSION_FILE"
settle | grep -q "不算你撤回,已還原你之前的同意"; assert "20b. 那一則寫進紀錄是排程 → 還原並說出來" $?
[ -f "$FILE" ] && [ "$(jq -r .authorizationId "$FILE")" = "$AUTH20" ]; assert "20b. 還原的是原本那一份同意(user 不必再說一次)" $?
run_as later "先不要發版" >/dev/null; USER20_PID="$PID"
check "20c. user 打「先不要發版」→ 撤回當場生效" no "$FILE"
jq -cn --arg id "$USER20_PID" '{type:"user",timestamp:(now|todate),promptId:$id,turnPromptId:$id,promptSource:"sdk",turnOrigin:"human",origin:{kind:"human"},message:{role:"user",content:"先不要發版"}}' >> "$SESSION_FILE"
settle | grep -q "撤回成立"; assert "20c. 那一則寫進紀錄是 user 打的 → 撤回成立並說出來" $?
check "20c. 同意沒有回來" no "$FILE"

# 21(BL-698 規格核對 r2 必修 1):user 說完「發版」、AI 還在忙的期間又改了產品 → 輪到 hook 記下時不收(改前:hook 出處而且
#     說完到記下不到 15 分鐘就不比內容,照樣綁到 user 沒看過的那一版 → 21a / 21b 紅)。另一面:那段期間只改了預覽看不見的檔 → 照收。
#     真的 hook、真的 commit:GIT_DIR 指到沙箱裡的 repo(物件借用真 repo,HEAD 是這裡造的 commit),三個時間都從現在推:
#     產品原樣(1 小時前)→ user 說「發版」(3 分鐘前)→ 新 commit(1 分鐘前)→ hook 現在才記。
#     另開一個 session:前面各格 user 打過「先不要發版」,時間都比這裡的 3 分鐘前晚,同一份紀錄會先被「之後撤回過」擋下、量不到這一條。
SESSION="consent-hook-test-later-change"; SESSION_FILE="$GOVERNANCE_TRANSCRIPT_ROOTS/proj/$SESSION.jsonl"
ALT="$TMP/alt"
git init -q "$ALT"
printf '%s/objects\n' "$(cd "$REPO_ROOT" && cd "$(git rev-parse --git-common-dir)" && pwd)" > "$ALT/.git/objects/info/alternates"
TREE_NOW=$(git -C "$REPO_ROOT" rev-parse 'HEAD^{tree}')
alt() { GIT_DIR="$ALT/.git" GIT_INDEX_FILE="$ALT/idx" git "$@"; }
ago() { jq -rn --argjson s "$1" 'now - $s | todate'; }
alt_commit() { # alt_commit <幾秒前> <tree> [parent]
  AT=$(ago "$1"); TREE="$2"; shift 2
  [ $# -gt 0 ] && set -- -p "$1"
  GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@t GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@t GIT_AUTHOR_DATE="$AT" GIT_COMMITTER_DATE="$AT" \
    alt commit-tree "$TREE" "$@" -m "$AT"
}
alt_tree_with() { # alt_tree_with <多放的檔>:真 repo 現在的 tree 加一個檔
  alt read-tree "$TREE_NOW" && alt update-index --add --cacheinfo "100644,$(echo 'export const bl698 = 1' | alt hash-object -w --stdin),$1" && alt write-tree
}
SEEN=$(alt_commit 3600 "$TREE_NOW")
PRODUCT_LATER=$(alt_commit 60 "$(alt_tree_with packages/design-system/src/bl698-fixture.tsx)" "$SEEN")
UNSEEN_LATER=$(alt_commit 60 "$(alt_tree_with docs/bl698-fixture.md)" "$SEEN")
[ -n "$SEEN" ] && [ -n "$PRODUCT_LATER" ] && [ -n "$UNSEEN_LATER" ] && [ "$PRODUCT_LATER" != "$UNSEEN_LATER" ]
assert "21. 前置:沙箱裡造出三個 commit(下面幾格才不是空跑)" $?
SAID_AT=$(ago 180)
in_alt() { (export GIT_DIR="$ALT/.git"; "$@"); }
hook_now() { # hook_now <prompt_id>:user 3 分鐘前打的「發版」已在紀錄裡,hook 現在才跑
  jq -cn --arg id "$1" --arg at "$SAID_AT" '{type:"user",timestamp:$at,promptId:$id,turnPromptId:$id,promptSource:"sdk",turnOrigin:"human",origin:{kind:"human"},message:{role:"user",content:"發版"}}' > "$TMP/snap-$1.jsonl"
  jq -cn --arg id "$1" --arg s "$SESSION" --arg tx "$TMP/snap-$1.jsonl" '{prompt:"發版",prompt_id:$id,session_id:$s,transcript_path:$tx}' | in_alt bash "$HOOK"
}
absorbed_earlier() { # absorbed_earlier <回合編號>:那一回合的工具結果 + 3 分鐘前排入的「發版」寫進紀錄
  jq -cn --arg id "$1" '{type:"user",timestamp:(now|todate),promptId:$id,message:{role:"user",content:[{type:"tool_result",tool_use_id:"toolu_x",content:"ok"}]}}' >> "$SESSION_FILE"
  jq -cn --arg at "$SAID_AT" '{type:"attachment",timestamp:$at,attachment:{type:"queued_command",prompt:[{text:"發版",type:"text"}],commandMode:"prompt",origin:{kind:"human"},timestamp:$at,humanTurn:true}}' >> "$SESSION_FILE"
}
for SIDE in changed same; do
  HEAD_NOW="$UNSEEN_LATER"; [ "$SIDE" = changed ] && HEAD_NOW="$PRODUCT_LATER"
  for WHERE in claude/feature main; do
    alt update-ref "refs/heads/$WHERE" "$HEAD_NOW"; alt symbolic-ref HEAD "refs/heads/$WHERE"
    TARGET="$FILE"; [ "$WHERE" = main ] && TARGET="$PENDING"
    # 21a. 對話紀錄已經有那一則 → hook 當場判
    rm -rf "$FILE" "$PENDING" "$CANDIDATES"
    SAID=$(hook_now "prompt-21a-$SIDE" 2>/dev/null)
    if [ "$SIDE" = changed ]; then
      [ ! -f "$FILE" ] && [ ! -f "$PENDING" ] && [ ! -d "$CANDIDATES" ]; assert "21a(${WHERE}). 說完之後產品又改了 → hook 當場不記" $?
      printf '%s' "$SAID" | envelope_ok "你說完之後產品又改了"; assert "21a(${WHERE}). 而且說出原因與下一步(合格外殼)" $?
    else
      check "21a(${WHERE}) 對照. 說完之後只改了預覽看不見的檔 → 照記" yes "$TARGET"
    fi
    # 21b. AI 忙時送來(平常的順序):hook 當下紀錄只有回合開頭 → 暫存;寫進紀錄後 release:auto 再判
    rm -rf "$FILE" "$PENDING" "$CANDIDATES"
    TURN="prompt-21b-$SIDE-${WHERE##*/}"
    in_alt busy_turn "$TURN" human >/dev/null 2>&1
    [ -f "$CANDIDATES/$TURN.json" ]; assert "21b(${WHERE}/${SIDE}). 前置:AI 忙時送來 → 暫存" $?
    absorbed_earlier "$TURN"
    if [ "$SIDE" = changed ]; then
      in_alt settle | grep -q "已丟掉、不算同意.*之後產品內容又變了"; assert "21b(${WHERE}). AI 忙的期間又改了產品 → 丟掉並說原因" $?
      check "21b(${WHERE}). 沒有寫成同意" no "$TARGET"
    else
      in_alt settle | grep -q "正式記下"; assert "21b(${WHERE}) 對照. 那段期間只改了預覽看不見的檔 → 轉正" $?
    fi
  done
done
rm -rf "$FILE" "$PENDING" "$CANDIDATES"

# 12. **隔離對照**:整支測試跑完,真 repo 的同意收據必須完全沒被動過
REAL_AFTER=$(real_fingerprint)
[ "$REAL_BEFORE" = "$REAL_AFTER" ]; assert "12. 測試全程沒有動到真 repo 的同意收據" $?

cd / && rm -rf "$TMP"
echo "  ── $PASS passed / $FAIL failed"
[ "$FAIL" -eq 0 ]
