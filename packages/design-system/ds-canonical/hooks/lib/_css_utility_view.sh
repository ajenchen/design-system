#!/bin/bash
# 共用 .css → Tailwind utility 等價視圖(2026-12-19,BL-713;下游 workspace ENG-32 回報:產品 .css 寫死間距 / 字級 / 圓角,三支 hook 0 支出聲)。
#
# 要保證的是「產品寫的樣式值(間距 / 字級 / 圓角)走 DS token」,跟副檔名無關。判準不另寫一份 css 版:
# 把 .css 的宣告換成同義的 utility 寫法,接在同一行後面,交給原本判 .tsx 的同一組判準(layout-space 正規式、
# r3 Pattern 8、utility-registry 的 block 規則)判 —— 規則改了,.css 跟著改。
#
# governance_css_utility_view < text
#   每一行原樣輸出,後面接兩個空白 + 這一行宣告的 utility 等價(沒有就不接)→ 行號不變、原文不變(豁免標記照舊對原文判)。
#   先遮註解再呼叫(註解掉的宣告不算)。
#   @apply 那一行本身就是 utility,原樣交給判準,這裡不動。
#   只換「寫死的值」:var() / theme() / calc() / env() / inherit / auto / 0 不換 —— `padding: var(--layout-space-loose)`、
#   `border-radius: var(--radius-md)` 是 .css 裡用 token 的正確寫法;自訂屬性(--x: 8px,含 @theme 區塊裡的 token 定義)不換,
#   所以 Tailwind 主題入口檔(@import 'tailwindcss' / @theme / @import tokens)沒有誤擋。
#   換法(Tailwind v4 的同義寫法):
#     padding* → p-…;margin* → m-…;gap / row-gap / column-gap / grid-gap → gap-…(每個值各一個)
#       rem:值 × 4 是整數或 .5 → 間距級數 p-N(Tailwind v4 間距一格 = 0.25rem;p-4 = 1rem);其他單位 → p-[值]
#     font-size → text-[值];border-radius / border-*-radius → rounded-[值](每個值各一個)
governance_css_utility_view() {
  python3 -c '
import re, sys
text = sys.stdin.read()
DECL = re.compile(r"(?<![\w-])(padding(?:-(?:top|right|bottom|left|inline|block|inline-start|inline-end|block-start|block-end))?|margin(?:-(?:top|right|bottom|left|inline|block|inline-start|inline-end|block-start|block-end))?|gap|row-gap|column-gap|grid-gap|font-size|border-radius|border-(?:top|bottom)-(?:left|right)-radius|border-(?:start|end)-(?:start|end)-radius)\s*:\s*([^;{}]*)")
NUM = re.compile(r"^-?(\d*\.?\d+)(px|rem|em|%|vh|vw|pt)?$")


def spacing(prefix, value):
    m = NUM.match(value)
    if not m:
        return None
    n, unit = float(m.group(1)), m.group(2) or ""
    if n == 0:
        return None
    if unit == "rem" and (n * 8) == int(n * 8):
        step = n * 4
        return "%s-%s" % (prefix, ("%g" % step))
    return "%s-[%s%s]" % (prefix, ("%g" % n), unit)


def literal(value):
    m = NUM.match(value)
    if not m or float(m.group(1)) == 0:
        return None
    return "%g%s" % (float(m.group(1)), m.group(2) or "")


out = []
for line in text.split("\n"):
    tokens = []
    for d in DECL.finditer(line):
        prop, raw = d.group(1), re.sub(r"\s*!important\s*$", "", d.group(2).strip())
        if re.search(r"\b(?:var|theme|calc|env|min|max|clamp)\(", raw):
            continue
        for v in raw.split():
            if prop.startswith("padding"):
                t = spacing("p", v)
            elif prop.startswith("margin"):
                t = spacing("m", v)
            elif prop.endswith("gap"):
                t = spacing("gap", v)
            elif prop == "font-size":
                lit = literal(v)
                t = "text-[%s]" % lit if lit else None
            else:
                lit = literal(v)
                t = "rounded-[%s]" % lit if lit else None
            if t:
                tokens.append(t)
    out.append(line + ("  " + " ".join(tokens) if tokens else ""))
sys.stdout.write("\n".join(out))
'
}
