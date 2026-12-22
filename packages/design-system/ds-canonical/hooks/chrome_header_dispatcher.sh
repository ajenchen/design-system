#!/bin/bash
# chrome_header_dispatcher.sh — orchestrate 4 ChromeHeader-canonical lib helpers
#
# 2026-05-26 fold per Track C hook retire(39 → 36):4 個 PreToolUse hook 都
# enforce header-canonical.spec.md sub-invariants(consumption / app-shell / tabs-border / token-equal)。
# fold pattern 對齊 post_edit_dispatcher.sh 已建立的 lib/_*.sh helper convention(_ prefix 不計 hook 數)。
#
# SSOT canonical deterministic 4 helpers 均為 blocking enforcement。helper 缺失、被 symlink
# 取代或回傳未定義的非零 exit code 都是 enforcement integrity failure，必須 fail closed。
#
# 4 lib helpers:
#   _chrome_header_handcraft.sh        — Layer 3 consumption enforcement(自刻 chrome header className)
#   _app_shell_primary_header_consistency.sh — primary-header layout 必傳 globalHeader prop
#   _header_with_tabs_border.sh        — Header 帶 Tabs 一律走 tabsSlot(寫進 children = 雙線,擋)
#   _tab_lg_chrome_header_equal.sh     — `--tab-height-lg` 必等 `--chrome-header-height` token
#
# Each helper:reads stdin INPUT,jq-parses tool_input.file_path,scope-filters。
# 本 dispatcher 把同一 stdin pipe 給 4 helpers 依序跑，不 aggregate stdout。
#
# 規則出處(@implements;scripts/lib/implements-trace.mjs 判逐字):
# @implements packages/design-system/src/patterns/header-canonical/header-canonical.spec.md#禁止事項 「❌ Hardcode `h-16` / `h-14` / `h-12` 自寫 chrome header 高度 — 必 `--chrome-header-height`」 sha:09b4f8cd2db1
# @implements packages/design-system/src/components/AppShell/app-shell.spec.md#primary-header = primary-sidebar 「`primary-header` mode = `primary-sidebar` mode 的所有東西 + **額外一條 global header 在頂**」 sha:0190c28128f6
# @implements packages/design-system/src/patterns/header-canonical/header-canonical.spec.md#tabsSlot 連動 「Tabs 進 header 只有一條路:`tabsSlot`」 sha:1af89c22cca2
# @implements-reviewed 2026-12-17: 只把頁首注入給 menu 模式捲動容器的 CSS 變數名 `--tabs-inset` 改成 `--tab-inset`(token 分類表登記、開頭照主人 Tabs 的 --tab-;BL-632 合回後 token-creation-invariant C1 / C2 紅),注入對象、值與幾何都不變,本檔判定不用改
# @implements-reviewed 2026-12-17: Rule W2「溢出模式的幾何 = 獨立使用的幾何」加了 v6「捲動區撐到邊、兩端內距放進捲動內容」(BL-632,menu 模式捲動區撐到 header 邊與 ⌄、內距放進捲動內容);本檔引用的「Tabs 進 header 只有一條路」那一句一字未改,判定不用改
# @implements-reviewed 2026-12-12: 「tabsSlot 連動」Rule W2 的範例(DialogBody 裡的 TabsContent)補 `className="mt-0"` 與一行註解(分頁列抬進標頭後 TabsContent 預設上外距會跟 DialogBody 上內距疊兩層;BL-382 稽核 M-16),範例改成照規則寫;本檔引用的那一句一字未改,判定不用改
# @implements-reviewed 2026-12-11: 段首「Tabs 進 header 只有一條路」的列舉加了「與右側面板 `AppShellAside` 的 `tabsSlot`」(BL-427);AppShellAside 的標頭是元件內部的 ChromeHeader(tabsSlot 原樣轉交),`title` 型別是 string,consumer 沒有別的路把 Tabs 放進它的標頭,W1 判定不用改
# @implements packages/design-system/src/patterns/header-canonical/header-canonical.spec.md#Layer 1 「`--tab-height-lg`(同檔「衍生值」段 `var(--chrome-header-height)`,2026-11-15 起)」 sha:04198b326582
# @implements-reviewed 2026-12-22: 只改出處標示(BL-269、BL-057):補上 user 逐字原話,新字「分隔線寬度填滿整個 dialog;user 要求,原話(逐字)」「然後那條分隔線寬度應該要填滿整個dialog吧?」「,轉錄在 2ae42d136 的 commit 訊息)」;判定不用改

source "$(dirname "$0")/_log-fire.sh" 2>/dev/null && log_hook_fire

set -uo pipefail

INPUT=$(cat 2>/dev/null) || {
  printf '🚨 GOVERNANCE_INTEGRITY: CHROME HEADER ENFORCEMENT FAILURE: 無法讀取 hook input\n' >&2
  exit 70
}
if ! printf '%s' "$INPUT" | jq -e '
  type == "object"
  and (.tool_name | type == "string")
  and (.tool_input | type == "object")
  and (.tool_input.file_path | type == "string")
' >/dev/null 2>&1; then
  printf '🚨 GOVERNANCE_INTEGRITY: CHROME HEADER ENFORCEMENT FAILURE: hook input 不是有效的 provider-neutral event\n' >&2
  exit 70
fi

# 預篩(BL-506)= 4 支 helper 各自 scope-filter 的聯集:.tsx(primary-header / tabsSlot / handcraft 三支)、
# .css 與 token-registry.json(tab-lg = chrome-header 那一支,另含舊入口 src/globals.css)。其餘路徑 4 支本來都安靜退出,
# 在這裡先退;CI 重播(governance-check)照同一行預篩,不為它們起子行程(2.36MB 的待辦正本那一格曾在機器忙時逾時)。
FILE_PATH=$(printf '%s' "$INPUT" | jq -r '.tool_input.file_path')
# @replay-path-suffixes: .tsx .css token-registry.json
case "$FILE_PATH" in *.tsx|*.css|*token-registry.json) ;; *) exit 0 ;; esac

LIB_DIR="$(dirname "$0")/lib"

WORST=0
CAPTURE_DIR=$(mktemp -d "${TMPDIR:-/tmp}/chrome-header-dispatch.XXXXXX") || {
  printf '🚨 GOVERNANCE_INTEGRITY: CHROME HEADER ENFORCEMENT FAILURE: 無法建立 output contract capture\n' >&2
  exit 70
}
trap 'rm -rf "$CAPTURE_DIR"' EXIT
HELPER_INDEX=0

# Blocking helpers(SSOT canonical deterministic:primary-header / tabsSlot border /
# token pixel equal / chrome-header handcraft)。
for helper in \
  "$LIB_DIR/_app_shell_primary_header_consistency.sh" \
  "$LIB_DIR/_header_with_tabs_border.sh" \
  "$LIB_DIR/_tab_lg_chrome_header_equal.sh" \
  "$LIB_DIR/_chrome_header_handcraft.sh"; do
  if [ ! -f "$helper" ] || [ -L "$helper" ]; then
    printf '🚨 GOVERNANCE_INTEGRITY: CHROME HEADER ENFORCEMENT FAILURE: required helper 缺失或不是一般檔案: %s\n' \
      "$(basename "$helper")" >&2
    WORST=70
    continue
  fi
  HELPER_INDEX=$((HELPER_INDEX + 1))
  CHILD_STDOUT="$CAPTURE_DIR/$HELPER_INDEX.stdout"
  CHILD_STDERR="$CAPTURE_DIR/$HELPER_INDEX.stderr"
  printf '%s' "$INPUT" | bash "$helper" >"$CHILD_STDOUT" 2>"$CHILD_STDERR"
  rc=$?
  case "$rc" in
    0)
      if [ -s "$CHILD_STDOUT" ] || [ -s "$CHILD_STDERR" ]; then
        printf '🚨 GOVERNANCE_INTEGRITY: CHROME HEADER ENFORCEMENT FAILURE: helper %s rc0 必須完全 silent\n' \
          "$(basename "$helper")" >&2
        WORST=70
      fi
      ;;
    2)
      if [ -s "$CHILD_STDERR" ] && [ ! -s "$CHILD_STDOUT" ]; then
        cat "$CHILD_STDERR" >&2
        if grep -qF 'GOVERNANCE_INTEGRITY' "$CHILD_STDERR"; then
          WORST=70
        else
          [ "$WORST" -eq 0 ] && WORST=2
        fi
      else
        printf '🚨 GOVERNANCE_INTEGRITY: CHROME HEADER ENFORCEMENT FAILURE: helper %s rc2 必須是 stderr-only nonempty blocker\n' \
          "$(basename "$helper")" >&2
        WORST=70
      fi
      ;;
    70)
      if [ -s "$CHILD_STDERR" ] && [ ! -s "$CHILD_STDOUT" ]; then
        cat "$CHILD_STDERR" >&2
      else
        printf '🚨 GOVERNANCE_INTEGRITY: CHROME HEADER ENFORCEMENT FAILURE: helper %s rc70 必須是 stderr-only nonempty integrity failure\n' \
          "$(basename "$helper")" >&2
      fi
      WORST=70
      ;;
    *)
      printf '🚨 GOVERNANCE_INTEGRITY: CHROME HEADER ENFORCEMENT FAILURE: helper %s 回傳未定義 exit code %s\n' \
        "$(basename "$helper")" "$rc" >&2
      WORST=70
      ;;
  esac
done

exit $WORST
