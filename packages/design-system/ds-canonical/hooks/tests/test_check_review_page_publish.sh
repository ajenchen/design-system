#!/bin/bash
# Tests for check_review_page_publish.sh(PreToolUse:claude-artifacts publish_version / publish_files / edit_version、內建的 Artifact、傳檔、Claude Docs)
#
# 兩面對照:機器產生的頁原樣 / 只補 ai-note → 放行;多放一項 / 改骨架 / head 過期 / 手寫的檢視頁(含確認頁、發版前檢視)/
# ai-note 放圖 / edit_version 改檢視頁 / 參數形狀不認得 / Claude Docs 寫檢視頁 / 樣式不支援深色 / 量到差異的項目頁上沒有前後圖 /
# 沒圖也沒寫理由 → 擋(exit 2)並指名;不是檢視頁的頁、Docs 一般文件、別的工具、量到差異且有前後圖 → 放行。
# 夾具:臨時 git repo + renderPage 格式的頁(指紋由 guard 的 digest 模式算)。

set -u

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOOK="$SCRIPT_DIR/../check_review_page_publish.sh"
GUARD="$SCRIPT_DIR/../lib/review-page-guard.mjs"

if [ ! -f "$HOOK" ]; then echo "FATAL: hook not found: $HOOK"; exit 1; fi

PASS=0
FAIL=0
FAILED_TESTS=""

WORK=$(mktemp -d "${TMPDIR:-/tmp}/review-page-publish-test.XXXXXX")
if [ -z "$WORK" ] || [ ! -d "$WORK" ]; then echo "FATAL: mktemp -d 失敗"; exit 1; fi
trap 'rm -rf "$WORK"' EXIT

# 夾具 repo:一個 commit,manifest 寫進它的 git-common-dir
FX="$WORK/repo"
mkdir -p "$FX" && git -C "$FX" init -q && git -C "$FX" -c user.email=t@t -c user.name=t commit -q --allow-empty -m init
HEAD_SHA=$(git -C "$FX" rev-parse HEAD)
PAGE="$WORK/page.html"
# 夾具頁照 scripts/gates/static/user-review-page.mjs renderPage 的格式(標記 + data-review-item + ai-note);指紋用 guard 的 digest 模式算(同一支算法)
# 內文字級 16px:guard 的 fontSizeProblems 擋「body 沒寫字級或小於 16」(SKILL「給 user 的決策頁」第 6 點);夾具照產生器 PAGE_STYLE 寫
cat > "$PAGE" <<HTML
<!DOCTYPE html>
<html lang="zh-Hant"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="ds-review-page" content="v1;repo=$FX;head=$HEAD_SHA;digest=">
<title>9.9.9 檢視頁</title>
<style>:root{color-scheme:light dark;--fg:#1f2328;--bg:#ffffff}@media (prefers-color-scheme:dark){:root:not([data-theme=light]){--fg:#e6edf3;--bg:#0d1117}}:root[data-theme=dark]{--fg:#e6edf3;--bg:#0d1117}:root[data-theme=light]{--fg:#1f2328;--bg:#ffffff}body{font:16px/1.7 system-ui,sans-serif;color:var(--fg);background:var(--bg);overflow-wrap:anywhere}</style>
</head><body>
<h1>9.9.9 檢視頁</h1>
<h2>要你決定</h2>
<p>沒有。</p>
<h2>要你看</h2>
<section data-review-item="9.9.9/x">
<h3>Tag 高度</h3>
<dl><dt>改在哪裡</dt><dd>Tag 元件本身</dd></dl>
<p class="no-figure" data-no-figure>沒有圖:量到的 1 張場景前後差異都 ≤ 門檻 0.5%(最大 0.1%)</p>
<div class="note"><!--ai-note:9.9.9/x--><p class="hint">改前 / 改後各是什麼</p><!--/ai-note:9.9.9/x--></div>
<details class="source" data-review-source><summary>出處</summary><ul><li>改到的檔:packages/design-system/src/components/Tag/tag.tsx</li></ul></details>
</section>
</body></html>
HTML
DIGEST=$(node -- "$GUARD" digest "$PAGE")
if [ -z "$DIGEST" ]; then echo "FATAL: 夾具頁指紋算不出"; exit 1; fi
sed -i.bak "s/;digest=\">/;digest=$DIGEST\">/" "$PAGE"
MANIFEST_DIR="$(git -C "$FX" rev-parse --path-format=absolute --git-common-dir)/governance-runtime/review-page"
mkdir -p "$MANIFEST_DIR"
# manifest 照產生器寫的欄位:look = 「要你看」的 id;figures[id] = { measured: 同機量測超過門檻的場景, shown: 產生器放上的, none: 沒有圖的機器理由 }
write_manifest() { # $1 = 指紋;$2 = figures JSON
  jq -n --arg h "$HEAD_SHA" --arg d "$1" --argjson f "$2" '{schemaVersion: 1, head: $h, ids: ["9.9.9/x"], look: ["9.9.9/x"], figures: $f, sameMachine: {base: ("b" * 40), head: ("e" * 40)}, skeletonDigest: $d}' > "$MANIFEST_DIR/manifest.json"
}
NO_FIG='{"9.9.9/x": {"measured": [], "shown": [], "none": "沒有圖:量到的 1 張場景前後差異都 ≤ 門檻 0.5%(最大 0.1%)"}}'
write_manifest "$DIGEST" "$NO_FIG"
# 換一份頁(模擬產生器退化後出的頁):清掉標記裡的 digest、重算、寫回 → 骨架自洽,只靠圖 / 樣式判定擋
restamp() { # $1 = 頁面內容
  printf '%s' "$1" | sed -E 's/;digest=[0-9a-f]*">/;digest=">/' > "$WORK/alt.html"
  ALT_DIGEST=$(node -- "$GUARD" digest "$WORK/alt.html")
  sed -i.bak "s/;digest=\">/;digest=$ALT_DIGEST\">/" "$WORK/alt.html"
}

run_hook() {
  local tool="$1"; local input_json="$2"
  local payload
  payload=$(jq -n --arg tn "$tool" --argjson ti "$input_json" '{tool_name: $tn, tool_input: $ti}')
  STDERR=$(mktemp "$WORK/stderr.XXXXXX")
  set +e
  printf '%s' "$payload" | bash "$HOOK" >/dev/null 2>"$STDERR"
  EXIT=$?
  set -e
  STDERR_TEXT=$(cat "$STDERR"); rm -f "$STDERR"
}
publish_content() { run_hook mcp__claude-artifacts__publish_version "$(jq -n --arg c "$1" '{title: "161 檢視頁", content: $c}')"; }

expect_pass() {
  if [ "$EXIT" = "0" ]; then echo "  PASS  $1"; PASS=$((PASS+1)); else
    echo "  FAIL  $1 (expected pass, exit=$EXIT)"; echo "$STDERR_TEXT" | sed 's/^/    /'; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $1"; fi
}
expect_block() {
  local name="$1"; local needle="$2"
  if [ "$EXIT" = "2" ] && printf '%s' "$STDERR_TEXT" | grep -qF -- "$needle"; then echo "  PASS  $name"; PASS=$((PASS+1)); else
    echo "  FAIL  $name (expected block naming「${needle}」, exit=${EXIT})"; echo "$STDERR_TEXT" | sed 's/^/    /'; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - $name"; fi
}

set -e
ORIG=$(cat "$PAGE")
echo "== 放行"
publish_content "$ORIG"; expect_pass "產生器原樣的頁"
NOTED=$(printf '%s' "$ORIG" | sed 's#<!--ai-note:9.9.9/x--><p class="hint">[^<]*</p><!--/ai-note:9.9.9/x-->#<!--ai-note:9.9.9/x--><p>改前高 24、改後 28(量到 28 = 規則 md 28)</p><!--/ai-note:9.9.9/x-->#')
publish_content "$NOTED"; expect_pass "只補 ai-note 說明"
publish_content "$(printf '%s' "$ORIG" | sed 's#<p class="hint">[^<]*</p>#<p class="hint">請寫:改之前是什麼樣子</p>#')"; expect_block "說明還留著產生器的提示" "說明還沒填"
run_hook mcp__claude-artifacts__publish_version "$(jq -n '{title: "行事曆月檢視原型", content: "<!DOCTYPE html><h1>月檢視 / 週檢視</h1>"}')"; expect_pass "不是檢視頁的頁(DS 詞「月檢視」不誤擋)"
run_hook Bash '{"command":"echo 檢視頁"}'; expect_pass "別的工具"
run_hook mcp__claude-artifacts__publish_files "$(jq -n --arg p "$PAGE" '{title: "161", files: [{as: "index.html", path: $p}]}')"; expect_pass "publish_files 指到產生器的頁"

echo "== 擋"
publish_content "${NOTED%</body>*}<section data-review-item=\"9.9.9/z\"><h3>手加的一項</h3></section></body></html>"; expect_block "多放一項(指名 id)" "9.9.9/z"
publish_content "${NOTED/<h2>要你看<\/h2>/<h2>要你看</h2><p>另外補充 SegmentedControl 根 role</p>}"; expect_block "骨架外加字" "骨架"
publish_content "<!DOCTYPE html><title>161 檢視頁</title><h2>要你看</h2><p>BL-270 五張基準</p>"; expect_block "手寫的檢視頁" "不是機器產生的檢視頁"
run_hook mcp__claude-artifacts__edit_version "$(jq -n '{slug: "s", base_version: "v", edits: [{old_text: "a", new_text: "<section data-review-item=\"9.9.9/z\">"}]}')"; expect_block "edit_version 改檢視頁" "edit_version"
run_hook mcp__claude-artifacts__publish_version '{"title":"161"}'; expect_block "參數形狀不認得" "review-page-guard.mjs"
publish_content "$(printf '%s' "$ORIG" | sed 's#<p class="hint">[^<]*</p>#<img src="https://x/after.png">#')"; expect_block "ai-note 放圖" "圖或連結"
# 這兩面的 artifact 標題用中性字,只靠內文那個詞擋(publish_content 的標題「161 檢視頁」自己就會命中,測不到內文的詞)
run_hook mcp__claude-artifacts__publish_version "$(jq -n '{title: "0.1.0-beta.160", content: "<!DOCTYPE html><title>0.1.0-beta.160 發版前檢視(第二份)</title><p>B 題</p>"}')"; expect_block "發版前檢視(沒帶標記)" "不是機器產生的檢視頁"
run_hook mcp__claude-artifacts__publish_version "$(jq -n '{title: "0.1.0-beta.161", content: "<!DOCTYPE html><h1>確認頁</h1>"}')"; expect_block "確認頁(沒帶標記)" "不是機器產生的檢視頁"
run_hook mcp__claude_ai_Claude_Docs__batch "$(jq -n '{container: {kind: "project", create: {name: "161 要你看的項目", doc: {markdown: "# 要你看"}}}, batch: []}')"; expect_block "Claude Docs 寫檢視頁" "Claude Docs"
run_hook mcp__claude_ai_Claude_Docs__update "$(jq -n '{ref: {object: "node", id: "n"}, payload: "0.1.0-beta.161 發版前檢視"}')"; expect_block "Claude Docs 寫發版前檢視" "Claude Docs"
run_hook mcp__claude_ai_Claude_Docs__update "$(jq -n '{ref: {object: "node", id: "n"}, payload: "行事曆月檢視的欄寬筆記"}')"; expect_pass "Claude Docs 寫 DS 詞「月檢視」不誤擋"
run_hook mcp__claude_ai_Claude_Docs__update "$(jq -n '{ref: {object: "node", id: "n"}, payload: "季度目標:三項成果"}')"; expect_pass "Claude Docs 一般文件"
echo "== 決策題的「要你回」區塊(編號含 . 與 / 也要判得出來)"
DECISION=$(printf '%s' "$ORIG" | sed 's#</dl>#</dl><p data-decision-version="this">9</p>#')
restamp "$DECISION"; write_manifest "$ALT_DIGEST" "$NO_FIG"
publish_content "$(cat "$WORK/alt.html")"; expect_block "決策題沒有要你回區塊(編號 9.9.9/x)" "決策題「9.9.9/x」的說明沒有「要你回」"
publish_content "$(sed 's#<p class="hint">[^<]*</p>#<div class="ask"><p>可以就回「可以」</p></div>#' "$WORK/alt.html")"; expect_pass "決策題有要你回區塊(編號 9.9.9/x)"
write_manifest "$DIGEST" "$NO_FIG"
echo "== 傳檔(BL-725)與舊網址"
printf '%s' "$NOTED" > "$WORK/noted.html"
printf '<!DOCTYPE html><title>季度營收</title><p>三項成果</p>' > "$WORK/report.html"
printf '<!DOCTYPE html><h1>表格把手</h1><h2>要你決定</h2><p>甲 / 乙</p>' > "$WORK/decision.html"
send_file() { run_hook SendUserFile "$(jq -n --arg p "$1" --arg c "${2:-}" '{files: [$p], caption: $c, status: "normal"}')"; }
send_file "$WORK/decision.html"; expect_block "手刻的決策頁用傳檔送" "不用傳檔送"
send_file "$WORK/noted.html"; expect_block "產生器出的頁用傳檔送也擋(手機只看得到原始碼)" "以新的 artifact 發布"
send_file "$WORK/report.html" "請你確認這一頁"; expect_block "內文中性、傳檔說明寫請你確認" "不用傳檔送"
send_file "$WORK/report.html"; expect_pass "一般的 html 報表照常傳"
send_file "$WORK/absent.html"; expect_block "讀不到要傳的 html(量不到不當成不是檢視頁)" "讀不到要傳的"
send_file "$WORK/figure.png" "改前改後"; expect_pass "圖檔不判(照實列在檔頭「不受保護」)"
run_hook SendUserFile '{"path":"x.html"}'; expect_block "傳檔參數形狀不認得" "review-page-guard.mjs"
run_hook mcp__claude-artifacts__publish_files "$(jq -n --arg p "$WORK/noted.html" '{slug: "old", base_version: "v", files: [{as: "index.html", path: $p}]}')"; expect_block "檢視頁帶 slug 蓋掉舊網址" "新的 artifact"
run_hook mcp__claude-artifacts__publish_files "$(jq -n --arg p "$WORK/noted.html" '{title: "168", files: [{as: "index.html", path: $p}]}')"; expect_pass "同一頁不帶 slug(新網址)→ 放行(另一面)"
run_hook mcp__claude-artifacts__publish_version "$(jq -n '{slug: "s", base_version: "v", content: "<!DOCTYPE html><h1>季度營收</h1>"}')"; expect_pass "不是檢視頁的頁照常更新舊網址"
echo "== 同一個網址:題目只少不多才放行"
# 上一份 = 兩題(x、y)的頁,指紋由 guard 的 previous 模式算(產生器寫 manifest 的同一支);這一份 = 夾具頁(只剩 x)
printf '%s' "$NOTED" | sed 's#</body>#<section data-review-item="9.9.9/y"><h3>Chip 間距</h3><!--ai-note:9.9.9/y--><p>改前 4、改後 6</p><!--/ai-note:9.9.9/y--></section></body>#; s#;digest=[0-9a-f]*">#;digest=">#' > "$WORK/two.html"
sed -i.bak "s/;digest=\">/;digest=$(node -- "$GUARD" digest "$WORK/two.html")\">/" "$WORK/two.html"
remember() { # $1 = 上一份頁檔;$2 = 網址
  local previous; previous=$(node -- "$GUARD" previous "$1" "$2") || { echo "FATAL: 上一份的指紋算不出"; exit 1; }
  jq --argjson p "$previous" '.previous = $p' "$MANIFEST_DIR/manifest.json" > "$WORK/m.json" && cp "$WORK/m.json" "$MANIFEST_DIR/manifest.json"
}
again() { run_hook mcp__claude-artifacts__publish_files "$(jq -n --arg p "$1" --arg s "${2:-old}" '{slug: $s, base_version: "v", files: [{as: "index.html", path: $p}]}')"; }
again "$WORK/noted.html"; expect_block "沒帶上一份" "沒記上一份"
remember "$WORK/two.html" "https://claude.ai/artifact/old"
again "$WORK/noted.html"; expect_pass "少一題、留下的一字不差 → 放行"
run_hook Artifact "$(jq -n --arg p "$WORK/noted.html" '{file_path: $p, url: "https://claude.ai/artifact/old"}')"; expect_pass "內建 Artifact 同一個網址,少一題 → 放行"
again "$WORK/noted.html" other; expect_block "網址不是上一份那一頁" "對不上"
sed 's#改後 28(量到 28#改後 30(量到 30#' "$WORK/noted.html" > "$WORK/reworded.html"
again "$WORK/reworded.html"; expect_block "留下的題目改到說明" "內容變了:9.9.9/x"
run_hook mcp__claude-artifacts__publish_files "$(jq -n --arg p "$WORK/noted.html" '{slug: "old", files: [{as: "index.html", path: $p}, {as: "b.html", path: $p}]}')"; expect_block "同一份再發一頁" "一次又發好幾頁"
run_hook mcp__claude-artifacts__publish_files "$(jq -n --arg p "$WORK/noted.html" --arg q "$WORK/decision.html" '{slug: "old", files: [{as: "index.html", path: $p}, {as: "more.html", path: $q}]}')"; expect_block "旁邊夾一頁手寫的新題" "一次又發好幾頁"
sed 's#</body>#<p>頁尾一句</p></body>#; s#<h2>要你看</h2>#<h2>別的標題</h2>#; s#;digest=[0-9a-f]*">#;digest=">#' "$WORK/two.html" > "$WORK/retitled.html"
sed -i.bak "s/;digest=\">/;digest=$(node -- "$GUARD" digest "$WORK/retitled.html")\">/" "$WORK/retitled.html"
remember "$WORK/retitled.html" old
again "$WORK/noted.html"; expect_block "題目少了,標題卻改成別的" "題目以外的字多了或改了"
remember "$WORK/noted.html" old
again "$WORK/noted.html"; expect_block "一題都沒少" "一題都沒少"
# 換一題、多一題:上一份只有 y / 只有 x,這一份的 x 或 y 是多出來的
sed 's#9\.9\.9/x#9.9.9/w#g; s#;digest=[0-9a-f]*">#;digest=">#' "$WORK/two.html" > "$WORK/swap.html"
sed -i.bak "s/;digest=\">/;digest=$(node -- "$GUARD" digest "$WORK/swap.html")\">/" "$WORK/swap.html"
remember "$WORK/swap.html" old
again "$WORK/noted.html"; expect_block "換一題(題數變少也不行)" "多了上一份沒有的題目:9.9.9/x"
jq '.previous = {url: "old"}' "$MANIFEST_DIR/manifest.json" > "$WORK/m.json" && cp "$WORK/m.json" "$MANIFEST_DIR/manifest.json"
again "$WORK/noted.html"; expect_block "上一份記的讀不出" "沒記上一份"
if node -- "$GUARD" previous "$WORK/report.html" old >/dev/null 2>&1; then echo "  FAIL  上一份不是產生器的頁"; FAIL=$((FAIL+1)); FAILED_TESTS="${FAILED_TESTS}\n  - 上一份不是產生器的頁"; else echo "  PASS  上一份不是產生器的頁 → 不寫"; PASS=$((PASS+1)); fi
write_manifest "$DIGEST" "$NO_FIG"
echo "== 內建的 Artifact(BL-725;參數形狀 = review-page-guard.mjs ARTIFACT_TOOL 的說明)"
artifact() { run_hook Artifact "$1"; }
artifact "$(jq -n --arg p "$WORK/noted.html" '{file_path: $p, icon: "checklist", url: "https://claude.ai/artifact/old"}')"; expect_block "Artifact 帶 url 蓋掉舊網址" "帶了 url"
artifact "$(jq -n --arg p "$WORK/report.html" '{file_path: $p, url: "https://claude.ai/artifact/old"}')"; expect_pass "Artifact:一般頁照常更新舊網址"
artifact "$(jq -n --arg p "$WORK/report.html" '{file_path: $p, description: "要你決定的三件事"}')"; expect_block "Artifact:內文中性、說明寫要你決定" "不是機器產生的檢視頁"
artifact "$(jq -n --arg r "$WORK" --arg p "$WORK/report.html" '{file_path: $p, root: $r, files: {"decision.html": "decision.html"}}')"; expect_block "Artifact:手寫的決策頁當第二頁一起發(files + root)" "不是機器產生的檢視頁"
artifact "$(jq -n --arg p "$WORK/report.html" '{file_path: $p, files: {"img/a.png": "/x/a.png", "old.html": null, "lib.js": {artifact: "https://claude.ai/artifact/z", path: "lib.js"}}}')"; expect_pass "Artifact:一般頁帶圖、拿掉舊檔、從別的 artifact 複製"
artifact "$(jq -n --arg r "$WORK" --arg p "$WORK/report.html" '{file_path: $p, root: $r, files: {"b.html": {from: "report.html", contentType: "text/html"}}}')"; expect_pass "Artifact:附檔寫成 {from, contentType}、內容是一般頁"
artifact "$(jq -n --arg r "$WORK" --arg p "$WORK/report.html" '{file_path: $p, root: $r, files: {"b.html": {from: "decision.html", contentType: "text/html"}}}')"; expect_block "Artifact:附檔寫成 {from}、內容是手寫的決策頁" "不是機器產生的檢視頁"
artifact "$(jq -n --arg p "$WORK/report.html" '{file_path: $p, files: {"b.html": 3}}')"; expect_block "Artifact:files 形狀不認得" "review-page-guard.mjs"
artifact "$(jq -n --arg p "$WORK/absent.html" '{file_path: $p}')"; expect_block "Artifact:讀不到要發的頁(量不到不當成不是檢視頁)" "讀不到"
artifact "$(jq -n --arg p "$WORK/noted.html" '{file_path: $p, edits: [{old_text: "a", new_text: "b"}]}')"; expect_block "Artifact:用 edits 局部改檢視頁" "局部改"
artifact "$(jq -n '{action: "read", url: "https://claude.ai/artifact/old", prompt: "決策頁寫了什麼"}')"; expect_pass "Artifact:讀取不是發布"
artifact "$(jq -n '{action: "upload_asset", url: "https://claude.ai/artifact/old", file_path: "/x/改前改後.png"}')"; expect_pass "Artifact:傳素材不判(照實列在檔頭「不受保護」)"
artifact "$(jq -n --arg p "$WORK/decision.html" '{action: "publish_later", file_path: $p}')"; expect_block "Artifact:不認得的動作帶著手寫的決策頁" "不是機器產生的檢視頁"
echo "== 圖與深色"
FIG_JSON='{"9.9.9/x": {"measured": ["x.png"], "shown": ["x.png"], "none": null}}'
B64="iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
FIGURE="<figure class=\"shot\" data-review-shot=\"x.png\"><div class=\"pair\"><img src=\"data:image/png;base64,$B64\" alt=\"之前\"><img src=\"data:image/png;base64,$B64\" alt=\"之後\"></div><figcaption>場景 x:像素差 0.8%</figcaption></figure>"
NO_LINE=$(printf '%s' "$ORIG" | sed 's#<p class="no-figure" data-no-figure>[^<]*</p>##')
restamp "${NO_LINE/<div class=\"note\">/$FIGURE
<div class=\"note\">}"; write_manifest "$ALT_DIGEST" "$FIG_JSON"
publish_content "$(cat "$WORK/alt.html")"; expect_pass "量到差異、頁上有前後圖"
restamp "$NO_LINE"; write_manifest "$ALT_DIGEST" "$FIG_JSON"
publish_content "$(cat "$WORK/alt.html")"; expect_block "量到差異、頁上沒有前後圖(指名 id)" "「9.9.9/x」同機量測有 1 張場景超過門檻"
restamp "$NO_LINE"; write_manifest "$ALT_DIGEST" "$NO_FIG"
publish_content "$(cat "$WORK/alt.html")"; expect_block "沒圖也沒寫「沒有圖:」理由" "沒寫機器理由"
# 圖是頁面旁的獨立檔:內建 Artifact 要從 files 一起發(相對 root),少帶 = 頁上的圖會破
printf '%s' "$B64" | base64 -d > "$WORK/side.png"
SIDE="img/$(shasum -a 256 "$WORK/side.png" | cut -d' ' -f1).png"
SIDE_FIGURE=$(printf '%s' "$FIGURE" | sed "s#data:image/png;base64,$B64#$SIDE#g")
mkdir -p "$WORK/img" && cp "$WORK/side.png" "$WORK/$SIDE"
restamp "${NO_LINE/<div class=\"note\">/$SIDE_FIGURE
<div class=\"note\">}"; write_manifest "$ALT_DIGEST" "$FIG_JSON"
artifact "$(jq -n --arg r "$WORK" --arg p "$WORK/alt.html" --arg s "$SIDE" '{file_path: $p, root: $r, files: {($s): $s}}')"; expect_pass "Artifact:頁面旁的圖從 files 一起發"
artifact "$(jq -n --arg p "$WORK/alt.html" '{file_path: $p}')"; expect_block "Artifact:頁面旁的圖沒有一起發" "$SIDE"
LIGHT_ONLY=$(printf '%s' "$ORIG" | sed 's#<style>.*</style>#<style>body{color:\#1f2328}section{border:1px solid \#d0d7de}</style>#')
restamp "$LIGHT_ONLY"; write_manifest "$ALT_DIGEST" "$NO_FIG"
publish_content "$(cat "$WORK/alt.html")"; expect_block "樣式寫死淺色(不支援深色)" "不支援深色"
NO_VIEWPORT=$(printf '%s' "$ORIG" | sed '/<meta name="viewport"/d')
restamp "$NO_VIEWPORT"; write_manifest "$ALT_DIGEST" "$NO_FIG"
publish_content "$(cat "$WORK/alt.html")"; expect_block "沒有 viewport(手機用桌面寬度縮小)" "沒有手機版面"
NO_WRAP=$(printf '%s' "$ORIG" | sed 's#;overflow-wrap:anywhere##')
restamp "$NO_WRAP"; write_manifest "$ALT_DIGEST" "$NO_FIG"
publish_content "$(cat "$WORK/alt.html")"; expect_block "長字不換行" "overflow-wrap"
PATH_OUT=$(printf '%s' "$ORIG" | sed 's#<dd>Tag 元件本身</dd>#<dd>packages/design-system/src/components/Tag/tag.tsx</dd>#')
restamp "$PATH_OUT"; write_manifest "$ALT_DIGEST" "$NO_FIG"
publish_content "$(cat "$WORK/alt.html")"; expect_block "路徑寫在出處段以外(白話)" "檔案路徑"
write_manifest "$DIGEST" "$NO_FIG"
JARGON_NOTE=$(printf '%s' "$ORIG" | sed 's#<!--ai-note:9.9.9/x--><p class="hint">[^<]*</p><!--/ai-note:9.9.9/x-->#<!--ai-note:9.9.9/x--><p>reviewPage 沒寫所以上頁</p><!--/ai-note:9.9.9/x-->#')
publish_content "$JARGON_NOTE"; expect_block "說明區塊寫工程術語(白話)" "工程術語"
write_manifest "$DIGEST" "$NO_FIG"
publish_content "$NOTED"; expect_pass "還原 manifest 後原頁照樣放行"

# ── 經派工入口(scripts/run-provider-hook.mjs,PreToolUse 第 N 群)走同一批(BL-450,2026-12-12)──
# 改前入口只把 command 一類欄位交給 hook:publish_version 真頁假頁都 exit 2「沒有字串 content」;publish_files 的 files[].path
# 被當成改到的檔、在 repo 外 → 「changed path escapes repository root」整批放行(exit 0),真頁假頁不分。直接餵 hook 的上面幾格
# 測不到這一層(測試繞過入口 = 假綠)。兩種發布工具各一真一假,加 edit_version 與 Claude Docs 各一格看參數真的轉交到了。
echo "== 經派工入口"
REPO_ROOT="$(cd "$SCRIPT_DIR/../../../../.." && pwd -P)"
P_GROUP=$(jq -r '.hooks.PreToolUse | to_entries[] | select(any(.value.hooks[]; .hook == "check_review_page_publish.sh")) | .key' \
  "$SCRIPT_DIR/../registrations.json" 2>/dev/null)
FAKE="$WORK/fake.html"
printf '%s' '<!DOCTYPE html><title>0.1.0-beta.161</title><h2>要你看</h2><p>BL-270 五張基準</p>' > "$FAKE"
run_entry() { # $1 = 工具名;$2 = tool_input JSON
  local payload
  payload=$(jq -cn --arg tn "$1" --argjson ti "$2" --arg cwd "$REPO_ROOT" \
    '{hook_event_name: "PreToolUse", tool_name: $tn, tool_input: $ti, session_id: "review-page-entry-test", cwd: $cwd}')
  STDERR=$(mktemp "$WORK/stderr.XXXXXX")
  set +e
  printf '%s' "$payload" | (cd "$REPO_ROOT" && env -i HOME="$HOME" PATH="$PATH" TMPDIR="${TMPDIR:-/tmp}" GOVERNANCE_READ_ONLY=1 \
    node scripts/run-provider-hook.mjs --provider claude --event PreToolUse --group "$P_GROUP") >"$WORK/entry-stdout" 2>"$STDERR"
  EXIT=$?
  set -e
  STDERR_TEXT="$(cat "$STDERR")$(cat "$WORK/entry-stdout")"; rm -f "$STDERR"
}
if [ -n "$P_GROUP" ]; then
  run_entry mcp__claude-artifacts__publish_version "$(jq -n --arg c "$NOTED" '{title: "0.1.0-beta.161", content: $c}')"
  expect_pass "入口:publish_version 產生器的頁(改前 exit 2「沒有字串 content」)"
  run_entry mcp__claude-artifacts__publish_version "$(jq -n --rawfile c "$FAKE" '{title: "0.1.0-beta.161", content: $c}')"
  expect_block "入口:publish_version 手寫的檢視頁" "不是機器產生的檢視頁"
  run_entry mcp__claude-artifacts__publish_files "$(jq -n --arg p "$PAGE" '{title: "0.1.0-beta.161", files: [{as: "index.html", path: $p}]}')"
  expect_pass "入口:publish_files 指到產生器的頁"
  run_entry mcp__claude-artifacts__publish_files "$(jq -n --arg p "$FAKE" '{title: "0.1.0-beta.161", files: [{as: "index.html", path: $p}]}')"
  expect_block "入口:publish_files 指到手寫的檢視頁(改前 repo 外路徑整批放行)" "不是機器產生的檢視頁"
  run_entry mcp__claude-artifacts__edit_version "$(jq -n '{slug: "s", base_version: "v", edits: [{old_text: "a", new_text: "<section data-review-item=\"9.9.9/z\">"}]}')"
  expect_block "入口:edit_version 改檢視頁" "edit_version"
  # BL-725:傳檔與舊網址也經入口轉交(改前 SendUserFile 的 files 被當成改到的檔、slug 沒轉交)
  run_entry SendUserFile "$(jq -n --arg p "$FAKE" '{files: [$p], status: "normal"}')"
  expect_block "入口:手刻的檢視頁用傳檔送" "不用傳檔送"
  run_entry SendUserFile "$(jq -n --arg p "$WORK/report.html" '{files: [$p], status: "normal"}')"
  expect_pass "入口:一般 html 照常傳"
  if printf '%s' "$STDERR_TEXT" | grep -q 'mismatch\|沒登記\|fail-open\|escapes'; then EXIT=2; else EXIT=0; fi
  expect_pass "入口:一般 html 是閘判的放行,不是派工對不上"
  run_entry mcp__claude-artifacts__publish_files "$(jq -n --arg p "$PAGE" '{slug: "old", base_version: "v", files: [{as: "index.html", path: $p}]}')"
  expect_block "入口:檢視頁帶 slug 蓋掉舊網址" "新的 artifact"
  run_entry mcp__claude_ai_Claude_Docs__update "$(jq -n '{ref: {object: "node", id: "n"}, payload: "0.1.0-beta.161 發版前檢視"}')"
  expect_block "入口:Claude Docs 寫發版前檢視" "Claude Docs"
  run_entry mcp__claude_ai_Claude_Docs__update "$(jq -n '{ref: {object: "node", id: "n"}, payload: "季度目標:三項成果"}')"
  expect_pass "入口:Claude Docs 一般文件"
  # BL-467:Claude Docs 的 connector 名每個環境不同(本機桌面 app = mcp__1a59c906-04da-521d-bda7-7f71b9f9e01c__*,2026-12-20 本 session 工具清單)。
  # 「實際工具名 → 派到 review-page 守門」兩面:(1)照 Claude Code 的 matcher 規則(只有字母數字 _ - , | 空白 = 全名清單;其他字元 = 不錨定的
  # JavaScript 正規式,code.claude.com/docs/en/hooks「matcher」)判產生的 .claude/settings.json 那一組 —— 現行要派到、改前(寫死全名)派不到;
  # (2)照設定檔那一組的命令(帶 --group-id)經入口真的跑,寫像檢視頁的字 → 擋、一般文件 → 放行;(3)同一個 server 的 read 不派。
  REAL_DOCS=mcp__1a59c906-04da-521d-bda7-7f71b9f9e01c
  claude_code_matches() { # $1 = matcher;$2 = 工具名(Claude Code 文件的三條規則;正規式用 jq 的 test —— 一樣不錨定,本檔的形狀只用 ^ . + $)
    jq -en --arg m "$1" --arg t "$2" '
      if ($m == "" or $m == "*") then true
      elif ($m | test("^[A-Za-z0-9_|, -]+$")) then ([$m | splits("[|,]") | gsub("^ +| +$"; "")] | index($t)) != null
      else ($t | test($m)) end' >/dev/null
  }
  VIEW_JSON="$REPO_ROOT/.claude/settings.json"
  VIEW_GROUP=$(jq -c '[.hooks.PreToolUse[] | select(any(.hooks[]; .command | test("--group '"$P_GROUP"'( |$)")))][0]' "$VIEW_JSON")
  VIEW_MATCHER=$(jq -r '.matcher // ""' <<<"$VIEW_GROUP")
  VIEW_CMD=$(jq -r '.hooks[0].command // ""' <<<"$VIEW_GROUP")
  OLD_MATCHER='mcp__claude-artifacts__publish_version|mcp__claude-artifacts__publish_files|mcp__claude-artifacts__edit_version|mcp__claude_ai_Claude_Docs__batch|mcp__claude_ai_Claude_Docs__update|mcp__claude_ai_Claude_Docs__create'
  for TN in "$REAL_DOCS"__update "$REAL_DOCS"__batch "$REAL_DOCS"__create mcp__claude_ai_Claude_Docs__update mcp__claude-artifacts__publish_version; do
    if claude_code_matches "$VIEW_MATCHER" "$TN"; then EXIT=2; STDERR_TEXT="派到"; else EXIT=0; STDERR_TEXT="設定檔 matcher 派不到:$VIEW_MATCHER"; fi
    expect_block "設定檔:$TN → 派到檢視頁發布閘那一組" "派到"
  done
  for TN in "$REAL_DOCS"__read "$REAL_DOCS"__query mcp__claude-artifacts__create_from_type mcp__claude-code-remote__create_session; do
    if claude_code_matches "$VIEW_MATCHER" "$TN"; then EXIT=2; STDERR_TEXT="不該派卻派到"; else EXIT=0; STDERR_TEXT=""; fi
    expect_pass "設定檔:$TN 不派(只認 batch / update / create 全名結尾)"
  done
  if claude_code_matches "$OLD_MATCHER" "$REAL_DOCS"__update; then EXIT=0; STDERR_TEXT="改前寫法竟派得到"; else EXIT=2; STDERR_TEXT="改前派不到"; fi
  expect_block "對照組:改前寫死全名的 matcher,桌面 app 的 Docs 工具名派不到(BL-467 的病)" "改前派不到"
  run_view_entry() { # 照設定檔那一組的真實命令跑(帶 --group-id;不是上面的舊式 --group)
    local payload
    payload=$(jq -cn --arg tn "$1" --argjson ti "$2" --arg cwd "$REPO_ROOT" \
      '{hook_event_name: "PreToolUse", tool_name: $tn, tool_input: $ti, session_id: "review-page-entry-test", cwd: $cwd}')
    STDERR=$(mktemp "$WORK/stderr.XXXXXX")
    set +e
    printf '%s' "$payload" | (cd "$REPO_ROOT" && env -i HOME="$HOME" TMPDIR="${TMPDIR:-/tmp}" GOVERNANCE_READ_ONLY=1 bash -c "$VIEW_CMD") >"$WORK/entry-stdout" 2>"$STDERR"
    EXIT=$?
    set -e
    STDERR_TEXT="$(cat "$STDERR")$(cat "$WORK/entry-stdout")"; rm -f "$STDERR"
  }
  # 每一種發布工具都跑三面(BL-725):手寫頁擋、產生器的頁、一般頁放行 —— 設定檔 matcher 派得到 + 照設定檔命令經入口真的跑。
  # 工具清單 = 閘自己的那張表(publish-tools)加傳檔與 Docs,表裡多一支而這裡沒有夾具 → 紅並指名(內建 Artifact 就是四個寫死的地方都漏了它)。
  # 產生器的頁:整頁發布的放行;局部改(edit_version)、傳檔、Docs 本來就不准用來送檢視頁 → 擋。
  publish_input() { # $1 = 工具名;$2 = 頁面檔。沒有夾具 → 回非 0
    case "$1" in
      *__publish_version) jq -n --rawfile c "$2" '{title: "0.1.0-beta.168", content: $c}' ;;
      *__publish_files) jq -n --arg p "$2" '{title: "0.1.0-beta.168", files: [{as: "index.html", path: $p}]}' ;;
      *__edit_version) jq -n --rawfile c "$2" '{slug: "s", base_version: "v", edits: [{old_text: "a", new_text: $c}]}' ;;
      Artifact) jq -n --arg p "$2" '{file_path: $p, title: "0.1.0-beta.168", icon: "chart"}' ;;
      SendUserFile) jq -n --arg p "$2" '{files: [$p], status: "normal"}' ;;
      *__batch) jq -n --rawfile c "$2" '{batch: [], container: {kind: "project", create: {name: "0.1.0-beta.168", doc: {markdown: $c}}}}' ;;
      *__update) jq -n --rawfile c "$2" '{ref: {object: "node", id: "n"}, payload: $c}' ;;
      *__create) jq -n --rawfile c "$2" '{payload: {markdown: $c}}' ;;
      *) return 1 ;;
    esac
  }
  for TN in $(node -- "$GUARD" publish-tools) SendUserFile "$REAL_DOCS"__batch "$REAL_DOCS"__update "$REAL_DOCS"__create; do
    if ! INPUT_FAKE=$(publish_input "$TN" "$FAKE"); then EXIT=1; STDERR_TEXT="閘的 PUBLISH_TOOL_FIELDS 有 $TN,publish_input 沒有它的夾具"; expect_pass "三面:$TN 有夾具"; continue; fi
    if claude_code_matches "$VIEW_MATCHER" "$TN"; then EXIT=0; STDERR_TEXT=""; else EXIT=1; STDERR_TEXT="設定檔 matcher 派不到:$VIEW_MATCHER"; fi
    expect_pass "三面:設定檔派得到 $TN"
    run_view_entry "$TN" "$INPUT_FAKE"; expect_block "三面:$TN 送手寫的決策頁 → 擋" "檢視頁發布檢查 BLOCKER"
    run_view_entry "$TN" "$(publish_input "$TN" "$WORK/noted.html")"
    case "$TN" in
      *__publish_version|*__publish_files|Artifact) expect_pass "三面:$TN 發產生器的頁 → 放行" ;;
      *) expect_block "三面:$TN 送產生器的頁 → 擋(要整頁發成新的 artifact)" "user-review-page.mjs --page" ;;
    esac
    run_view_entry "$TN" "$(publish_input "$TN" "$WORK/report.html")"
    if printf '%s' "$STDERR_TEXT" | grep -q 'mismatch\|沒登記\|fail-open\|escapes'; then EXIT=1; fi # 派工對不上的放行不算閘判的放行
    expect_pass "三面:$TN 送一般頁 → 放行(閘判的)"
  done
  # 相對路徑也要經入口讀得到(相對 session 的工作目錄)
  FAKE_REL="$(printf '%s' "${REPO_ROOT#/}" | sed 's#[^/]\{1,\}#..#g')$FAKE" # 從 repo 根走到 / 再走進暫存夾
  run_view_entry Artifact "$(jq -n --arg p "$FAKE_REL" '{file_path: $p}')"
  expect_block "三面:Artifact 用相對路徑送手寫的決策頁 → 擋" "不是機器產生的檢視頁"
  case "$VIEW_CMD" in *--group-id*) ;; *) EXIT=1; STDERR_TEXT="設定檔那一組沒帶 --group-id:$VIEW_CMD"; expect_pass "設定檔命令帶 --group-id" ;; esac
  run_view_entry "$REAL_DOCS"__update "$(jq -n '{ref: {object: "node", id: "n"}, payload: "0.1.0-beta.168 發版前檢視"}')"
  expect_block "入口(設定檔命令):桌面 app 的 Docs update 寫發版前檢視 → 擋" "Claude Docs"
  run_view_entry "$REAL_DOCS"__batch "$(jq -n '{batch: [], container: {kind: "project", create: {name: "要你看的項目", doc: {markdown: "# 要你確認"}}}}')"
  expect_block "入口(設定檔命令):桌面 app 的 Docs batch 建「要你確認」的文件 → 擋" "Claude Docs"
  run_view_entry "$REAL_DOCS"__update "$(jq -n '{ref: {object: "node", id: "n"}, payload: "季度目標:三項成果"}')"
  expect_pass "入口(設定檔命令):桌面 app 的 Docs 一般文件 → 放行(另一面)"
  if printf '%s' "$STDERR_TEXT" | grep -q 'mismatch\|沒登記\|fail-open'; then EXIT=2; else EXIT=0; fi
  expect_pass "入口(設定檔命令):放行那一格是閘判的,不是派工對不上的放行"
else
  EXIT=1; STDERR_TEXT="registrations.json 找不到 check_review_page_publish.sh 的 PreToolUse 群組"; expect_pass "入口:找得到派工群組"
fi

git -C "$FX" -c user.email=t@t -c user.name=t commit -q --allow-empty -m later
publish_content "$NOTED"; expect_block "head 過期(之後又有 commit)" "重新產生"

echo
echo "═══ check_review_page_publish: $PASS PASS / $FAIL FAIL ═══"
if [ "$FAIL" -gt 0 ]; then printf "Failed:%b\n" "$FAILED_TESTS"; exit 1; fi
exit 0
