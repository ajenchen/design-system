#!/bin/bash
# Fetch external signals: Claude Code CHANGELOG + official Claude docs pages + Codex changelog + world-class DS snapshots.
# Fail-silent: network / site errors don't block; last-fetch.txt is written only after at least one success.
#
# Run manually:
#   bash governance/benchmarks/fetch.sh               抓一次;印出 CHANGELOG 在已讀游標之後的新版本(寫 changelog-since-cursor.md)
#   bash governance/benchmarks/fetch.sh --mark-read   /governance-health 讀完新版本之後,把已讀游標(追蹤檔)移到這次抓到的最新版本
# Freshness: no hook reminds; /governance-health Phase 1 flags last-fetch.txt older than 30 days(該技能月度到期由 release:status 防線健康提出)。
#
# 來源(BL-500,2026-12-14;依據 governance/planning/2026-12-13-bl488-repo-and-harness-slimming-research.md 第 3 節、第 5 節第 2 點):
#   - Claude Code 更新紀錄:舊網址 docs.claude.com/en/release-notes/claude-code.md 實測 301 → platform.claude.com → 307 → GitHub CHANGELOG 頁,
#     2026-06-26 那次抓到的是 GitHub 的 HTML、不是更新內容。改抓 raw.githubusercontent.com 的 CHANGELOG.md(markdown 本體);
#     內容至少要有一個「## <x.y.z>」版本標題才算抓到(HTML / 錯誤頁 = 失敗,不覆蓋上一份)。
#   - CHANGELOG 的版本標題沒有日期 → 用「上次讀到的版本號」當游標:governance/benchmarks/changelog-cursor.txt(追蹤檔,只有 --mark-read 會改)。
#   - 官方文件頁清單 = 研究報告第 3 節讀過的那幾頁(用同一批網址;只要第 5 節第 2 點列的 memory / best-practices / hooks / skills / costs /
#     sub-agents / models overview,另加 hooks 參考、context-window、prompting best practices 與 context 工程一文)。
#   抓下來的一律是可丟的 runtime 快取(infra/governance/runtime/benchmarks/),不是 policy;讀與判住 /governance-health Phase 1 / 2e。
#   - 官方文件頁抓不到時(2026-12-19 實測:本機沙箱的網路代理擋 code.claude.com、platform.claude.com、www.anthropic.com,
#     另申請放行曾被自動模式分類器拒絕),本檔只印「量不到」;跑 /governance-health 的代理改用自己的網頁讀取工具
#     (WebFetch 或 web-fetch 子代理)讀同一批網址 —— 那天 11 頁都讀得到(BL-500 (3))。網址照舊:被擋的是網域,不是網址過期。

set -u  # NOT -e; we want to continue on individual fetch failures

PROJECT_DIR="${GOVERNANCE_PROJECT_DIR:-${CLAUDE_PROJECT_DIR:-$(git rev-parse --show-toplevel 2>/dev/null || pwd)}}"
BENCH_DIR="$PROJECT_DIR/infra/governance/runtime/benchmarks"
SNAPSHOT_DIR="$BENCH_DIR/external-ds-snapshots"
DOCS_DIR="$BENCH_DIR/official-docs"
CURSOR_FILE="$PROJECT_DIR/governance/benchmarks/changelog-cursor.txt"
CHANGELOG_FILE="$BENCH_DIR/claude-code-features.md"
LATEST_FILE="$BENCH_DIR/changelog-latest.txt"
SINCE_FILE="$BENCH_DIR/changelog-since-cursor.md"
VERSION_HEADING='^## [0-9]+\.[0-9]+\.[0-9]+'

# 游標檔第一個不是註解、不是空白的行
read_cursor() {
  [ -f "$CURSOR_FILE" ] || return 1
  grep -v -E '^[[:space:]]*(#|$)' "$CURSOR_FILE" | head -n 1 | tr -d '[:space:]'
}

if [ "${1:-}" = "--mark-read" ]; then
  if [ ! -s "$LATEST_FILE" ]; then
    echo "✗ 沒有 $LATEST_FILE —— 先跑一次 fetch.sh 抓到 CHANGELOG,讀完新版本再 --mark-read" >&2
    exit 1
  fi
  latest="$(tr -d '[:space:]' < "$LATEST_FILE")"
  if [ ! -f "$CURSOR_FILE" ]; then
    echo "✗ 沒有 $CURSOR_FILE(追蹤檔;不在這裡自己生一份)" >&2
    exit 1
  fi
  before="$(read_cursor || true)"
  # 只換掉游標那一行,註解原樣保留
  awk -v latest="$latest" 'BEGIN { done = 0 } { if (!done && $0 !~ /^[[:space:]]*(#|$)/) { print latest; done = 1 } else print } END { if (!done) print latest }' "$CURSOR_FILE" > "$CURSOR_FILE.tmp" && mv "$CURSOR_FILE.tmp" "$CURSOR_FILE"
  echo "✓ CHANGELOG 已讀游標:${before:-(沒有)} → $latest($CURSOR_FILE;隨這次 /governance-health 的變更一起 commit)"
  exit 0
fi

mkdir -p "$SNAPSHOT_DIR" "$DOCS_DIR"

TIMESTAMP=$(date -u +%Y-%m-%dT%H:%M:%SZ)
SUCCESS_COUNT=0
FAIL_COUNT=0
ERRORS=""

# 第 4 個參數 = 內容檢查(可省略):changelog = 要有版本標題、不得是 HTML
fetch_to_file() {
  local url="$1"
  local out_file="$2"
  local label="$3"
  local check="${4:-}"

  if curl -sfL --max-time 15 "$url" -o "$out_file.tmp" 2>/dev/null; then
    if [ "$check" = "changelog" ] && { ! grep -q -E "$VERSION_HEADING" "$out_file.tmp" || head -c 512 "$out_file.tmp" | grep -q -i -E '<(!doctype|html)'; }; then
      rm -f "$out_file.tmp"
      echo "  ✗ $label (content is not a CHANGELOG: no '## x.y.z' heading or HTML — skip)"
      FAIL_COUNT=$((FAIL_COUNT + 1))
      ERRORS="${ERRORS}\n  - ${label}: ${url} (not a changelog)"
      return 1
    fi
    mv "$out_file.tmp" "$out_file"
    echo "  ✓ $label"
    SUCCESS_COUNT=$((SUCCESS_COUNT + 1))
    return 0
  fi
  rm -f "$out_file.tmp"
  echo "  ✗ $label (fetch failed — skip)"
  FAIL_COUNT=$((FAIL_COUNT + 1))
  ERRORS="${ERRORS}\n  - ${label}: ${url}"
  return 1
}

echo "Fetching external signals → $BENCH_DIR"
echo

# Claude Code release notes(GitHub CHANGELOG 本體;版本標題沒有日期)
if fetch_to_file \
  "https://raw.githubusercontent.com/anthropics/claude-code/main/CHANGELOG.md" \
  "$CHANGELOG_FILE" \
  "Claude Code CHANGELOG" \
  changelog; then
  latest="$(grep -m 1 -E "$VERSION_HEADING" "$CHANGELOG_FILE" | sed -E 's/^## ([0-9]+\.[0-9]+\.[0-9]+).*/\1/')"
  echo "$latest" > "$LATEST_FILE"
  cursor="$(read_cursor || true)"
  if [ -z "$cursor" ]; then
    rm -f "$SINCE_FILE"
    echo "    ⚠️ 讀不到已讀游標($CURSOR_FILE)—— 新版本量不到(不當成沒有新版本)"
  elif ! grep -q -x -F "## $cursor" "$CHANGELOG_FILE"; then
    rm -f "$SINCE_FILE"
    echo "    ⚠️ 已讀游標 $cursor 在 CHANGELOG 找不到版本標題 —— 新版本量不到(不當成沒有新版本);人工比對後改游標"
  else
    # 最上面到游標那一版的標題之前 = 游標之後的新版本(CHANGELOG 由新到舊)
    awk -v stop="## $cursor" '$0 == stop { exit } { print }' "$CHANGELOG_FILE" > "$SINCE_FILE"
    count="$(grep -c -E "$VERSION_HEADING" "$SINCE_FILE" || true)"
    echo "    CHANGELOG 最新 $latest、已讀游標 $cursor:新版本 ${count:-0} 個($SINCE_FILE)"
  fi
fi

fetch_to_file \
  "https://developers.openai.com/codex/changelog/" \
  "$BENCH_DIR/codex-changelog.html" \
  "Codex changelog"

# 官方文件頁(研究報告第 3 節的來源;/governance-health 月度讀,找新功能 / 新建議與我們現況的落差)
DOC_TOTAL=0
DOC_FAIL=0
while read -r doc_id doc_url; do
  [ -n "$doc_id" ] || continue
  DOC_TOTAL=$((DOC_TOTAL + 1))
  fetch_to_file "$doc_url" "$DOCS_DIR/$doc_id.html" "Official doc: $doc_id" || DOC_FAIL=$((DOC_FAIL + 1))
done <<'DOCS'
memory https://code.claude.com/docs/en/memory
best-practices https://code.claude.com/docs/en/best-practices
hooks-guide https://code.claude.com/docs/en/hooks-guide
hooks https://code.claude.com/docs/en/hooks
skills https://code.claude.com/docs/en/skills
costs https://code.claude.com/docs/en/costs
context-window https://code.claude.com/docs/en/context-window
sub-agents https://code.claude.com/docs/en/sub-agents
models-overview https://platform.claude.com/docs/en/models/overview
prompting-best-practices https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
context-engineering https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
DOCS
if [ "$DOC_FAIL" -gt 0 ]; then
  echo "    ⚠️ 官方文件頁 ${DOC_FAIL}/${DOC_TOTAL} 抓不到 —— 量不到,不當成沒有新東西;跑 /governance-health 的代理改用自己的網頁讀取工具讀上面同一批網址(見檔頭「官方文件頁抓不到時」)"
fi

# World-class DS changelogs(best-effort public URLs)
fetch_to_file \
  "https://polaris.shopify.com/components" \
  "$SNAPSHOT_DIR/polaris-components.html" \
  "Polaris components index"

fetch_to_file \
  "https://m3.material.io/foundations" \
  "$SNAPSHOT_DIR/material3-foundations.html" \
  "Material 3 foundations"

fetch_to_file \
  "https://atlassian.design/components" \
  "$SNAPSHOT_DIR/atlassian-components.html" \
  "Atlassian components index"

# Record outcome
echo
echo "Done: $SUCCESS_COUNT succeeded, $FAIL_COUNT failed"

if [ "$SUCCESS_COUNT" -gt 0 ]; then
  echo "$TIMESTAMP" > "$BENCH_DIR/last-fetch.txt"
fi

if [ "$FAIL_COUNT" -gt 0 ]; then
  printf '{"ts":"%s","failures":"%s"}\n' "$TIMESTAMP" "$(echo "$ERRORS" | tr '\n' ' ')" >> "$BENCH_DIR/last-failure.jsonl"
fi

exit 0
