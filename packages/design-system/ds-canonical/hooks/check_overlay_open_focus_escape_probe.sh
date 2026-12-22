#!/bin/bash
# check_overlay_open_focus_escape_probe.sh — P0 BLOCKER
#
# Codex M31 P0 finding 2026-05-27:Overlay canonical rules require open visual
# states, but active hooks check overlay handcraft/static code only;沒 runtime
# probe Tooltip/Popover/Dialog/Sheet/DropdownMenu/HoverCard 真 open / focus / Esc.
#
# Triggers on any *.stories.tsx edit(DS 與 apps). For each story using a non-modal overlay
# primitive(Tooltip / Popover / DropdownMenu / HoverCard;Dialog / Sheet 見下方 2026-12-11 段), verify story contains:
#   - `defaultOpen` prop OR
#   - controlled `open={...}` / bare `open` boolean attr(2026-07-16 dim 74 加廣)OR
#   - `play()` interaction function clicking trigger OR
#   - `// @overlay-open-skip: <rationale>` per-story escape(BL-317:寫在檔頭 = 整檔;寫在某一則裡或它正上方 = 只管那一則,
#     之後新加的浮層照樣被看到。改前任何一處寫了,整檔都放行)
# Otherwise story is「trigger-only」= visual snapshot 看不到 overlay content (per
# Empty-content rendered in sweep,user 2026-05-27 抓「overlay 沒彈出」7-bug 錨點).
#
# Scope: consumer storybook + DS canonical anatomy/principles stories.
#
# 規則出處(@implements;scripts/lib/implements-trace.mjs 判逐字):
# @implements packages/design-system/ds-canonical/rules/meta-patterns.md#M15 「任何 stakeholder-facing flow 必含 OpenSnapshot 類 stories(`defaultOpen` / `useState(true)` / `play()`)。禁留「需真人點擊才能看到的 state」未截圖」
# @implements packages/design-system/ds-canonical/skills/design-system-audit/SKILL.md#Group P 「Consumer story 用 Tooltip / Popover / DropdownMenu / HoverCard Trigger 必含 `defaultOpen` OR `open={true}` OR `play()` interaction click」
# @implements packages/design-system/ds-canonical/skills/design-system-audit/SKILL.md#Group P 「Dialog / Sheet(模態浮層)不在此列:讀者看的 story 按了才開」

source "$(dirname "$0")/_log-fire.sh" 2>/dev/null && log_hook_fire
source "$(dirname "$0")/lib/_hook_integrity.sh" 2>/dev/null || {
  printf 'GOVERNANCE_INTEGRITY: hook integrity helper unavailable\n' >&2
  exit 70
}

set -uo pipefail

governance_hook_load_input
governance_hook_require_commands grep sed sort
TOOL=$(printf '%s' "$INPUT" | jq -r '.tool_name // ""' 2>/dev/null) \
  || governance_hook_integrity_fail 'overlay-open tool extraction failed'

case "${TOOL:-}" in
  Edit|Write|MultiEdit) ;;
  *) exit 0 ;;
esac

FILE=$(printf '%s' "$INPUT" | jq -r '.tool_input.file_path // ""' 2>/dev/null) \
  || governance_hook_integrity_fail 'overlay-open path extraction failed'
# 重播預篩宣告(scripts/lib/replay-path-scope.mjs;DS 端 CI 重播 scripts/gates/static/hook-ci-replay-invariant.mjs 只對宣告的副檔名啟動子行程;
# 下一行與下面原本的判斷同一個範圍,不改行為)
# @replay-path-suffixes: .stories.tsx
case "$FILE" in *.stories.tsx) ;; *) exit 0 ;; esac
if ! governance_hook_grep_q 'overlay-open scope matcher failed' "$FILE" -qE '\.stories\.tsx$'; then exit 0; fi

CONTENT=$(printf '%s' "$INPUT" | jq -r ".tool_input.new_string // .tool_input.content // $GOVERNANCE_JQ_EDITS_TEXT" 2>/dev/null) \
  || governance_hook_integrity_fail 'overlay-open content extraction failed'
# 寫入後才跑,Edit / MultiEdit 只收到改到的片段:開啟機制常在別行 → 判磁碟上寫完的整檔。
EVENT=$(printf '%s' "$INPUT" | jq -r '.hook_event_name // ""' 2>/dev/null) \
  || governance_hook_integrity_fail 'overlay-open event extraction failed'
if [ "$EVENT" = PostToolUse ] && [ "$TOOL" != Write ] && [ -f "$FILE" ]; then
  CONTENT=$(cat "$FILE" 2>/dev/null) || governance_hook_integrity_fail 'overlay-open story file could not be read'
fi
CONTENT=$(governance_real_markers "$CONTENT")
[ -z "$CONTENT" ] && exit 0

# HoverCard documented exception (per codex 2026-05-27)
if governance_hook_grep_q 'overlay-open trait escape matcher failed' "$CONTENT" -q '@story-trait-allow:.*missing-opensnapshot'; then exit 0; fi

# Detect overlay primitive usage
# 2026-12-11(BL-318 V1–V2):只看非模態浮層。Dialog / Sheet 是 position: fixed 的模態浮層,
#   ds-canonical/rules/story-rules.md「預設開啟的模態浮層 story」規定讀者看的 story 一律按了才開(不寫 defaultOpen /
#   open={true} / useState(true)),開著的快照只放 test-only「開啟狀態」那則 —— 照舊規則要它們在讀者 story 加開啟機制,
#   等於逼人違反後來定的規則(本 hook 2026-05-27,該規則 2026-09-09)。非模態浮層(Tooltip / Popover / DropdownMenu /
#   HoverCard)照舊要開啟機制或 skip 理由;同一檔兩種都有時,只列非模態的那幾個。
OVERLAY_PRIMITIVES='Tooltip|Popover|DropdownMenu|HoverCard'
governance_hook_grep_capture USED_UNSORTED 'overlay-open primitive matcher failed' \
  "$CONTENT" -oE "<(DS\.)?($OVERLAY_PRIMITIVES)Trigger\b"
[ -z "$USED_UNSORTED" ] && exit 0

# 逐則豁免:以頂層宣告(const / function / class)切段,緊貼在宣告上方的註解歸下一段;第一個宣告之前 = 檔頭。
#   檔頭有 @overlay-open-skip → 整檔放行;某一段有 → 只有那一段的觸發點不算。輸出沒被豁免的觸發點。
USED_UNSKIPPED=$(printf '%s\n' "$CONTENT" | awk -v tags="$OVERLAY_PRIMITIVES" '
  function close_block() { if (!skip) printf "%s", found; else if (header) all = 1; found = ""; skip = 0; header = 0 }
  function take(line,   rest) {
    if (index(line, "@overlay-open-skip:")) skip = 1
    rest = line
    while (match(rest, "<(DS[.])?(" tags ")Trigger")) {
      if (substr(rest, RSTART + RLENGTH, 1) !~ /[A-Za-z0-9_]/) found = found substr(rest, RSTART, RLENGTH) "\n"
      rest = substr(rest, RSTART + RLENGTH)
    }
  }
  function flush_pending(   i) { for (i = 1; i <= n; i++) take(pending[i]); n = 0 }
  BEGIN { header = 1; n = 0 }
  all { next }
  /^[ \t]*(\/\/|\/\*|\*)/ { pending[++n] = $0; next }
  /^(export[ \t]+)?(default[ \t]+)?(async[ \t]+)?(const|let|var|function|class)[ \t]/ { close_block(); if (all) next; flush_pending(); take($0); next }
  { flush_pending(); take($0) }
  END { if (!all) { flush_pending(); close_block() } }
') || governance_hook_integrity_fail 'overlay-open per-story skip scan failed'
USED=$(sort -u <<< "$USED_UNSKIPPED" 2>/dev/null) \
  || governance_hook_integrity_fail 'overlay-open primitive sorter failed'
USED=$(sed '/^$/d' <<< "$USED")

if [ -z "$USED" ]; then exit 0; fi

# Detect open-state mechanism
# 2026-07-16 dim 74 regex 加廣:原只認 open={true|isOpen|isVisible} 3 個字面名 —
# 漏 controlled `open={<任意變數/expression>}`(如 open={open} / open={!collapsed})與
# bare `open` boolean attr(JSX `<Popover open>` = true)→ 合法 controlled story 被誤殺。
#   - bare attr 兩形態:tag 內 `<Sheet open>` / `<Popover open onX>`(`<Tag[^<>]* open` 限同 tag,
#     `[^<>]*` 不可跨 `>` → JSX 內文 / 註解 prose 的「open / close」不誤中)+ 多行 prop 排版
#     「整行只有 open」(`^\s*open\s*$`)。存量驗證:Coachmark principles(行只有 open)pass、
#     dropdown-menu.anatomy prose「浮層 open / close」不誤 pass。
#   - defaultOpen 原本就有,保留
# 2026-07-18 修 bde8973c 過廣 bug:原 `open=\{[!a-zA-Z_]` 把 false/null/undefined 的首字 f/n/u
#   誤中 → `open={false}`(假 open,控制成關閉)被當成「有 open 機制」→ 漏擋 trigger-only story
#   (test P3 失敗 → ci.yml Hook test suite 紅 → 下游 gate 全跳過)。修:controlled open={<expr>}
#   單獨抽出偵測,排除三個「關閉字面值」open={false|null|undefined}(空白容忍);identifier/negation
#   /true 仍認(如 open={showMenu} / open={!collapsed} / open={true})。
HAS_OPEN=""
if governance_hook_grep_q 'overlay-open mechanism matcher failed' "$CONTENT" -qE \
  'defaultOpen|<[A-Za-z][^<>]*[[:space:]]open([[:space:]>]|$)|^[[:space:]]*open[[:space:]]*$|play:\s*async|play\(.*click'; then
  HAS_OPEN="found"
fi
# controlled open={<expr>}:認任意 identifier / negation / true,但排除關閉字面值 false|null|undefined
if [ -z "$HAS_OPEN" ]; then
  governance_hook_grep_capture CONTROLLED_CANDIDATES 'overlay-open controlled-state matcher failed' \
    "$CONTENT" -oE 'open=\{[^}]*\}'
  governance_hook_grep_capture CONTROLLED_OPEN 'overlay-open closed-state filter failed' \
    "$CONTROLLED_CANDIDATES" -vE '^open=\{[[:space:]]*(false|null|undefined)[[:space:]]*\}$'
  if [ -n "$CONTROLLED_OPEN" ]; then
    HAS_OPEN="found"
  fi
fi

if [ -z "$HAS_OPEN" ]; then
  cat >&2 << EOF
🚨 OVERLAY-OPEN-PROBE BLOCKER(P0,codex M31 finding 2026-05-27 + user 7-bug 錨點)

  Story $FILE uses overlay primitive trigger but no open-state mechanism:
$(echo "$USED" | sed 's/^/    /')

  Without defaultOpen / open={true} / play() click, visual snapshot 永遠 看不到
  overlay content。User 2026-05-27 verbatim「圖四,首先會彈出 overlay 的,感覺都沒
  正常彈出」.

  修法 2 選 1:
    (a) 加 \`defaultOpen\` prop OR controlled \`open={true}\` OR Storybook \`play\` interaction
        click trigger before screenshot
    (b) Escape per-story:\`// @overlay-open-skip: <rationale>\` 寫在那一則正上方或裡面(寫在檔頭 = 整檔;eg. behavior-only
        test) OR \`// @story-trait-allow: missing-opensnapshot\`(per codex
        canonical exception list)
EOF
  exit 2
fi

exit 0
