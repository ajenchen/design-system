#!/usr/bin/env python3
"""豁免標記的讀取點清點(BL-289):hook 程式碼裡每一處「找豁免標記」的地方,都要追得到過濾過的文字。

用法:python3 marker-read-sites.py <hooks 資料夾> [repo 根]。給了 repo 根,CI 閘與出貨給產品的那幾支(scripts/)也一起點。印出沒過濾或追不到來源的讀取點(檔:行:說明),最後一行印「讀取點 N」。
由 test_hook_integrity_classification.sh 呼叫;有問題的讀取點 → 紅。

為什麼逐點而不是逐檔:逐檔只問「這支檔有沒有用過共用判法」,同一支檔裡另一處直接重讀原始輸入或磁碟原檔也會過。

判法:把 shell 切成一句一句(引號、括號、heredoc 都收完才算一句),照順序記每個變數裝的是哪一種文字 ——
  raw = 從原始輸入取的寫入內容,或磁碟上的檔;clean = 經過 lib/_hook_integrity.sh 的共用判法;都不是 = 跟內容無關。
提到標記名的那一句讀到 raw → 紅;讀不到任何 clean → 也紅(追不到來源不等於沒問題)。一句裡用 ||、&&、; 接起來的幾段,各段分開判。

只認得這幾種寫法,其他寫法不會被數到,也就不會紅:
  shell — 把標記交給 grep / rg / awk / sed / perl / python3 / node、[[ … ]]、case 的樣式、檔內函式、governance_* 共用判法。
  JS — 同一行裡用 test / exec / includes / indexOf / match / matchAll / search / startsWith / split 比標記(直接寫,或先存成單行的 const;replace 只認存成 const 的)。
已知沒數到的:shell 的 ${X#*@foo-allow:};JS 用 let 或物件屬性存比對式、includes( 之後換行、陣列的 .some、const X = 之後換行;同一行一半用 realMarkers、一半直接比原文(整行算過濾過);MARK 沒列的新字尾。
"""
import glob
import os
import re
import sys

ROOT = os.path.abspath(sys.argv[1])
REPO = os.path.abspath(sys.argv[2]) if len(sys.argv) > 2 else ""
MARK = re.compile(r"@?(?<![\w-])(?:[a-z][a-z0-9]*-)+(?:allow|ok|skip|rationale|exempt(?:-next)?|pair)(?![\w-])")
# 共用判法:包起來的那一段就算過濾過;後三個吃命中清單與檔案,自己在裡面判(同一張表在上層測試驗過)
FILTER_CALL = re.compile(r"\$\((?:governance_real_markers|governance_marker_view)\b")
SELF_FILTERING = re.compile(r"\b(?:governance_drop_escaped_hits|governance_spec_head_allows|has_marker)\b")
# governance_mask_comments 的第 2、3 個參數是另一種寫法:只認詞法上的整段註解,自帶等價判法(lib/_comment_mask.sh)
LEXICAL_ALLOW = re.compile(r"governance_mask_comments \"\" \"@[a-z-]+\"")
PATHISH = r"(?:[A-Z0-9_]*(?:FILE|PATH|DISK)[A-Z0-9_]*|rel|file|path)"
READER = r"\b(?:cat|head|tail|sed|awk|[ef]?grep|rg|perl|tr)\b"
# 找字要靠這些;一句裡一個都沒有(只有 echo、printf 或拼訊息)= 教人怎麼寫的說明,不是讀取點
MATCHER = re.compile(r"\b(?:[ef]?grep|rg|awk|sed|perl|python3|node|case|governance_\w+)\b|\[\[")
# `@x-allow: <理由>`:教人怎麼寫的說明,不是比對式
PLACEHOLDER = re.compile(r"@?(?:[a-z][a-z0-9]*-)+(?:allow|ok|skip|rationale|exempt(?:-next)?|pair):? ?(?:[a-z-]+ )?<")


def ANCHORED(mark, code):
    """比對式自己把標記錨在「行首就是 //」:等於共用判法的行首那一種,字串或說明文字裡的進不來。"""
    seen = len(re.findall(re.escape(mark), code))
    return seen > 0 and seen == len(re.findall(r"\^\[\[:space:\]\]\*//\[\[:space:\]\]\*" + re.escape(mark), code))


# 每一處提到都要符合完整格式(行首 //、已宣告的 trait、存在的範例、理由),不符合就擋:提到不等於放行
STRICT = {("check_story_invariants.sh", "@story-trait-rationale")}
# 讀對話、派工單或簡報文字的四支:那裡沒有註解,標記本來就是一句話裡的字
CHAT = {"check_audit_sample_escape.sh", "check_codex_brief_invariants.sh", "check_codex_collab_5step.sh", "check_propose_discipline.sh"}
# 清點額度與空理由的兩支:讀 governance_countable_escape_markers,上層測試的「計數端」那一列驗
COUNT = {"check_escape_marker_abuse.sh", "lib/_micro_geometry.sh"}
# 一句裡同時餵原文與過濾後文字的:點名標記是對哪一個變數找的,那個變數要 clean,而且真的餵進這一句
NAMED_SOURCE = {
    ("check_consumer_code_quality.sh", "@shadcn-alias-ok"): "MARKED",
    ("check_consumer_code_quality.sh", "@any-allow"): "MARKED",
    ("check_consumer_code_quality.sh", "@columns-allow"): "MARKED",
    ("check_story_invariants.sh", "@anatomy-exempt-next"): "TMP",
}
# 不是 shell 的兩支:檔頭逐行錨定註解記號(benchmark-citation)、由 check_item_list_gap.sh 先過濾再餵(tsx-governance-analysis)
MJS = {"lib/benchmark-citation.mjs", "lib/tsx-governance-analysis.mjs"}

# scripts/ 底下不走 lib/real-marker.mjs 的:各自的判法已經只認註解裡的標記
JS_OWN = {
    "scripts/governance-check.mjs",  # 隨套件單獨出貨,帶一份逐字相同的正規式(上層測試比對)
    "scripts/lib/real-marker.mjs",  # 共用判法本身
    "scripts/lib/product-workspaces.mjs",  # 比對式自己帶註解開頭
    "scripts/lint-ds-internal-imports.mjs",  # 讀語法樹裡的註解,標記要在註解或它某一行的開頭
    "scripts/gates/static/story-layer-drift-invariant.mjs",  # 自己拆註解(commentMarkers)
    "scripts/tools/exemption-expiry-invariant.mjs",  # 只收註解開頭的標記,自帶對照組
}


def statements(text):
    """[(起始行, 句子, 給程式讀的 heredoc 內文)];給人看的 heredoc(cat <<EOF)內文不收。"""
    out, i, n, line = [], 0, len(text), 1
    while i < n:
        start, start_line, stack, heredocs, body = i, line, [], [], ""
        while i < n:
            c = text[i]
            top = stack[-1] if stack else ""
            if top == "'":
                if c == "'":
                    stack.pop()
            elif c == "\\":
                if text[i + 1:i + 2] == "\n":
                    line += 1
                i += 2
                continue
            elif c == '"':
                stack.pop() if top == '"' else stack.append('"')
            elif text.startswith("$(", i) or (c == "(" and top != '"'):
                stack.append("(")
                i += 1 if c == "$" else 0
            elif c == ")" and top == "(":
                stack.pop()
            elif top != '"':
                if c == "'":
                    stack.append("'")
                elif c == "#" and (i == start or text[i - 1] in " \t\n;("):
                    end = text.find("\n", i)
                    text = text[:i] + " " * ((n if end < 0 else end) - i) + (text[end:] if end >= 0 else "")
                elif text.startswith("<<", i) and not text.startswith("<<<", i):
                    found = re.match(r"<<-?\s*(['\"]?)(\w+)\1", text[i:])
                    if found:
                        heredocs.append(found.group(2))
                        i += found.end()
                        continue
                elif text.startswith("<<<", i):
                    i += 3
                    continue
            if c == "\n":
                line += 1
                if heredocs:
                    human = re.search(r"\bcat\b[^|]*$", text[start:i].split("<<")[0].split("\n")[-1])
                    for tag in heredocs:
                        end = re.compile(rf"^\t*{tag}[ \t)]*", re.M).search(text, i + 1)
                        stop = end.start() if end else n
                        body += "" if human else text[i + 1:stop]
                        line += text.count("\n", i + 1, stop) + 1
                        i = text.find("\n", stop)
                        i = n if i < 0 else i
                        if ")" in (end.group(0) if end else "") and stack:
                            stack.pop()
                    heredocs = []
                # `\`、管線、&& / || 接下一行;case 的 `x)` 不進堆疊
                if "'" not in stack and '"' not in stack and "(" not in stack and not re.search(r"(?:\||&&)\s*$", text[start:i]):
                    i += 1
                    break
            i += 1
        out.append((start_line, text[start:i], body))
    return out


def segments(code):
    """[(段落, 前後都在最外層)]:用 ||、&&、; 接起來的一句拆開。字串裡與 [[ … ]] 裡的不拆。"""
    out, stack, start, outer, i = [], [], 0, True, 0
    while i < len(code):
        top, step = (stack[-1] if stack else ""), 1
        if top == "'":
            if code[i] == "'":
                stack.pop()
        elif code[i] == "\\":
            step = 2
        elif code[i] == '"':
            stack.pop() if top == '"' else stack.append('"')
        elif code.startswith("$(", i) or (code[i] == "(" and top != '"'):
            stack.append("(")
            step = 2 if code[i] == "$" else 1
        elif code[i] == ")" and top == "(":
            stack.pop()
        elif top != '"':
            if code[i] == "'":
                stack.append("'")
            elif code.startswith("[[ ", i):
                stack.append("[[")
            elif code.startswith("]]", i) and top == "[[":
                stack.pop()
            elif top != "[[" and (code[i] == ";" or code[i:i + 2] in ("||", "&&")):
                out.append((code[start:i], outer and not stack))
                step = 1 if code[i] == ";" else 2
                start, outer = i + step, not stack
        i += step
    return out + [(code[start:], outer and not stack)]


def case_subjects(parts):
    """{句子索引: 它所在的 case 拿來比的東西}。`case "$X" in` 與底下的樣式是不同句,要接回來才看得出比的是哪一份。"""
    out, stack = {}, []
    for index, (_, code, _) in enumerate(parts):
        shell = re.sub(r"'[^']*'", "''", code)
        if stack:
            out[index] = stack[-1]
        found = re.search(r"(?:^|[\s;(])case\s+(.+?)\s+in(?=\s|$)", shell, re.S)
        ends = len(re.findall(r"(?:^|[\s;])esac\b", shell))
        if found:
            stack.append(found.group(1))
        del stack[max(0, len(stack) - ends):]
    return out


def strip_filtered(code):
    """拿掉 $(governance_real_markers …) 這種整段(括號對稱),回 (剩下的, 有沒有拿掉過)。"""
    hit = False
    while True:
        found = FILTER_CALL.search(code)
        if not found:
            return code, hit
        hit, depth, i = True, 0, found.start() + 1
        while i < len(code):
            depth += {"(": 1, ")": -1}.get(code[i], 0)
            i += 1
            if depth == 0:
                break
        code = code[:found.start()] + code[i:]


def used(code):
    return set(re.findall(r"\$\{?([A-Za-z_]\w*)", re.sub(r"'[^']*'", "''", code)))


def functions(parts):
    """{函式名: (第一句, 最後一句)}(句子的索引;單行函式兩個相同)。"""
    spans = {}
    for index, (_, code, _) in enumerate(parts):
        found = re.match(r"(\s*)(?:function )?(\w+)\(\)\s*\{", code)
        if not found:
            continue
        indent = found.group(1).split("\n")[-1]
        end = index
        if not re.search(r"\}\s*$", code):
            end = next((at for at in range(index + 1, len(parts)) if re.match(rf"{indent}\}}", parts[at][1])), index)
        spans[found.group(2)] = (index, end)
    return spans


class Flow:
    def __init__(self, final=None):
        self.final = final or {}
        self.state = {"HOOK_CONTENT": "clean"}

    def get(self, name, default=""):
        # 函式寫在前面、變數在檔尾才填,或迴圈下一圈才讀到的:用跑完一遍之後的狀態
        return self.state.get(name) or self.final.get(name, default)

    def source(self, code):
        """這一句讀進來的內容:raw / clean / ''(跟內容無關)。"""
        rest, filtered = strip_filtered(code)
        shell = re.sub(r"'[^']*'", "''", rest)
        kinds = {self.get(name) for name in used(rest)}
        if "INPUT" in used(rest) and re.search(r"\.content\b|new_string|\.edits\b", rest):
            kinds.add("raw")
        # < "$檔"、cat / head / sed … "$檔":沒有寫入紀錄的路徑 = 磁碟原檔;暫存檔照寫進去的內容算
        for name in re.findall(rf"(?<!<)<\s*\"?\$\{{?({PATHISH})\b", shell) + re.findall(rf"{READER}[^|\n;]*?(?<!<<<)(?<!<<< )\"\$\{{?({PATHISH})\}}?\"", shell):
            kinds.add(self.get("file:" + name, "raw"))
        kinds |= {self.get("file:" + name) for name in used(rest)}
        if "raw" in kinds:
            return "raw"
        return "clean" if filtered or "clean" in kinds else ""

    def put(self, name, code, reset=False):
        new, old = self.source(code), self.state.get(name, "")
        # 兩個分支各指派一次時取最壞的;整段重新過濾自己才算洗乾淨
        fresh = reset or strip_filtered(code)[1] or not old
        self.state[name] = new if fresh or new == "raw" else (old if old == "raw" else new or old)


def walk(parts, flow, visit=None):
    for index, (line, code, body) in enumerate(parts):
        if visit:
            visit(index, line, code, body)
        shell = re.sub(r"'[^']*'", "''", code)
        for found in re.finditer(r"(?:^|[\s;(])(?:local |export |readonly )?([A-Za-z_]\w*)=", shell):
            flow.put(found.group(1), code)
        for found in re.finditer(r"(?<!2)>\s*\"\$\{?(\w+)\}?\"", shell):
            flow.put("file:" + found.group(1), code.replace(found.group(0), ""), reset=True)
        for found in re.finditer(r"governance_hook_grep_capture (\w+)", shell):
            flow.put(found.group(1), code)
        # while read:讀的是這個迴圈 done 後面餵的那一份
        for found in re.finditer(r"\bread (?:-\w+ )*(\w+)(?: (\w+))?", shell):
            feed = next((c for _, c, _ in parts[index:] if re.match(r"\s*done\b.*<", c, re.S)), "")
            for name in filter(None, found.groups()):
                flow.put(name, feed)
    return flow


def scan(path):
    text = open(path, encoding="utf-8").read()
    parts = statements(text)
    spans = functions(parts)
    subjects = case_subjects(parts)
    final = walk(parts, Flow()).state
    final = walk(parts, Flow(final)).state
    flow, constants, programs, problems, count = Flow(final), {}, {}, [], [0]

    def calls(code):
        shell = re.sub(r"'[^']*'", "''", code)
        return [name for name in spans if re.search(rf"(?<![\w-]){name}(?![\w(=-])", shell)]

    def judge(code, body, index, marks):
        """標記是對哪一種文字找的。標記當參數交給檔內函式的,看那個函式;自己沒有輸入的,看這個函式是誰餵的。"""
        if SELF_FILTERING.search(code + body) or LEXICAL_ALLOW.search(code):
            return "clean"
        named = "|".join([re.escape(mark) for mark in marks] + [rf"\$\{{?{name}\b" for name in constants if constants[name] & marks])
        plain = re.sub(r"'[^']*'", lambda m: m.group(0) if re.search(named, m.group(0)) else "''", code)
        taker = [name for name in calls(code) if re.search(rf"(?<![\w-]){name}\s(?:[^|;&]|\|(?=[^|]))*?(?:{named})", plain)]
        if taker:
            inside = "\n".join(c for _, c, _ in parts[spans[taker[0]][0]:spans[taker[0]][1] + 1])
            return "clean" if SELF_FILTERING.search(inside) else flow.source(inside)
        # 路徑交給內嵌程式的,它可能自己開檔讀原文:要在 NAMED_SOURCE 點名標記是對哪一份找的
        if re.search(rf"\b(?:python3|perl|node)\b", code) and re.search(rf"(?<!<)\"\$\{{?{PATHISH}\}}?\"", re.sub(r"'[^']*'", "''", strip_filtered(code)[0])):
            return "raw"
        kinds = {flow.source(code)}
        if kinds == {""}:
            owner = next((name for name, (first, last) in spans.items() if first <= index <= last), None)
            kinds |= {flow.source(c) for at, (_, c, _) in enumerate(parts) if owner and not spans[owner][0] <= at <= spans[owner][1] and owner in calls(c)}
        return "raw" if "raw" in kinds else ("clean" if "clean" in kinds else "")

    def mix(kind, code, body, index, marks, named):
        """整句判過之後逐段再判:一段過濾過,不代表同一句裡另一段也是。named 都在的那一段已經點名判過。"""
        kinds = {kind}
        names = [re.escape(mark) for mark in marks] + [rf"\$\{{?{name}\b" for name in constants if constants[name] & marks]
        parted = segments(code)
        for part, outer in parted if len(parted) > 1 else []:
            shell = re.sub(r"'[^']*'", "''", part)
            if not re.search("|".join(names), PLACEHOLDER.sub("", part)) or not (MATCHER.search(shell) or calls(part)) or named and named <= used(part):
                continue
            kind = judge(part, body if "<<" in part else "", index, marks)
            if kind or outer:
                kinds.add(kind)
        return "raw" if "raw" in kinds else ("" if "" in kinds else "clean")

    def visit(index, line, code, body):
        pattern = re.match(r"\s*\(?((?:[^\s()|'\"]|'[^']*'|\"[^\"]*\"|\s*\|\s*)+)\)", code) if index in subjects else None
        if pattern and (MARK.search(pattern.group(1)) or used(pattern.group(1)) & set(constants)):
            code = f"case {subjects[index]} in {pattern.group(1)})"
        whole = PLACEHOLDER.sub("", code + body)
        # 沒有 @ 的家族:後面接冒號,或當參數交給檔內的函式,才是標記(不然只是普通的英文詞)
        bare = r"(?<=\s)['\"]?{}['\"]?(?=[\s;)])" if calls(code) or SELF_FILTERING.search(code) else r"{}:"
        marks = {m for m in MARK.findall(whole) if m.startswith("@") or re.search(bare.format(re.escape(m)), whole) or f"{m}:" in whole}
        literal = re.fullmatch(r"\s*(?:local |readonly )?(\w+)=(?:'[^']*'|\"[^$\"]*\")\s*", code) or re.match(r"\s*read -r -d '' (\w+) <<", code)
        if literal and marks:
            constants[literal.group(1)] = marks
            programs[literal.group(1)] = code + body
            return
        carried = used(code) & set(constants)
        for name in carried:
            marks |= constants[name]
            body += programs[name]
        marks = {mark for mark in marks if not ANCHORED(mark, whole) and (path, mark) not in STRICT}
        if not marks or not carried and not calls(code) and not MATCHER.search(re.sub(r"'[^']*'", "''", code)):
            return
        count[0] += 1
        named = {NAMED_SOURCE[(path, mark)] for mark in marks if (path, mark) in NAMED_SOURCE}
        kind = judge(code, body, index, marks) if not named else ("clean" if all("clean" in (flow.get(v), flow.get("file:" + v)) and v in used(code) for v in named) else "raw")
        mixed = mix(kind, code, body, index, marks, named)
        if mixed != "clean":
            problems.append(f"{path}:{line}:{'讀的是沒過濾的原文' if mixed == 'raw' else '追不到讀的是哪一份文字'}({'、'.join(sorted(marks))})")

    walk(parts, flow, visit)
    return problems, count[0]


def scan_js(path):
    """JS 這一側是單行寫法:拿標記(直接寫或存成常數)去比對文字的那一行,要對 realMarkers(…) 的結果比。"""
    lines = [re.sub(r"\s//\s.*$", "", l) if not re.match(r"\s*(?://|\*|/\*)", l) else "" for l in open(path, encoding="utf-8").read().split("\n")]
    family = lambda code: {m for m in MARK.findall(code) if m.startswith("@") or m.endswith("-allow")}
    probe = r"\.(?:test|exec)\(|\.(?:includes|indexOf|match|matchAll|search|startsWith|split|replace)\("
    constants = {}
    for at, code in enumerate(lines):
        found = re.match(r"\s*(?:export )?const (\w+) = (?:/|new RegExp\(|(['\"])@?[a-z-]+:?\2;?\s*$)", code)
        if found and family(code) and not re.search(r"\.(?:test|exec|includes|indexOf)\(", code):
            constants[found.group(1)] = (at, family(code))
    problems, count, seen = [], 0, set()
    for at, code in enumerate(lines):
        marks = set()
        for found in re.finditer(r"/(?:[^/\\\n]|\\.)+/\w*(?=\.(?:test|exec)\()|\.(?:includes|indexOf|match|matchAll|search|startsWith|split)\((?:/(?:[^/\\\n]|\\.)+/|(['\"])(?:(?!\1).)*\1)", code):
            marks |= family(found.group(0))
        for name, (declared, names) in constants.items():
            if at != declared and re.search(rf"\b{name}\.(?:test|exec)\(|(?:{probe})[^)]*\b{name}\b", code):
                marks |= names
                seen.add(name)
        if marks:
            count += 1
            if "realMarkers(" not in code:
                problems.append(f"{path}:{at + 1}:讀的是沒過濾的原文({'、'.join(sorted(marks))})")
    problems += [f"{path}:{constants[name][0] + 1}:追不到讀的是哪一份文字({'、'.join(sorted(constants[name][1]))})" for name in constants if name not in seen]
    return problems, count


problems, total = [], 0
os.chdir(ROOT)
for path in sorted(glob.glob("*.sh") + glob.glob("lib/*.sh")):
    if path in CHAT | COUNT:
        continue
    found, count = scan(path)
    problems += found
    total += count
for path in sorted(glob.glob("*.mjs") + glob.glob("lib/*.mjs")):
    code = "\n".join(l for l in open(path, encoding="utf-8").read().split("\n") if not re.match(r"\s*(?://|\*|/\*)", l))
    if path not in MJS and re.search(r"@(?:[a-z][a-z0-9]*-)+(?:allow|ok|skip)(?::|\\s)", code):
        problems.append(f"{path}:新的 .mjs 讀取點,還沒確認它用哪一種判法")
if REPO:
    os.chdir(REPO)
    for path in sorted(glob.glob("scripts/fork-hook-overrides/*.sh")):
        found, count = scan(path)
        problems += found
        total += count
    for path in sorted(glob.glob("scripts/**/*.mjs", recursive=True)):
        if path.startswith("scripts/tests/") or path in JS_OWN:
            continue
        found, count = scan_js(path)
        problems += found
        total += count
print("\n".join(problems + [f"讀取點 {total}"]))
