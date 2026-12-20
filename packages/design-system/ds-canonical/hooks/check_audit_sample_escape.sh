#!/bin/bash
# Audit NO-SAMPLE strict enforcement(2026-05-17 P0 user-mandated):
#   /design-system-audit --deep dispatch sub-agent prompt 禁含 sample escape clause。
#   違 = BLOCKER 不允 dispatch。
#
# 背景:audit Dim 24/25/40-43/45/46/48 sub-agent 多次 sampled 不全掃 → user 抓「你他媽是不是又再搞抽樣」。
# 加 mechanical hook 攔截 dispatch prompt 含 sample escape keyword。
#
# PreToolUse(Agent)hook:讀 tool_input.prompt,grep escape keyword 命中 → exit 2 BLOCKER。
#
# Allow escape:dispatch prompt 加 `// @audit-sample-allow: <rationale>` 整 prompt 豁免(極罕見場景)。
#
# 規則出處(@implements;scripts/lib/implements-trace.mjs 判逐字):
# @implements packages/design-system/ds-canonical/skills/design-system-audit/SKILL.md#NO-SAMPLE 「Sub-agent prompt **禁含「sample top N / subset / pick top X / top hot / sampled components / sample evidence allowed / heavy agent needed / full sweep deferred」**等任何縮 scope keyword」 sha:7c53d307c3b7
# @implements packages/design-system/ds-canonical/rules/work-process.md#每一包 「一位實作者照該包規格(= `node scripts/generators/backlog.mjs --brief <編號>` 的輸出;派工單只引編號,不另寫摘要)」 sha:4bf51300b546
# @implements-reviewed 2026-12-16: 「每一包」v21(BL-509 (2))第 1 點加「交件另附逐狀態對照收據」、第 2 點加「有逐狀態對照收據的,逐處差異判原因跟規格對不對得上,對不上 = 做錯」、第 7 點例外加「`scripts/tools/state-compare.mjs` 除外」;本檔引的那句一字未改,判定不用改
# @implements-reviewed 2026-12-15: 「每一包」v16 只改第 6 點(非必修發現以合回草稿交件、報告標「記追蹤」的每條寫草稿裡的編號;BL-537);本檔宣告的第 1 點那一句沒變,判定不用改
# @implements-reviewed 2026-12-15: 全盤稽核後第 6 點再加「DS repo 專用;使用端記進待辦一列」(本檔隨套件出貨,使用端沒有合回草稿工具);本檔宣告的第 1 點那一句沒變,判定不用改
# @implements-reviewed 2026-12-15: 「每一包」v19 第 1 點加「交件草稿另填三欄」(goalAlignment / consumerImpact / basis)、第 2 點逐列判三欄、第 6 點「新項要寫排程」與同族;本 hook 負責的「實作者照該包規格(--brief 輸出)、派工單不另寫摘要」那一句沒變,判定不用改
#
# 同族第二條(2026-12-14,BL-502):派工單只准引 --brief 全文 —— 見下方「派工單只准引 --brief 全文」段。
# 同族第三條(2026-12-15,BL-571):派工的 effort 要等於 user 說的算力檔(對照表讀 providers.json effortLabels)—— 見下方「派工的 effort」段。
# 同族第五條(2026-12-20,BL-606):派工預算要寫出代理數與牆鐘(每次派工判,讀 prompt 與交接檔)—— 見下方「派工預算要寫出代理數與牆鐘」段。
# 同族第四條(2026-12-20,BL-750):派工前看本機環境(負載 / 可用記憶體 / check 鎖佇列,門檻讀交接 state/schedule.json)—— 見下方「派工前看本機環境」段。

source "$(dirname "$0")/_log-fire.sh" 2>/dev/null && log_hook_fire

set -uo pipefail

INPUT=$(cat)
TOOL=$(echo "$INPUT" | jq -r '.tool_name // ""')
EVENT=$(echo "$INPUT" | jq -r '.hook_event_name // ""')

# 2026-06-11 coverage expand(prune D2 抓盲區;expand never replace):Workflow 派發的 agents
# 原本完全繞過本防線(tool 名 ≠ Agent);Task 為舊名 alias 一併納入。
case "${TOOL:-}" in
  Agent|Task|Workflow) ;;
  *) exit 0 ;;
esac

# 2026-05-23 P0 升級 per user verbatim「幹你娘就叫你他媽所有稽核都要完整執行不要再抽樣,到底要講幾次?...把全部要稽核的東西都給我避免抽樣」:
# - PreToolUse:scan tool_input.prompt(dispatch prompt)阻 escape clause
# - PostToolUse:scan tool_response.content(sub-agent OUTPUT)阻 sub-agent 自報「I sampled / spot-check / representative」admission
case "${EVENT:-}" in
  PostToolUse)
    # Sub-agent OUTPUT scan — catch post-fact admission
    OUTPUT=$(echo "$INPUT" | jq -r '.tool_response.content // .tool_response // ""' 2>/dev/null)
    # Only fire on audit-related agent runs(by output keyword)
    if ! grep -qiE 'audit|Dim [0-9]+|D[0-9]+ CLEAN|DS-wide|sub-agent' <<<"$OUTPUT"; then exit 0; fi
    PROMPT="$OUTPUT" # reuse PROMPT var for downstream grep
    ;;
  *)
    # PreToolUse(default existing logic):scan dispatch prompt;
    # Workflow 的 agent prompts 在 .tool_input.script 內(2026-06-11 expand)
    PROMPT=$(echo "$INPUT" | jq -r '(.tool_input.prompt // "") + "\n" + (.tool_input.script // "")')
    ;;
esac

# ── 派工預算(2026-11-27;user 2026-11-26 問「這個其實是ds本來就有規範的工作流程吧？」)──────────────
# 規則正本 AGENTS.md「分診與預算」:「派工先寫預算(代理數/花費/牆鐘/治理佔比);用滿 = 交棒、不是停工:交出已完成的與剩餘清單,由協調者照 session 的 effort 設定做完。」
# 過去只有散文、零機械面(meta-patterns「同一條規則重犯 → 補機械強制面」)。這裡只做**非阻擋提醒**,不另建流程工具
#(work-process.md 第 7 點):同一 session 第一次派工時,runtime 狀態裡沒有「預算已寫」記號 → 提醒一次;
# 記號寫法 = 在派工 prompt 放一行「派工預算:代理 <N> 個、花費 <上限>、牆鐘 <分鐘>、治理佔比 <計畫 %>」(同一行要有 代理 / 花費 / 牆鐘 / 治理佔比
# 四項;治理佔比 2026-12-08 隨 AGENTS.md 那一句加入,BL-338),
# 本 hook 看到就替這個 session 落記號(Git-owned runtime 狀態 dispatch-budget.jsonl,照 check_solo_workflow 的做法),之後靜默。
# 不同 session 各自記;沒有 adapter 給的 runtime root(直接探測)時寫不了記號 —— 照樣看本次 prompt 有沒有那一行。
# 提醒帶「品質前提」一句(2026-11-27;AGENTS.md「# 自主執行 canonical」第一段「品質是前提,其下才求快求省」,
# user 原話在 governance/memory/feedback_orchestration_verify_before_scale.md):預算是省重工的上限,不是砍規格與驗證的理由。
# 2026-12-20(BL-606)起,派工當下另有強制面(下方「派工預算要寫出代理數與牆鐘」段,在讀完交接檔之後):每次派工,prompt 與它指到的
# tmp/ 交接檔裡要有一行「派工預算」同時寫出代理數與牆鐘,沒有 → 擋。這一段的提醒只剩「四項沒寫齊」(例:缺花費或治理佔比)那一種,
# 同 session 第一次提醒。
BUDGET_QUALITY_CLAUSE='預算用滿是交棒、不是停工,規格項與驗證不得因省而略(品質是前提,其下才求快求省)。'
BUDGET_REMINDER=''
if [ "${EVENT:-}" != "PostToolUse" ]; then
  BUDGET_SESSION=$(jq -r '.session_id // empty' <<<"$INPUT" 2>/dev/null)
  BUDGET_FILE=''
  if command -v governance_enforcement_state_dir >/dev/null 2>&1; then
    BUDGET_DIR="$(governance_enforcement_state_dir 2>/dev/null)" || BUDGET_DIR=''
    [ -n "$BUDGET_DIR" ] && BUDGET_FILE="$(governance_runtime_file_path dispatch-budget.jsonl "$BUDGET_DIR" 2>/dev/null)" || true
  fi
  if grep -qE '派工預算.*代理.*花費.*牆鐘.*治理佔比' <<<"$PROMPT"; then
    if [ -n "$BUDGET_SESSION" ] && command -v governance_append_enforcement_record >/dev/null 2>&1; then
      governance_append_enforcement_record dispatch-budget.jsonl \
        "$(jq -cn --arg s "$BUDGET_SESSION" --arg t "$(date -u +%Y-%m-%dT%H:%M:%SZ)" '{session_id:$s,recorded_at:$t}')" || true
    fi
  elif [ -n "$BUDGET_SESSION" ] && [ -n "$BUDGET_FILE" ] && [ -f "$BUDGET_FILE" ] \
    && jq -e --arg s "$BUDGET_SESSION" 'select(.session_id == $s)' "$BUDGET_FILE" >/dev/null 2>&1; then
    :
  else
    # 規格是「同 session 第一次」才提醒(2026-11-27 規格核對必修 3:以前沒記號時每次派工都提醒)→ 提醒**真的送出**時
    # (allow_exit)替這個 session 落一筆 kind=reminded,之後同 session 靜默。算出提醒但這次被抽樣條款擋下(exit 2、
    # stdout 不送)不落記號,下一次派工照樣提醒(再驗 nonMust:以前在這裡就寫,第一次被擋 → 整個 session 再也看不到)。
    BUDGET_REMINDER='派工預算四項還沒寫齊(這個 session 第一次;代理數與牆鐘有寫,花費或治理佔比沒寫)。AGENTS.md「分診與預算」原文:「派工先寫預算(代理數/花費/牆鐘/治理佔比);用滿 = 交棒、不是停工:交出已完成的與剩餘清單,由協調者照 session 的 effort 設定做完。」要寫的四項:代理數、花費、牆鐘、治理佔比。寫法:在這一次或下一次派工的 prompt 放一行「派工預算:代理 <N> 個、花費 <上限>、牆鐘 <分鐘>、治理佔比 <計畫 %>」—— hook 看到這一行就替這個 session 落記號,之後不再提醒。'"$BUDGET_QUALITY_CLAUSE"'(非阻擋提醒,本次派工照常進行)'
  fi
fi
# 放行出口:有提醒就以 governance context 送出(stdout 只有這個 envelope;擋下時不送)
allow_exit() {
  if [ -n "$BUDGET_REMINDER" ]; then
    jq -cn --arg message "$BUDGET_REMINDER" '{governanceContext:{hookEventName:"PreToolUse",message:$message}}' \
      || { printf 'GOVERNANCE_INTEGRITY: dispatch budget reminder envelope encoding failed\n' >&2; exit 70; }
    # 提醒已送出 → 才落「已提醒」記號(功能狀態,與預算記號同一份 dispatch-budget.jsonl,不需遙測)。
    # 沒有 session_id 或寫不了 runtime 狀態時記不住 → 照舊每次提醒(寧可多提醒,不默默漏掉第一次)。
    if [ -n "${BUDGET_SESSION:-}" ] && command -v governance_append_enforcement_record >/dev/null 2>&1; then
      governance_append_enforcement_record dispatch-budget.jsonl \
        "$(jq -cn --arg s "$BUDGET_SESSION" --arg t "$(date -u +%Y-%m-%dT%H:%M:%SZ)" '{session_id:$s,recorded_at:$t,kind:"reminded"}')" || true
    fi
  fi
  exit 0
}

# ── 派工單只准引 --brief 全文(2026-12-14,BL-502;governance/backlog/README.md 第 11 條「派工單只寫 BL 編號並附 … --brief 的輸出全文」)──
# 錨:派工單 tbl2-f2-brief.md:14「規格基準：在 ds163 跑 `node scripts/generators/backlog.mjs --brief BL-011`,範圍是第 20–21 列加上 evidence 最後一條」
# → 實作者看不到 source[6]「標竿訂好之後就是直接照著跑」,協調者的結構判定也沒對到它。與上面 NO-SAMPLE 同族:縮的是規格,不是稽核範圍。
# 判法(只看 PreToolUse 派工):派工 prompt,加上 prompt 指到的 tmp/ 交接檔(.md,最多 8 份、每份前 256KB;錨例的那一句就寫在交接檔、prompt 只叫人去讀),
# 逐行看:寫了 --brief 的那一行又指定第幾列(第 N 列 / 第 N–M 列 / 第 N、M 列),而同一行沒寫「全文」→ 擋(exit 2)。
# 只認「第 N 列」:2026-12-14 對交接夾 123 份提到 --brief 的 .md 實掃,加「只看 / 只讀 / 只取」會多擋 3 份核對報告(「不只看實作報告」「只看第 2 段」),
# 只認列號則只命中錨例那一行。
# 放行:同一行寫了「全文」(例「規格 = --brief 全文;這包負責第 3 列」)。抓不到(README 第 11 條「靠人」照實寫):SendMessage 續派(不經本 hook)、
# 第幾列寫在別一行、用「只看 source[6]」之類不寫列號的縮法、改寫成摘要不提 --brief;交接檔不在 tmp/ 底下、不是 .md、路徑含空白、
# 超過 8 份或超過每份前 256KB 的部分、合計大到超過系統參數上限(macOS 約 1MB,jq 讀不進 → 放行)。
# 路徑之間用空白、引號、括號或「、,,;;::。」任一個隔開,或用「和」「與」緊貼相連(BL-502 NR1)都讀得到(hook 測試 BR9–BR16)。沒有逐行豁免標記:補上「全文」兩字就是正確寫法。
if [ "${EVENT:-}" != "PostToolUse" ]; then
  BRIEF_TEXT="$PROMPT"
  BRIEF_CWD=$(jq -r '.cwd // empty' <<<"$INPUT" 2>/dev/null)
  # 路徑擷取:空白、引號、半形 / 全形的括號與標點(、,,;;::。「」『』【】《》<>|)都當分隔 ——
  # 派工單常寫「讀 tmp/a.md、tmp/b.md」,「、」不當分隔時整串被當成一條不存在的路徑、兩份都讀不到(2026-12-14 規格核對實測漏擋)。
  # 路徑前面緊貼別的字(「先讀tmp/a.md」「'tmp/a.md」「讀/Users/…」)時,讀不到再退一步:從第一個 tmp/ 起算(相對 cwd),或從第一個 / 起算(絕對路徑)。
  BRIEF_REF_JQ='((.tool_input.prompt // "") + "\n" + (.tool_input.script // "")) | [scan("[^\\s`\"()（）,，;；:：、。「」『』【】《》<>|]*tmp/[^\\s`\"()（）,，;；:：、。「」『』【】《》<>|]*?\\.md")] | unique | .[:8][]'
  BRIEF_REFS=$(jq -r "$BRIEF_REF_JQ" <<<"$INPUT" 2>/dev/null)
  # 兩份路徑用「和」「與」緊貼相連(「tmp/a.md和tmp/b.md」)時,上面整串擷取成一條不存在的路徑(BL-502 NR1,2026-12-14 再驗核對)。
  # 不把「和」「與」放進分隔字:路徑本身含這兩個字時整條照舊先試;整條讀不到才在「和」「與」切開、每一段各試一次。
  brief_read_ref() {
    local ref="$1" path
    for path in "$ref" "/${ref#*/}" "tmp/${ref#*tmp/}"; do
      case "$path" in /*) ;; *) path="${BRIEF_CWD:-.}/$path" ;; esac
      if [ -f "$path" ]; then
        BRIEF_TEXT="${BRIEF_TEXT}"$'\n'"$(head -c 262144 "$path")"
        BRIEF_FILES="${BRIEF_FILES}${path}"$'\n'
        return 0
      fi
    done
    return 1
  }
  BRIEF_READ=0
  BRIEF_FILES=''
  while IFS= read -r BRIEF_REF; do
    [ -n "$BRIEF_REF" ] || continue
    [ "$BRIEF_READ" -lt 8 ] || break
    if brief_read_ref "$BRIEF_REF"; then
      BRIEF_READ=$((BRIEF_READ + 1))
      continue
    fi
    case "$BRIEF_REF" in *和*|*與*) ;; *) continue ;; esac
    while IFS= read -r BRIEF_PIECE; do
      case "$BRIEF_PIECE" in *tmp/*.md) ;; *) continue ;; esac
      [ "$BRIEF_READ" -lt 8 ] || break
      brief_read_ref "$BRIEF_PIECE" && BRIEF_READ=$((BRIEF_READ + 1))
    done <<<"$(printf '%s\n' "$BRIEF_REF" | sed -e 's/和/\
/g' -e 's/與/\
/g')"
  done <<<"$BRIEF_REFS"
  BRIEF_HITS=$(jq -rn --arg t "$BRIEF_TEXT" '$t | split("\n")[] | select(test("--brief") and test("第\\s*[0-9]+\\s*(?:(?:[–—~～\\-、,，]|到|至)\\s*[0-9]+\\s*)*列") and (test("全文") | not))')
  if [ -n "$BRIEF_HITS" ]; then
    printf '🚨 派工單只准引 --brief 全文(governance/backlog/README.md 第 11 條;rules/work-process.md 第 1 點「規格 = --brief 的輸出」):\n' >&2
    printf '%s\n' "$BRIEF_HITS" | head -5 | while IFS= read -r hit; do printf '   • %s\n' "$hit" >&2; done
    printf '\n  這一行指定只看 --brief 的其中幾列。實作者與核對者看不到其餘原話,判定就對不到它們(錨:BL-502,只給第 20–21 列 → 漏 BL-011 source[6])。\n' >&2
    printf '  修法:改寫成「規格 = --brief BL-xxx 全文」;這包只負責其中幾列時另寫一行「負責第 N 列」(規格仍是全文)。\n' >&2
    exit 2
  fi
fi

# ── 派工預算要寫出代理數與牆鐘(2026-12-20,BL-606)──────────────────────────────────────────────────────
# 錨:0.1.0-beta.168 協調者 2026-12-16 派工只寫了代理數、沒寫牆鐘(user 追問「你確定工作流程真有按照規範在以確保產出品質如期完整完美的前提下確保最有效率？」才查出);
# 改前上面那一段只在同 session 第一次派工提醒、不擋。規則正本 AGENTS.md「分診與預算」:「派工先寫預算(代理數/花費/牆鐘/治理佔比)」。
# 判法(PreToolUse 派工,每次都判):prompt 加上它指到、讀得到的 tmp/ 交接檔(同上方 --brief 段那一套),逐行找一行同時有
#   「派工預算」、代理數(「代理 <N> 個 / 位」或「<N> 個 / 位代理」)與牆鐘(「牆鐘」後 8 位元組內接 <數字> 分鐘 / 分 / 小時 / min / h);一行都沒有 → 擋。
#   解析只住這一段(scripts/tools/agent-token-readback.mjs 自 2026-12-19 起改讀草稿 budget,不再解析派工 prompt)。
# 抓不到(照實寫):SendMessage 續派(不經本 hook);代理數或牆鐘寫成中文數字(「兩個」「半小時」);預算行寫在不在 tmp/ 的檔或超過讀取上限的部分。
if [ "${EVENT:-}" != "PostToolUse" ]; then
  BUDGET_PARSED=$(printf '%s\n' "${BRIEF_TEXT:-$PROMPT}" | grep -E '派工預算' \
    | grep -E '代理[[:space:]]*[0-9]+[[:space:]]*(個|位)|[0-9]+[[:space:]]*(個|位)[[:space:]]*代理' \
    | grep -E '牆鐘[^0-9]{0,8}[0-9]+(\.[0-9]+)?[[:space:]]*(分鐘|分|小時|min|h)' | head -1)
  if [ -z "$BUDGET_PARSED" ]; then
    printf '🚨 派工沒寫預算(BL-606;AGENTS.md「分診與預算」:「派工先寫預算(代理數/花費/牆鐘/治理佔比)」):\n' >&2
    printf '   prompt 與它指到的 tmp/ 交接檔裡,沒有一行「派工預算」同時寫出代理數與牆鐘。\n' >&2
    printf '\n  沒寫牆鐘,花多久都量不出超時;沒寫代理數,併行上限沒有依據(錨:0.1.0-beta.168 派工只寫代理數、沒寫牆鐘)。\n' >&2
    printf '  修法:加一行「派工預算:代理 <N> 個、花費 <上限>、牆鐘 <分鐘>、治理佔比 <計畫 %%>」(寫在 prompt 或它指到的派工單都可以)。%s\n' "$BUDGET_QUALITY_CLAUSE" >&2
    exit 2
  fi
fi

# ── 派工的 effort 要等於 user 說的算力檔(2026-12-15,BL-571)──────────────────────────────────────────
# 錨:user 說「fable 5.2 超高算力」,協調者兩次開成 max(2026-12-01 派工 effort=max;2026-12-15 寫成「最高算力 / effort max」)。
# user 原話:「我他媽講的是超高算力，你他媽懂超高嗎？要我講幾次？你自己的中文化還認不得？」
# 判交付物:Agent / Task 派工的 tool_input.effort。prompt 寫到「<檔名>算力」時,effort 必須等於對照表的值,寫錯或沒寫 → 擋並指名。
# 對照表只住 packages/governance/canonical/providers.json 的 <provider>.runtime.effortLabels(出處與實測日期一起寫在那裡),本檔不帶清單;
# provider 沒有這張表(沒有這種選單)→ 不管;有「算力」字樣卻讀不到正本 → 以量具失效擋(看不到不當成沒事)。
# 判法:檔名照長度由長到短比(「超高算力」不會被讀成「高算力」);引號(「」『』“”)裡的 user 原話優先,沒有才看整段;
# 同一層裡點到兩個不同的值(例:在描述這次錯誤本身,「超高」與「最高」都引了)→ 分不出這次要哪一個,不判。
# 只認「<檔名>算力」:2026-12-15 對本機 852 次派工實掃,單獨的「最高」約 35 次都是「範例最高準則」、引號裡單獨的「超高」1 次在講之後交給誰,
# 兩種都認會誤擋;含「算力」的 3 次派工裡 1 次是錨例(配 max → 擋)、1 次配 xhigh(放行)、1 次派 Fable 沒寫 effort(擋)。
# 那次實掃讀的是對話紀錄裡模型送出的工具輸入(沒有 effort 欄 = 真的沒寫)。hook 收到的是入口轉過的那一份:2026-12-20 前入口只轉
# command / prompt / script / skill / args,effort 一律到不了這裡 → 寫了 xhigh 也判「沒寫」(BL-750;協調者 2026-12-19T14:25:57Z、
# 2026-12-20T02:06:00Z 兩次派工的工具輸入都有 effort "xhigh" 與 model "fable",仍被擋)。入口現在轉 effort,
# packages/governance/test/plugin-hook-runtime.test.mjs「BL-750」照平台實際送的欄位(description / effort / model / prompt / run_in_background)走正式入口守著。
# 抓不到(照實寫):Workflow 腳本裡的 agent(工具輸入沒有 effort 欄)、SendMessage 續派、prompt 只寫「超高」沒寫「算力」。
if [ "${EVENT:-}" != "PostToolUse" ] && [ "${TOOL:-}" != "Workflow" ] && grep -q '算力' <<<"$PROMPT"; then
  source "$(dirname "$0")/lib/_provider_paths.sh" 2>/dev/null || true
  EFFORT_PROVIDER="${GOVERNANCE_PROVIDER:-${GOVERNANCE_SELF_PROVIDER:-claude}}"
  EFFORT_REGISTRY=''
  command -v governance_provider_registry_file >/dev/null 2>&1 \
    && EFFORT_REGISTRY="$(governance_provider_registry_file 2>/dev/null)" || EFFORT_REGISTRY=''
  EFFORT_TABLE=''
  [ -n "$EFFORT_REGISTRY" ] && EFFORT_TABLE=$(jq -ce --arg id "$EFFORT_PROVIDER" \
    'first(.providers[] | select(.id == $id)) | .runtime.effortLabels // {} | .labels // {}' "$EFFORT_REGISTRY" 2>/dev/null) || EFFORT_TABLE=''
  if [ -z "$EFFORT_TABLE" ]; then
    printf '🚨 派工 effort 量具失效:prompt 寫到「算力」,卻讀不到 provider 登記表的 effortLabels(packages/governance/canonical/providers.json;provider=%s)。\n' "$EFFORT_PROVIDER" >&2
    printf '  看不到對照表就判不了這次 effort 對不對,不當成沒事。修法:修好登記表的讀取(GOVERNANCE_CORPUS_ROOT / GOVERNANCE_PROVIDER_REGISTRY)。\n' >&2
    exit 2
  fi
  if [ "$EFFORT_TABLE" != '{}' ]; then
    EFFORT_HIT=$(jq -r --argjson labels "$EFFORT_TABLE" '
      def esc: gsub("(?<c>[.*+?^${}()|\\[\\]\\\\])"; "\\\(.c)");
      ("(" + ($labels | keys | sort_by(-length) | map(esc) | join("|")) + ")\\s*算力") as $re
      | (.tool_input.prompt // "") as $prompt
      | ([$prompt | scan("「[^」]*」|『[^』]*』|“[^”]*”")] | join("\n")) as $quoted
      | ([$quoted | scan($re) | .[0]] | unique) as $inQuotes
      | (if ($inQuotes | length) > 0 then $inQuotes else ([$prompt | scan($re) | .[0]] | unique) end) as $named
      | ($named | map($labels[.]) | unique) as $want
      | (.tool_input.effort // "") as $got
      | if ($want | length) == 1 and $got != $want[0]
        then "\($named | map("「\(.)算力」") | join("、")) = \($want[0]);這次派工 effort = \(if $got == "" then "沒寫(會照模型預設跑;確定有帶 effort 仍看到這句 = 入口沒把欄位轉給 hook,屬量具失效,見 BL-750)" else $got end)"
        else empty end' <<<"$INPUT" 2>/dev/null) || EFFORT_HIT=''
    if [ -n "$EFFORT_HIT" ]; then
      EFFORT_MAP=$(jq -r 'to_entries | map("\(.key)=\(.value)") | join("、")' <<<"$EFFORT_TABLE")
      printf '🚨 派工 effort 跟 user 說的算力檔不符(BL-571;對照正本 = packages/governance/canonical/providers.json 的 %s.runtime.effortLabels):\n' "$EFFORT_PROVIDER" >&2
      printf '   • %s\n' "$EFFORT_HIT" >&2
      printf '\n  介面檔名對照(從正本讀):%s。\n' "$EFFORT_MAP" >&2
      printf '  修法:把這次 Agent 派工的 effort 設成上面那個值;prompt 若只是在描述別次派工,把那段原話改成不帶「算力」的說法。\n' >&2
      exit 2
    fi
  fi
fi

# ── 派工前看本機環境(2026-12-20,BL-750)──────────────────────────────────────────────────────────────
# 錨:user「所所以確定本機可以一次做那麼多包齁」(0.1.0-beta.168 協調者 session 9ad80e37,2026-12-19T15:36:40Z);
# 當時 8 核、負載 12.5、可用 0.2GB、check 鎖排 4 號(最久 44 分)。「看負載再開」原本只住記憶檔文字,同族第三次(BL-750 title)。
# 判法(PreToolUse 派工,Agent / Task / Workflow):門檻取交接資料夾的 state/schedule.json —— 從 prompt 指到、讀得到的 tmp/ 交接檔
#   所在資料夾往上找(含本層,最多 4 層)第一份;派工單寫了重檢查的排鎖指令(withlock.sh 或 --lock-dir=)→ 用 dispatchOnlyIf,
#   否則用 dispatchOnlyIfNoLock(沒有這一組就退回 dispatchOnlyIf)。三個門檻:load1Below(1 分鐘負載)/ freeMemGBAtLeast
#   (同 node os.freemem 的量法,GB)/ checkQueueBelow(<鎖目錄>/check.q 裡的號數;鎖目錄取派工單的 --lock-dir=,沒有再取 CI_STEPS_LOCK_DIR)。
#   任一不合 → 擋並印實測與門檻出處。
#   找不到 schedule.json → 預設只看負載:核心數 × 2(work-process.md「本機檢查」那一句的 2 倍;與 ci-steps-for-changes.mjs HIGH_LOAD_FACTOR 同值)。
#   量不到(讀不到 / 數字不是數)、或有 checkQueueBelow 卻沒有鎖目錄 / 鎖目錄不存在 → 以量具失效擋(看不到不當成沒事)。
# 放行:prompt 一行 `@dispatch-env-allow: <理由>`(理由不得空白)。
# 測試接縫:GOVERNANCE_DISPATCH_ENV_SAMPLE='{"load1":…,"freeMemGB":…,"cpus":…}' 只換量到的數字,判定走同一段(hook 測試 EV1–EV12)。
# 抓不到(照實寫):maxConcurrentNew(一次最多新派幾位)—— 一次派工看不到同一批別的派工;SendMessage 續派(不經本 hook);
#   schedule.json 不在交接檔往上 4 層內;門檻寫在別的檔名或別的鍵。
# @implements packages/design-system/ds-canonical/rules/work-process.md#本機檢查 「負載超過核心數 2 倍時的逾時記成沒量到」 sha:fd0b54ecd656
if [ "${EVENT:-}" != "PostToolUse" ] && ! grep -qE '@dispatch-env-allow:[[:space:]]*[^[:space:]]' <<<"$PROMPT"; then
  ENV_TEXT="${BRIEF_TEXT:-$PROMPT}"
  ENV_SCHEDULE=''
  while IFS= read -r ENV_FILE; do
    [ -n "$ENV_FILE" ] || continue
    ENV_DIR=$(dirname "$ENV_FILE")
    for _ in 1 2 3 4 5; do
      if [ -f "$ENV_DIR/state/schedule.json" ]; then ENV_SCHEDULE="$ENV_DIR/state/schedule.json"; break; fi
      ENV_DIR=$(dirname "$ENV_DIR")
    done
    [ -z "$ENV_SCHEDULE" ] || break
  done <<<"${BRIEF_FILES:-}"
  ENV_USES_LOCK=0
  grep -qE 'withlock\.sh|--lock-dir=' <<<"$ENV_TEXT" && ENV_USES_LOCK=1
  ENV_LOCK_DIR=$(grep -oE -- '--lock-dir=[^[:space:]`"'"'"'),;]+' <<<"$ENV_TEXT" | head -1 | sed 's/^--lock-dir=//')
  [ -n "$ENV_LOCK_DIR" ] || ENV_LOCK_DIR="${CI_STEPS_LOCK_DIR:-}"
  if [ -n "${GOVERNANCE_DISPATCH_ENV_SAMPLE:-}" ]; then
    ENV_SAMPLE="$GOVERNANCE_DISPATCH_ENV_SAMPLE"
  else
    # 量法與 node os.loadavg / os.freemem / os.cpus 同源(libuv:Linux 讀 /proc/loadavg 與 /proc/meminfo MemAvailable,
    # macOS 讀 vm.loadavg(讀不到退 uptime)與 vm_stat 的 free 頁數);hook 不准 node -e(tests/registration-output-contracts.mjs),所以用 shell 直接讀。
    ENV_CPUS=$(getconf _NPROCESSORS_ONLN 2>/dev/null) || ENV_CPUS=''
    if [ -r /proc/loadavg ]; then
      ENV_LOAD1=$(cut -d' ' -f1 /proc/loadavg 2>/dev/null)
      ENV_FREE_BYTES=$(awk '/^MemAvailable:/ { print $2 * 1024; exit }' /proc/meminfo 2>/dev/null)
    else
      ENV_LOAD1=$(sysctl -n vm.loadavg 2>/dev/null | tr -d '{}' | awk '{ print $1 }')
      # sysctl 在沙箱裡會被擋(實測「Operation not permitted」)→ 退一步讀 uptime 的「load averages: x y z」
      [ -n "$ENV_LOAD1" ] || ENV_LOAD1=$(uptime 2>/dev/null | sed -n 's/.*load averages*: *\([0-9][0-9.]*\).*/\1/p')
      ENV_FREE_BYTES=$(vm_stat 2>/dev/null | awk '/page size of/ { for (i = 1; i <= NF; i++) if ($i ~ /^[0-9]+$/) size = $i } /^Pages free:/ { gsub(/\./, "", $3); free = $3 } END { if (size && free != "") print free * size }')
    fi
    ENV_SAMPLE=$(jq -cn --arg l "${ENV_LOAD1:-}" --arg f "${ENV_FREE_BYTES:-}" --arg c "${ENV_CPUS:-}" \
      '{load1: ($l | tonumber? // null), freeMemGB: (($f | tonumber? // null) | if . == null then null else . / 1073741824 end), cpus: ($c | tonumber? // null)}' 2>/dev/null) || ENV_SAMPLE=''
  fi
  ENV_QUEUE='null'
  if [ -n "$ENV_LOCK_DIR" ] && [ -d "$ENV_LOCK_DIR" ]; then
    ENV_QUEUE=0
    [ -d "$ENV_LOCK_DIR/check.q" ] && ENV_QUEUE=$(find "$ENV_LOCK_DIR/check.q" -mindepth 1 -maxdepth 1 | wc -l | tr -d ' ')
  fi
  ENV_SCHEDULE_JSON='null'
  if [ -n "$ENV_SCHEDULE" ]; then
    ENV_SCHEDULE_JSON=$(jq -c '.' "$ENV_SCHEDULE" 2>/dev/null) || ENV_SCHEDULE_JSON='"unreadable"'
  fi
  ENV_VERDICT=$(jq -rn --argjson sample "${ENV_SAMPLE:-null}" --argjson schedule "$ENV_SCHEDULE_JSON" \
    --argjson queue "$ENV_QUEUE" --arg usesLock "$ENV_USES_LOCK" --arg file "$ENV_SCHEDULE" --arg lockDir "$ENV_LOCK_DIR" '
    def num: type == "number";
    if ($sample | type) != "object" or (($sample.load1 | num) and ($sample.freeMemGB | num) and ($sample.cpus | num) | not) then
      "INSTRUMENT\t量不到本機負載 / 可用記憶體 / 核心數(/proc 或 sysctl / uptime / vm_stat / getconf 沒有回數字;量到:\($sample | tojson))"
    elif $schedule == "unreadable" then
      "INSTRUMENT\t\($file) 讀不成 JSON"
    else
      (if $schedule == null then
         {limits: {load1Below: ($sample.cpus * 2)}, source: "預設:核心數 \($sample.cpus) × 2(找不到交接資料夾的 state/schedule.json)"}
       elif $usesLock == "1" then
         {limits: ($schedule.dispatchOnlyIf // {}), source: "\($file) dispatchOnlyIf(派工單寫了排鎖指令)"}
       else
         {limits: ($schedule.dispatchOnlyIfNoLock // $schedule.dispatchOnlyIf // {}), source: "\($file) \(if $schedule.dispatchOnlyIfNoLock then "dispatchOnlyIfNoLock" else "dispatchOnlyIf" end)(派工單沒寫排鎖指令)"}
       end) as $pick
      | $pick.limits as $l
      | if ($l.checkQueueBelow | num) and $queue == null then
          "INSTRUMENT\t門檻有 checkQueueBelow(\($pick.source)),卻讀不到 check 鎖佇列:鎖目錄「\($lockDir)」\(if $lockDir == "" then "沒寫(派工單的 --lock-dir= 或 CI_STEPS_LOCK_DIR)" else "不存在" end)"
        else
          ([ (if ($l.load1Below | num) and ($sample.load1 >= $l.load1Below) then "1 分鐘負載 \($sample.load1 * 10 | round / 10)(門檻 < \($l.load1Below);核心 \($sample.cpus))" else empty end),
             (if ($l.freeMemGBAtLeast | num) and ($sample.freeMemGB < $l.freeMemGBAtLeast) then "可用記憶體 \($sample.freeMemGB * 10 | floor / 10)GB(門檻 ≥ \($l.freeMemGBAtLeast)GB)" else empty end),
             (if ($l.checkQueueBelow | num) and ($queue >= $l.checkQueueBelow) then "check 鎖佇列 \($queue) 號(門檻 < \($l.checkQueueBelow);\($lockDir)/check.q)" else empty end) ]) as $over
          | if ($over | length) > 0 then "OVER\t\($pick.source)\t" + ($over | join("\t")) else "OK" end
        end
    end' 2>/dev/null) || ENV_VERDICT="INSTRUMENT"$'\t'"判定失敗(jq;樣本「${ENV_SAMPLE:-空}」)"
  case "$ENV_VERDICT" in
    OVER*)
      printf '🚨 本機環境現在不該再派代理(BL-750;門檻出處:%s):\n' "$(cut -f2 <<<"$ENV_VERDICT")" >&2
      cut -f3- <<<"$ENV_VERDICT" | tr '\t' '\n' | while IFS= read -r over; do printf '   • %s\n' "$over" >&2; done
      printf '\n  負載、記憶體或排隊已經超過門檻時再派,新代理與排隊中的檢查一起變慢、逾時記成沒量到(錨:0.1.0-beta.168 20 分內派 11 位,負載 12.5、可用 0.2GB、check 鎖等 44 分)。\n' >&2
      printf '  修法:等負載降下來或佇列清掉再派;這位只跑 1 分鐘內的檢查、不排 check 鎖時,派工單不要寫排鎖指令(改用 dispatchOnlyIfNoLock);確實要現在派,prompt 加一行 @dispatch-env-allow: <理由>。\n' >&2
      exit 2
      ;;
    INSTRUMENT*)
      printf '🚨 派工前環境量具失效(BL-750):%s\n' "$(cut -f2- <<<"$ENV_VERDICT")" >&2
      printf '  看不到本機環境就判不了現在能不能再派,不當成沒事。修法:修好量測(/proc、sysctl / vm_stat、getconf、schedule.json、--lock-dir=),或 prompt 加一行 @dispatch-env-allow: <理由>。\n' >&2
      exit 2
      ;;
  esac
fi

# Allow escape(極罕見)
if grep -qE '@audit-sample-allow:' <<<"$PROMPT"; then
  allow_exit
fi

# Only enforce on audit-related dispatch(detect by prompt keyword)
if ! grep -qE 'audit|Dim [0-9]+|DS-wide|sub-agent|sweep' <<<"$PROMPT"; then
  allow_exit
fi

# Detect sample escape clause keyword
# 2026-12-07 BL-311:補 bare subset —— design-system-audit/SKILL.md「禁含」清單每一項都要在這裡(原本只有 representative subset,M34 窄於規則)。
# 2026-05-23 M34 fix per user verbatim「抽樣幾百次了到底要怎樣才能百分百避免」+「我要你他媽所有稽核都不能抽樣」:
# 原 regex 太窄(narrow) 漏抓 my own dispatch keyword「Sample-based scan OK」+「cover 20+ random samples」+「too many components for exhaustive」。
# 升 grep -i case-insensitive + 廣 pattern coverage(spec wording「NO-SAMPLE」是 broad category)。
ESCAPE_HITS=$(echo "$PROMPT" | grep -oiE 'sample[ -]?based|sample-N|sample-only|sample evidence|sample top [0-9]+|sample[s]?[[:space:]]+(scan|OK|allowed|fine|enough|sufficient|recommended|sub|covering)|covering[[:space:]]+[0-9]+\+?[[:space:]]*sample|covers[[:space:]]+[0-9]+\+?[[:space:]]*sample|cover[[:space:]]+[0-9]+\+?[[:space:]]*(random[[:space:]]+)?sample|pick top [0-9]+|subset|top hot|sampled[[:space:]]*(components|elements|files|Button|button|story|stories)|sample-?based|sampling[[:space:]]+(scan|approach|method)|heavy agent needed|full sweep deferred|defer.*heavy|cite.*heavy agent|exhaustive[[:space:]]+too[[:space:]]+(many|much)|too[[:space:]]+many[[:space:]]+for[[:space:]]+exhaustive|random[[:space:]]+sample|skip[[:space:]]+rest|skip[[:space:]]+remaining|spot[[:space:]]*[-]?[[:space:]]*check(ed|ing)?|spot[[:space:]]*sample|representative[[:space:]]+(sample|subset)|i[[:space:]]+sampled|only[[:space:]]+sampled|sampled[[:space:]]+only|sample[[:space:]]+sized?|sub-agent[[:space:]]+self-judg|self-judgment[[:space:]]+per[[:space:]]+Dim|AI[[:space:]]+judgment[[:space:]]+per[[:space:]]+Dim|sample-based[[:space:]]+AI[[:space:]]+judgment|sampled[[:space:]]+(Button|button|first|few|several)' | sort -u)

if [ -n "$ESCAPE_HITS" ]; then
  printf '🚨 AUDIT NO-SAMPLE ESCAPE CLAUSE BLOCKER(audit canonical 2026-05-17 user-mandated):\n' >&2
  printf '   Dispatch prompt 含 sample escape clause:\n' >&2
  echo "$ESCAPE_HITS" | while IFS= read -r hit; do
    printf '   • "%s"\n' "$hit" >&2
  done
  printf '\n  Per AGENTS.md `# 稽核 canonical` + canonical design-system-audit/SKILL.md Phase 1 NO-SAMPLE invariant:\n' >&2
  printf '  禁含「sample / top N / heavy agent needed / full sweep deferred」escape clause。\n' >&2
  printf '  每 dim 必 DS-wide ALL components 全掃,context 不夠拆 stage 分批,**不 sample**。\n' >&2
  printf '\n  修方向:從 prompt 移除 escape clause,改寫「拆 N-stage(每 stage 10-15 元件)所有 stages 必跑完」。\n' >&2
  printf '  Escape(極罕見): prompt 加 // @audit-sample-allow: <rationale>\n' >&2
  exit 2
fi

allow_exit
