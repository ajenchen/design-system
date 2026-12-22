#!/bin/bash
# `@story-baseline:` 標記的目標要真的存在(2026-12-19,BL-715;下游 workspace ENG-32 回報)。
#
# 標記的原意(composition-fidelity.md「機制三層」層 1):寫之前讀過最相近的 DS 範例,並把它引在檔裡。以前只驗「檔裡有這行字」——
# 指到不存在的 story 檔或 export 也算過(M37:拿「有這行字」代替「引用的範例存在」)。這裡驗引用本身:
# 標記指到的 story 檔要在已安裝的 DS 套件裡(使用端 node_modules/@qijenchen/design-system、DS repo 自己 packages/design-system、
# hook 所在的套件)找得到,`#` 後面的 export 要是那個檔真的匯出的名字。兩支要求這行標記的 hook 共用這一份:
# check_consumer_app_invariants.sh r2(story 檔)與 check_ds_anchor_preflight.sh(產品程式檔)。
#
# 目標的兩種寫法:
#   <path>/<name>.stories.tsx#<Export>(或 DS 範例共用的 demo helper:_demo-helpers.tsx、*-story-helpers.tsx、stories-helpers/ 下的檔)
#   <name>.spec.md「<段落>」—— 只在第二個參數 = spec-ok 時收(check_ds_anchor_preflight.sh:M29 的另一種證據是 owner 規格錨點;
#   規格檔要在套件裡、「」裡的段落字要在那份規格裡)。r2 的 story 檔照它自己的訊息只收 story 範例。
#
# governance_story_baseline_bad_targets <hook_dir> [spec-ok] < content
#   每個壞掉的標記印一行「<類別>\t<標記原文> → <原因>」;全部找得到 → 不印。訊息交給 governance_story_baseline_report 排。
#   類別分兩種(eng32h 修正輪:產品 20 個檔把標記寫成 `node_modules/@qijenchen/design-system — <元件>/展示 \`<範例>\``,
#   其中至少 15 個指的範例其實存在,舊訊息卻說「範例不存在 = 沒有讀過」—— 內容不實):
#     F = 寫法認不出指到哪一個範例(不是範例檔路徑、缺 #<Export>、只寫檔名卻對到多個同名檔、r2 裡指規格)→ 只能說寫法不對
#     M = 寫法認得出、但檔 / export / 規格段落在已安裝的套件裡找不到 → 才說「範例不存在」
#   範例改過名、併掉或拿掉的舊名(套件的 ds-story-moves.json,CI 保證漏登記會紅)算找得到:
#   是 DS 改了名字,產品沒有寫錯(2026-12-22,BL-837:0.1.0-beta.168 拿掉 136 個範例名,產品 9 個標記因此被擋)。
#   回傳 70 = 找不到已安裝的 DS 套件(量不到,不是通過;呼叫端照 GOVERNANCE_INTEGRITY 處理)。
# governance_story_baseline_blocking <1 = 這個檔必寫標記|0 = 不必> < bad_lines(上面那支的輸出)
#   不必寫標記的檔,標記寫法認不出(F)不擋 —— 拿掉整行就會過,擋它沒有保護到任何東西(2026-12-22,BL-837:產品 24 個範例檔因此被擋)。
#   寫法認得出、卻指到從來沒有的範例(M)不論必不必寫都擋:那是錯的引用。
#
# 產品端要求帶標記的高風險 primitive(composition-fidelity.md「機制三層」層 1「consumer wrap 高風險 primitive 必標」):兩支 hook 同一份名單。
GOVERNANCE_STORY_BASELINE_HIGH_RISK='DataTable|Dialog|Sheet|Popover|DropdownMenu|Tooltip|HoverCard|LinkInput|RadioGroup|CircularProgress|AppShell|Sidebar'

governance_story_baseline_bad_targets() {
  local hook_dir="${1:-.}"
  local spec_mode="${2:-}"
  local project=""
  if command -v governance_project_root >/dev/null 2>&1; then
    project=$(governance_project_root 2>/dev/null || true)
  fi
  [ -n "$project" ] || project="${GOVERNANCE_PROJECT_DIR:-}"
  local pkg="" cand
  for cand in "${project:+$project/node_modules/@qijenchen/design-system}" \
              "${project:+$project/packages/design-system}" \
              "$(cd "$hook_dir/../.." 2>/dev/null && pwd -P)"; do
    if [ -n "$cand" ] && [ -f "$cand/package.json" ] && [ -f "$cand/src/components/Button/button.tsx" ]; then
      pkg="$cand"
      break
    fi
  done
  [ -n "$pkg" ] || return 70
  local refs
  refs="$(cd -P "$(dirname "${BASH_SOURCE[0]}")/../../references" 2>/dev/null && pwd -P)" || return 70
  STORY_BASELINE_REFS="$refs/story-baseline-registry.json" STORY_BASELINE_PKG="$pkg" STORY_BASELINE_SPEC="$spec_mode" python3 -S -c '
import json, os, re, sys
pkg = os.environ["STORY_BASELINE_PKG"]
spec_ok = os.environ.get("STORY_BASELINE_SPEC") == "spec-ok"
text = sys.stdin.read()
with open(os.environ["STORY_BASELINE_REFS"], encoding="utf-8") as f:
    additional = re.compile(json.load(f)["additionalStoryReference"])


def unfold(line):
    head = re.search(r"@story-baseline:[ \t]*([^#\s]+)#[a-zA-Z_$][a-zA-Z0-9_$]*", line)
    if not head:
        return line
    path = head.group(1)
    extra = []
    for match in additional.finditer(line[head.end():]):
        path = match.group(1) or path
        extra.append("@story-baseline: %s#%s" % (path, match.group(2) or match.group(3)))
    return "\n".join([line, *extra])


text = "\n".join(unfold(line) if "@story-baseline:" in line else line for line in text.splitlines())
bad = []
EXAMPLE = re.compile(r"(\.stories\.tsx?|(^|/)_?[a-z-]*demo[a-z-]*\.tsx?|story-helpers\.tsx?)$|(^|/)stories-helpers/")


moves = None


def moved(rel, export):
    """DS 自己改名、併掉或拿掉的範例:舊名在對照表裡就算找得到。只寫檔名的標記用檔名對。讀不到對照表 = 照舊判不存在。"""
    global moves
    if moves is None:
        try:
            with open(os.path.join(pkg, "ds-story-moves.json"), encoding="utf-8") as f:
                moves = {old for table in json.load(f)["releases"].values() for old in table}
        except (OSError, ValueError, KeyError, AttributeError):
            moves = set()
    want = re.sub(r"^src/", "", rel) + "#" + export
    return want in moves or ("/" not in rel and any(old.endswith("/" + want) for old in moves))


def locate(rel):
    """路徑照寫的找;只寫檔名(sidebar.stories.tsx)時在套件 src 裡找同名檔,剛好一個才算(多個 = 指不清楚)。"""
    for c in (os.path.join(pkg, rel), os.path.join(pkg, "src", rel)):
        if os.path.isfile(c):
            return c, 1
    hits = []
    if "/" not in rel:
        for root, dirs, files in os.walk(os.path.join(pkg, "src")):
            dirs[:] = [d for d in dirs if d != "node_modules"]
            if rel in files:
                hits.append(os.path.join(root, rel))
    return (hits[0] if len(hits) == 1 else None), len(hits)


# 目標停在空白、「、括號、逗號(標記後面常直接接說明:#PrimarySidebarWithTabs(整頁示範的舞台…),export 只取識別字
for m in re.finditer(r"@story-baseline:[ \t]*([^\s*\u300c(\uff08,\uff0c]+)(\u300c[^\u300d\n]*\u300d)?", text):
    ref = m.group(1).rstrip(",;")
    anchor = m.group(2)[1:-1] if m.group(2) else ""
    shown = ref + (m.group(2) or "")
    eol = text.find("\n", m.start(1))
    whole = re.sub(r"\s*(\*/|\}|\*/\})+\s*$", "", text[m.start(1):eol if eol >= 0 else len(text)].strip())
    whole = whole if len(whole) <= 100 else whole[:100] + "…"
    path, _, export = ref.partition("#")
    ident = re.match(r"[A-Za-z_$][\w$]*", export)
    export = ident.group(0) if ident else export
    rel = re.sub(r"^(?:node_modules/)?@qijenchen/design-system/|^(?:\./)?packages/design-system/", "", path)
    if os.path.isabs(rel) or ".." in rel.split("/"):
        bad.append("F\t%s → 請使用 DS 內的範例路徑" % shown)
        continue
    if rel.endswith(".spec.md"):
        if not spec_ok:
            bad.append("F\t%s → 這裡要指到 DS 範例(<name>.stories.tsx#<Export>),不是規格" % shown)
            continue
        spec, count = locate(rel)
        if not spec:
            bad.append("F\t%s → 對到 %d 份同名規格,寫完整路徑" % (shown, count) if count > 1 else "M\t%s → 已安裝的 DS 套件裡沒有這份規格" % shown)
        elif anchor and anchor not in open(spec, encoding="utf-8").read():
            bad.append("M\t%s → %s 裡沒有「%s」這一段" % (shown, os.path.relpath(spec, pkg), anchor))
        continue
    if not EXAMPLE.search(rel):
        bad.append("F\t%s → 認不出指到哪一個 DS 範例(不是範例檔的路徑)" % whole)
        continue
    found, count = locate(rel)
    if not found and not count and export and moved(rel, export):
        continue
    if not found:
        bad.append("F\t%s → 對到 %d 個同名檔,寫完整路徑" % (shown, count) if count > 1 else "M\t%s → 已安裝的 DS 套件裡沒有這個 story 檔" % shown)
        continue
    if not export:
        bad.append("F\t%s → 缺 #<ExportName>(要指到那個檔裡的某一個 story)" % ref)
        continue
    src = open(found, encoding="utf-8").read()
    named = set(re.findall(r"^export\s+(?:const|function|let)\s+([A-Za-z_]\w*)", src, re.M))
    for block in re.findall(r"^export\s*\{([^}]*)\}", src, re.M):
        named.update(n.split(" as ")[-1].strip() for n in block.split(",") if n.strip())
    if export not in named and not moved(rel, export):
        bad.append("M\t%s → %s 沒有 export %s" % (ref, rel, export))
seen = []
for b in bad:
    if b not in seen:
        seen.append(b)
sys.stdout.write("\n".join(seen))
'
}

governance_story_baseline_blocking() {
  if [ "${1:-1}" = "1" ]; then cat; else awk '!/^F\t/'; fi
}

# governance_story_baseline_report [spec-ok] < bad_lines(上面那支的輸出)
#   兩支 hook 共用的訊息本體:寫法認不出(F)與範例不存在(M)分開講 —— 只有 M 才說「指到不存在的範例 = 沒有讀過」。
governance_story_baseline_report() {
  local spec_mode="${1:-}" lines f m
  lines=$(cat)
  f=$(printf '%s\n' "$lines" | awk 'sub(/^F\t/, "")')
  m=$(printf '%s\n' "$lines" | awk 'sub(/^M\t/, "")')
  if [ -n "$f" ]; then
    printf '@story-baseline 標記的寫法認不出指到哪一個 DS 範例:\n'
    printf '%s\n' "$f" | sed 's/^/    • /'
    printf '  標記要寫成已安裝套件裡的範例檔路徑加 export 名:\n'
    printf '    // @story-baseline: @qijenchen/design-system/<components|patterns>/<Name>/<name>.stories.tsx#<Export>\n'
    printf '    例:// @story-baseline: @qijenchen/design-system/components/Sidebar/sidebar.stories.tsx#IconCollapse\n'
    [ "$spec_mode" = "spec-ok" ] && printf '    或引 owner 規格:// @story-baseline: <name>.spec.md「<段落標題>」\n'
    printf '  (範例清單 → node_modules/@qijenchen/design-system/ds-story-manifest.json)\n'
  fi
  if [ -n "$m" ]; then
    [ -n "$f" ] && printf '\n'
    printf '@story-baseline 標記指到的 DS 範例不存在:\n'
    printf '%s\n' "$m" | sed 's/^/    • /'
    printf '  標記是「寫之前讀過最相近的 DS 範例」的引用(composition-fidelity.md「機制三層」層 1);指到不存在的範例 = 沒有讀過。\n'
    printf '  先在已安裝的套件裡找到最相近的範例讀過,再把標記改成它:\n'
    printf '    node_modules/@qijenchen/design-system/src/<components|patterns>/<Name>/<name>.stories.tsx 裡 export 的名字\n'
    printf '    (清單 → node_modules/@qijenchen/design-system/ds-story-manifest.json)\n'
  fi
  printf '  DS 沒有可對照的範例、或刻意偏離範例 → 拿掉標記,改寫 `// @story-baseline-allow: <理由>`。\n'
}
