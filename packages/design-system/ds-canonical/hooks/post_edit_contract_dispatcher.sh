#!/bin/bash
# post_edit_contract_dispatcher.sh — 寫入之後(PostToolUse Write|Edit|MultiEdit)跑 4 條「元件契約」規則,違反就擋(exit 2)
#
# 2026-11-21 knowledge-prune WP-14(D4-02 + H-M5):原本 4 支各自註冊、都只提醒不擋的 hook 合成這一支,並升為會擋。
#   lib/_peoplepicker_ssot_drift.sh  ← 原 check_peoplepicker_ssot_drift.sh(people-picker.spec.md「Trigger display SSOT canonical table」)
#   lib/_pixel_quantified_audit.sh   ← 原 check_pixel_quantified_audit.sh(meta-patterns M32 主句:visual-audit 腳本必量像素)
#   lib/_field_controls_contracts.sh ← 原 check_field_controls_contracts.sh(field-controls.spec.md「共享 contract」(a)–(d))
#   lib/_select_all_canonical.sh     ← 原 check_select_all_canonical.sh(src/lib/multi-select-ordering.ts `applySelectAll`)
# 為什麼升為擋:四條都是寫進規格 / SSOT primitive、判得出來的規則;只提醒 = 嘴上說重要、執行是軟的
#   (governance/memory/feedback_ssot_mechanical_p0_not_p1_warn_2026_05_27.md「Decision tree」)。
#   各條的執法等級、判法、豁免寫法與全樹掃描結果只寫在各 helper 檔頭第 2 行起,這裡不重抄。
# 為什麼不併進 post_edit_dispatcher.sh:那支的 helper 由 WP-15a 管(它自己的審計、它自己的新增行判法擁有者 lib/_added_lines.sh);
#   兩組規則的範圍與規格不同,分開註冊,一支 helper 出錯只讓自己那組 fail closed。
# fork 分類:DROP(四支原本都是 DROP;規則全是 DS 作者端的元件內部契約,scripts/data/fork-hook-classification.json)。
#
# 輸出契約(registrations.json outputMode = governance-context-or-block;fail-closed 寫法照 chrome_header_dispatcher.sh):
#   - 每支 helper:exit 0 不出聲 / exit 0 + stdout 恰好一個 PostToolUse governanceContext(既有違規清單)/
#     exit 2 + 只寫 stderr、內容非空(這次寫入造成的違規)/ exit 70 + GOVERNANCE_INTEGRITY(量具失效)。
#   - 四支都跑完才決定結果(擋的理由一次給齊)。任一支 exit 2 → 本支 exit 2,stderr = 所有擋的理由,後面附其他 helper 的既有清單。
#   - 沒有擋、有既有清單 → stdout 一個合併的 governanceContext,exit 0。
#   - helper 缺失 / 被換成 symlink / 不是一般檔、exit 0 卻寫 stderr 或 stdout 不是單一 PostToolUse context、
#     exit 2 卻寫 stdout 或沒寫原因或帶 integrity 標記、回傳 0 / 2 / 70 以外的 exit code
#     → 一律當量具壞了:stderr 印 GOVERNANCE_INTEGRITY,exit 70(fail closed,不讀成通過)。
#
# 規則出處(@implements;scripts/lib/implements-trace.mjs 判逐字):
# @implements packages/design-system/src/components/PeoplePicker/people-picker.spec.md#Trigger display SSOT canonical table 「**改 PeoplePicker 視覺前必查本表,動 trigger render / placeholder / overflowShape / tagWrapperClassName 前先 cite 對應 row。**」 sha:e581c80cee43
# @implements-reviewed 2026-12-20: 0.1.0-beta.168 tb2 包(user 2026-12-20 原話「改成跟桌機一樣」)把 F 段的例外改成沒有例外:「觸控上兩個 surface 都跟桌機一樣照 §B/§C/§D」;本 hook 擋的是改 PeoplePicker 視覺前先 cite 表格那一句,一字未改,判定不用改
# @implements-reviewed 2026-12-17: 0.1.0-beta.168 BL-598(dl2 包)在 D 段表格後加一句:「`MultiPersonDisplay`(頭像疊)放在 PeoplePicker 以外、直接放進一段文字的行框裡時(例:水平 DescriptionList 的值),整個頭像疊靠行頂、佔滿第一行、不撐高那一行(`person-display.tsx` 根元素 `align-top`;規則與修前實量見 `../DescriptionList/description-list.spec.md`」「標籤與值的對齊」「做法第 2 點)。」;本檔宣告的「改 PeoplePicker 視覺前必查本表」那句未改,判定不用改
# @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M32 「Audit 必驗 `rect.top / .left / .height` numeric pixel」 sha:22d15cc2b50a
# @implements-reviewed 2026-12-08: M32 機械化問法這版由四題改五題,加「它划算嗎」(新閘出生時先寫花費與預期抓到真問題的頻率;上線後的帳由 BL-338 落地);本檔宣告實作的那一句沒變,判定不用改
# @implements packages/design-system/ds-canonical/references/meta-patterns-enforcement.md#M32 「Hook `post_edit_contract_dispatcher.sh`(lib `_pixel_quantified_audit.sh`)在編輯 `scripts/visual-audit*.mjs` 時擋」 sha:f11541680588
# @implements-reviewed 2026-12-14: BL-494 甲只把 meta-patterns.md 裡寫明由哪支 hook / 閘擋的句子逐字搬到 meta-patterns-enforcement.md,原處換成「機械面 → meta-patterns-enforcement.md」指向,條文的要求一字未改;本檔是被點名的那支,另宣告新住處同一列,判定不用改
# @implements packages/design-system/src/components/Field/field-controls.spec.md#共享 contract 「**(b) Placeholder vocabulary**(3 props 對 3 UI state,**不可混用**)」 sha:c7507eb4623c
# @implements packages/design-system/src/components/Field/field-controls.spec.md#共享 contract 「rich display(avatar+name/icon+label)元件**必**提供 consumer renderer slot,**view/readonly/disabled/edit** 4 mode 共享同一 renderer(禁 edit-only)」 sha:c7507eb4623c
# @implements-reviewed 2026-12-10: 「共享 contract」段 (d) 的機械鎖說明由舊寫法 py-2 更正成「多行 view 上下內距 = Textarea edit 上下內距」(BL-381 M-22);本檔宣告實作的那一句沒變,判定不用改
# @implements-reviewed 2026-12-22: 只改出處標示,新字「2026-05-15 原記 user 拍板〔UD-J37〕,查無原話」(BL-269);Trigger display 的規則一字未改

source "$(dirname "$0")/_log-fire.sh" 2>/dev/null && log_hook_fire

set -uo pipefail

INPUT=$(cat 2>/dev/null) || {
  printf '🚨 GOVERNANCE_INTEGRITY: POST-EDIT CONTRACT DISPATCH FAILURE: 無法讀取 hook input\n' >&2
  exit 70
}
# 只註冊在 PostToolUse Write|Edit|MultiEdit;收到別的事件或格式不對 = 傳輸或註冊壞了,不能讀成「沒有違反」。
if ! printf '%s' "$INPUT" | jq -e '
  type == "object"
  and .hook_event_name == "PostToolUse"
  and (.tool_name == "Write" or .tool_name == "Edit" or .tool_name == "MultiEdit")
  and (.tool_input | type == "object")
  and (.tool_input.file_path | type == "string" and length > 0)
' >/dev/null 2>&1; then
  printf '🚨 GOVERNANCE_INTEGRITY: POST-EDIT CONTRACT DISPATCH FAILURE: hook input 不是有效的 PostToolUse Write/Edit/MultiEdit 事件\n' >&2
  exit 70
fi

# 預篩(0.1.0-beta.167)= 4 支 helper 各自 scope-filter 的聯集:_peoplepicker_ssot_drift / _field_controls_contracts(.tsx)、
# _pixel_quantified_audit(scripts/visual-audit*.mjs|.js)、_select_all_canonical(DS src 的 .ts/.tsx/.js/.jsx/.mjs)。
# 其餘路徑 4 支本來都安靜退出,在這裡先退;CI 重播(governance-check)照同一行預篩,不為它們起子行程(同 chrome_header_dispatcher,BL-506)。
FILE_PATH=$(printf '%s' "$INPUT" | jq -r '.tool_input.file_path')
# @replay-path-suffixes: .ts .tsx .js .jsx .mjs
case "$FILE_PATH" in *.ts|*.tsx|*.js|*.jsx|*.mjs) ;; *) exit 0 ;; esac

LIB_DIR="$(dirname "$0")/lib"
CAPTURE_DIR=$(mktemp -d "${TMPDIR:-/tmp}/post-edit-contract-dispatch.XXXXXX") || CAPTURE_DIR=""
if [ -z "$CAPTURE_DIR" ] || [ ! -d "$CAPTURE_DIR" ]; then
  printf '🚨 GOVERNANCE_INTEGRITY: POST-EDIT CONTRACT DISPATCH FAILURE: 無法建立 helper output capture\n' >&2
  exit 70
fi
trap 'rm -rf -- "$CAPTURE_DIR"' EXIT HUP INT TERM

SEPARATOR=$'\n\n────────\n\n'
BLOCKS=""
CONTEXTS=""
INTEGRITY=0
HELPER_INDEX=0

integrity_failure() {
  printf '🚨 GOVERNANCE_INTEGRITY: POST-EDIT CONTRACT DISPATCH FAILURE: %s\n' "$1" >&2
  INTEGRITY=1
}

for helper in \
  "$LIB_DIR/_peoplepicker_ssot_drift.sh" \
  "$LIB_DIR/_pixel_quantified_audit.sh" \
  "$LIB_DIR/_field_controls_contracts.sh" \
  "$LIB_DIR/_select_all_canonical.sh"; do
  helper_name="$(basename "$helper")"
  if [ ! -f "$helper" ] || [ -L "$helper" ]; then
    integrity_failure "required helper 缺失、symlink 或不是一般檔案: $helper_name"
    continue
  fi
  HELPER_INDEX=$((HELPER_INDEX + 1))
  child_stdout="$CAPTURE_DIR/$HELPER_INDEX.stdout"
  child_stderr="$CAPTURE_DIR/$HELPER_INDEX.stderr"
  printf '%s' "$INPUT" | bash "$helper" >"$child_stdout" 2>"$child_stderr"
  rc=$?
  case "$rc" in
    0)
      if [ -s "$child_stderr" ]; then
        integrity_failure "helper $helper_name exit 0 卻寫 stderr(只提醒的舊寫法不算數)"
        continue
      fi
      [ -s "$child_stdout" ] || continue
      if ! jq -e -s '
        length == 1
        and (.[0] |
          type == "object"
          and keys == ["governanceContext"]
          and (.governanceContext |
            type == "object"
            and (keys | sort) == ["hookEventName", "message"]
            and .hookEventName == "PostToolUse"
            and (.message | type == "string" and length > 0)))
      ' "$child_stdout" >/dev/null 2>&1; then
        integrity_failure "helper $helper_name exit 0 的 stdout 不是單一 PostToolUse governanceContext"
        continue
      fi
      message=$(jq -er '.governanceContext.message' "$child_stdout") || {
        integrity_failure "helper $helper_name context 無法解碼"
        continue
      }
      CONTEXTS="${CONTEXTS:+$CONTEXTS$SEPARATOR}$message"
      ;;
    2)
      if [ -s "$child_stdout" ] || ! grep -q '[^[:space:]]' "$child_stderr" 2>/dev/null \
        || grep -qF 'GOVERNANCE_INTEGRITY' "$child_stderr" 2>/dev/null; then
        [ -s "$child_stderr" ] && cat "$child_stderr" >&2
        integrity_failure "helper $helper_name exit 2 必須是 stderr-only、非空、不帶 integrity 標記的擋"
        continue
      fi
      BLOCKS="${BLOCKS:+$BLOCKS$SEPARATOR}$(cat "$child_stderr")"
      ;;
    70)
      if [ -s "$child_stderr" ] && [ ! -s "$child_stdout" ]; then
        cat "$child_stderr" >&2
      fi
      integrity_failure "helper $helper_name 回報量具失效(exit 70)"
      ;;
    *)
      integrity_failure "helper $helper_name 回傳非預期 exit code $rc"
      ;;
  esac
done

if [ "$INTEGRITY" -ne 0 ]; then
  # 量具壞了優先於擋:不讀成單純擋,也不讀成通過;同一輪已收到的擋照樣列出,免得修完量具才發現。
  [ -n "$BLOCKS" ] && printf '%s\n' "$BLOCKS" >&2
  exit 70
fi

if [ -n "$BLOCKS" ]; then
  if [ -n "$CONTEXTS" ]; then
    printf '%s%s%s\n' "$BLOCKS" "$SEPARATOR" "$CONTEXTS" >&2
  else
    printf '%s\n' "$BLOCKS" >&2
  fi
  exit 2
fi

if [ -n "$CONTEXTS" ]; then
  jq -n --arg ctx "$CONTEXTS" '{governanceContext:{hookEventName:"PostToolUse",message:$ctx}}' 2>/dev/null || {
    printf '🚨 GOVERNANCE_INTEGRITY: POST-EDIT CONTRACT DISPATCH FAILURE: 合併的 context 無法編碼\n' >&2
    exit 70
  }
fi
exit 0
