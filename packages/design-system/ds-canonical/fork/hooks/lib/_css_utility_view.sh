#!/bin/bash
# 共用 .css → Tailwind utility 等價視圖(2026-12-19,BL-713;下游 workspace ENG-32 回報:產品 .css 寫死間距 / 字級 / 圓角,三支 hook 0 支出聲)。
#
# 要保證的是「產品寫的樣式值(間距 / 字級 / 圓角)走 DS token」,跟副檔名無關。判準不另寫一份 css 版:
# 把 .css 的宣告換成同義的 utility 寫法,接在同一行後面,交給原本判 .tsx 的同一組判準(layout-space 正規式、
# r3 Pattern 8、utility-registry 的 block 規則)判 —— 規則改了,.css 跟著改。
#
# governance_css_utility_view [--colors | --owner-class] < text
#   每一行原樣輸出,後面接兩個空白 + 這一行宣告的 utility 等價(沒有就不接)→ 行號不變、原文不變(豁免標記照舊對原文判)。
#   先遮註解再呼叫(註解掉的宣告不算)。
#   @apply 那一行本身就是 utility,原樣交給判準,這裡不動。
#   只換「寫死的值」:var() / theme() / calc() / env() / inherit / auto / 0 不換 —— `padding: var(--layout-space-loose)`、
#   `border-radius: var(--radius-md)` 是 .css 裡用 token 的正確寫法;自訂屬性(--x: 8px,含 @theme 區塊裡的 token 定義)不換。
#   Tailwind 主題入口檔整份不換,由呼叫端先問 governance_css_theme_entry(見下)。
#   換法(Tailwind v4 的同義寫法):
#     padding* → p-…;margin* → m-…;gap / row-gap / column-gap / grid-gap → gap-…(每個值各一個)
#       rem:值 × 4 是整數或 .5 → 間距級數 p-N(Tailwind v4 間距一格 = 0.25rem;p-4 = 1rem);其他單位 → p-[值]
#     --owner-class 供間距檢查交給同一支結構分類器(_micro_geometry.sh)判:同一塊宣告裡的 display / align-items 與 @apply 一起寫成 class="…",
#       4px / 8px 的 gap 寫成 gap-1 / gap-2、1px 寫成 -px(Tailwind 的同值寫法)—— 同一個值在 .tsx 與 .css 得到同一個判定
#       (2026-12-22:膠囊「inline-flex + 對齊 + gap 4」.tsx 放行、.css 擋下;4px 以外的留白兩種檔都照擋)。
#     --colors 供 r3 Pattern 8 整檔判讀，將明文 hex / rgb(a) 單色轉成對應 utility。
#     font-size 或 font 簡寫裡的字級 → text-[值];border-radius / border-*-radius → rounded-[值](每個值各一個)
#
# governance_css_theme_entry <tool> <file_path> < text(2026-12-19 eng32h 修正輪,BL-713「Tailwind 主題入口檔 … 不擋」「主題入口檔不紅」)
#   回 0 = 這份 .css 是 Tailwind 主題入口檔:有 @import 'tailwindcss'、@theme、或 @import DS 的 tokens(styles/tokens / tokens.css)。
#   只看「自訂屬性與 var() 不換」不夠:入口檔裡也有一般規則(產品實測 apps/chat、apps/platform 的 globals.css 捲軸把手
#   border-radius: 4px),換算後就被擋 —— 舊版綠、新版紅。三支 hook 的 .css 擴充對入口檔一律不做(呼叫端各自決定略過哪一段)。
#   認法是內容本身;Edit 片段沒帶檔頭時讀磁碟上的原檔(Write 與 runner-v1 給的是整檔,不讀磁碟)。
governance_css_theme_entry() {
  local tool="${1:-}" file="${2:-}" text
  local re='@import[[:space:]]+(url\()?["'"'"']?(tailwindcss|@qijenchen/design-system/[^"'"'"'[:space:])]*tokens)|(^|[[:space:];}])@theme([[:space:]{]|$)'
  text=$(cat)
  grep -qE "$re" <<<"$text" && return 0
  if [ "$tool" != "Write" ] && [ "${GOVERNANCE_WRITE_STATE_TRUST:-}" != "runner-v1" ] \
    && [ -n "$file" ] && [ -f "$file" ] && [ ! -L "$file" ]; then
    grep -qE "$re" "$file" 2>/dev/null && return 0
  fi
  return 1
}

governance_css_utility_view() {
  python3 -S -c '
import re, sys
text = sys.stdin.read()
OWNER = "--owner-class" in sys.argv
ALIGN = {"start": "start", "flex-start": "start", "center": "center", "baseline": "baseline"}
DECL = re.compile(r"\s*(padding(?:-(?:top|right|bottom|left|inline|block|inline-start|inline-end|block-start|block-end))?|margin(?:-(?:top|right|bottom|left|inline|block|inline-start|inline-end|block-start|block-end))?|gap|row-gap|column-gap|grid-gap|font(?:-size)?|border-radius|border-(?:top|bottom)-(?:left|right)-radius|border-(?:start|end)-(?:start|end)-radius)\s*:", re.I | re.ASCII)
NUM = re.compile(r"^-?(\d*\.?\d+)(px|rem|em|%|vh|vw|pt)?$")


def spacing(prefix, value):
    m = NUM.match(value)
    if not m:
        return None
    n, unit = float(m.group(1)), m.group(2) or ""
    if n == 0:
        return None
    if OWNER and unit == "px" and n == 1 and value[0] != "-":
        return prefix + "-px"
    if OWNER and unit == "px" and prefix == "gap" and n in (4, 8):
        return "gap-%d" % (n / 4)
    if unit == "rem" and (n * 8) == int(n * 8):
        step = n * 4
        return "%s-%s" % (prefix, ("%g" % step))
    return "%s-[%s%s]" % (prefix, ("%g" % n), unit)


def literal(value):
    m = NUM.match(value)
    if not m or float(m.group(1)) == 0:
        return None
    return "%g%s" % (float(m.group(1)), m.group(2) or "")


def shorthand_size(raw):
    # font: [樣式、字重等] 字級 [/行高] 字族。只取斜線前帶單位的尺寸，沿用 font-size 的判準。
    head, slash, rest = raw.partition("/")
    if slash and ("/" in rest or len(rest.split(None, 1)) < 2):
        return ""
    for word in re.finditer(r"\S+", head):
        size = NUM.fullmatch(word[0].lower())
        if not size or not size[2]:
            continue
        family = head[word.end():].strip()
        if word[0].startswith("-") or (slash and family):
            break
        if not slash and (not family or family[0] in ",0123456789"):
            break
        return "\n" * head.count("\n", 0, word.start()) + word[0]
    return ""


def geometry(prop, value):
    if prop.startswith("padding"):
        return spacing("p", value)
    if prop.startswith("margin"):
        return spacing("m", value)
    if prop.endswith("gap"):
        return spacing("gap", value)
    lit = literal(value)
    return (("text" if prop == "font-size" else "rounded") + "-[" + lit + "]") if lit else None


def declaration_tokens(text, colors):
    # 僅整個值為一個固定色才轉。保留相對色、變數、混色與複合背景。
    prefixes = {"color": "text", "background": "bg", "background-color": "bg",
                "border-color": "border", "fill": "fill", "stroke": "stroke"}
    n = r"[+-]?(?:[0-9]*\.)?[0-9]+%?"
    rgb = rf"(?:{n}\s*,\s*{n}\s*,\s*{n}(?:\s*,\s*{n})?|{n}\s+{n}\s+{n}(?:\s*/\s*{n})?)"
    color = rf"(?:#(?:[a-f0-9]{{3,4}}|[a-f0-9]{{6}}|[a-f0-9]{{8}})|rgba?\(\s*{rgb}\s*\))"
    decl = re.compile(rf"\s*([a-z-]+)\s*:\s*({color})\s*(?:!\s*important\s*)?", re.I | re.ASCII)
    # 只在宣告邊界分段。字串、函式、屬性選擇器及自訂屬性內的區塊不另起宣告。
    delimiters = re.compile(r"\"(?:[^\"\\]|\\.)*(?:\"|$)|\x27(?:[^\x27\\]|\\.)*(?:\x27|$)|\\.|[()\[\]{};]|\Z", re.S)
    stack = []
    tokens, nested = {}, []
    blocks, owners = [set()], {}  # 每一塊宣告自己的 display / align-items / @apply;哪一行的值屬於哪幾塊
    start = line = 0
    for match in delimiters.finditer(text):
        mark = match[0]
        if mark in ("(", "[") or (mark == "{" and (stack or re.match(r"\s*--", text[start:match.start()]))):
            if not stack:
                inner = match.start()
            stack.append({"(": ")", "[": "]", "{": "}"}[mark])
        elif stack and mark == stack[-1]:
            stack.pop()
            if not stack:
                nested.append((inner, match.end()))
        elif not stack and mark in ("{", "}", ";", ""):
            d = decl.fullmatch(text, start, match.start()) if colors and mark != "{" else None
            if d and d[1].lower() in prefixes:
                index = line + text.count("\n", start, d.start(1))
                value = re.sub(r"\s+", "_", d[2].lower())
                tokens.setdefault(index, []).append("%s-[%s]" % (prefixes[d[1].lower()], value))
            field = DECL.match(text, start, match.start()) if mark != "{" else None
            if OWNER and mark != "{":
                put = re.compile(r"\s*(display|align-items)\s*:\s*([a-z-]+)\s*(?:!\s*important\s*)?", re.I | re.ASCII).fullmatch(text, start, match.start())
                applied = re.compile(r"\s*@apply\s").match(text, start, match.start())
                if put and put[1].lower() == "display":
                    blocks[-1].add(put[2].lower())
                elif put:
                    blocks[-1].add("items-" + ALIGN.get(put[2].lower(), put[2].lower()))
                elif applied:
                    for index, row in enumerate(text[applied.end():match.start()].split("\n"), line + text.count("\n", start, applied.end())):
                        blocks[-1].update(row.split())
                        if row.split():
                            tokens.setdefault(index, []).extend(row.split())
                            owners.setdefault(index, []).append(blocks[-1])
            if field:
                # BL-713:跨行宣告與同一宣告的多個值也要判。略過函式內部(含變數 fallback)，
                # 不讓 var() / calc() 順便略過旁邊的固定值。行號指向值，保留逐行理由和原文。
                name = field[1].lower()
                offset = field.end()
                raw = text[offset:match.start()]
                if nested:
                    chars = list(raw)
                    for a, b in nested:
                        for i in range(max(a, offset), b):
                            if chars[i - offset] != "\n":
                                chars[i - offset] = "_"
                        # 加引號的字族可緊貼字級或行高，遮掉內容後仍須保留邊界。
                        if name == "font" and text[a] in ("\x22", "\x27"):
                            chars[a - offset] = " "
                    raw = "".join(chars)
                raw = re.sub(r"!\s*important\s*$", "", raw, flags=re.I)
                if name == "font":
                    name, raw = "font-size", shorthand_size(raw)
                # 橢圓圓角可緊貼斜線。字串、函式內部已遮罩，這裡只拆簡寫的兩軸。
                if name == "border-radius" and raw.count("/") == 1:
                    raw = raw.replace("/", " ")
                first = line + text.count("\n", start, offset)
                for index, row in enumerate(raw.split("\n"), first):
                    for word in row.split():
                        token = geometry(name, word.lower())
                        if token:
                            tokens.setdefault(index, []).append(token)
                            owners.setdefault(index, []).append(blocks[-1])
            if mark == "{":
                blocks.append(set())
            elif mark == "}" and len(blocks) > 1:
                blocks.pop()
            nested.clear()
            line += text.count("\n", start, match.end())
            start = match.end()
        elif not stack:
            nested.append((match.start(), match.end()))
    if OWNER:
        # 同一行有好幾塊時,只留每一塊都有的證據(一塊不能借隔壁那一塊的 inline-flex)
        for index, own in owners.items():
            shared = {word for word in set.intersection(*own) if word == "inline-flex" or word == "flex" or word.startswith("items-")}
            tokens[index] = ["class=\"" + " ".join(sorted(shared) + tokens[index]) + "\""]
    return tokens


by_line = declaration_tokens(text, "--colors" in sys.argv)
out = []
for index, line in enumerate(text.split("\n")):
    tokens = by_line.get(index, [])
    # 工具產生的字串要放在 CR 之前，否則 splitlines() 會切出一行無行號的工具字串。
    cr = "\r" if line.endswith("\r") else ""
    out.append((line[:-1] if cr else line) + ("  " + " ".join(tokens) if tokens else "") + cr)
sys.stdout.write("\n".join(out))
' "$@"
}
