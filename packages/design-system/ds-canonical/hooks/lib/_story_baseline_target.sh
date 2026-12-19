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
#   每個壞掉的標記印一行「<標記原文> → <原因>」;全部找得到 → 不印。
#   回傳 70 = 找不到已安裝的 DS 套件(量不到,不是通過;呼叫端照 GOVERNANCE_INTEGRITY 處理)。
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
  STORY_BASELINE_PKG="$pkg" STORY_BASELINE_SPEC="$spec_mode" python3 -c '
import os, re, sys
pkg = os.environ["STORY_BASELINE_PKG"]
spec_ok = os.environ.get("STORY_BASELINE_SPEC") == "spec-ok"
text = sys.stdin.read()
bad = []
EXAMPLE = re.compile(r"(\.stories\.tsx?|(^|/)_?[a-z-]*demo[a-z-]*\.tsx?|story-helpers\.tsx?)$|(^|/)stories-helpers/")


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
    path, _, export = ref.partition("#")
    ident = re.match(r"[A-Za-z_$][\w$]*", export)
    export = ident.group(0) if ident else export
    rel = re.sub(r"^(?:node_modules/)?@qijenchen/design-system/|^(?:\./)?packages/design-system/", "", path)
    if rel.endswith(".spec.md"):
        if not spec_ok:
            bad.append("%s → 這裡要指到 DS 範例(<name>.stories.tsx#<Export>),不是規格" % shown)
            continue
        spec, count = locate(rel)
        if not spec:
            bad.append("%s → %s" % (shown, "對到 %d 份同名規格,寫完整路徑" % count if count > 1 else "已安裝的 DS 套件裡沒有這份規格"))
        elif anchor and anchor not in open(spec, encoding="utf-8").read():
            bad.append("%s → %s 裡沒有「%s」這一段" % (shown, os.path.relpath(spec, pkg), anchor))
        continue
    found, count = locate(rel)
    if not found or not EXAMPLE.search(rel):
        bad.append("%s → %s" % (shown, "對到 %d 個同名檔,寫完整路徑" % count if count > 1 and EXAMPLE.search(rel) else "已安裝的 DS 套件裡沒有這個 story 檔"))
        continue
    if not export:
        bad.append("%s → 缺 #<ExportName>(要指到那個檔裡的某一個 story)" % ref)
        continue
    src = open(found, encoding="utf-8").read()
    named = set(re.findall(r"^export\s+(?:const|function|let)\s+([A-Za-z_]\w*)", src, re.M))
    for block in re.findall(r"^export\s*\{([^}]*)\}", src, re.M):
        named.update(n.split(" as ")[-1].strip() for n in block.split(",") if n.strip())
    if export not in named:
        bad.append("%s → %s 沒有 export %s" % (ref, rel, export))
seen = []
for b in bad:
    if b not in seen:
        seen.append(b)
sys.stdout.write("\n".join(seen))
'
}
