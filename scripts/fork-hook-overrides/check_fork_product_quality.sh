#!/bin/bash
# check_fork_product_quality.sh — REPLACE for check_substantive_edit_approval_preflight.sh (fork-mode)
#
# WHY REPLACE: 原 approval-gate 在 fork hard-block(exit 2)所有 apps/** 產品 edit → 鎖死 fork
# 使用者(連寫產品 code 都不行)。fork 使用者「寫產品」是正常開發,不該被 DS-author 的「設計
# 改動需 approval」儀式擋住。本 hook 改成 quality-POSITIVE soft inject:exit 0、永不 brick,只在
# 編輯產品 code 時提醒「先消費 DS 元件 + 讀 DS spec」。真正的品質 enforcement 由其他 fork-mode
# 治理 hook(primitive-misuse / layout-space / opacity-token / ds-anchor)負責,不靠 approval 閘。
#
# 對齊 C-prime 共識:world-class 產出靠「SSOT/anchor/primitive 機械檢查 fire」保證,
# 不靠「把一般 edit 擋在 approval 關鍵字後面」。
#
# ── Stop:改到產品畫面檔 → 結束前要有綁這次改動的 product-ui-audit 收據(2026-12-19 BL-714 (a))──
# 起因:failure-class-registry.json 的判斷類(間距親疏級、頭像該不該走 ItemAvatar 鏈、hug / fill、選取色當一般底、Toast 用法、
# 字級層級、DataTable 密度與結構…)在產品端只有 product-ui-audit 判得出,而它是 user 叫才跑的服務(rule-placement.md
# 「是 user 要的產出,不是防線」)—— 產品端這幾類實際沒有會動的防線(workspace ENG-32)。這裡補機械觸發(rule-placement.md T5
# 「觸發必須是機械條件 … Stop 擋」):
#   改到的產品畫面檔 = 相對 origin/main(沒有就 main;都沒有就 HEAD)的分叉點,加上還沒 commit / 沒追蹤的,
#     apps/** 與已登記共用層底下的 *.tsx / *.css,不含 *.stories.tsx / *.test.tsx / *.spec.tsx、node_modules、刪掉的檔。
#   指紋 = 每個檔「路徑<TAB>內容的 git blob 雜湊」排序後整份的 git blob 雜湊(內容改一個字就變;不看 commit,先 commit 後 commit 一樣)。
#   收據 = governance/product-ui-audit/receipt.json:{"fingerprint":"<指紋>","report":"<稽核報告的相對路徑>"};
#     報告要存在,而且逐一寫出每個改到的檔的路徑(稽核範圍真的蓋到這些檔)。
#   沒有收據 / 指紋對不上 / 報告缺檔名 → governanceDecision block(結束前先跑 /product-ui-audit 再寫收據);
#   同一個指紋只擋一次(product launcher 沒有把 stop_hook_active 轉給 hook,不記的話會一路擋到平台上限):
#     記在 git 目錄的 governance-runtime/product-ui-audit-asked/<指紋>,之後同一份改動再停就放行 —— 改動再變(指紋變)就再擋一次。
# 已知看不到:沒有 git / 不在工作樹裡(放行);只改 .ts(邏輯檔,不在畫面檔範圍);base 退回 HEAD 時已 commit 的改動;
#   收據是 AI 自己寫的(與 DS 端 defense-health --record-run 同一種記一筆的做法,rule-placement.md T1;稽核內容由報告本身負責)。
# @implements packages/design-system/ds-canonical/skills/product-ui-audit/SKILL.md#Checkpoint 1 — Triage evidence receipt 「**產品端結束前收據**(2026-12-19 BL-714 (a)):產品 repo 改到畫面檔時,出貨的 `check_fork_product_quality.sh` 在結束前擋一次、要綁這次改動的收據(本技能在產品端的機械觸發);範圍、逐類判的判斷類與收據格式 → `references/audit-checks.md`「判斷類逐類判」。」 sha:dcb76eb180ed

set -uo pipefail
INPUT=$(cat 2>/dev/null || echo "{}")
EVENT=$(echo "$INPUT" | jq -r '.hook_event_name // .event // ""' 2>/dev/null)

if [ "$EVENT" = "Stop" ]; then
  ROOT="${GOVERNANCE_PROJECT_DIR:-$PWD}"
  cd "$ROOT" 2>/dev/null || exit 0
  git rev-parse --is-inside-work-tree >/dev/null 2>&1 || exit 0
  BASE=$(git merge-base HEAD origin/main 2>/dev/null || git merge-base HEAD main 2>/dev/null || git rev-parse --verify -q HEAD 2>/dev/null)
  SCREEN_RE='^(apps|packages)/.+\.(tsx|css)$'
  SKIP_RE='\.(stories|test|spec)\.tsx$|(^|/)node_modules/'
  # Git 的顯示格式會替中文、引號等路徑加跳脫字元。以 NUL 分隔取真實路徑，過濾、讀檔之後才組成收據列。
  LINES=$(
    {
      if [ -n "$BASE" ]; then
        git diff --name-only -z --diff-filter=d "$BASE" -- apps packages 2>/dev/null
      else
        git ls-files -z -- apps packages 2>/dev/null
      fi
      git ls-files -z --others --exclude-standard -- apps packages 2>/dev/null
    } | while IFS= read -r -d '' f; do
      [[ "$f" =~ $SCREEN_RE && ! "$f" =~ $SKIP_RE ]] && [ -f "$f" ] && [ ! -L "$f" ] || continue
      if [[ "$f" == packages/* ]]; then
        # 依共用層既有判定，未登記的套件不算產品畫面。
        if ! declare -F governance_in_shared_workspace >/dev/null; then
          source "$(dirname "${BASH_SOURCE[0]}")/lib/_provider_paths.sh"
        fi
        governance_in_shared_workspace "$f" || continue
      fi
      # 每列是路徑<TAB>雜湊。只有撞到分隔符的檔名才改成單行 JSON 字串。
      name="$f"
      case "$f" in *$'\t'*|*$'\r'*|*$'\n'*) name=$(jq -nc --arg f "$f" '$f') ;; esac
      printf '%s\t%s\n' "$name" "$(git hash-object -- "$f" 2>/dev/null)"
    done | LC_ALL=C sort -u
  )
  [ -n "$LINES" ] || exit 0
  FILES=$(printf '%s\n' "$LINES" | cut -f1)
  FINGERPRINT=$(printf '%s\n' "$LINES" | git hash-object --stdin 2>/dev/null)
  [ -n "$FINGERPRINT" ] || exit 0
  RECEIPT="governance/product-ui-audit/receipt.json"
  PROBLEM=""
  if [ ! -f "$RECEIPT" ]; then
    PROBLEM="還沒有收據 $RECEIPT"
  elif [ "$(jq -r '.fingerprint // ""' "$RECEIPT" 2>/dev/null)" != "$FINGERPRINT" ]; then
    PROBLEM="收據 $RECEIPT 的 fingerprint 不是這份改動的(收據之後又改過畫面檔,或收據是別次的)"
  else
    REPORT=$(jq -r '.report // ""' "$RECEIPT" 2>/dev/null)
    if [ -z "$REPORT" ] || [ ! -f "$REPORT" ]; then
      PROBLEM="收據寫的報告 ${REPORT:-(沒寫 report)} 不存在"
    else
      # 每個檔都要能單獨辨認。相同前綴的備份或別的目錄不能代替改動檔。
      MISSING=$(python3 -c '
import pathlib, re, sys
text = pathlib.Path(sys.argv[1]).read_text(encoding="utf-8")
for path in sys.stdin.read().split("\n"):
    if path and not re.search(r"(?<![a-zA-Z0-9_./-])" + re.escape(path) + r"(?![a-zA-Z0-9_./-])", text):
        print(path)
' "$REPORT" <<<"$FILES") || PROBLEM="無法讀取報告 $REPORT"
      [ -n "$MISSING" ] && PROBLEM="報告 $REPORT 沒有寫到這些改到的檔:$(printf '%s' "$MISSING" | tr '\n' ' ')"
    fi
  fi
  [ -n "$PROBLEM" ] || exit 0
  ASKED_DIR="$(git rev-parse --git-path governance-runtime 2>/dev/null)/product-ui-audit-asked"
  [ -e "$ASKED_DIR/$FINGERPRINT" ] && exit 0
  mkdir -p "$ASKED_DIR" 2>/dev/null && : >"$ASKED_DIR/$FINGERPRINT" 2>/dev/null
  REASON="這一輪改到產品畫面檔,結束前要有綁這次改動的 product-ui-audit 收據($PROBLEM)。
改到的畫面檔:
$(printf '%s' "$FILES" | sed 's/^/  - /')
請照 /product-ui-audit 對上面這些檔跑一次(間距親疏級、頭像該不該走 ItemAvatar / PersonValue、hug / fill、選取色當一般底、
Toast 用法、字級層級、DataTable 密度與結構這幾類判斷只有它判得出),把報告存成檔(逐一寫出上面每個檔的路徑),再寫收據:
  $RECEIPT = {\"fingerprint\": \"$FINGERPRINT\", \"report\": \"<報告的相對路徑>\"}
之後又改了畫面檔,指紋會變,要再跑一次。同一份改動只提醒這一次。"
  jq -nc --arg reason "$REASON" '{governanceDecision: "block", reason: $reason}'
  exit 0
fi

TOOL=$(echo "$INPUT" | jq -r '.tool_name // ""' 2>/dev/null)
case "${TOOL:-}" in Edit|Write|MultiEdit) ;; *) exit 0 ;; esac

FILE=$(echo "$INPUT" | jq -r '.tool_input.file_path // ""' 2>/dev/null)
# 只在 fork 產品 code 提示;DS 內部 / node_modules / 非 product 不管
echo "$FILE" | grep -qE '(^|/)apps/.+\.(tsx|ts|css)$' || exit 0
echo "$FILE" | grep -qE 'node_modules/|packages/design-system/' && exit 0

MESSAGE=$(cat << 'EOF'
💡 DS 產品開發提示(soft,不阻擋):你正在編輯產品 code(apps/**)。
   為確保世界級且一致的產出,改動前請:
   - 優先消費既有 DS 元件(import from "@qijenchen/design-system"),勿手刻 raw HTML / 重造已有元件
   - 組裝某元件前,先讀它的 spec/story:node_modules/@qijenchen/design-system/src/**/<name>.spec.md
   - 用 design token(間距/色值/字級/圓角/陰影),勿硬寫
   (其餘 fork 治理 hook 會機械把關 primitive 誤用 / 硬寫間距 / opacity token 等)
EOF
)
jq -nc --arg message "$MESSAGE" '{
  governanceContext: {
    hookEventName: "PreToolUse",
    message: $message
  }
}'
exit 0
