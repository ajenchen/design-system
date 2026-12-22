#!/bin/bash
# record_release_consent.sh — UserPromptSubmit:user 在對話說「發版」→ 落地發版同意 receipt
# @takes-over packages/design-system/ds-canonical/skills/standard-release/SKILL.md#Standard release 「**user 看過預覽後在對話說「發版」** → hook `record_release_consent.sh` 落地 receipt(`.git/governance-runtime/release-consent/current.json`,schemaVersion 3);缺 receipt → `release:auto` **停在預覽階段**印 `AWAITING_USER_RELEASE_CONSENT`,不合併不發布;問句／否定不算同意。**同意綁「user 看過的產品內容」,不綁 commit、不綁分支**(commit 與分支是 agent 切工作的單位,不是 user 授權的單位):內容沒變 → 換幾個 commit、幾條分支都算數;**預覽看得見的內容變了 → 從同意那版起算的成品頁(含待決題)0 項才免重新確認**(細則見 bindingRationale);明確否定 → 撤回。可見集合 `PRODUCT_VISIBLE` 與判定 `consentReviewCoverage` 都在 `release-orchestrator.mjs`。**一份同意 = 一次 final release**(帳本在 receipt 的 `releases`;第二次需 incident 證據,否則 fail closed)。歷次修正與 user 原話見 `governance/memory/feedback_solo_dev_workflow.md`。」
# @takes-over infra/governance/release-workflow.json#releaseConsent.provenanceRationale 「發版同意要對過來源才算(2026-12-18 起;M37:UserPromptSubmit 的 prompt 不等於 user 打的字 —— 排程 / 代理 / 別的 session 的提示也會觸發 hook):收據記下這一則在對話紀錄裡的編號(prompt_id / session_id),拿對話紀錄裡那一筆的來源欄位判是不是 user 打的(scripts/lib/user-prompt-quotes.mjs consentPromptProvenance;agent 手動落地只帶 session 編號時依原話在那個 session 裡找 user 打的那一則,consentSessionProvenance);只有確定是 user 打的才算,其餘不算(fail closed)。撤回當下生效,確定是排程 / 代理送的才還原。兩個時間值:(1) AI 忙時 user 送來的訊息先排隊,要等手上的工具跑完才被吸收進正在跑的回合,前景指令上限 10 分鐘(Claude Code Bash 工具 timeout 上限 600000 ms),再留 5 分鐘餘裕 —— 排隊訊息對不上回合編號時,依原話找的窗是收據記下前 15 分鐘;(2) 對話紀錄那一筆與收據的寫入順序 / 時鐘有誤差(紀錄可能比 hook 記下收據晚寫幾毫秒到幾秒)—— 紀錄時間最多可以晚於收據記下時間 60 秒。還沒寫進紀錄的同意暫存、還沒結算的撤回紀錄最多等 24 小時(那一則可能被別的 hook 擋下、根本不會寫進紀錄)。」
# @implements packages/design-system/ds-canonical/skills/standard-release/SKILL.md#Standard release 「**user 看過預覽後在對話說「發版」** → hook `record_release_consent.sh` 落地 receipt(`.git/governance-runtime/release-consent/current.json`,schemaVersion 3);缺 receipt → `release:auto` **停在預覽階段**印 `AWAITING_USER_RELEASE_CONSENT`,不合併不發布;問句／否定不算同意。**同意綁「user 看過的產品內容」,不綁 commit、不綁分支**(commit 與分支是 agent 切工作的單位,不是 user 授權的單位):內容沒變 → 換幾個 commit、幾條分支都算數;**預覽看得見的內容變了 → 從同意那版起算的成品頁(含待決題)0 項才免重新確認**(細則見 bindingRationale);明確否定 → 撤回。可見集合 `PRODUCT_VISIBLE` 與判定 `consentReviewCoverage` 都在 `release-orchestrator.mjs`。**一份同意 = 一次 final release**(帳本在 receipt 的 `releases`;第二次需 incident 證據,否則 fail closed)。歷次修正與 user 原話見 `governance/memory/feedback_solo_dev_workflow.md`。」
# @implements infra/governance/release-workflow.json#releaseConsent.provenanceRationale 「發版同意要對過來源才算(2026-12-18 起;M37:UserPromptSubmit 的 prompt 不等於 user 打的字 —— 排程 / 代理 / 別的 session 的提示也會觸發 hook):收據記下這一則在對話紀錄裡的編號(prompt_id / session_id),拿對話紀錄裡那一筆的來源欄位判是不是 user 打的(scripts/lib/user-prompt-quotes.mjs consentPromptProvenance;agent 手動落地只帶 session 編號時依原話在那個 session 裡找 user 打的那一則,consentSessionProvenance);只有確定是 user 打的才算,其餘不算(fail closed)。撤回當下生效,確定是排程 / 代理送的才還原。兩個時間值:(1) AI 忙時 user 送來的訊息先排隊,要等手上的工具跑完才被吸收進正在跑的回合,前景指令上限 10 分鐘(Claude Code Bash 工具 timeout 上限 600000 ms),再留 5 分鐘餘裕 —— 排隊訊息對不上回合編號時,依原話找的窗是收據記下前 15 分鐘;(2) 對話紀錄那一筆與收據的寫入順序 / 時鐘有誤差(紀錄可能比 hook 記下收據晚寫幾毫秒到幾秒)—— 紀錄時間最多可以晚於收據記下時間 60 秒。還沒寫進紀錄的同意暫存、還沒結算的撤回紀錄最多等 24 小時(那一則可能被別的 hook 擋下、根本不會寫進紀錄)。」
# @implements packages/design-system/ds-canonical/skills/standard-release/SKILL.md#Standard release 「**user 看過預覽後在對話說「發版」** → hook `record_release_consent.sh` 落地 receipt」
# @implements packages/design-system/ds-canonical/skills/standard-release/SKILL.md#Standard release 「問句／否定不算同意」
#
# Why(2026-09-02 user verbatim):「按照我們規定的工作流程應該是你要先把我們討論的東西部署到 netlify,
# 等我確認後認為都沒問題,主動說要發版,你才會 push 到 GitHub main 同時更新 GitHub 上的 storybook 並發版到 NPM」
#
# ── 綁定對象的兩次修正(別再改錯方向)──────────────────────────────────────
# v1 綁 commit:發版必然產生新 commit(版號 bump、CI 修正),user 為同一份工作被迫一再重講。
# v2 綁分支:改完之後立刻開了新分支,又要一次同意 —— **問題只是換地方發作**。
# v3 綁 **user 看過並認可的預覽內容**(2026-09-20):commit 與分支都是 agent 切工作的單位,
#    不是 user 授權的單位。內容沒變 → 跨 commit、跨分支都算數。
# 第三次修正(2026-12-12,BL-458;user:「有圖給我看就先給我，最後成品頁只放我沒確認過的，都沒有圖要確認就直接發版」):
#    內容變了,從同意那一版起算成品頁(扣掉帳本既有的排除理由),要你看、要你決定(含答過但還沒看過成品)都是 0 項
#    才不用重新確認(細則 = release-workflow.json bindingRationale;判定 = release-orchestrator.mjs consentReviewCoverage,
#    算法 = 成品頁同一支 user-review-page.mjs)。本檔只改提示說法;條件句(例「沒有圖要確認就直接發版」)照 BL-455 仍不記錄,
#    事先直接說「發版」就是事先同意(在 main 上說、那時還沒有預覽 → 同意那一版 = 說話當下 main 的內容)。
#
# ── 判準只有一份 ───────────────────────────────────────────────────────────
# 同意詞／問句／否定／「早就說過了」的判定全部住在 infra/governance/release-workflow.json,
# 由 scripts/lib/release-consent-language.mjs 唯一實作,**hook 與 agent 手動落地共用同一支**。
# 本檔不再自己寫 regex —— 2026-09-20 稽核實證:三方各寫一套的結果是
# 「問句／否定不算同意」只在 hook 這條路存在,agent 走手動路徑完全繞過(14 筆收據 10 筆如此)。
#
# ── 不得靜默 ───────────────────────────────────────────────────────────────
# 偵測到發版意圖卻不受理時**必須印出來**。靜默丟棄比擋下來更糟:user 以為講過了,
# agent 以為沒講,於是 user 再講一次、再一次 —— 那正是他連續兩天暴怒的原因。
#
# ── 輸出走 governanceContext 外殼(BL-014 / BL-130,2026-12-03)──────────────────────
# 本 hook 在 registrations.json 是 outputMode governance-context:入口只收一個
# {"governanceContext":{"hookEventName":"UserPromptSubmit","message":…}} 物件。原本直接 echo 中文提示,入口判
# PROVIDER_HOOK_CHILD_RESULT_INTEGRITY_FAILURE:exit-0(提示沒送到、這次檢查記成沒做)—— 只在 prompt 有發版字眼時才會
# 印東西,所以看起來是「間歇」發生(BL-130:跨 session 訊息提到發版時)。收據本身照常落地,壞的只有提示。
#
# ── main 上記「待綁定」(BL-228,2026-12-06)────────────────────────────────────
# session 專案停在 main、工作在暫存副本時,user 就是在 main 上說「發版」。原本在 main 上一律拒收,1.5 的自動落地在
# 這個流程下永遠走不到(BL-130 的結案讀回也因此不可能成立)。現在:main 上判成同意 → orchestrator 記 pending.json
#(不寫 current.json,待綁定本身不覆蓋任何內容);release:auto 讀到這份工作唯一的 PR 時,綁到 user 說「發版」當下
# 那條預覽顯示的那一版(綁的仍是產品內容指紋)。判準、撤回、問句 / 條件不落地與工作分支上完全相同。
#
# ── 代理訊息 / 背景通知不算 user 說的(BL-014)──────────────────────────────────
# 判準 CLI 先剝掉 release-workflow.json nonUserFrames / nonUserPreambles 列的框(task-notification、跨 session 訊息、
# 代理訊息…),整則都是框 → `not-user`:不落地、不撤回;全文判成同意或撤回時說一聲,其餘安靜。
#
# ── UserPromptSubmit 自成一組、同步(BL-521,2026-12-15)─────────────────────────
# 原本跟 inject_pending_self_audit、check_propose_without_benchmark 同一組依序跑,每則訊息等三支合計。三支互不讀對方
# 寫的檔(本支只經 release-orchestrator.mjs 寫 release-consent/ 下的 current.json / pending.json,另兩支都不讀),
# 所以各自一組並行。harness 等所有組跑完才把訊息交給模型,收據照樣在回合開始前落地;**不得改 async**(訊息先送出、
# 收據晚到)。守門:tests/test_record_release_consent.sh 第 17 格;量測與依賴證明:
# governance/planning/2026-12-15-bl520-bl521-hook-latency.md。
#
# ── 不是 user 打的 prompt 也會觸發本 hook(2026-12-18 事故;M37:「UserPromptSubmit 的 prompt」≠「user 打的字」)──────────
# 協調者用排程(CronCreate)設巡檢,提示文字的清單裡有「發版」兩字;排程觸發時本 hook 照跑,記下一份待綁定同意。
# UserPromptSubmit 也在排程 / /loop、背景代理回報、別的 session 傳訊時觸發(code.claude.com/docs/en/hooks.md),stdin 沒有來源欄位
#(2.1.347 實測只有 session_id / transcript_path / cwd / prompt_id / permission_mode / hook_event_name / prompt);來源只寫在對話紀錄
# prompt_id 那一筆(turnOrigin / promptSource / origin / isMeta),而那一筆在本 hook 跑的當下**還沒寫進檔**(同一份實測)。
# 所以本檔只轉交 prompt_id / session_id / 快照路徑給 release-orchestrator.mjs consent;判定只有一份:
# scripts/lib/user-prompt-quotes.mjs consentPromptProvenance(找那一筆)+ hooks/lib/approval-evidence.mjs promptRecordOrigin(判來源),
# hook 與 agent 手動落地共用。當下對得到 → 照判定記或拒;對不到(平常)→ 只寫暫存、不碰 current.json / pending.json,
# release:auto 每一輪開頭才對紀錄:是 user 打的、說完之後產品內容沒再變才轉正(BL-698;AI 忙時送來的話,輪到本 hook 時產品可能已經又改了),不是就丟掉並說原因,對不到就不算數(release:status 唯讀,只判不寫、照樣說出來)。
# 沒有 prompt_id / session_id → 不記錄並出聲(量不到就不算 user)。撤回當下生效(保守方向),但同意先搬到撤回紀錄、
# 帶著這一則的編號與原話等 release:auto 核對 —— 確定是排程 / 代理 / 別的 session 送的就還原(0.1.0-beta.168 包 consentrel ③)。
set -u
emit() { jq -cn --arg msg "$1" '{governanceContext:{hookEventName:"UserPromptSubmit",message:$msg}}'; }
INPUT=$(cat 2>/dev/null || echo '{}')
PROMPT=$(printf '%s' "$INPUT" | jq -r '.prompt // ""' 2>/dev/null || echo "")
[ -z "$PROMPT" ] && exit 0
# 這一則在對話紀錄裡的編號與當下可讀的紀錄快照(來源核對用;見檔頭「不是 user 打的 prompt 也會觸發本 hook」)
PROMPT_ID=$(printf '%s' "$INPUT" | jq -r '.prompt_id // ""' 2>/dev/null || echo "")
SESSION_ID=$(printf '%s' "$INPUT" | jq -r '.session_id // ""' 2>/dev/null || echo "")
TRANSCRIPT=$(printf '%s' "$INPUT" | jq -r '.transcript_path // ""' 2>/dev/null || echo "")
# 腳本位置由**本檔自己的位置**推出(hooks 在 packages/design-system/ds-canonical/hooks/),
# 不從 cwd 的 git toplevel 推 —— 測試會在 fixture repo 裡跑,那裡沒有這些腳本。
# 收據要寫去哪則由 GOVERNANCE_RELEASE_CONSENT_DIR 決定(測試導向自己的沙箱)。
SELF_DIR=$(cd "$(dirname "$0")" && pwd)
REPO_ROOT=$(cd "$SELF_DIR/../../../.." && pwd)
LANG_CLI="$REPO_ROOT/scripts/lib/release-consent-language.mjs"
ORCH="$REPO_ROOT/scripts/tools/release-orchestrator.mjs"
[ -f "$LANG_CLI" ] || exit 0
[ -f "$ORCH" ] || exit 0
ROOT=$(git rev-parse --show-toplevel 2>/dev/null) || exit 0

VERDICT=$(printf '%s' "$PROMPT" | node "$LANG_CLI" 2>/dev/null | head -1)
KIND=${VERDICT%%	*}
REASON=${VERDICT#*	}
[ -z "$KIND" ] && exit 0
[ "$KIND" = "none" ] && exit 0

BRANCH=$(git -C "$ROOT" branch --show-current 2>/dev/null || echo "")

# 來源核對拒收(判定在 release-orchestrator.mjs provenanceDecision → user-prompt-quotes.mjs consentPromptProvenance):照原因出聲,回 0 = 已處理
provenance_refused() {
  if printf '%s' "$1" | grep -q RELEASE_CONSENT_NOT_USER; then
    emit "🚫 這則不是你打的字($(printf '%s' "$1" | grep -o 'RELEASE_CONSENT_NOT_USER:.*' | head -1 | sed 's/^RELEASE_CONSENT_NOT_USER://; s/ —— 其中的發版字眼不記錄為同意$//')),其中的發版字眼**不記錄為同意**(排程、代理、別的 session 的訊息也會觸發這道檢查)。若要發版,請你本人直接說「發版」。"
    return 0
  fi
  if printf '%s' "$1" | grep -q RELEASE_CONSENT_STALE; then
    emit "⏸ 收到「發版」,但你說完之後產品又改了,那句話沒看過現在這一版 —— **未記錄為同意**($(printf '%s' "$1" | grep -o 'RELEASE_CONSENT_STALE:.*' | head -1 | sed 's/^RELEASE_CONSENT_STALE://; s/ —— 不記錄$//'))。看過新的預覽之後再說「發版」即可。"
    return 0
  fi
  if printf '%s' "$1" | grep -q RELEASE_CONSENT_NO_REFERENCE; then
    emit "⚠️ 偵測到發版同意,但收不到這一則在對話紀錄裡的編號(prompt_id / session_id),確認不了是你本人打的字(排程、代理、別的 session 的訊息也會走到這裡)—— **未記錄為同意**。要發版請在支援的對話裡直接說「發版」,或由 agent 照 standard-release 1.5 以 release:consent 手動落地 —— 要帶 --session-id <你說這句話的那個 session 編號>,會在那個 session 的紀錄裡依原話找你打的那一則,是你打的才記(出處記成 manual-agent)。"
    return 0
  fi
  return 1
}

case "$KIND" in
  not-user)
    case "$REASON" in
      consent|withdraw)
        emit "ℹ️ 這則是代理 / 背景通知 / 跨 session 訊息(不是 user 打的字),其中的發版字眼**不記錄為同意、也不撤回**。" ;;
    esac
    ;;
  withdraw)
    # 撤回當下生效;這一則的編號與原話一起交給 orchestrator(0.1.0-beta.168 包 consentrel ③):同意先搬到撤回紀錄,
    # release:auto 對過對話紀錄、確定是排程 / 代理 / 別的 session 送的才還原 —— 本 hook 當下讀不到那一則的來源(見檔頭)。
    set --
    [ -n "$PROMPT_ID" ] && set -- "$@" --prompt-id "$PROMPT_ID"
    [ -n "$SESSION_ID" ] && set -- "$@" --session-id "$SESSION_ID"
    OUT=$(cd "$REPO_ROOT" && printf '%s' "$PROMPT" | node "$ORCH" withdraw --quote-stdin "$@" 2>/dev/null || echo "")
    if printf '%s' "$OUT" | grep -q RELEASE_CONSENT_WITHDRAWN; then
      emit "🛑 已撤回發版同意(${REASON});release:auto 會停在預覽階段。(若這則其實是排程 / 代理 / 別的 session 送的,release:auto 對過對話紀錄後會還原你之前的同意)"
    elif printf '%s' "$OUT" | grep -q NO_RELEASE_CONSENT; then
      emit "🛑 偵測到「不要發版」但本來就沒有有效同意,無需撤回。"
    else
      emit "⚠️ 偵測到「不要發版」,但撤回沒有做成 —— 之前的發版同意**可能還有效**。請先跑 npm run release:status 看有沒有同意,有就再撤一次,不要發版。"
    fi
    ;;
  deferred)
    # 條件/延後的說法(等我看完再發版 / 確認完再發版)。不記錄也不撤回,但一定要出聲 ——
    # 這道閘存在的理由就是「user 看過預覽、確認過,才發」,把條件句當成現在就發等於自廢。
    emit "⏸ 偵測到發版字眼,但判為**條件或延後**的說法(${REASON}),**未記錄為同意**(條件句不記錄)。要事先同意就直接說「發版」:之後的改動,成品頁要你看、要你決定的都是 0 項就直接發,還有就停下列給你。"
    ;;
  question)
    # 保守側:不記錄也不撤回。但一定要說出來,否則 user 會以為自己已經授權了。
    emit "❓ 偵測到發版相關字眼,但判為問句(${REASON}),**未記錄為同意**。若這是要我發版,直接說「發版」即可。"
    ;;
  mention)
    # 只是提到(上次發版後的異動 / 已發布的元件…)。不記錄也不撤回;同樣要出聲 ——
    # 判準刻意保守(「發版到 npm」也會落在這裡),靜默的話 user 會以為自己已經授權了(2026-11-21 RC-LANG-FP)。
    emit "ℹ️ 偵測到發版字眼,但判為只是提到(${REASON}),**未記錄為同意**。若這是要我發版,直接說「發版」即可。"
    ;;
  consent)
    # 這一則的編號(來源核對用):prompt_id / session_id 由入口轉交(scripts/run-provider-hook.mjs);快照只在當下讀得到時給
    set --
    [ -n "$PROMPT_ID" ] && set -- "$@" --prompt-id "$PROMPT_ID"
    [ -n "$SESSION_ID" ] && set -- "$@" --session-id "$SESSION_ID"
    [ -n "$TRANSCRIPT" ] && [ -f "$TRANSCRIPT" ] && set -- "$@" --transcript "$TRANSCRIPT"
    if [ "$BRANCH" = "main" ]; then
      OUT=$(cd "$REPO_ROOT" && printf '%s' "$PROMPT" | node "$ORCH" consent --quote-stdin --branch main --source hook-user-prompt "$@" 2>&1 || echo "")
      if provenance_refused "$OUT"; then exit 0; fi
      if printf '%s' "$OUT" | grep -q RELEASE_CONSENT_CANDIDATE; then
        emit "📝 收到「發版」,先暫存(目前在 main):這一則還沒寫進對話紀錄,現在確認不了是你本人打的字。release:auto 下一次跑時會先對對話紀錄 —— 是你打的、說完之後 main 上的產品也沒有再改,就記成待綁定(release:auto 讀到這份工作唯一的 PR 時綁到你說「發版」當下那條預覽顯示的那一版;那時還沒有預覽 → 綁你說話當下 main 的內容),排程、代理、系統送的就丟掉並說原因,對不到就不算數。"
        exit 0
      fi
      if printf '%s' "$OUT" | grep -q RELEASE_CONSENT_PENDING; then
        DIR="${GOVERNANCE_RELEASE_CONSENT_DIR:-$(git -C "$REPO_ROOT" rev-parse --absolute-git-dir)/governance-runtime/release-consent}"
        emit "✅ 已記下發版同意(待綁定):目前在 main,還不知道你看的是哪一條預覽。release:auto 讀到這份工作唯一的 PR 時,綁到你說「發版」當下那條預覽顯示的那一版;那時還沒有預覽 → 綁你說話當下 main 的內容(綁內容指紋;之後的改動,成品頁要你看、要你決定的都是 0 項就不用再說一次,還有就停下列給你)。收據在 $DIR/pending.json;在別的資料夾跑 release:auto 時以 GOVERNANCE_RELEASE_CONSENT_DIR 指向這個目錄。"
      else
        emit "⚠️ 判為同意但待綁定落地失敗,未記錄 —— 請看:$(printf '%s' "$OUT" | tail -1)"
      fi
      exit 0
    fi
    # --source hook-user-prompt:這一句是 user 當場打進對話的,不是 agent 事後宣稱的。
    # 兩條路的判準相同,但可信度不同,收據要記得下這個差別(2026-09-21)。
    OUT=$(cd "$REPO_ROOT" && printf '%s' "$PROMPT" | node "$ORCH" consent --quote-stdin --branch "$BRANCH" --source hook-user-prompt "$@" 2>&1 || echo "")
    if provenance_refused "$OUT"; then exit 0; fi
    if printf '%s' "$OUT" | grep -q RELEASE_CONSENT_CANDIDATE; then
      emit "📝 收到「發版」,先暫存:這一則還沒寫進對話紀錄,現在確認不了是你本人打的字。release:auto 下一次跑時會先對對話紀錄 —— 是你打的、說完之後產品也沒有再改,就正式記下(綁「你看過的預覽內容」,不綁 commit 也不綁分支;之後的改動,成品頁要你看、要你決定的都是 0 項就不用再說一次,還有就停下列給你),排程、代理、系統送的就丟掉並說原因,對不到就不算數。"
      exit 0
    fi
    if printf '%s' "$OUT" | grep -q RELEASE_CONSENT_RECORDED; then
      emit "✅ 已記錄發版同意(綁「你看過的預覽內容」,不綁 commit 也不綁分支)。版號 bump、CI 修正、換分支都不需要再講一次;之後的改動,成品頁要你看、要你決定的都是 0 項就不用再說一次,還有就停下列給你。"
    else
      emit "⚠️ 判為同意但落地失敗,未記錄 —— 請看:$(printf '%s' "$OUT" | tail -1)"
    fi
    ;;
esac
exit 0
