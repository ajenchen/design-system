#!/bin/bash
# check_substantive_edit_approval_preflight.sh — Pre-action gate for substantive design edits.
#
# Purpose: PRE-flight 偵測 packages/design-system/src/**.{tsx,ts,css} edit；工程 remediation
# 依 Standing Authorization 執行，產品／UI／UX 真取捨則須有 user 對 exact target + choice 的
# 明確核准（operation digest 為可選佐證，不得強制），否則 P0 BLOCKER(stderr + exit 2)。
#
# 本 hook 是 PRE-action gate(唯一判這件事的地方),
# 在 edit 落地前就攔(propose-only OR exact target-bound decision evidence),
# user 直接糾正(commit 698ff58):「設計決策的東西你應該要先問過我讓我決策吧?為什麼就直接開跑」。
# 避免「edit → stop hook BLOCKER → revert」waste cycle(user 抓 2026-05-12 anti-pattern)。
#
# 對齊 Option 3 hybrid(M32 split 後 (f) ship gate 的 PRE-flight 補位):
# - PreToolUse P0 BLOCKER = pre-action enforcement(本 hook)
# - AI inline self-statement = discipline(M31 Layer A/C marker + 本 hook context)
#
# 對齊:AGENTS.md `# 稽核 canonical` Audit-vs-execute 分權 + M31 Layer A/C + 原 M32(f) ship gate(現住 AGENTS.md `# 稽核 canonical`)。
#
# 規則出處(@implements;scripts/lib/implements-trace.mjs 判逐字):
# @implements AGENTS.md#canonical-decision-authority 「核准 = user 在對話中對 **exact target + choice** 說可」

source "$(dirname "$0")/_log-fire.sh" 2>/dev/null && log_hook_fire
source "$(dirname "$0")/lib/_hook_integrity.sh" 2>/dev/null || {
  printf 'GOVERNANCE_INTEGRITY: hook integrity helper unavailable\n' >&2
  exit 70
}

set -uo pipefail
governance_hook_load_input
governance_hook_require_commands node
TOOL=$(printf '%s' "$INPUT" | jq -r '.tool_name // ""' 2>/dev/null) \
  || governance_hook_integrity_fail 'substantive approval tool extraction failed'
TRANSCRIPT_PATH=$(printf '%s' "$INPUT" | jq -r '.transcript_path // ""' 2>/dev/null) \
  || governance_hook_integrity_fail 'substantive approval transcript extraction failed'
EVENT=$(printf '%s' "$INPUT" | jq -r '.hook_event_name // ""' 2>/dev/null) \
  || governance_hook_integrity_fail 'substantive approval event extraction failed'

# Only PreToolUse
[ "$EVENT" != "PreToolUse" ] && exit 0

# 2026-09-24:本閘原本只認 Edit|Write|MultiEdit,於是用 shell 寫同一個檔案(sed -i / heredoc / tee /
# python open(...,'w'))是**零檢查** —— 閘要保證的性質是「沒有未授權的 DS 原始碼改動」,它實際量的卻是
# 「沒有未授權的編輯工具呼叫」,換個工具兩者就分開(M37 identity substitution)。本 session 的 harness
# 另外指示「檔案改動優先用 shell 而非編輯工具」,兩者相乘等於每次改動都預設從洞裡走過去,而且完全沒有訊號。
# 實證:同一天 subagent 就是走 shell 把 file-item.tsx 的焦點幾何落地的,沒有經過任何授權檢查。
# 修法:Bash 事件也進來,從命令字串抓「同時出現受管路徑與寫入動詞」的情形,fail closed。
# 2026-09-27 更正:Bash 事件沒有 content / new_string,分類器拿不到「改了什麼」(operation text 為空),
# 所以受管產品檔的 shell 寫入**沒有任何 transcript 能放行**,不是「跟走 Edit 一樣要授權」—— 這是刻意的 fail closed:
# 產品程式一律走 Edit / Write 工具(閘看得到內容才能分工程 / UI),shell 寫檔本來就是本分支要堵的洞。
# 測試:tests/test_check_substantive_edit_approval_preflight.sh §18(18k 釘住這個行為)。
# N47 ①(2026-10-07 已修):相對路徑(`cd packages/design-system && sed -i … src/x.tsx`、或 cwd 本來就在
# src 底下)與 `perl -0pi` / `sed -E -i` 這類旗標組合原本認不出 —— 閘量的是「命令字串裡有沒有
# packages/design-system/src/ 這串字」,要保證的是「寫入的檔案在不在受管目錄」(M37)。現在先判寫入動詞,
# 再把每個 .tsx/.ts/.css token 依 payload cwd 與命令裡的 cd / pushd 解析成絕對路徑後判受管;§18g 改為擋。
# N47 ① 複核(2026-10-07):(a) payload cwd 原本在正式入口 scripts/run-provider-hook.mjs 被丟掉,直接呼叫 hook
# 才擋、經入口放行(測試繞過入口 = 假綠)→ 入口改為轉交驗證過的 cwd;(b) 同族寫法補齊:`bash -c` / `sh -c` 內層、
# `git checkout|restore -- 路徑`、rsync / install、pathlib write_text / write_bytes、prettier --write / eslint --fix,
# 以及 find / git ls-files / 格式化工具的「目錄參數」(落在受管範圍內或其祖先就算)。§18m 每種寫法各一條。
# N47 ① 複核二(2026-10-07):套補丁(`git apply 檔`、`patch -p1 < 檔`、`git am 檔`)指令字串裡沒有 .tsx 字樣,原本
# 算不出目標而放行 —— 先把補丁寫到不受管的暫存檔再套用,就繞過本閘。現在讀補丁的 diff 標頭算目標(讀不到就保守擋
# 受管根目錄);`git apply --check / --stat` 不寫檔,不算。heredoc 主體若只是給 cat / tee 寫進筆記的資料,裡面提到的
# .tsx 不再算寫入目標(N47 ④ 同族);給 shell / 直譯器 / 套補丁的 heredoc 照舊掃。§18o。
# BL-222(2026-12-03):目標只算「真的會寫到的路徑」—— `git add <src> && git commit -F - <<heredoc`、寫 $TMPDIR 的
# heredoc 與 `git add <src>` 同一行、整批複製 node_modules(來源裡 @qijenchen/design-system 是符號連結;
# apps/template/node_modules 是相依套件)都不寫受管檔,原本被當成寫入擋下。修法在 approval-evidence.mjs:不寫工作目錄
# 的指令段(git add / commit / diff / log / show、cat、grep …,整條管線都是這類才算)只算它自己的重導目的地;提交訊息的
# heredoc(`git commit -F -`、`-m "$(cat <<EOF"`)是資料;複製時目的地那一層要對照來源(連結 / 不存在不算寫);開頭
# `cd <目錄> &&` 且後面只有 && 串接時只在該目錄解析。下方 GOVERNED_PATHS 另把 DS 套件以外的 node_modules 排除。
# 真的寫入(重導 / sed -i / tee / cp 檔進 src / git checkout|restore / 套補丁)判法不變,§18q 兩面釘住。
# BL-274(2026-12-06):唯讀與把檔名寫進別的檔不算改那個檔(approval-evidence.mjs#bashCommandWriteAnalysis):
# 只在引號 / 指令替換 / 註解外面切段(`grep 'a\|b'` 不再切穿);cut / sort / uniq / jq / sed -n 只印 / awk 只 print /
# eslint 不帶 --fix 等只輸出到標準輸出的指令只算重導目的地;for 迴圈的清單在迴圈本體不寫它時是被讀的檔名;node / python
# 腳本(heredoc、-e / -c)只算寫檔呼叫的目的地(讀不懂 → 照舊逐字掃);開頭的 `emulate sh` / `set -e` / `export X=…` 不再讓
# cd 失效(協調者實測:副本裡的寫入被擋,同一個寫入走 Edit 照設計延後),cd 到判定當下能進去的目錄後接 `;` / 換行也只在那裡
# 執行;`bash -c '<指令>'` 拆開判(-c 之後還有參數、或用到位置參數 / eval / source → 照舊逐字掃)。
# 規格核對(同日)之後收窄:sed 的 -i 放在任何位置都算寫;「還原成已提交內容」(git checkout HEAD -- / restore --source=HEAD /
# show HEAD:x > x)整條撤回 —— 產品檔還原成 HEAD 仍要核准(放行只限唯讀、寫暫存 / 筆記這類有證據的窄情形);
# 直譯器腳本的動態寫法(Function / vars / __builtins__ / 計算出的名稱呼叫 …)一律讀不懂。
# 同時補漏擋(兩面對照組抓到的):動詞緊接在引號後面(`bash -c "sed -i …"`)、sed 腳本的 w 指令、sort -o、uniq 的輸出檔。
# §18s / §18u 兩面釘住。
# 同意句的判定(點名 + 直答、點名待辦、中途送來的訊息)在同一個 lib 的分類器,§18t。
# BL-764 / BL-796 / BL-229(2026-12-22,§19):受管 = 路徑長相 + 真的在某一份 repo 工作樹裡(暫存資料夾的測試夾具不算);同一條指令
# 先給字面值的變數代回去再判;迴圈清單的 $( ) 與 find -exec 只跑唯讀指令時不算整批寫入;補上 `>&` / `1<>` / `=>` / `2>` / `&>>` /
# `--output=` / `-fprint` / `ln` 與「目的地由迴圈變數決定」(`> "$f"`、`> "./$f"`、`> "$PWD/$f"`、`> <目錄>/$f`)這幾種漏擋。
# BL-1268(2026-12-26,§21):`git stash pop / apply / branch` 照那一筆暫存動到的檔判(問 git,只讀);`git` 後面夾全域選項(`-c`、`--no-pager`)的
# apply / am / checkout / restore 照樣認;補丁檔是同一則指令前面才寫的 → 不照磁碟上的舊內容判;`&&` 後面、if 或函式裡給值的變數也代進去判(只加不減)。
# cherry-pick / merge / rebase / switch 不在此列:寫進來的是已經提交過、看得到紀錄的內容。
# BL-1604(2027-01-01,§22):`git checkout HEAD -- $(…)` / `-- $F` / `--pathspec-from-file`、`git restore $(…)` 還原哪些檔由指令、變數或清單決定 → 算得出是哪些檔就只算那些,算不出來才算整批寫入;
# 「算得出」= 整則指令每一段都在認得的清單裡、而且給值的那一段一定會跑到(approval-evidence.mjs `readShellState`、`PRODUCERS`、`FILTERS`),認不得的一律算整批;
# 用 `$'…'`、`$"…"` 拆開的檔名換成一般引號再判一次。兩者都只多擋。
# 已知漏擋(照實):目的地整個或目錄那一段是由指令替換指派的變數(`f=$(…); … > "$f"`、`ROOT=$(git rev-parse --show-toplevel); … > "$ROOT/$f"`)、
# 執行時才組出來的路徑(eval、printf 組字)。判準看的是指令文字,這幾種的值要跑了才知道。
# 清單由指令產生的迴圈裡,只認重導到迴圈變數;`| tee "$f"`、`cp <檔> "$f"`、`mv "$f.new" "$f"`、變數帶改寫的 `> "${f%.tsx}.tsx"` 仍看不到。
# 還原在函式裡、要還原的目錄是函式參數(`g(){ git restore "$1"; }; g packages`),以及沒有 `--` 又看不出是檔案還是提交的(`git checkout $(cat 清單)`、`git checkout "$@"`)也看不到。
# 刻意不涵蓋:刪除(rm / git rm / find -delete)—— Edit / Write 工具無法刪檔,擋下就沒有任何授權途徑可走,
# 屬於另一個政策問題,見 historical-bugs.md「M37 第十二種形狀」(待辦總帳 N47)那一段。
# N20(裸子字串誤擋純讀)2026-09-29 已修,見下方 bash_cmd_writes;§18f 改為放行期望。

# 命令字串裡有沒有「會寫檔」的動作。回 0 = 有。
bash_cmd_writes() {
  local c="$1" n re rest re_verb re_inplace_sed re_sort_out re_uniq_out re_xargs_writer re_inplace_perl re_redirect re_output_option target re_open re_git_options re_git_tree re_git_patch re_fixer re_prettier_w re_sed_w lead lead_cmd
  # 動詞前面的分隔也認引號:`bash -c "sed -i …"`、`sh -c 'cp …'` 的動詞緊接在引號後面(BL-274 兩面對照組抓到的漏擋;
  # 只會多叫一次 approval-evidence.mjs 判目標,不會多擋 —— 例如 `echo "cp 是動詞"` 由那裡判成不寫)。
  # 也認 `/` 與 `\`:指令帶路徑或反斜線(`/bin/cp`、`\cp`、`xargs -n2 /usr/bin/uniq`、`xargs -n2 \uniq`)照樣執行那個指令
  # (規格核對 2026-12-16 必修 1 第二輪:原本沒叫 helper,實跑覆寫受管檔)。引號拆開的指令名稱見函式最後一段。
  lead='(^|[[:space:];|&(`"'"'"'/\\])'
  # 動詞要有詞首分隔(行首 / 空白 / ; | & ( ` / \),`git add` 不再命中 `dd`、`ripgrep` 不命中 `cp`。
  # rsync / install 與 cp 同族(複製進目標路徑),N47 ① 複核補上。
  re_verb="${lead}"'(tee|cp|mv|ln|truncate|dd|patch|rsync|install)[[:space:]]'
  [[ "$c" =~ $re_verb ]] && return 0
  # 原地改寫:旗標可以在任何位置、也可以跟其他單字母旗標黏在一起(N47 ①:`perl -0pi`、`sed -E -i`、
  # `sed -Ei`、`perl -i.bak`)。perl 的 -I / -M / -m 會吃掉同一 token 的其餘字元(-Ilib、-Mstrict),不算 i 旗標。
  re_inplace_sed="${lead}"'sed([[:space:]]+[^[:space:];|&]+)*[[:space:]]+(-[A-Za-z]*i|--in-place)'
  [[ "$c" =~ $re_inplace_sed ]] && return 0
  # sed 腳本裡的 w 指令(`s/a/b/w 檔`、`/x/w 檔`、`1w 檔`)把結果寫進檔案(BL-274 兩面對照組抓到的漏擋)
  re_sed_w="${lead}"'sed[[:space:]][^|;&]*(/|[0-9$;{}"'"'"'[:space:]])w[[:space:]]'
  [[ "$c" =~ $re_sed_w ]] && return 0
  # sort -o / --output 與 uniq 的第二個檔名是輸出檔(BL-274 規格核對 N1:改前就漏,前置篩沒認出寫入、helper 不會被叫)
  re_sort_out="${lead}"'sort([[:space:]]+[^[:space:];|&]+)*[[:space:]]+(-[A-Za-z]*o|--output)'
  [[ "$c" =~ $re_sort_out ]] && return 0
  re_uniq_out="${lead}"'uniq([[:space:]]+-[^[:space:];|&]+)*[[:space:]]+[^-[:space:];|&<>][^[:space:];|&<>]*[[:space:]]+[^-[:space:];|&<>]'
  [[ "$c" =~ $re_uniq_out ]] && return 0
  # xargs 把檔名接在 uniq 後面:第二個檔名成了輸出檔,上一條看不到那些參數(規格核對 2026-12-16 必修 1:
  # `git ls-files src | xargs -n2 uniq` 沒有重導,改前改後都沒叫 helper)。第二輪同族:指令前面可以是路徑(`/usr/bin/uniq`),
  # 上面動詞清單的指令接在 xargs 後面、自己沒帶參數時(`xargs -n2 cp`、`xargs -n2 mv`,改前就漏)也一樣只靠 xargs 給的檔名寫。
  re_xargs_writer="${lead}"'xargs[[:space:]]([^|;&]*[[:space:]/\\])?(uniq|tee|cp|mv|ln|truncate|dd|patch|rsync|install)([[:space:]]|$)'
  [[ "$c" =~ $re_xargs_writer ]] && return 0
  re_inplace_perl="${lead}"'(perl|ruby)([[:space:]]+[^[:space:];|&]+)*[[:space:]]+-[0-9]*[a-hj-ln-zA-HJ-LN-Z]*i'
  [[ "$c" =~ $re_inplace_perl ]] && return 0
  # git 把版本庫內容寫回工作目錄:`git checkout <rev> -- <路徑>`、`git restore <路徑>`(N47 ① 複核)
  # git 與子指令中間可以夾全域選項(`git -c a=b apply`、`git --no-pager checkout …`;BL-1268)
  re_git_options='([[:space:]]+(-[Cc][[:space:]]+[^[:space:]]+|-[pP]|--[a-z][a-z-]*(=[^[:space:]]+|[[:space:]]+[^-[:space:]][^[:space:]]*)?))*'
  re_git_tree="${lead}git${re_git_options}"'[[:space:]]+(checkout|restore)([[:space:]]|$)'
  [[ "$c" =~ $re_git_tree ]] && return 0
  # 套補丁:`git apply` / `git am`(`patch` 已在上面的動詞清單)。寫到哪些檔看補丁內容,由
  # approval-evidence.mjs#bashCommandWriteTargets 讀補丁標頭算(N47 ① 複核二,2026-10-07;改前 `git am` 完全沒認)。
  # `git stash pop / apply / branch` 同一類:寫回哪些檔由同一支問 git(BL-1268;改前完全沒認)
  re_git_patch="${lead}git${re_git_options}"'[[:space:]]+(apply|am|stash[[:space:]]+(pop|apply|branch))([]"'"'"'`;|&)}[:space:]]|$)'
  [[ "$c" =~ $re_git_patch ]] && return 0
  # 格式化 / 自動修正工具就地改寫:prettier --write / -w、eslint --fix、biome --write / --apply、stylelint --fix
  re_fixer='(^|[[:space:]])(--write|--fix|--apply|--apply-unsafe)([[:space:]=]|$)'
  [[ "$c" =~ $re_fixer ]] && return 0
  re_prettier_w="${lead}"'prettier([[:space:]]+[^[:space:];|&]+)*[[:space:]]+-w([[:space:]]|$)'
  [[ "$c" =~ $re_prettier_w ]] && return 0
  # 腳本語言的寫檔 API(node fs / python pathlib、shutil、os)
  case "$c" in
    *"git apply"*|*"writeFileSync"*|*"outputFileSync"*|*"fs.write"*|*"writeFile"*|*"appendFile"*|*"copyFile"*) return 0 ;;
    *"write_text"*|*"write_bytes"*|*"shutil.copy"*|*"shutil.move"*|*"os.rename"*|*"os.replace"*) return 0 ;;
  esac
  # 腳本語言的寫檔開檔:open(..., 'w' / "w" / 'a' / 'wb' …)
  re_open="open\([^)]*['\"](w|a)[b+]*['\"]"
  [[ "$c" =~ $re_open ]] && return 0
  # 寫檔選項:git diff / log / show 的 --output、find 的 -fprint 一族(BL-229:原本單獨出現時這裡就放行)
  re_output_option='(^|[[:space:]])(--output(-file)?|-fprint|-fprint0|-fprintf|-fls)([[:space:]=]|$)'
  [[ "$c" =~ $re_output_option ]] && return 0
  # 重導:每一個 `>` 都看它後面接什麼 —— fd 複製 / 關閉(`2>&1`、`>&-`)與 /dev/… 不是寫檔,其餘都算「可能寫」,交給 node 那支
  # 照引號規則算實際寫到哪(引號裡的 `=>` / `->` 在那裡判成不寫,只多一次呼叫)。BL-229(2026-12-22):原本排除前面是數字 / & / = / - / <
  # 的 `>`,於是 `2>檔`、`&>>檔`、`1<>檔`、`foo=>檔`、`>& 檔` 寫受管檔都在這裡放行。逐個檢查,不因第一個是 /dev/null 就放過後面的。
  re_redirect='>[>|]?(&?)[[:space:]]*([^[:space:]]*)(.*)$'
  rest="$c"
  while [[ "$rest" == *'>'* ]]; do
    rest=">${rest#*'>'}"
    [[ "$rest" =~ ^$re_redirect ]] || break
    target="${BASH_REMATCH[2]}"
    case "${BASH_REMATCH[1]}$target" in
      '&'[0-9-]*|/dev/*|'&/dev/'*) rest="${target}${BASH_REMATCH[3]}" ;;
      *) return 0 ;;
    esac
  done
  # 引號拆開的指令名稱(`'cp' a b`、`u"niq" a b`、`c''p`)照樣執行那個指令,上面只看原字串認不出(改前就漏;
  # 規格核對 2026-12-16 必修 1 第二輪同族)。只拿掉「裡面全是字母數字與 _ . / -」的引號(`'cp'` → cp),
  # 而且只認指令位置(行首、; | & ( ` 換行之後)—— 第一版把引號全拿掉、任何位置都認,grep 樣式 `"a\|install"`、
  # `'x|truncate'`、`grep -n "install" $F` 看起來就像指令,歷史指令重放有 2 筆純讀取因此新擋(兩面對照組 18x36)。
  # 不含引號與反斜線的指令(多數)不多開行程;sed 一次掃完,與長度成正比(bash 3.2 的字元集合取代 2 萬字要 65 秒,不能用)。
  case "$c" in *[\"\'\\]*) ;; *) return 1 ;; esac
  n=$(printf '%s\n' "$c" | LC_ALL=C sed -E -e 's#\$(['"'"'"])#\1#g' -e "s#'([A-Za-z0-9_./-]*)'#\\1#g" -e 's#"([A-Za-z0-9_./-]*)"#\1#g' -e 's#\\##g')
  lead_cmd='(^|[;|&(`'$'\n''])[[:space:]]*'
  for re in "$re_verb" "$re_inplace_sed" "$re_sed_w" "$re_sort_out" "$re_uniq_out" "$re_xargs_writer" \
    "$re_inplace_perl" "$re_git_tree" "$re_git_patch" "$re_prettier_w"; do
    re="${lead_cmd}${re#"$lead"}"
    [[ "$n" =~ $re ]] && return 0
  done
  return 1
}

case "$TOOL" in
  Edit|Write|MultiEdit) ;;
  Bash)
    BASH_CMD=$(printf '%s' "$INPUT" | jq -r '.tool_input.command // ""' 2>/dev/null) \
      || governance_hook_integrity_fail 'substantive approval bash command extraction failed'
    # 寫入動詞:涵蓋原地編輯、重導、複製移動、以及腳本語言的寫檔呼叫。
    # 2026-09-29(待辦總帳 N20):原本用裸子字串比對,`*">"*` 命中 `2>/dev/null` / `2>&1` 的 fd 重導、`*"dd "*` 命中
    # `git add`,純讀取被當成寫檔擋下(測試 §18f 釘過現況)。改成:動詞要有詞首分隔(行首 / 空白 / ; | & ( `),
    # 重導只算「不是 fd 重導(2>、&>、>&)、不是箭頭或比較(=>、->、<>)、目標不是 /dev/…」的 `>` / `>>`,而且逐個檢查
    # (`cmd >/dev/null; echo x > a.tsx` 第一個是 /dev/null 也不能放過第二個)。
    # 純讀取一律放行(絕大多數 Bash 呼叫走這條);有寫入才往下解析路徑。
    bash_cmd_writes "$BASH_CMD" || exit 0
    ;;
  *) exit 0 ;;
esac

APPROVAL_HELPER="$(dirname "$0")/lib/approval-evidence.mjs"
if [ -L "$APPROVAL_HELPER" ] || [ ! -f "$APPROVAL_HELPER" ] || [ ! -r "$APPROVAL_HELPER" ]; then
  governance_hook_integrity_fail 'approval evidence helper is unavailable or unsafe'
fi

# MultiEdit/batch payload 的任一 production path 都必須受關；不可用第一個 benign path 遮蔽後續修改。
PATHS=$(printf '%s' "$INPUT" | jq -r '
  [.tool_input.file_path?, .tool_input.path?, .file_path?, .path?,
   (.changed_paths[]?), (.tool_input.changed_paths[]?),
   (.tool_input.edits[]? | .file_path? // .path?)]
  | map(select(type == "string" and length > 0)) | unique[]' 2>/dev/null) \
  || governance_hook_integrity_fail 'substantive approval path extraction failed'

# Bash 事件沒有 file_path 欄位(2026-09-24):路徑改從命令字串抽,否則 PATHS 為空 → 後面判成「無受管路徑」
# 而放行,等於補了 case 卻仍然是洞(M32:寫完閘先問「弄壞它會紅嗎」——這一步沒做就會假綠)。
if [ "$TOOL" = "Bash" ]; then
  # 路徑解析(cwd / cd / bash -c / 目錄參數)在 approval-evidence.mjs#bashCommandWriteTargets,說明見該處。
  BASH_PATHS=$(printf '%s' "$INPUT" | node "$APPROVAL_HELPER" --bash-write-targets) \
    || governance_hook_integrity_fail 'substantive approval bash write target extraction failed'
  BASH_PATHS=$(printf '%s\n' "$BASH_PATHS" | sort -u)
  PATHS=$(printf '%s\n%s' "$PATHS" "$BASH_PATHS" | grep -v '^$' | sort -u)
fi

# Substantive scope(2026-05-26 extended per user verbatim「未來其他人 fork 也會偏移 / 該程式化的都沒程式化」):
# - DS internal: packages/design-system/src/**.{tsx,ts,css}
# - Consumer fork-user app code: apps/**.{tsx,ts,css} (product-workspace 或任何 fork 的 monorepo apps/)
# - DS source in node_modules(consumer 改 DS 直接 forbidden — 必走 fork 流程):node_modules/@qijenchen/design-system/**
GOVERNED_PATHS=""
while IFS= read -r candidate; do
  [ -z "$candidate" ] && continue
  case "$candidate" in
    packages/design-system/src/*.tsx|packages/design-system/src/*.ts|packages/design-system/src/*.css|*/packages/design-system/src/*.tsx|*/packages/design-system/src/*.ts|*/packages/design-system/src/*.css|apps/*.tsx|apps/*.ts|apps/*.css|*/apps/*.tsx|*/apps/*.ts|*/apps/*.css|node_modules/@qijenchen/design-system/*|*/node_modules/@qijenchen/design-system/*)
      # stories-helpers/ 是 story 專用的示範零件(只被 *.stories.tsx import、不進 barrel、不進產品 API),
      # 與 stories 同一類;2026-09-16 user 對示範工具列說「新增任務按鈕和搜尋框至少要間隔 loose space token」,
      # 落地在 stories-helpers/scene/data-toolbar.tsx 卻被當成產品 SSOT 改動擋下 —— 分類錯位,不是授權缺口。
      # BL-222(2026-12-03):apps/<app>/node_modules 等相依套件裡的 .ts / .d.ts 不是 app 程式碼(整批複製
      # apps/template/node_modules 曾因路徑含 apps/ 被擋);安裝的 DS 套件本身(node_modules/@qijenchen/design-system)照舊受管。
      case "$candidate" in
        node_modules/@qijenchen/design-system/*|*/node_modules/@qijenchen/design-system/*) ;;
        node_modules/*|*/node_modules/*) continue ;;
      esac
      case "$candidate" in
        *.stories.tsx|*.test.*|*.spec.ts|*/scripts/*|*/stories-helpers/*) ;;
        *)
          # BL-764:長相受管、但不在任何一份 repo 工作樹裡(暫存資料夾的測試夾具)→ 不是這道閘的對象。
          # Bash 的目標在 --bash-write-targets 已照同一支判過,這裡只問檔案工具給的路徑。
          if [ "$TOOL" != "Bash" ]; then
            IN_SCOPE=$(node "$APPROVAL_HELPER" --governed-target "$candidate") \
              || governance_hook_integrity_fail 'substantive approval worktree check failed'
            [ "$IN_SCOPE" = "false" ] && continue
          fi
          GOVERNED_PATHS="${GOVERNED_PATHS}${GOVERNED_PATHS:+
}${candidate}" ;;
      esac
      ;;
  esac
done <<EOF
$PATHS
EOF
[ -z "$GOVERNED_PATHS" ] && exit 0

FILE_PATH=$(printf '%s\n' "$GOVERNED_PATHS" | sed -n '1p')
REL_PATH=${FILE_PATH#*/my-project/}

# A provider may legitimately omit transcript evidence. A native pre-tool hook cannot safely infer
# product-vs-engineering intent from source bytes alone, so governed production edits remain blocked
# and must use the provider-neutral runner/hard-gate path. This is missing authority evidence, not a
# request for a human engineering decision. An explicitly supplied transcript that cannot be read is
# an infrastructure fault and must use the reserved integrity result.
if [ -n "$TRANSCRIPT_PATH" ]; then
  if [ -L "$TRANSCRIPT_PATH" ] || [ ! -f "$TRANSCRIPT_PATH" ] || [ ! -r "$TRANSCRIPT_PATH" ]; then
    governance_hook_integrity_fail 'supplied approval transcript is unavailable or unsafe'
  fi
  if ! jq -s -e 'all(.[]; type == "object")' "$TRANSCRIPT_PATH" >/dev/null 2>&1; then
    governance_hook_integrity_fail 'supplied approval transcript is malformed'
  fi
fi

APPROVAL_DECISION="blocked"
APPROVAL_REASON="NO_TRANSCRIPT_EVIDENCE"
APPROVAL_DOMAIN="unknown"
BLOCKED_PATH="$FILE_PATH"
APPROVAL_DECISION="approved"
while IFS= read -r candidate; do
  [ -z "$candidate" ] && continue
  if [ -n "$TRANSCRIPT_PATH" ]; then
    APPROVAL_EVIDENCE=$(printf '%s' "$INPUT" | \
      node "$APPROVAL_HELPER" \
        --transcript "$TRANSCRIPT_PATH" \
        --target "$candidate" \
        --hook-input-stdin 2>/dev/null)
  else
    APPROVAL_EVIDENCE=$(printf '%s' "$INPUT" | \
      node "$APPROVAL_HELPER" \
        --operation-only \
        --target "$candidate" \
        --hook-input-stdin 2>/dev/null)
  fi
    APPROVAL_RC=$?
    case "$APPROVAL_RC" in 0|2) ;; *)
      governance_hook_integrity_fail "approval evidence helper failed with rc=${APPROVAL_RC}"
    esac
    if ! printf '%s' "$APPROVAL_EVIDENCE" | jq -e '
      type == "object"
      and .schemaVersion == 1
      and .kind == "latest-user-design-authorization"
      and (.decision == "approved" or .decision == "blocked")
      and (.decisionDomain == "engineering-remediation"
        or .decisionDomain == "product-ui-ux"
        or .decisionDomain == "unknown")
      and (.target | type == "string" and length > 0)
      and (.targetBinding == null or (.targetBinding | type == "string" and length > 0))
      and (.reasonCode | type == "string" and test("^[A-Z][A-Z0-9_]*$"))
      and (.latestUserMessageSha256 | type == "string" and test("^[0-9a-f]{64}$"))
      and (.decisionMessageSha256 == null
        or (.decisionMessageSha256 | type == "string" and test("^[0-9a-f]{64}$")))
      and (.operationEvidenceSha256 | type == "string" and test("^[0-9a-f]{64}$"))
    ' >/dev/null 2>&1; then
      governance_hook_integrity_fail 'approval evidence helper emitted an invalid contract'
    fi
    APPROVAL_REASON=$(printf '%s' "$APPROVAL_EVIDENCE" | jq -r '.reasonCode') \
      || governance_hook_integrity_fail 'approval evidence reason extraction failed'
    APPROVAL_DECISION=$(printf '%s' "$APPROVAL_EVIDENCE" | jq -r '.decision') \
      || governance_hook_integrity_fail 'approval evidence decision extraction failed'
    APPROVAL_DOMAIN=$(printf '%s' "$APPROVAL_EVIDENCE" | jq -r '.decisionDomain') \
      || governance_hook_integrity_fail 'approval evidence domain extraction failed'
    if [ "$APPROVAL_REASON" = "TRANSCRIPT_UNAVAILABLE_OR_INVALID" ]; then
      governance_hook_integrity_fail 'approval transcript could not be parsed by the evidence helper'
    fi
    if { [ "$APPROVAL_RC" -eq 0 ] && [ "$APPROVAL_DECISION" != "approved" ]; } \
      || { [ "$APPROVAL_RC" -eq 2 ] && [ "$APPROVAL_DECISION" != "blocked" ]; }; then
      governance_hook_integrity_fail 'approval evidence decision did not match helper exit status'
    fi
    if [ "$APPROVAL_DECISION" = "blocked" ]; then
      BLOCKED_PATH="$candidate"
      break
    fi
done <<EOF
$GOVERNED_PATHS
EOF

if [ "$APPROVAL_DECISION" = "approved" ]; then
  exit 0
fi

FILE_PATH="$BLOCKED_PATH"
REL_PATH=${FILE_PATH#*/my-project/}

# 2026-05-15 upgrade per user verbatim:「上述的問題請你務必確實確保永遠他媽不要再給我犯了」
# (governance/memory/feedback_ship_then_revert_anti_pattern.md SSOT)
# Soft warn → P0 BLOCKER on packages/design-system/src/**/*.tsx production substantive without approval。
# BLOCKER:stderr + exit 2 = halt PreToolUse(Edit/Write/MultiEdit)
echo "🚨 BLOCKER: Pre-action gate(check_substantive_edit_approval_preflight,2026-05-15 P0 升級)" >&2
echo "  - 目標: ${REL_PATH}" >&2
echo "  - 範圍: packages/design-system/src production code(substantive SSOT change)" >&2
echo "  - canonical decision evidence: domain=${APPROVAL_DOMAIN}, reason=${APPROVAL_REASON}" >&2
echo "" >&2
if [ "$APPROVAL_DOMAIN" = "engineering-remediation" ]; then
  echo "→ 工程決策已 Standing Authorization；本次只缺 exact target+operation digest 的 trusted" >&2
  echo "  runner/hard-gate evidence。這不是 user engineering decision，也不得向 user 索取核准。" >&2
  echo "  請走同一 canonical governed runner，完成 evidence/readback 後再套用 exact operation。" >&2
  exit 2
fi
echo "→ SSOT-affecting UI/UX edit without verbatim approval = ship-then-revert anti-pattern" >&2
echo "  (governance/memory/feedback_ship_then_revert_anti_pattern.md SSOT)" >&2
echo "" >&2
echo "修法:" >&2
echo "  - 產品／UI／UX 真取捨:先取得 exact target + exact choice，再由可驗證 transcript 重送。" >&2
echo "    用選項題問:題目點名要改的檔、直接問「用哪一個」,選項寫做法。題目寫「要不要 / 是否 / 建議」、或他答完之後又過了" >&2
echo "    上千筆紀錄才改,他點的就認不出來,要照這個寫法重問一次。" >&2
echo "  - 工程 remediation:補可驗證 operation/transcript evidence；provider 無 transcript 能力時走" >&2
echo "    同一 canonical runner + protected hard gate，不向 user 索取工程核准。" >&2
echo "" >&2
echo "「user echo hypothesis」≠「user approve」。" >&2
exit 2
