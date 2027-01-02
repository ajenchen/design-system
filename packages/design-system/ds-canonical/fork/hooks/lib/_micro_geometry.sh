#!/bin/bash
# Shared structural classifier for layoutSpace's mechanically provable fixed micro geometry.
#
# Policy data lives in utility-registry.json. This helper owns the bounded parser used by both the
# layout magic-number gate and the escape-marker ceiling so those gates cannot disagree about
# whether `gap-1` / `gap-2` is an active bypass.

governance_micro_geometry_registry_file() {
  local corpus registry
  corpus="$(governance_corpus_root)" || return 1
  if [ -f "$corpus/packages/design-system/src/tokens/utility-registry.json" ]; then
    registry="$corpus/packages/design-system/src/tokens/utility-registry.json"
  else
    registry="$corpus/references/utility-registry.json"
  fi
  [ -f "$registry" ] && [ -r "$registry" ] && [ ! -L "$registry" ] || return 1
  printf '%s\n' "$registry"
}

governance_micro_geometry_scan() {
  local mode="$1" payload="${2:-}" candidates="${3:-}" root="${4:-}" registry mask_lib
  registry="$(governance_micro_geometry_registry_file)" || return 1
  # JSX 結構解析前的註解遮罩只用 _comment_mask.sh 那一份實作(不在這裡另寫正規式)
  mask_lib="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/_comment_mask.sh"
  [ -f "$mask_lib" ] && [ -r "$mask_lib" ] && [ ! -L "$mask_lib" ] || return 1
  # 豁免標記的 python 讀法唯一一份在 _hook_integrity.sh。hook 進來前都載過;直接叫這支分類器的檢查(story-layer-drift 閘)沒有,這裡自己載
  if [ -z "${GOVERNANCE_REAL_MARKER_PY:-}" ]; then
    # shellcheck source=/dev/null
    . "$(dirname "$mask_lib")/_hook_integrity.sh" || return 1
  fi
  python3 -S - "$mode" "$registry" "$root" "$mask_lib" 3<<<"$payload" 4<<<"$candidates" <<'PY'
import hashlib
import json
import os
import re
import stat
import subprocess
import sys

mode, registry_path, scan_root, mask_lib = sys.argv[1:5]
payload = os.fdopen(3, encoding="utf-8").read()
candidates = os.fdopen(4, encoding="utf-8").read()

with open(registry_path, encoding="utf-8") as source:
    registry = json.load(source)

if (
    not isinstance(registry, dict)
    or registry.get("schemaVersion") != 1
    or registry.get("_meta", {}).get("owner")
       != "packages/design-system/src/tokens/utility-registry.json"
):
    raise ValueError("utility registry identity is invalid")

policy = registry.get("spacing", {}).get("canonical_micro_geometry")
expected_keys = {
    "gap_utilities",
    "alignment_utilities",
    "inline_display_utilities",
    "phrasing_elements",
    "list_container_elements",
    "list_item_elements",
    "list_roles",
    "control_roles",
    "field_group_elements",
    "field_group_roles",
    "field_control_elements",
    "assist_chip_row",
    "tag_row",
    "list_cell",
    "inline_label",
    "chain",
    "title_block",
    "rationale",
    "rationale_path",
    "spec_registered_patterns",
}
if not isinstance(policy, dict) or set(policy) != expected_keys:
    raise ValueError("canonical micro-geometry policy is invalid")

# 規格登記的寫法(2026-11-27,上游判定 H2 + H3 + H4):規格明文叫產品寫的固定間距組合(檔案清單、頁面列表列、
# 浮層清單外框),每筆 = 完整 class 組合 + 鄰近必須出現的 DS 元件 / 結構 + 出處 spec 行號。只有整組對得上才放行,
# 同一行混入別的 magic 不放行;反例(沒 FileItem 的 flex-col gap-2、沒頭像或 Item 零件的 gap-3、
# 不在浮層主體裡的 py-2 清單)照擋。
# 2026-11-27(H32):另登記規則 5 的 gap-4(不同組欄位並排)與 Item 零件組的一列(gap-2);新增兩個條件 ——
# utilities_none(同一行不得有,例:flex-col 排除直排)、direct_children_all + direct_children_min(這一行那個元素的
# 直屬子元素全是清單裡的元件、至少 N 個;用下方的 JSX 結構解析,不靠鄰近 16 行裡數到幾個)。
# 2026-12-01(BL-157,workspace 回報):field_children_min —— 規則 5 欄位列的證據改看結構(is_rule5_field_row):
# 帶這個寫死間距的元素本身是欄位群組(field_group_elements / field_group_roles)、橫排,直屬子元素裡至少 N 個是欄位
# 或包著欄位(field_control_elements)。以前數「這一行往下 16 行內有幾個 <Field」,Combobox 屬性一長第二個欄位就落在範圍外被擋。
# 2026-12-01(BL-158,同族):其餘各條也全部改看 JSX 結構,不再有任何「往下 / 往上 N 行」或「同一行」的證據(M37:行數是代理,
# 屬性一長就誤擋、元素關掉以後的東西還會被算進來)。每一條都對「帶這個寫死間距的元素」(owner:開標籤自己帶著這個寫死間距的那個元素)判:
#   utilities / utilities_any / utilities_none、magic_tokens_exact / _subset —— owner 自己的 class 與寫死間距;
#   owner_any —— owner 的開標籤(`<名字 屬性…`)符合其中一個正規式(取代 same_line_any);
#   subtree_text_all —— owner 開標籤之後、關標籤之前的內容(註解已遮罩)含這些字(例:.map();
#   subtree_components + subtree_min —— owner 自己的零件裡至少 N 個這些元件(own_parts;取代 nearby_components / nearby_all 的 <元件);
#   item_components + item_min —— owner 的清單項(直屬子元素、攤開 Fragment;寫在 {…} 運算式裡的只算 .map( 的回傳,map_item)
#     至少 N 個是這些元件(2026-12-11 BL-166:file-item-list 以前用 subtree_*,子樹任何深度有 FileItem 就放行);
#   item_companions(要配 item_components)—— 清單項不夠時的另一種證據:owner 的直屬子元素有這些元件之一(例:FileUpload),
#     且另有一個直屬子元素(可在 {cond && …} 裡)本身就是這筆登記的清單(同一組條件、不含 item_companions,只接一層);
#     file-item.spec.md「List wrapper 本身不加視覺」:上傳控件到它的清單同包一層 flex-col gap-N(BL-166 規格核對必修 1)。
#   ancestor_any —— owner 的祖先鏈(parent 一路往上)有這些元件之一(取代 ancestor_line_limit 的「往上 24 行」);
#   padded_by —— 不可點、無底色的頁面列，左右留白歸祖先容器。prefix_above —— 前綴比兩行字高，直屬文字欄對前綴置中。
#   direct_children_all + direct_children_min、field_children_min —— 見上。
#   rows_only —— owner 直屬畫出來的東西全部是列(holds_only_rows;種類與名單住 registry list_cell;BL-869)。
#   dialog_opener(要配 direct_children_all)—— 直屬子元素另外要剛好有一個「只開對話框的搜尋框」(is_dialog_opener)。
SPEC_PATTERN_KEYS = {
    "id", "utilities", "utilities_any", "utilities_none", "magic_tokens_exact", "magic_tokens_subset", "owner_any",
    "subtree_text_all", "subtree_components", "subtree_min", "item_components", "item_min", "item_companions", "ancestor_any",
    "direct_children_all", "direct_children_min", "field_children_min", "padded_by", "prefix_above", "dialog_opener", "rows_only", "source",
}
# 整數鍵的 (下限, 上限);field_children_min 下限 2:規則 5 是「並列」,一個欄位不成列
SPEC_PATTERN_INT_KEYS = {"subtree_min": (1, 8), "item_min": (1, 8), "direct_children_min": (1, 8), "field_children_min": (2, 8)}
spec_patterns = policy["spec_registered_patterns"]
if not isinstance(spec_patterns, list) or not spec_patterns:
    raise ValueError("canonical micro-geometry spec patterns are invalid")
for pattern in spec_patterns:
    if (
        not isinstance(pattern, dict)
        or set(pattern) - SPEC_PATTERN_KEYS
        or not {"id", "utilities", "source"} <= set(pattern)
        or (pattern["id"] == "large-prefix-row") != ("prefix_above" in pattern)
        or (pattern["id"] == "page-list-row-contained") != ("padded_by" in pattern)
        or ("padded_by" in pattern and not {"item_components", "utilities_any"} <= set(pattern))
        or ("magic_tokens_exact" in pattern) == ("magic_tokens_subset" in pattern)
        or ("subtree_components" in pattern) != ("subtree_min" in pattern)
        or ("item_components" in pattern) != ("item_min" in pattern)
        or ("item_companions" in pattern and "item_components" not in pattern)
        or ("direct_children_all" in pattern) != ("direct_children_min" in pattern)
        or ("dialog_opener" in pattern and "direct_children_all" not in pattern)
        or pattern.get("rows_only", True) is not True
    ):
        raise ValueError("canonical micro-geometry spec pattern shape is invalid")
    if "prefix_above" in pattern:
        heights = pattern["prefix_above"]
        if (not isinstance(heights, dict) or set(heights) != {"scanning", "scanning-lg", "reading", "reading-lg", "body-caption"}
                or any(type(x) not in (int, float) or not x > 0 for x in heights.values())):
            raise ValueError("canonical micro-geometry prefix heights are invalid")
    for key in SPEC_PATTERN_KEYS - {"id", "source", "prefix_above", "rows_only"} - set(SPEC_PATTERN_INT_KEYS):
        if key in pattern and (
            not isinstance(pattern[key], list) or not pattern[key]
            or any(not isinstance(item, str) or not item for item in pattern[key])
        ):
            raise ValueError(f"canonical micro-geometry spec pattern list is invalid:{pattern.get('id')}:{key}")
    for key, (lower, upper) in SPEC_PATTERN_INT_KEYS.items():
        if key in pattern and (not isinstance(pattern[key], int) or not lower <= pattern[key] <= upper):
            raise ValueError(f"canonical micro-geometry spec pattern bound is invalid:{pattern.get('id')}:{key}")
    if not isinstance(pattern["source"], str) or not pattern["source"]:
        raise ValueError("canonical micro-geometry spec pattern source is invalid")

array_keys = expected_keys - {"assist_chip_row", "tag_row", "list_cell", "inline_label", "chain", "title_block", "rationale", "rationale_path", "spec_registered_patterns"}
for key in array_keys:
    value = policy[key]
    if (
        not isinstance(value, list)
        or not value
        or len(value) != len(set(value))
        or any(not isinstance(item, str) or not item for item in value)
    ):
        raise ValueError(f"canonical micro-geometry list is invalid:{key}")
if any(not isinstance(policy[key], str) or not policy[key] for key in ("rationale", "rationale_path")):
    raise ValueError("canonical micro-geometry rationale is invalid")

# chip.spec.md「一排 assist chip(訊息附件以外)」:the only wrapping row lane. Its gap must be a
# subset of the registry gap utilities, so this lane can never widen what counts as micro geometry.
chip_row = policy["assist_chip_row"]
chip_row_keys = {"gap_utilities", "wrap_utilities", "item_component", "item_variant", "rationale", "rationale_path"}
if not isinstance(chip_row, dict) or set(chip_row) != chip_row_keys:
    raise ValueError("canonical micro-geometry assist_chip_row is invalid")
for key in ("gap_utilities", "wrap_utilities"):
    value = chip_row[key]
    if (
        not isinstance(value, list)
        or not value
        or len(value) != len(set(value))
        or any(not isinstance(item, str) or not item for item in value)
    ):
        raise ValueError(f"canonical micro-geometry assist_chip_row list is invalid:{key}")
if not set(chip_row["gap_utilities"]) <= set(policy["gap_utilities"]):
    raise ValueError("canonical micro-geometry assist_chip_row gap is outside gap_utilities")
for key in ("item_component", "item_variant", "rationale", "rationale_path"):
    if not isinstance(chip_row[key], str) or not chip_row[key]:
        raise ValueError(f"canonical micro-geometry assist_chip_row field is invalid:{key}")
if not re.fullmatch(r"[A-Z][A-Za-z0-9]*", chip_row["item_component"]) or not re.fullmatch(
    r"[a-z][a-z0-9-]*", chip_row["item_variant"]
):
    raise ValueError("canonical micro-geometry assist_chip_row item identity is invalid")

# tag.spec.md「圓角與間距」:「Tag 與 Tag 之間：`gap-1`（4px）」(2026-12-22):直屬畫出來的東西全部是 Tag 的一排。
tag_row = policy["tag_row"]
TAG_ROW_LISTS = {"gap_utilities", "item_wrappers", "overlay_components", "typing_cells"}
if not isinstance(tag_row, dict) or set(tag_row) != TAG_ROW_LISTS | {"item_component", "rationale", "rationale_path"}:
    raise ValueError("canonical micro-geometry tag_row is invalid")
for key in TAG_ROW_LISTS:
    value = tag_row[key]
    if (
        not isinstance(value, list) or not value or len(value) != len(set(value))
        or any(not isinstance(item, str) or not item for item in value)
    ):
        raise ValueError(f"canonical micro-geometry tag_row list is invalid:{key}")
if not set(tag_row["gap_utilities"]) <= set(policy["gap_utilities"]):
    raise ValueError("canonical micro-geometry tag_row gap is outside gap_utilities")
if not isinstance(tag_row["item_component"], str) or not re.fullmatch(r"[A-Z][A-Za-z0-9]*", tag_row["item_component"]) or any(
    not isinstance(tag_row[key], str) or not tag_row[key] for key in ("rationale", "rationale_path")
):
    raise ValueError("canonical micro-geometry tag_row field is invalid")

# scroll-area.spec.md「內層 div 帶內距」、overlay-surface.spec.md「List-as-region」(BL-869):自帶上下 8px 的清單格,判準見 list_cell.rationale。
list_cell = policy["list_cell"]
LIST_CELL_LISTS = {
    "menu_items", "menu_companions", "list_components", "row_parts", "row_elements", "wrappers", "floating_components", "unpainted_members",
}
if not isinstance(list_cell, dict) or set(list_cell) != LIST_CELL_LISTS | {"rationale", "rationale_path"}:
    raise ValueError("canonical micro-geometry list_cell is invalid")
for key in LIST_CELL_LISTS:
    value = list_cell[key]
    if (
        not isinstance(value, list) or not value or len(value) != len(set(value))
        or any(not isinstance(item, str) or not re.fullmatch(r"[A-Za-z][A-Za-z0-9]*", item) for item in value)
    ):
        raise ValueError(f"canonical micro-geometry list_cell list is invalid:{key}")
if any(not isinstance(list_cell[key], str) or not list_cell[key] for key in ("rationale", "rationale_path")):
    raise ValueError("canonical micro-geometry list_cell field is invalid")

# item-anatomy.spec.md「消費元件預設」prefix ↔ content gap 8px(2026-12-22):一行字與它自己的圖示 / 色點(判準見 inline_label.rationale)。
inline_label = policy["inline_label"]
INLINE_LABEL_LISTS = {"gap_utilities", "icon_modules", "glyph_components", "dot_size_utilities", "text_elements"}
if not isinstance(inline_label, dict) or set(inline_label) != INLINE_LABEL_LISTS | {"rationale", "rationale_path"}:
    raise ValueError("canonical micro-geometry inline_label is invalid")
for key in INLINE_LABEL_LISTS:
    value = inline_label[key]
    if (
        not isinstance(value, list) or not value or len(value) != len(set(value))
        or any(not isinstance(item, str) or not item for item in value)
    ):
        raise ValueError(f"canonical micro-geometry inline_label list is invalid:{key}")
if not set(inline_label["gap_utilities"]) <= set(policy["gap_utilities"]) or any(
    not isinstance(inline_label[key], str) or not inline_label[key] for key in ("rationale", "rationale_path")
):
    raise ValueError("canonical micro-geometry inline_label field is invalid")

# layoutSpace.spec.md 總原則 ③ 第 3 條「一串」(2026-12-06,BL-278):判準只住規格,這裡只認寫入檢查拿得出的結構證據(見 chain.rationale)。
chain = policy["chain"]
CHAIN_LIST_KEYS = {
    "seam_utilities", "remove_button_components", "remove_button_flags", "remove_icon_props", "remove_icon_names",
    "framed_utilities", "framed_region_values", "add_row_components", "add_icon_names", "panel_body_components",
}
CHAIN_STR_KEYS = {"remove_icon_module", "rationale", "rationale_path"}
if not isinstance(chain, dict) or set(chain) != CHAIN_LIST_KEYS | CHAIN_STR_KEYS:
    raise ValueError("canonical micro-geometry chain is invalid")
for key in CHAIN_LIST_KEYS:
    value = chain[key]
    if (
        not isinstance(value, list) or not value or len(value) != len(set(value))
        or any(not isinstance(item, str) or not item for item in value)
    ):
        raise ValueError(f"canonical micro-geometry chain list is invalid:{key}")
for key in CHAIN_STR_KEYS:
    if not isinstance(chain[key], str) or not chain[key]:
        raise ValueError(f"canonical micro-geometry chain field is invalid:{key}")
# 縫只有一個預設值(③ 第 3 條:元件規格沒定的 = 8);元件規格定的其他值各自是 spec_registered_patterns,不得藉這一格放寬
if chain["seam_utilities"] != ["gap-2"]:
    raise ValueError("canonical micro-geometry chain seam must be gap-2 only")
for key in ("remove_button_components", "add_row_components", "panel_body_components", "remove_icon_names", "add_icon_names"):
    if any(not re.fullmatch(r"[A-Z][A-Za-z0-9]*", item) for item in chain[key]):
        raise ValueError(f"canonical micro-geometry chain component name is invalid:{key}")

# layoutSpace.spec.md 規則 3「標題塊」(2026-11-27,H26):標題字列 → 它標示的有框內容 = 8 的三種寫法。
title_block = policy["title_block"]
TITLE_BLOCK_LIST_KEYS = {
    "spacing_utilities", "heading_elements", "heading_utilities", "heading_row_button_variants",
    "heading_row_button_forced_text_flags", "heading_row_button_default_text_flags", "heading_row_components",
    "heading_row_text_elements", "heading_row_wrappers", "heading_row_group_wrappers", "bordered_components",
    "bordered_utilities", "bordered_roles", "bordered_region_values", "option_group_components", "option_group_roles",
    "option_group_generic_roles", "option_control_components", "option_control_roles", "option_control_input_types",
    "option_control_wrappers",
}
TITLE_BLOCK_STR_KEYS = {"heading_row_button_component", "rationale", "rationale_path"}
TITLE_BLOCK_OBJ_KEYS = {"bordered_component_frame_props"}
if not isinstance(title_block, dict) or set(title_block) != TITLE_BLOCK_LIST_KEYS | TITLE_BLOCK_STR_KEYS | TITLE_BLOCK_OBJ_KEYS:
    raise ValueError("canonical micro-geometry title_block is invalid")
# 有開關外框參數的有框元件(2026-11-29,BL-036):參數沒寫 = 元件預設(有框);寫了字面 true / false 照 frame_when 判;
# 寫成運算式 = 證明不了有框 → 不算有框內容(不放行)。
frame_props = title_block["bordered_component_frame_props"]
if not isinstance(frame_props, list) or not frame_props:
    raise ValueError("canonical micro-geometry title_block frame props are invalid")
FRAME_PROP_BY_COMPONENT = {}
for entry in frame_props:
    if (
        not isinstance(entry, dict) or set(entry) != {"component", "prop", "frame_when", "source"}
        or not isinstance(entry["component"], str) or not re.fullmatch(r"[A-Z][A-Za-z0-9]*", entry["component"])
        or not isinstance(entry["prop"], str) or not re.fullmatch(r"[a-z][A-Za-z0-9]*", entry["prop"])
        or not isinstance(entry["frame_when"], bool)
        or not isinstance(entry["source"], str) or not entry["source"]
        or entry["component"] in FRAME_PROP_BY_COMPONENT
    ):
        raise ValueError("canonical micro-geometry title_block frame prop entry is invalid")
    FRAME_PROP_BY_COMPONENT[entry["component"]] = (entry["prop"], entry["frame_when"])
for key in TITLE_BLOCK_LIST_KEYS:
    value = title_block[key]
    if (
        not isinstance(value, list) or not value or len(value) != len(set(value))
        or any(not isinstance(item, str) or not item for item in value)
    ):
        raise ValueError(f"canonical micro-geometry title_block list is invalid:{key}")
for key in TITLE_BLOCK_STR_KEYS:
    if not isinstance(title_block[key], str) or not title_block[key]:
        raise ValueError(f"canonical micro-geometry title_block field is invalid:{key}")
# 8 只有一個值:三種寫法都必須是同一個刻度(gap-2 / mt-2 / mb-2),不得藉這一格放寬成別的數字
if {re.sub(r"^[a-z]+-", "", u) for u in title_block["spacing_utilities"]} != {"2"} or not all(
    re.fullmatch(r"(?:gap|mt|mb)-2", u) for u in title_block["spacing_utilities"]
):
    raise ValueError("canonical micro-geometry title_block spacing must be gap-2 / mt-2 / mb-2 only")
if not set(FRAME_PROP_BY_COMPONENT) <= set(title_block["bordered_components"]):
    raise ValueError("canonical micro-geometry title_block frame props name a component outside bordered_components")

allowed_gaps = set(policy["gap_utilities"])
alignments = set(policy["alignment_utilities"])
inline_displays = set(policy["inline_display_utilities"])
phrasing_elements = set(policy["phrasing_elements"])
list_containers = set(policy["list_container_elements"])
list_items = set(policy["list_item_elements"])
list_roles = set(policy["list_roles"])
control_roles = set(policy["control_roles"])
field_groups = set(policy["field_group_elements"])
field_group_roles = set(policy["field_group_roles"])
field_controls = set(policy["field_control_elements"])
chip_row_gaps = set(chip_row["gap_utilities"])
chip_row_wraps = set(chip_row["wrap_utilities"])
list_container_roles = {role for role in list_roles if role == "list"}
list_item_roles = {role for role in list_roles if role == "listitem"}

# This is the exact family recognized by check_layout_space_magic_numbers.sh. Classification is
# intentionally stricter than detection:every magic token on the candidate line must be one of
# the registry-owned gap utilities, so `gap-2 p-4` cannot hide its macro padding.
magic_token_re = re.compile(
    r"(?<![A-Za-z0-9_])(?:"
    r"(?:p|px|py|pt|pb|pl|pr|ps|pe|gap|space-x|space-y|m|mx|my|mt|mb|ml|mr|ms|me)-"
    r"(?:0\.5|[1-9][0-9]?(?:\.[0-9])?)"
    r"|(?:p|px|py|pt|pb|pl|pr|ps|pe|gap|m|mx|my|mt|mb|ml|mr|ms|me)-"
    r"\[[0-9]+(?:\.[0-9]+)?px\]"
    r"|w-\[[0-9]+(?:\.[0-9]+)?px\]"
    r"|grid-(?:cols|rows)-\[[^\]]*[0-9]+px[^\]]*\]"
    r")(?![A-Za-z0-9_.-])"
)
marker_re = re.compile(
    r"@(?:[a-z][a-z-]*-allow|benchmark-unverified(?:-blanket)?|template-customized|"
    r"anatomy-exempt(?:-next)?|overlay-open-skip|layout-space-magic-ok|"
    r"propose-cite-skip|story-(?:trait|split)-rationale)"
)


def has_utility(line, utility):
    return re.search(
        rf"(?<![A-Za-z0-9_-]){re.escape(utility)}(?![A-Za-z0-9_.-])",
        line,
    ) is not None


def has_any_utility(line, utilities):
    return any(has_utility(line, utility) for utility in utilities)


def has_role(line, roles):
    return any(
        re.search(rf"\brole\s*=\s*['\"]{re.escape(role)}['\"]", line)
        for role in roles
    )


# ── JSX 結構(2026-11-27,H26 標題塊 + H32 Item 零件列):需要「直屬子元素 / 上下兄弟」的判定才用。
# 只做有界的標籤樹:註解先換成等長空白(呼叫 _comment_mask.sh 的 governance_mask_comments —— 全庫唯一一份遮罩,
# 先跳過字串再認註解;這裡只為了不把註解裡的 <h3> 當成標籤);
# `<名字` 前一個字是識別字元(useState<string> / Promise<void> 這類型別參數)不算標籤;屬性裡的 {…} 與引號照層數跳過
# (`=>` 的 > 不會被當成標籤結尾)。解析不出來的地方一律當成「沒有這個結構」= 不放行,不會因此多放。
_TAG_RE = re.compile(r"<(/?)([A-Za-z][\w.]*)?")
_tree_cache = {}


def _mask_comments(text):
    done = subprocess.run(
        ["bash", "-c", 'source "$1" && governance_mask_comments', "comment-mask", mask_lib],
        input=text, capture_output=True, text=True, encoding="utf-8",
    )
    if done.returncode != 0 or done.stdout.count("\n") != text.count("\n"):
        raise ValueError("comment mask failed or changed the line count")
    return done.stdout


def _scan_tag_end(text, pos):
    """從屬性區開頭找標籤的 `>`(跳過 {…} 與引號);回傳 (> 的位置, 是否自閉合);找不到回傳 (None, False)。"""
    depth, quote, i = 0, None, pos
    while i < len(text):
        ch = text[i]
        if quote:
            if ch == quote:
                quote = None
        elif ch in "'\"`" and depth == 0:
            quote = ch
        elif ch == "{":
            depth += 1
        elif ch == "}":
            depth = max(0, depth - 1)
        elif ch == ">" and depth == 0:
            return i, text[i - 1] == "/"
        i += 1
    return None, False


def jsx_tree(lines):
    key = id(lines)
    if key in _tree_cache and _tree_cache[key][0] is lines:
        return _tree_cache[key][1]
    text = _mask_comments("\n".join(lines))
    line_starts = [0]
    for m in re.finditer("\n", text):
        line_starts.append(m.end())

    def line_of(offset):
        lo, hi = 0, len(line_starts) - 1
        while lo < hi:
            mid = (lo + hi + 1) // 2
            if line_starts[mid] <= offset:
                lo = mid
            else:
                hi = mid - 1
        return lo

    # cursor / brace:父元素內文裡、子元素之間那幾段字的 { } 層數 —— 子元素寫在 {…} 運算式裡(條件或 .map( 產生)時 in_expr = True
    # open_end / close_start:開標籤的 `>` 與關標籤的 `<` 在遮罩後原文(root["text"])裡的位置 —— node_inner_text 取兩者之間;
    # 沒關上的元素沒有 close_start(內容判不出 = 不放行)。
    # 屬性裡的 JSX(startContent={<span …>}、icon={<X />}、content={<ul …>})另外解析成 props(2026-12-01,BL-158):
    # 它們也是會畫出來的元素、寫死間距常寫在它們身上;props 的最外層元素 parent = 帶這個屬性的元素(祖先鏈接得上),
    # 不算它的直屬子元素(dom_children 不看 props)。帶屬性的元素自己的 attrs 會把這些巢狀元素的原文換成空白 ——
    # 巢狀元素的 className 不再被當成外層元素的 class(以前 `<MenuItem startContent={<span className="… gap-2">}>` 的 gap-2 算在 MenuItem 頭上)。
    root = {"name": None, "attrs": "", "children": [], "parent": None, "open_lines": (-1, -1), "end_line": len(lines), "cursor": 0, "brace": 0,
            "text": text, "open_end": -1, "close_start": len(text)}

    def parse_region(bottom, lo, hi):
        """解析 text[lo:hi];bottom = 這一段最外層元素的容器(檔案根,或某個元素的 props 代理)。標籤結尾超出 hi 就停(不跨出這一段)。"""
        stack = [bottom]
        pos = lo
        while True:
            m = _TAG_RE.search(text, pos, hi)
            if not m:
                break
            start = m.start()
            prev = text[start - 1] if start > 0 else ""
            closing, name = m.group(1) == "/", m.group(2) or ""
            if not closing and prev and re.match(r"[\w$)\].]", prev):
                pos = m.end()
                continue
            # 沒有名字的只有片段 `<>` / `</>`;`a < b`、`i <= n` 的 `<` 不是標籤(2026-12-01,BL-158:以前會被當成片段的開頭、
            # 一路掃到下一個 `>` 甚至掃不到 → 整份檔後面的元素全部沒解析到;workspace AttachmentList.tsx `bytes < 1024` 實例)
            if not name and text[m.end():m.end() + 1] != ">":
                pos = m.end()
                continue
            end, self_closing = _scan_tag_end(text, m.end())
            # 有名字的標籤找不到結尾(或超出這一段)= 解析不出來:這一段到此為止(後面的元素一律當成沒有結構 = 不放行,
            # 不略過它往後找 —— 略過會讓少了它的父元素看起來乾淨而被誤放)
            if end is None or end >= hi:
                break
            parent = stack[-1]
            segment = text[parent["cursor"]:start]
            parent["brace"] = max(0, parent["brace"] + segment.count("{") - segment.count("}"))
            # 子元素寫在哪一個 {…} 運算式裡(2026-12-06,BL-278):記下把層數從 0 推到 1 的那個 `{` 的位置,
            # 判「這個元素本身是不是 .map( 的回傳」用(map_return);只另記位置,不改上面 brace / in_expr 的算法。
            # 跑動中的狀態記在 xdepth / xopen(不能叫 expr_open:那是每個元素自己「寫在哪個運算式裡」的欄位,父元素也有一份)。
            depth = parent.get("xdepth", 0)
            for at in range(parent["cursor"], start):
                ch = text[at]
                if ch == "{":
                    if depth == 0:
                        parent["xopen"] = at
                    depth += 1
                elif ch == "}" and depth > 0:
                    depth -= 1
                    if depth == 0:
                        parent["xopen"] = None
            parent["xdepth"] = depth
            parent["cursor"] = start
            if closing:
                for depth in range(len(stack) - 1, 0, -1):
                    if stack[depth]["name"] == name:
                        for node in stack[depth:]:
                            node["end_line"] = line_of(end)
                            node["close_start"] = start
                            node["end_offset"] = end + 1
                        del stack[depth:]
                        stack[-1]["cursor"] = end + 1
                        break
            else:
                raw_attrs = text[m.end():end]
                node = {
                    "name": name, "attrs": raw_attrs, "children": [], "props": [],
                    "parent": parent.get("host", parent),
                    "open_lines": (line_of(start), line_of(end)), "start_line": line_of(start), "end_line": line_of(end),
                    "in_expr": parent["brace"] > 0, "cursor": end + 1, "brace": 0, "self_closing": self_closing,
                    "open_end": end, "start_offset": start,
                    "expr_open": parent.get("xopen") if parent["brace"] > 0 else None,
                }
                parent["children"].append(node)
                if "<" in raw_attrs:
                    proxy = {"name": None, "children": node["props"], "cursor": m.end(), "brace": 0, "host": node}
                    parse_region(proxy, m.end(), end)
                    own = list(raw_attrs)
                    for prop in node["props"]:
                        if prop.get("end_offset") is not None:
                            for at in range(prop["start_offset"] - m.end(), prop["end_offset"] - m.end()):
                                if own[at] != "\n":
                                    own[at] = " "
                    node["attrs"] = "".join(own)
                if self_closing:
                    node["close_start"] = end + 1
                    node["end_offset"] = end + 1
                    parent["cursor"] = end + 1
                else:
                    stack.append(node)
            pos = end + 1

    parse_region(root, 0, len(text))
    _tree_cache.clear()
    _tree_cache[key] = (lines, root)
    return root


def rendered_kids(node):
    """子元素加上屬性裡的 JSX(props):都會畫在這個元素裡;「直屬子元素」另用 dom_children(不含 props)。"""
    return node["children"] + node.get("props", [])


def node_has_tag_in(node, names):
    return any(child["name"] in names for child in iter_subtree(node))


def iter_subtree(node):
    todo = list(rendered_kids(node))
    while todo:
        child = todo.pop()
        yield child
        todo.extend(rendered_kids(child))


def is_rule5_field_row(node, minimum):
    """layoutSpace 規則 5 的欄位列(橫排 Input Gap;gap-2 同組起迄、gap-4 不同組並列共用這一個判法):
    帶寫死間距的這個元素本身是欄位群組(field_group_elements,或 role 屬於 field_group_roles)、className 是橫排 flex
    (不是 flex-col;flex-wrap 照算橫排),而且直屬子元素裡至少 minimum 個「本身是欄位,或子元素裡有欄位」
    (field_control_elements;一個 Field 包著 input 只算一個)。直屬子元素裡可以另有別的東西(例:fieldset 的 legend),
    只數欄位。看 JSX 結構、不看行數 —— 欄位的屬性多長都一樣;元素關掉以後才出現的欄位不算它的。"""
    attrs = node["attrs"]
    if not (
        has_utility(attrs, "flex") and not has_utility(attrs, "flex-col")
        and (node["name"] in field_groups or has_role(attrs, field_group_roles))
    ):
        return False
    bearing = sum(
        1 for kid, _ in dom_children(node)
        if is_field_control(kid) or any(is_field_control(sub) for sub in iter_subtree(kid))
    )
    return bearing >= minimum


def is_field_control(node):
    """欄位或輸入元件。`DS.` 前綴與子元件(DatePicker.Range)照它的主元件認。"""
    name = (node["name"] or "").removeprefix("DS.")
    return name.split(".")[0] in field_controls


# 不產生 DOM 的包層:<>…</>、<Fragment>、<React.Fragment>(`.map(` 常回傳一個 Fragment 包 <li>)。
# 「直屬子元素」一律攤開這幾種;攤開後的子元素繼承包層的 in_expr(Fragment 寫在 {…} 裡 = 它包的元素也是運算式產生的)。
FRAGMENT_NAMES = {"", "Fragment", "React.Fragment"}


def dom_children(node, in_expr=False):
    """直屬子元素(攤開 Fragment):[(元素, 是否寫在 {…} 運算式裡)]。"""
    out = []
    for kid in node["children"]:
        expr = in_expr or kid["in_expr"]
        if kid["name"] in FRAGMENT_NAMES:
            out.extend(dom_children(kid, expr))
        else:
            out.append((kid, expr))
    return out


def node_inner_text(lines, node):
    """元素開標籤之後、關標籤之前的內容(註解已遮罩);自閉合 = 空字串;沒關上(解析不出結尾)= 空字串 → 判不出 = 不放行。"""
    if node.get("close_start") is None:
        return ""
    return jsx_tree(lines)["text"][node["open_end"] + 1:node["close_start"]]


def has_ancestor(node, names):
    """祖先鏈(parent 一路往上到檔案根)有這些元件之一(`DS.` 前綴照認)。"""
    parent = node["parent"]
    while parent is not None and parent["name"] is not None:
        name = parent["name"]
        if name in names or (name.startswith("DS.") and name[3:] in names):
            return True
        parent = parent["parent"]
    return False


def has_class_attr(node):
    return re.search(r"\bclass(?:Name)?\s*=", node["attrs"]) is not None


def is_semantic_list(lines, node):
    """語意清單(同質列表,列距由清單自己決定):元素本身是 ul / ol 或 role="list"、直排 flex-col,直屬子元素(攤開 Fragment)
    至少兩個 li / role="listitem";或只寫一個,但它本身是 `.map(` 的回傳(map_item;2026-12-11 BL-166 起 —— 以前只看
    「寫在運算式裡、元素內容有 .map(」,`{open && <li/>}` 加上別處的 .map( 就放行)。
    以前數「這一行往下 16 行內的 <li」:li 的內容一長第二個就落在範圍外,清單關掉以後的 li 也會被算進來。"""
    attrs = node["attrs"]
    if not has_utility(attrs, "flex-col") or not (node["name"] in list_containers or has_role(attrs, list_container_roles)):
        return False
    items = [
        (kid, expr) for kid, expr in dom_children(node)
        if kid["name"] in list_items or has_role(kid["attrs"], list_item_roles)
    ]
    return len(items) >= 2 or any(map_item(lines, node, kid) for kid, _ in items)


def is_assist_chip_row(lines, node):
    """chip.spec.md「一排 assist chip(訊息附件以外)」:元素本身是 ul / ol 而且寫了 role="list"、flex + flex-wrap(不是 flex-col),
    直屬子元素(攤開 Fragment)有 li;子樹裡的 Chip 全是 variant="assist"(字面值;寫成運算式判不出 = 不算);
    li 與 assist chip 各至少兩個,或 li 本身是 `.map(` 的回傳(map_item;2026-12-11 BL-166 起,以前只看內容有 .map()。
    以前在「往下 16 行、截到第一個 </ul>」的範圍裡數。"""
    attrs = node["attrs"]
    if not (
        has_utility(attrs, "flex") and not has_utility(attrs, "flex-col")
        and has_any_utility(attrs, chip_row_wraps)
        and node["name"] in list_containers and has_role(attrs, list_container_roles)
    ):
        return False
    items = [kid for kid, _ in dom_children(node) if kid["name"] in list_items]
    chips = [n for n in iter_subtree(node) if n["name"] == chip_row["item_component"]]
    assist = [c for c in chips if jsx_prop(c, "variant") == ("literal", chip_row["item_variant"])]
    mapped = any(map_item(lines, node, kid) for kid in items)
    return (
        len(chips) >= 1 and len(chips) == len(assist) and len(items) >= 1
        and (mapped or (len(items) >= 2 and len(assist) >= 2))
    )


# ── 一串(layoutSpace.spec.md 總原則 ③ 第 3 條;2026-12-06,BL-278,workspace 0.1.0-beta.160 回報第 3 條)──
# 判準只住規格;這裡只認結構證據(registry chain.rationale)。每一步拿不出證據 = 不是一串 = 不放行。
# map 的回傳:元素本身緊接在 `{xs.map((x) => (` 或 `{xs.map((x) => { …; return (` 後面(只容許中間的參數、型別與不含 JSX 的敘述)。
# 只看「元素是不是那個 callback 的回傳值」,不看「內容裡有沒有 .map(」(BL-166 記的語意清單判法那種寬)。
# 呼叫 .map 的對象可含一層物件字面值(`Array.from({ length: 4 }).map(`);箭頭 / return 到元素之間允許空白與 JS 註解(`=> (\n  // @layout-space-magic-ok: …\n  <li>`):註解不改變「回傳的就是這個元素」。
# 2026-12-11 BL-166 後語意清單只認 map_return,CircularProgress 原則頁的這個寫法因此被誤判(story-layer-drift 抓到)。
_MAP_GAP = r"(?:\s|//[^\n]*(?:\n|$)|/\*(?:[^*]|\*(?!/))*\*/)*"
_MAP_ARROW_RE = re.compile(r"^\{\s*(?:[^{}<]|\{[^{}<]*\})*?\.map\(\s*(?:\([^()]*\)|[A-Za-z_$][\w$]*)\s*(?::[^=()]*)?=>" + _MAP_GAP + r"(?:\(" + _MAP_GAP + r")?$")
_MAP_BLOCK_RE = re.compile(
    r"^\{\s*(?:[^{}<]|\{[^{}<]*\})*?\.map\(\s*(?:\([^()]*\)|[A-Za-z_$][\w$]*)\s*(?::[^=()]*)?=>\s*\{[^<]*?\breturn" + _MAP_GAP + r"(?:\(" + _MAP_GAP + r")?$"
)
_DECL_RE = re.compile(
    r"^(?:export[ \t]+)?(?:default[ \t]+)?(?:declare[ \t]+)?(?:async[ \t]+)?"
    r"(?:function[ \t]*\*?[ \t]*([A-Za-z_$][\w$]*)|(?:const|let|var|class|type|interface|enum)[ \t]+([A-Za-z_$][\w$]*))",
    re.M,
)
_chain_cache = {}
chain_seams = set(chain["seam_utilities"])


def _chain_memo(lines, name, build):
    """同一份檔案(同一個 lines 物件)算一次;換檔就重算(只留最後一份,同 jsx_tree 的快取)。"""
    hit = _chain_cache.get(name)
    if hit is not None and hit[0] is lines:
        return hit[1]
    value = build()
    _chain_cache[name] = (lines, value)
    return value


def map_return(lines, kid):
    """這個元素本身是不是某個 `.map(` callback 的回傳值(寫在 {…} 運算式裡,運算式開頭到元素之間只有 map 的呼叫與參數)。"""
    start = kid.get("expr_open")
    if not kid.get("in_expr") or start is None:
        return False
    prefix = jsx_tree(lines)["text"][start:kid["start_offset"]]
    return _MAP_ARROW_RE.match(prefix) is not None or _MAP_BLOCK_RE.match(prefix) is not None


def map_item(lines, owner, kid):
    """owner 的清單項(dom_children 攤開 Fragment 後的直屬子元素)是不是 `.map(` 的回傳:它本身,或它與 owner 之間包著它的
    Fragment(`{xs.map((x) => <Fragment key>…</Fragment>)}`)是 map_return。2026-12-11 BL-166:語意清單 / chip 列 / 檔案清單的
    「map 產生」只認這個,不再看「內容裡有沒有 .map(」。"""
    node = kid
    while True:
        if map_return(lines, node):
            return True
        parent = node["parent"]
        if parent is None or parent is owner or parent["name"] not in FRAGMENT_NAMES:
            return False
        node = parent


def icon_imports(lines):
    """從 remove_icon_module(lucide-react)匯入的名字。"""
    return imports_from(lines, "icon_imports", re.escape(chain["remove_icon_module"]))


def imports_from(lines, key, module):
    """從某個套件(module:正規式)匯入的名字:{本地名: 原名};`import * as Icons` 記成 {"Icons.": ""}。"""
    def build():
        text = jsx_tree(lines)["text"]
        local = {}
        for m in re.finditer(r"\bimport\s+(?:type\s+)?\{([^}]*)\}\s*from\s*['\"]" + module + r"['\"]", text):
            for spec in m.group(1).split(","):
                parts = spec.strip().split()
                if len(parts) == 1 and re.fullmatch(r"[A-Za-z_$][\w$]*", parts[0]):
                    local[parts[0]] = parts[0]
                elif len(parts) == 3 and parts[1] == "as" and all(re.fullmatch(r"[A-Za-z_$][\w$]*", p) for p in (parts[0], parts[2])):
                    local[parts[2]] = parts[0]
        for m in re.finditer(r"\bimport\s+\*\s+as\s+([A-Za-z_$][\w$]*)\s+from\s*['\"]" + module + r"['\"]", text):
            local[m.group(1) + "."] = ""
        return local
    return _chain_memo(lines, key, build)


def icon_original(lines, name):
    """一個圖示名字(`Trash2` / `XIcon` / `Icons.X`)對回 lucide-react 的原名;不是從那裡匯入的 = None。"""
    imports = icon_imports(lines)
    if name in imports:
        return imports[name]
    if "." in name:
        head, _, tail = name.rpartition(".")
        if head + "." in imports and re.fullmatch(r"[A-Za-z_$][\w$]*", tail):
            return tail
    return None


def jsx_prop_raw(node, name):
    """參數值的原文(`{Trash2}` / `"x"`);沒寫或沒有值 = None。"""
    raw = None
    for key, value in jsx_attributes(node["attrs"]):
        if key == name:
            raw = value
    return raw


def has_icon(lines, node, names):
    """這顆按鈕的圖示(remove_icon_props 的值,或它子樹裡的圖示元素)是 lucide-react 的其中一個名字。"""
    wanted = set(names)
    for prop in chain["remove_icon_props"]:
        raw = jsx_prop_raw(node, prop)
        if raw and raw[0] == "{":
            inner = raw[1:-1].strip()
            if re.fullmatch(r"[A-Za-z_$][\w$.]*", inner) and icon_original(lines, inner) in wanted:
                return True
    return any(icon_original(lines, kid["name"]) in wanted for kid in iter_subtree(node))


def is_remove_button(lines, node):
    if node["name"] not in chain["remove_button_components"]:
        return False
    if any(jsx_prop(node, flag)[0] == "true" for flag in chain["remove_button_flags"]):
        return True
    return has_icon(lines, node, chain["remove_icon_names"])


def is_add_row(lines, node):
    """「加一筆」那排(③ 第 3 條:算一筆):一顆帶加號圖示的按鈕,或只包按鈕(其中至少一顆帶加號)、自己沒有寫死間距的一層 div / span。"""
    if node["name"] in chain["add_row_components"]:
        return has_icon(lines, node, chain["add_icon_names"])
    if node["name"] not in ("div", "span") or node_magic_tokens(node):
        return False
    kids = [kid for kid, _ in dom_children(node)]
    return (
        bool(kids) and all(kid["name"] in chain["add_row_components"] for kid in kids)
        and any(has_icon(lines, kid, chain["add_icon_names"]) for kid in kids)
    )


def component_roots(lines):
    """同一個檔案裡定義的元件回傳的根元素:{元件名: [元素…]}。根元素 = 檔案最外層的 JSX、緊接在 `return (` 或 `=>` 後面;
    屬於哪個元件 = 它前面最近的一個頂格宣告(function / const …;頂格 = 行首)。認不出的不收(不放行)。"""
    def build():
        tree = jsx_tree(lines)
        text = tree["text"]
        decls = [(m.start(), m.group(1) or m.group(2)) for m in _DECL_RE.finditer(text)]
        roots = {}
        for node in tree["children"]:
            before = text[:node["start_offset"]].rstrip()
            if before.endswith("("):
                before = before[:-1].rstrip()
            if not (re.search(r"\breturn$", before) or before.endswith("=>")):
                continue
            owner = None
            for at, name in decls:
                if at < node["start_offset"]:
                    owner = name
                else:
                    break
            if owner and re.fullmatch(r"[A-Z][\w$]*", owner):
                roots.setdefault(owner, []).append(node)
        return roots
    return _chain_memo(lines, "component_roots", build)


def entry_targets(lines, entry):
    """一筆的元素,加上它是同檔元件時那個元件回傳的根元素。"""
    return [entry] + list(component_roots(lines).get(entry["name"], []))


def is_framed(node):
    attrs = node["attrs"]
    return has_any_utility(attrs, chain["framed_utilities"]) or any(
        re.search(rf"\bdata-layout-region\s*=\s*['\"]{re.escape(v)}['\"]", attrs) for v in chain["framed_region_values"]
    )


def entry_has_evidence(lines, entry):
    """③ 第 3 條:每筆有框、或每筆都帶移除 / 取消這類圖示鈕。筆是同一個 map 的回傳 —— 同一份樣板,看一份就是看每一筆。"""
    for target in entry_targets(lines, entry):
        if is_framed(target):
            return True
        if any(is_remove_button(lines, node) for node in [target] + list(iter_subtree(target))):
            return True
    return False


def chain_entries(lines, node, wrapper_ok=True):
    """node 本身是一串(直排 flex + flex-col):直屬子元素全是同一個 .map( 的回傳,而且每筆拿得出有框 / 移除鈕的證據;
    最後可以多一排「加一筆」。或 node 只包 [一串, 加一筆那排](SortableList 的列只能放在它裡面)。回傳每一筆的元素;不是 = None。
    不看縫的值(縫另由 is_chain_seam 判)。一個控件裡的選項(③ 第 4 條「不算一串」)不是一串:元素本身或它的祖先是選項群組 → None
    (一般分組 role=group 看的是這一串的每一筆是不是單選 / 複選控件,見 is_option_group)。"""
    attrs = node["attrs"]
    if not (has_class_attr(node) and has_utility(attrs, "flex") and has_utility(attrs, "flex-col")):
        return None
    kids = list(node["children"])
    if kids and not kids[-1]["in_expr"] and is_add_row(lines, kids[-1]):
        kids.pop()
        if wrapper_ok and len(kids) == 1 and not kids[0]["in_expr"] and kids[0]["name"] not in FRAGMENT_NAMES:
            inner = chain_entries(lines, kids[0], wrapper_ok=False)
            if inner is not None:
                return inner
    entries, expr = [], None
    for kid in kids:
        if not map_return(lines, kid) or (expr is not None and kid["expr_open"] != expr):
            return None
        expr = kid["expr_open"]
        entry = kid
        if kid["name"] in FRAGMENT_NAMES:
            inner = [k for k, _ in dom_children(kid)]
            if len(inner) != 1:
                return None
            entry = inner[0]
        entries.append(entry)
    if not entries or not all(entry_has_evidence(lines, entry) for entry in entries):
        return None
    up = node
    while up is not None and up["name"] is not None:
        if is_option_group(lines, up, entries):
            return None
        up = up["parent"]
    return entries


def _within(node, top):
    while node is not None:
        if node is top:
            return True
        node = node["parent"]
    return False


def alone_in_panel(lines, node):
    """一串單獨是貼著內容的面板(panel_body_components)的主內容(③ 第 3 條:面板裡只有它和加一筆那排 → 縫 tight,不是 8):
    元素本身就是面板 body;或一路往上,每一層除了它只有加一筆那排,直到面板 body。中途碰到別的內容、有框的一層(元件自己的框,
    例:篩選的群組框)或另一串裡的一筆(map 的回傳)就不是單獨 → False。
    同一個檔裡看得到它住在對話框 / 側板(整頁尺度,不是貼著內容的面板)→ False,縫回到預設 8(BL-297)。"""
    outer = node
    while outer is not None:
        if outer["name"] in {"DialogContent", "SheetContent"}:
            return False
        outer = outer["parent"]
    panels = set(chain["panel_body_components"])
    if node["name"] in panels:
        return True
    scope = node
    holder = node["parent"]
    while holder is not None and holder["name"] is not None:
        if any(not is_add_row(lines, kid) for kid, _ in dom_children(holder) if not _within(kid, scope)):
            return False
        if holder["name"] in panels:
            return True
        if is_framed(holder) or map_return(lines, holder):
            return False
        scope, holder = holder, holder["parent"]
    return False


def is_chain_seam(lines, node):
    """一串的縫 = 8(③ 第 3 條「元件規格沒定的預設」):node 是一串、寫死間距只有 gap-2、不是面板裡單獨的主內容。"""
    return (
        node_magic_tokens(node) == chain_seams
        and chain_entries(lines, node) is not None
        and not alone_in_panel(lines, node)
    )


def chain_entry_ids(lines):
    """這個檔案裡每一串(不論縫寫成什麼)的每一筆:map 回傳的元素,以及它是同檔元件時那個元件回傳的根元素。"""
    def build():
        ids = set()
        todo = list(jsx_tree(lines)["children"])
        while todo:
            node = todo.pop()
            todo.extend(rendered_kids(node))
            for entry in chain_entries(lines, node) or []:
                ids.update(id(target) for target in entry_targets(lines, entry))
        return ids
    return _chain_memo(lines, "chain_entry_ids", build)


# ── 直屬畫出來的東西(2026-12-22;一排 Tag 用)──
# 從 JSX 子內容或運算式往下看「真正畫出來的是哪些元素」:條件的每一邊、.map( 的回傳、同檔的 const / 函式、陣列(含 push / unshift / splice)。
# 看不出來(文字、參數、別檔的函式、括號對不上)= None,呼叫端一律當成不符合 = 照擋。
drawn_steps = [0]


def node_starts(lines):
    """起點位置 → 元素(含屬性裡的 JSX)。"""
    def build():
        starts, todo = {}, list(jsx_tree(lines)["children"])
        while todo:
            node = todo.pop()
            starts[node["start_offset"]] = node
            todo.extend(rendered_kids(node))
        return starts
    return _chain_memo(lines, "node_starts", build)


def pieces(lines, lo, hi):
    """text[lo:hi] 最外層的一塊一塊:[(字元, 起, 迄)];元素、字串、成對括號各算一塊。對不上 = None。"""
    text, starts, out, at = jsx_tree(lines)["text"], node_starts(lines), [], lo
    while at < hi:
        ch, end = text[at], at + 1
        if ch == "<" and at in starts:
            end = starts[at].get("end_offset")
        elif ch in "'\"`":
            while end < hi and text[end] != ch:
                end += 2 if text[end] == "\\" else 1
            end += 1
        elif ch in "([{":
            end = close_of(lines, at, hi)
        elif ch in ")]}":
            return None
        if end is None or end > hi:
            return None
        if not ch.isspace():
            out.append((ch, at, end))
        at = end
    return out


def close_of(lines, at, hi):
    """text[at] 是開括號:回傳對應收尾的下一個位置;對不上 = None。"""
    text, starts = jsx_tree(lines)["text"], node_starts(lines)
    want, at = [{"(": ")", "[": "]", "{": "}"}[text[at]]], at + 1
    while at < hi:
        ch = text[at]
        if ch == "<" and at in starts:
            at = starts[at].get("end_offset") or hi
            continue
        if ch in "'\"`":
            at += 1
            while at < hi and text[at] != ch:
                at += 2 if text[at] == "\\" else 1
        elif ch in "([{":
            want.append({"(": ")", "[": "]", "{": "}"}[ch])
        elif ch in ")]}":
            if ch != want.pop():
                return None
            if not want:
                return at + 1
        at += 1
    return None


def statement_end(lines, at):
    """從運算式開頭到它結束:分號、收尾的括號,或換行而且下一行不是接續(? : . & | + , = *)。"""
    text, starts = jsx_tree(lines)["text"], node_starts(lines)
    begun = False
    while at < len(text):
        ch = text[at]
        if ch in ";)]}":
            return at
        if ch == "\n" and begun and re.match(r"\s*[?:.&|+,=*]", text[at:at + 400]) is None:
            return at
        if ch == "<" and at in starts:
            at = starts[at].get("end_offset") or len(text)
            begun = True
            continue
        if ch in "([{":
            end = close_of(lines, at, len(text))
            if end is None:
                return None
            at, begun = end, True
            continue
        if ch in "'\"`":
            end = at + 1
            while end < len(text) and text[end] != ch:
                end += 2 if text[end] == "\\" else 1
            at, begun = end + 1, True
            continue
        begun = begun or not ch.isspace()
        at += 1
    return at


def binding(lines, name, use):
    """use 看得到的最近一個 const / function 宣告的內容範圍;let / var、解構、參數 = None。"""
    text = jsx_tree(lines)["text"]
    found = None
    for m in re.finditer(r"\b(const|let|var|function)\s+" + re.escape(name) + r"(?![\w$])", text[:use]):
        depth = 0
        for ch in text[m.end():use]:
            depth += (ch == "{") - (ch == "}")
            if depth < 0:
                break
        if depth >= 0:
            found = m
    if not found or found[1] in ("let", "var"):
        return None
    if found[1] == "function":
        return (found.end(), statement_end_block(lines, found.end()))
    at = found.end()
    while at < use:
        if text[at] in "([{":
            at = close_of(lines, at, use) or use
        elif text[at] == "=" and text[at + 1] not in "=>":
            return (at + 1, statement_end(lines, at + 1))
        elif text[at] == ";":
            return None
        else:
            at += 1
    return None


def statement_end_block(lines, at):
    """function 宣告:參數之後第一個 { … } 的結尾。"""
    text = jsx_tree(lines)["text"]
    at = close_of(lines, text.index("(", at), len(text)) if "(" in text[at:] else None
    brace = text.find("{", at) if at else -1
    return close_of(lines, brace, len(text)) if brace >= 0 else None


def returned(lines, lo, hi, depth):
    """一支函式(箭頭或 function)回傳的東西。"""
    text = jsx_tree(lines)["text"]
    parts = pieces(lines, lo, hi) if hi else None
    if not parts:
        return None
    arrow = next((k for k in range(len(parts) - 1) if parts[k][0] == "=" and text[parts[k][1] + 1] == ">"), None)
    body = parts[arrow + 2:] if arrow is not None else [p for p in parts if p[0] == "{"][-1:]
    if not body:
        return None
    if body[0][0] != "{":
        return drawn(lines, body[0][1], hi, depth)
    out, at, end, seen = [], body[0][1] + 1, body[0][2] - 1, False
    starts = node_starts(lines)
    while at < end:
        if text[at] == "<" and at in starts:
            at = starts[at].get("end_offset") or end
            continue
        nested = re.compile(r"=>\s*\{|\bfunction\b[^{]*\{").match(text, at, end)
        if nested:
            at = close_of(lines, nested.end() - 1, end) or end
            continue
        if text[at] in "'\"`":
            quote, at = text[at], at + 1
            while at < end and text[at] != quote:
                at += 2 if text[at] == "\\" else 1
        elif text.startswith("return", at) and not re.match(r"[\w$]", text[at + 6:at + 7]) and not re.match(r"[\w$.]", text[at - 1]):
            stop = statement_end(lines, at + 6)
            got = drawn(lines, at + 6, min(stop, end), depth) if stop is not None else None
            if got is None:
                return None
            out, seen, at = out + got, True, stop
            continue
        at += 1
    return out if seen else None


def drawn(lines, lo, hi, depth=0):
    """運算式 text[lo:hi] 畫出來的元素:[(元素, 是不是一次畫很多個)];看不出來 = None。"""
    drawn_steps[0] += 1
    if depth > 16 or drawn_steps[0] > 400:  # 遞迴的同檔函式不一路展開
        return None
    text = jsx_tree(lines)["text"]
    parts = pieces(lines, lo, hi)
    if parts is None:
        return None
    if not parts:
        return []
    first, last = parts[0], parts[-1]
    word = text[first[1]:last[2]].strip()
    if word in ("null", "undefined", "false", "true"):
        return []
    if len(parts) == 1 and first[0] == "(":
        return drawn(lines, first[1] + 1, first[2] - 1, depth + 1)
    if len(parts) == 1 and first[0] == "<":
        node = node_starts(lines)[first[1]]
        return drawn_children(lines, node, depth + 1) if node["name"] in FRAGMENT_NAMES else [(node, False)]
    marks = [(ch, a) for ch, a, _ in parts]
    pair = lambda k, mark: marks[k][0] == mark[0] and k + 1 < len(marks) and marks[k + 1] == (mark[1], marks[k][1] + 1)
    if any(pair(k, "=>") for k in range(len(marks))):
        return None
    joined = lambda ranges: None if any(r is None for r in ranges) else [item for r in ranges for item in r]
    asks = [k for k, (ch, a) in enumerate(marks) if ch == "?" and text[a + 1] not in ".?" and text[a - 1] != "?"]
    if asks:
        level = 0
        for ch, a in marks[asks[0] + 1:]:
            if ch == "?" and text[a + 1] not in ".?" and text[a - 1] != "?":
                level += 1
            elif ch == ":" and level:
                level -= 1
            elif ch == ":":
                return joined([drawn(lines, marks[asks[0]][1] + 1, a, depth + 1), drawn(lines, a + 1, hi, depth + 1)])
        return None
    for mark in ("||", "??"):
        for k in range(len(marks)):
            if pair(k, mark):
                return joined([drawn(lines, lo, marks[k][1], depth + 1), drawn(lines, marks[k][1] + 2, hi, depth + 1)])
    ands = [k for k in range(len(marks)) if pair(k, "&&")]
    if ands:
        return drawn(lines, marks[ands[-1]][1] + 2, hi, depth + 1)
    if first[0] == "[" and len(parts) == 1:
        return joined([drawn(lines, a, b, depth + 1) for a, b in arguments(lines, first)])
    if last[0] == "(":
        callee = text[first[1]:last[1]].strip()
        args = arguments(lines, last)
        draws = 0 if callee.endswith(".map") else 1 if callee == "Array.from" else None
        if draws is not None and len(args) > draws:
            lo, hi = args[draws]
            name = text[lo:hi].strip()
            if re.fullmatch(r"[A-Za-z_$][\w$]*", name):
                lo, hi = binding(lines, name, lo) or (0, 0)
            got = returned(lines, lo, hi, depth + 1)
            return None if got is None else [(node, True) for node, _ in got]
        if re.fullmatch(r"[A-Za-z_$][\w$]*", callee):
            found = binding(lines, callee, first[1])
            return returned(lines, *found, depth + 1) if found else None
        return None
    if re.fullmatch(r"[A-Za-z_$][\w$]*", word):
        found = binding(lines, word, first[1])
        if not found or not found[1]:
            return None
        out = [drawn(lines, *found, depth + 1)]
        for m in re.finditer(r"(?<![\w$.])" + re.escape(word) + r"\s*(?:\.\s*(push|unshift|splice)\s*\(|\[[^\]]*\]\s*=(?!=))", text[found[1]:first[1]]):
            at = found[1] + m.end() - 1
            close = close_of(lines, at, first[1]) if m[1] else None
            if close is None:
                return None
            out += [drawn(lines, a, b, depth + 1) for a, b in arguments(lines, ("(", at, close))[2 if m[1] == "splice" else 0:]]
        return joined(out)
    return None


def arguments(lines, group):
    """一對括號裡用逗號分開的每一段範圍。"""
    inner = pieces(lines, group[1] + 1, group[2] - 1)
    if not inner:
        return []
    cuts = [a for ch, a, _ in inner if ch == ","]
    spans = list(zip([group[1] + 1] + [a + 1 for a in cuts], cuts + [group[2] - 1]))
    text = jsx_tree(lines)["text"]
    return [(a, b) for a, b in spans if text[a:b].strip()]


def drawn_children(lines, node, depth=0, unpainted=None):
    """元素開關標籤之間直屬畫出來的元素;有文字或看不出來的運算式 = None。unpainted:整段符合這個正規式的 {…} 不算內容。"""
    if node["self_closing"]:
        return []
    if node.get("close_start") is None:
        return None
    text, starts, out, at = jsx_tree(lines)["text"], node_starts(lines), [], node["open_end"] + 1
    while at < node["close_start"]:
        if text[at].isspace():
            at += 1
            continue
        if text[at] == "<" and at in starts:
            end, got = starts[at].get("end_offset"), drawn(lines, at, starts[at].get("end_offset") or at, depth + 1)
        elif text[at] == "{":
            end = close_of(lines, at, node["close_start"])
            if end and unpainted and unpainted.fullmatch(text, at + 1, end - 1):
                got = []
            else:
                got = drawn(lines, at + 1, end - 1, depth + 1) if end else None
        else:
            return None
        if end is None or got is None:
            return None
        out, at = out + got, end
    return out


def holds_tag(lines, node):
    """一顆 Tag,或只包一顆 Tag 的 Tooltip(提示內容是浮層,不佔這一排)。"""
    name = node["name"].removeprefix("DS.")
    if name == tag_row["item_component"]:
        return True
    if name not in tag_row["item_wrappers"]:
        return False
    kids = drawn_children(lines, node)
    held = [kid for kid, _ in kids or [] if kid["name"].removeprefix("DS.") not in tag_row["overlay_components"]]
    return bool(held) and all(holds_tag(lines, kid) for kid in held)


def is_tag_row(lines, node):
    """一排 Tag(判準與出處見 registry tag_row.rationale)。"""
    attrs = node["attrs"]
    if not has_utility(attrs, "flex") or has_utility(attrs, "flex-col"):
        return False
    drawn_steps[0] = 0
    cells = drawn_children(lines, node)
    if not cells:
        return False
    tags = [many for kid, many in cells if holds_tag(lines, kid)]
    typing = [kid for kid, _ in cells if kid["name"] in tag_row["typing_cells"]
              and any(n["name"] == "input" for n in [kid, *iter_subtree(kid)])]
    return len(tags) + len(typing) == len(cells) and (any(tags) or len(tags) >= 2)


# ── 自帶上下 8px 的清單格(BL-869)──
# 以前捲動區只要格子裡有一個選單項目就放行、浮層只看有沒有標成清單,都不看其餘內容;改成直屬畫出來的東西每一個都要是列。
# 種類、名單與理由住 registry list_cell。看不出來 = 不是 = 照擋。
_UNPAINTED_RE = re.compile(r"\s*[A-Za-z_$][\w$]*(?:\??\.[A-Za-z_$][\w$]*)*\??\.(?:" + "|".join(list_cell["unpainted_members"]) + r")\s*")
_COMPONENT_WRAP_RE = re.compile(r"\s*(?:React\s*\.\s*)?(?:memo|forwardRef)\s*(?:<[^()]*>)?\s*(?=\()")
_OWN_VERTICAL_RE = re.compile(r"(?<![\w-])!?p[ytb]?-(?!0(?![\w.]))")


def is_list_element(node):
    return node["name"] in list_containers or has_role(node["attrs"], list_container_roles | {"listbox"})


def is_stacked(node):
    """上下疊的一格:沒寫橫排 flex / grid。"""
    attrs = node["attrs"]
    return not has_any_utility(attrs, {"grid"} | inline_displays) and (not has_utility(attrs, "flex") or has_utility(attrs, "flex-col"))


drawing = []


def component_draws(lines, node):
    """同檔定義的元件真正畫出來的東西;不是同檔的,或看不出來 = None。"""
    name, text = node["name"], jsx_tree(lines)["text"]
    if not re.fullmatch(r"[A-Z][\w$]*", name):
        return None
    lo, hi = binding(lines, name, node["start_offset"]) or binding(lines, name, len(text)) or (0, 0)
    while hi:
        wrap = _COMPONENT_WRAP_RE.match(text, lo, hi)
        if not wrap:
            return returned(lines, lo, hi, 1)
        end = close_of(lines, wrap.end(), hi)
        if not end:
            return None
        # 裡面還包一層時整段往下看:forwardRef<A, B> 的逗號不是參數的分隔
        nested = _COMPONENT_WRAP_RE.match(text, wrap.end() + 1, end - 1)
        inner = [(wrap.end() + 1, end - 1)] if nested else arguments(lines, ("(", wrap.end(), end))
        if not inner:
            return None
        lo, hi = inner[0]
    return None


def paints_nothing(node):
    """不佔位的元素:只給讀屏的(sr-only),或沒內容也沒有任何樣式的(捲到底才載入用的定位點)。"""
    if not node["name"][:1].islower():
        return False
    if "sr-only" in (jsx_prop(node, "className")[1] or "").split():
        return True
    return node["self_closing"] and node["name"] in ("div", "span") and all(
        key in ("ref", "key", "id", "aria-hidden") or key.startswith("data-") for key, _ in jsx_attributes(node["attrs"])
    )


def rows_in(lines, node, listed, depth=0):
    """node 直屬畫出來的每一列:[(種類, 是不是一次畫很多個)];有一個不是列、或看不出來 = None。listed:這一格標成清單。"""
    kids = drawn_children(lines, node, unpainted=_UNPAINTED_RE)
    return None if kids is None else rows_of(lines, kids, listed, depth)


def rows_of(lines, kids, listed, depth):
    out = []
    for kid, many in kids:
        got = row_kinds(lines, kid, listed, depth + 1)
        if got is None:
            return None
        out += [(kind, many or again) for kind, again in got]
    return out


def row_kinds(lines, node, listed, depth):
    """一個元素是哪一種列;不是列 = None,不佔位 = []。種類:row(自己就是證據)、label(選單的小標題 / 分隔線)、
    item(清單項)、其餘字串 = 看不到內容的產品元件的名字。"""
    if depth > 8:
        return None
    if paints_nothing(node):
        return []
    inside = component_draws(lines, node)
    if inside is not None:
        # 樹狀清單的列會畫自己:裡面那一份跟外面同一種,看過就不再往下
        if node["name"] in drawing:
            return []
        drawing.append(node["name"])
        try:
            return rows_of(lines, inside, listed, depth)
        finally:
            drawing.pop()
    attrs, imports = node["attrs"], imports_from(lines, "ds_imports", r"[^'\"\n]*design-system[^'\"\n]*")
    head, _, tail = node["name"].partition(".")
    name = imports.get(node["name"]) or (tail if tail and (head == "DS" or head + "." in imports) else node["name"])
    if name in list_cell["floating_components"]:
        return []
    if name in list_cell["menu_items"] or name in list_cell["list_components"]:
        return [("row", False)]
    if name in list_cell["menu_companions"]:
        return [("label", False)]
    if name in list_cell["wrappers"]:
        return rows_in(lines, node, listed, depth)
    if is_list_element(node) and name[:1].islower():
        # 裡面那一份清單自己又帶上下內距 = 兩層疊成 16
        own = _OWN_VERTICAL_RE.search(attrs) is None and is_stacked(node)
        return [("row", False)] if own and holds_only_rows(lines, node, depth) else None
    # 設計系統的元件,或名字就是輸入元件的(NameInput、FilterField):不在上面的名單就不是一列
    known = node["name"] in imports or name != node["name"] or name.endswith(tuple(field_controls))
    own_component = name[:1].isupper() and not known
    kids = [kid for kid, _ in dom_children(node)]
    if (
        (name in list_cell["row_elements"] or own_component) and not has_utility(attrs, "flex-col")
        and any(kid["name"].removeprefix("DS.") in list_cell["row_parts"] for kid in kids)
    ):
        # 成員列尾端放角色選單是列;只有「名稱 + 輸入框」一列的是表單
        return [("control-row" if any(is_field_control(kid) for kid in kids) else "row", False)]
    if name in list_items or has_role(attrs, list_item_roles | {"option"}):
        # 清單項裡面就是列:它自己就是證據,只有一筆也算
        wrapped = rows_in(lines, node, False, depth) if listed and is_stacked(node) else None
        if wrapped and all(kind == "row" for kind, _ in wrapped):
            return [("row", False)]
        return [("item", False)] if listed and not (kids and all(is_field_control(kid) for kid in kids)) else None
    return [(name, False)] if listed and own_component else None


def holds_only_rows(lines, node, depth=0):
    """這一格上下疊、直屬畫出來的東西全部是列,而且真的有列(判準見 registry list_cell.rationale)。"""
    if depth == 0:
        drawn_steps[0] = 0
    listed = is_list_element(node) or re.search(r"\bdata-layout-region\s*=\s*['\"]unbounded['\"]", node["attrs"]) is not None
    rows = rows_in(lines, node, listed, depth) if is_stacked(node) else None
    if not rows:
        return False
    kinds = [kind for kind, _ in rows]
    several = lambda kind: kinds.count(kind) >= 2 or (kind, True) in rows
    return any(kind != "label" for kind in kinds) and all(several(kind) for kind in set(kinds) - {"row", "label"})


def is_label_glyph(lines, node):
    """一顆圖示(icon_modules 匯入的)、狀態點元件,或自己沒有內容的小圓點(rounded-full + 小尺寸)。"""
    name = node["name"]
    if name.removeprefix("DS.") in inline_label["glyph_components"] or icon_original(lines, name) is not None:
        return True
    return (
        name in ("span", "i", "div") and has_utility(node["attrs"], "rounded-full")
        and has_any_utility(node["attrs"], inline_label["dot_size_utilities"])
        and not node["children"] and not node_inner_text(lines, node).strip()
    )


# 名字就說它裝的是元件或一串東西、不是一段字的運算式:{children}、{actions}、{cards}、{left}{right}、{renderToolbar()}、{row.icon}
opaque_name = re.compile(
    r"(?i)^(?:render\w*|left|right|leading|trailing|\w*(?:children|content|body|actions?|buttons?|toolbar|slots?|extra|prefix|suffix|header|footer|icons?|nodes?"
    r"|elements?|view|items|controls?|links|tags|badges?|chips|avatars|components?|rows|cards?|list|menus?|form|fields|options|panels?|sections|columns|cells|tabs|groups?|grid))$")
# 寫在資料後面時多半是一段字的欄位名:{user.group}、{invoice.card};單獨的 {group}、{card} 照上面判
data_field = re.compile(r"^(?:group|card|form|left|right)$")
# 點前面是 props 的是元件收進來的一塊畫面({props.left}),不是資料的欄位
from_props = re.compile(r"(?<![\w$])props\s*\??\.\s*$")
chain_step = re.compile(r"\s*(?:\??\.\s*([A-Za-z_$][\w$]*)\s*(?:\?\.\s*)?(\()?|(?:\?\.\s*)?(\[))")
# 接在一串東西後面:變成一段字、一個數或是非;只挑出一個;還是一串
to_text = {"join", "reduce", "reduceRight", "some", "every", "includes", "indexOf", "findIndex", "toString", "toLocaleString", "length", "size"}
to_one = {"at", "find", "findLast", "pop", "shift"}
still_many = {"filter", "sort", "toSorted", "toSpliced", "slice", "concat", "reverse", "toReversed", "with", "flat", "map", "flatMap"}
strings = re.compile(r"\"(?:[^\"\\\n]|\\.)*\"|'(?:[^'\\\n]|\\.)*'")
# 後面接 . 的只是資料的來源(items.length、row.name),看最後一段
last_names = re.compile(r"(?<![\w$])[A-Za-z_$][\w$]*(?!\s*\??\.|[\w$])")


def becomes(lines, text, lo, at, hi):
    """一串東西(收尾在 at)後面接了什麼:(「字」/「一個」/「一串」, 接完的位置)。"""
    while at:
        step = chain_step.match(text, at - lo)
        if step and (step[3] or step[1] in to_one):
            return "一個", close_of(lines, lo + step.end() - 1, hi) if step[2] or step[3] else lo + step.end()
        if step and step[1] in to_text:
            return "字", close_of(lines, lo + step.end() - 1, hi) if step[2] else lo + step.end()
        if not step or step[1] not in still_many or not step[2]:
            break
        at = close_of(lines, lo + step.end() - 1, hi)
    return "一串", at


def read_drawn(lines, lo, hi):
    """這一段程式會不會畫出元件或一串東西,與「已經接成一段字的部分換成空字串」後剩下的程式。
    畫得出來 = 寫了元素;或陣列、.map( / Array.from( 的結果沒有接成一段字(.join(…)、.length),挑出來的那一個也看得出是元件。"""
    blank = lambda m: m[0][0] + " " * (len(m[0]) - 2) + m[0][-1]
    text = strings.sub(blank, jsx_tree(lines)["text"][lo:hi])
    # 前面緊接名字的 < 是泛型(useMemo<string>),不是元素
    if re.search(r"(?<![\w$])<[A-Za-z>]", text):
        return True, text
    # 整段包在這幾個函式裡的,結果是一個數或一段字:Math.max(...rows.map(…))
    for m in re.finditer(r"\bMath\.\w+\s*\(|\b(?:String|Number|Boolean)\s*\(", text):
        end = close_of(lines, lo + m.end() - 1, hi)
        if end and text[m.start():end - lo].strip():
            text = text[:m.start()] + '"' + " " * (end - lo - m.start() - 2) + '"' + text[end - lo:]
    left = text
    many = [(m.end() - 1, m[0].count("(")) for m in re.finditer(r"(?:^|=>|[?:&|]|\breturn)\s*(?:\(\s*)*\[", text)]
    many += [(m.end() - 1, 0) for m in re.finditer(r"\.(?:map|flatMap)\s*\(|\bArray\.from\s*\(", text)]
    for start, wrapped in many:
        at = close_of(lines, lo + start, hi)
        while at and wrapped and re.match(r"\s*\)", text[at - lo:]):
            at, wrapped = lo + text.index(")", at - lo) + 1, wrapped - 1
        kind, end = becomes(lines, text, lo, at, hi)
        if kind == "一串" or not end:
            return True, text
        if kind == "一個" and any(opaque_name.match(name) for name in last_names.findall(text[start:end - lo])):
            return True, text
        if kind == "字":
            left = left[:start] + '"' + " " * (end - lo - start - 2) + '"' + left[end - lo:]
    return False, left


def draws_things(lines, lo, hi):
    return read_drawn(lines, lo, hi)[0]


def spelled_text(lines, lo, hi):
    """定義本身就寫著一段字:const right = `${n} 筆`、const group = open ? "展開" : "收合"。包在別的呼叫裡的字(useSlot("actions"))不算。"""
    drawn, left = read_drawn(lines, lo, hi)
    while re.search(r"\([^()]*\)", left):
        left = re.sub(r"\([^()]*\)", "", left)
    return not drawn and bool(re.search(r"[\"'`]", left)) and is_text_expression(lines, lo, hi)


def is_text_expression(lines, lo, hi):
    """運算式只會畫出一段字:裡面沒有元件或一串東西;用到的變數,名字與同一份檔裡的定義也都看不出裝的是那些。"""
    if not jsx_tree(lines)["text"][lo:hi].strip():
        return False
    drawn, bare = read_drawn(lines, lo, hi)
    if drawn or "<" in bare:
        return False
    for m in last_names.finditer(bare):
        member = bare[:m.start()].rstrip()[-1:] == "."
        found = None if member else binding(lines, m[0], lo)
        if opaque_name.match(m[0]) and not (member and data_field.match(m[0]) and not from_props.search(bare[:m.start()])) and not (found and found[1] and spelled_text(lines, *found)):
            return False
        if found and found[1] and draws_things(lines, *found):
            return False
    return True


def is_inline_label(lines, node):
    """一行字與它自己的圖示 / 色點(判準與出處見 registry inline_label.rationale)。看不出畫什麼的運算式 = 不放行。"""
    attrs = node["attrs"]
    if not has_utility(attrs, "flex") or has_utility(attrs, "flex-col") or not has_any_utility(attrs, alignments):
        return False
    if node["self_closing"] or node.get("close_start") is None:
        return False
    drawn_steps[0] = 0
    text, starts, at = jsx_tree(lines)["text"], node_starts(lines), node["open_end"] + 1
    kids, words = [], False
    while at < node["close_start"]:
        if text[at] == "<" and at in starts:
            end = starts[at].get("end_offset")
            got = drawn(lines, at, end, 1) if end else None
        elif text[at] == "{":
            end = close_of(lines, at, node["close_start"])
            got = drawn(lines, at + 1, end - 1, 1) if end else None
            if end and got is None and is_text_expression(lines, at + 1, end - 1):
                got, words = [], True
        else:
            words, end, got = words or not text[at].isspace(), at + 1, []
        if end is None or got is None or any(many for _, many in got):
            return False
        kids, at = kids + [kid for kid, _ in got], end
    glyphs = [kid for kid in kids if is_label_glyph(lines, kid)]
    texts = [kid for kid in kids if not is_label_glyph(lines, kid)]
    # 文字元素最多一個:圖示接三個連結或三段數值是一排並列的東西,不是一行字
    if len(glyphs) != 1 or len(texts) > 1 or not (texts or words):
        return False
    return all(sub["name"] in inline_label["text_elements"] for kid in texts for sub in [kid, *iter_subtree(kid)])


def owner_is_micro(lines, node, tokens):
    """一個帶寫死間距的元素(owner)自己符合哪一條結構(gap-1 / gap-2 那幾條):
    inline item / 按鈕內部(inline-flex,或 span 自己 flex + 對齊)、role="toolbar" 的控件群、語意清單、assist chip 列、一排 Tag、一行字與它的圖示、
    清單的一列(li / role="listitem" 自己 flex + 對齊)、規則 5 同組起迄(gap-2)。只看 owner 自己的開標籤與它的子樹,不看同一行的別的元素。"""
    attrs = node["attrs"]
    if not has_class_attr(node):
        return False
    aligned = has_any_utility(attrs, alignments)
    flex = has_utility(attrs, "flex")
    if aligned and (
        has_any_utility(attrs, inline_displays)
        or (node["name"] in phrasing_elements and flex and has_any_utility(attrs, allowed_gaps))
    ):
        return True
    if aligned and flex and has_role(attrs, control_roles):
        return True
    if is_semantic_list(lines, node):
        return True
    if set(tokens) <= chip_row_gaps and is_assist_chip_row(lines, node):
        return True
    if set(tokens) <= set(tag_row["gap_utilities"]) and is_tag_row(lines, node):
        return True
    if set(tokens) <= set(inline_label["gap_utilities"]) and is_inline_label(lines, node):
        return True
    if aligned and flex and (node["name"] in list_items or has_role(attrs, list_item_roles)):
        return True
    if set(tokens) == {"gap-2"} and is_rule5_field_row(node, 2):
        return True
    # 一串的縫(③ 第 3 條,預設 8)與一串的每一筆自己那一列(橫排 flex + 對齊;同上面「清單的一列」)
    if set(tokens) <= chain_seams and is_chain_seam(lines, node):
        return True
    if aligned and flex and not has_utility(attrs, "flex-col") and id(node) in chain_entry_ids(lines):
        return True
    return False


def is_heading_node(node):
    return node["name"] in title_block["heading_elements"] or has_any_utility(node["attrs"], title_block["heading_utilities"])


def _balanced_brace_end(text, start):
    """text[start] 是 `{`:回傳對應 `}` 的下一個位置(跳過引號);對不上回傳 None。"""
    depth, quote, i = 0, None, start
    while i < len(text):
        ch = text[i]
        if quote:
            if ch == "\\":
                i += 2
                continue
            if ch == quote:
                quote = None
        elif ch in "'\"`":
            quote = ch
        elif ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0:
                return i + 1
        i += 1
    return None


def jsx_attributes(attrs):
    """開標籤的屬性區 → [(名字, 值原文 / None)];展開寫法 {...x} 記成 ("...", 原文)。
    逐個讀屬性(字串值、{…} 值都整段跳過),字串裡出現的字不會被當成屬性;讀不下去就停(後面的不認 = 不放行)。"""
    out, i, n = [], 0, len(attrs)
    while i < n:
        ch = attrs[i]
        if ch.isspace() or ch == "/":
            i += 1
            continue
        if ch == "{":
            end = _balanced_brace_end(attrs, i)
            if end is None:
                break
            out.append(("...", attrs[i:end]))
            i = end
            continue
        m = re.match(r"[A-Za-z_$][\w$:.-]*", attrs[i:])
        if not m:
            break
        name = m.group(0)
        i += len(name)
        k = i
        while k < n and attrs[k].isspace():
            k += 1
        if k < n and attrs[k] == "=":
            k += 1
            while k < n and attrs[k].isspace():
                k += 1
            if k < n and attrs[k] in "\"'":
                end = attrs.find(attrs[k], k + 1)
                if end < 0:
                    break
                out.append((name, attrs[k:end + 1]))
                i = end + 1
                continue
            if k < n and attrs[k] == "{":
                end = _balanced_brace_end(attrs, k)
                if end is None:
                    break
                out.append((name, attrs[k:end]))
                i = end
                continue
            break
        out.append((name, None))
    return out


def jsx_prop(node, name):
    """這個元素上某個參數的寫法:("absent" 沒寫 | "true" | "false" | "literal" 字串字面值 | "expr" 運算式, 字面值)。
    同名寫兩次取後面那個(JSX 後寫的蓋前面)。"""
    seen, raw = False, None
    for key, value in jsx_attributes(node["attrs"]):
        if key == name:
            seen, raw = True, value
    if not seen:
        return ("absent", None)
    if raw is None:
        return ("true", None)
    if raw[0] in "\"'":
        return ("literal", raw[1:-1])
    inner = raw[1:-1].strip()
    if inner in ("true", "false"):
        return (inner, None)
    literal = re.fullmatch(r"(['\"])([^'\"\\]*)\1", inner)
    if literal:
        return ("literal", literal.group(2))
    return ("expr", None)


def is_unbordered_button(node):
    """照 Button 自己的解析規則判這顆按鈕畫出來有沒有框(button.tsx:`dismiss ? 'text' : variantProp ?? (iconOnly ? 'text' : 'tertiary')`):
    forced_text_flags(dismiss)為 true → 無框;否則寫了 variant 照寫的字面值;沒寫 variant 時 default_text_flags(iconOnly)為 true → 無框,
    其餘 = 預設 tertiary(有框)。參數寫成運算式判不出 → 當有框(不放行)。"""
    text_variants = set(title_block["heading_row_button_variants"])
    if any(jsx_prop(node, flag)[0] == "true" for flag in title_block["heading_row_button_forced_text_flags"]):
        return True
    kind, value = jsx_prop(node, "variant")
    if kind == "literal":
        return value in text_variants
    if kind != "absent":
        return False
    for flag in title_block["heading_row_button_default_text_flags"]:
        state = jsx_prop(node, flag)[0]
        if state == "true":
            return True
        if state not in ("absent", "false"):
            return False
    return False


def is_heading_row_extra(node):
    """標題列裡標題以外准放的東西(白名單):無框 / 連結樣式的 Button(照 Button 的解析規則)、ⓘ 元件(InfoTooltip)、<a>,
    或只包這些的 span / Tooltip 外層。"""
    if node["name"] == title_block["heading_row_button_component"]:
        return not is_bordered_self(node) and is_unbordered_button(node)
    if node["name"] in title_block["heading_row_components"]:
        return not is_bordered_self(node) and not node["children"]
    if node["name"] in title_block["heading_row_text_elements"]:
        return not is_bordered_self(node)
    if node["name"] in title_block["heading_row_wrappers"]:
        return not is_bordered_self(node) and all(is_heading_row_extra(kid) for kid in node["children"])
    return False


def heading_row_members(node):
    """標題列的成員:直屬子元素;不帶框、本身不是標題的 div / span 分組攤開一層(只攤一層 —— 例:左群「標題 + ⓘ」、右群無框鈕)。
    自閉合的空包層(撐開用的 flex-1)不算成員;沒有子元素卻不是自閉合的(裡面可能是一段字)照原樣留著判。"""
    members = []
    for kid in node["children"]:
        if (
            kid["name"] in title_block["heading_row_group_wrappers"]
            and not is_heading_node(kid) and not is_bordered_self(kid)
        ):
            if kid["children"]:
                members.extend(kid["children"])
                continue
            if kid.get("self_closing"):
                continue
        members.append(kid)
    return members


def is_heading_row(node):
    """這一列算「字」(規則 3「標題塊」,白名單):它本身是標題;或它的成員(heading_row_members)剛好一個標題,
    其餘全是 is_heading_row_extra 准放的東西。段落、清單、輸入控件、Chip、有框按鈕或任何沒列到的元素 → 不算。"""
    if is_heading_node(node):
        return True
    if is_bordered_self(node):
        return False
    members = heading_row_members(node)
    headings = [m for m in members if is_heading_node(m)]
    return len(headings) == 1 and all(is_heading_node(m) or is_heading_row_extra(m) for m in members)


def has_component_frame(node):
    """bordered_components 的元件本身有沒有框:沒有開關外框參數的一律有;有的(bordered_component_frame_props)——
    參數沒寫 = 元件預設(有框)、字面值等於 frame_when = 有框、字面值相反 = 拿掉外框、運算式 = 判不出(不算)。"""
    if node["name"] not in title_block["bordered_components"]:
        return False
    if node["name"] not in FRAME_PROP_BY_COMPONENT:
        return True
    prop, frame_when = FRAME_PROP_BY_COMPONENT[node["name"]]
    state = jsx_prop(node, prop)[0]
    return state == "absent" or state == ("true" if frame_when else "false")


def is_bordered_self(node):
    attrs = node["attrs"]
    return (
        has_component_frame(node)
        or has_any_utility(attrs, title_block["bordered_utilities"])
        or any(re.search(rf"\brole\s*=\s*['\"]{re.escape(role)}['\"]", attrs) for role in title_block["bordered_roles"])
        or any(re.search(rf"\bdata-layout-region\s*=\s*['\"]{re.escape(v)}['\"]", attrs) for v in title_block["bordered_region_values"])
    )


def is_option_control(lines, node):
    """一個單選 / 複選控件(③ 第 4 條「一個控件裡的選項」的那一個選項;名單住 registry title_block.option_control_*):
    option_control_components、role 屬於 option_control_roles、type 是字面值 option_control_input_types 的 <input>,
    或 option_control_wrappers(<label>)的子樹裡有其中一個(原生寫法 <label><input type="checkbox" />…</label>);
    同一個檔案裡定義的元件看它回傳的根元素(entry_targets)。"""
    def control(target):
        if target["name"] in title_block["option_control_components"] or has_role(target["attrs"], title_block["option_control_roles"]):
            return True
        state, value = jsx_prop(target, "type")
        return target["name"] == "input" and state == "literal" and value in title_block["option_control_input_types"]
    for target in entry_targets(lines, node):
        if control(target):
            return True
        if target["name"] in title_block["option_control_wrappers"] and any(control(kid) for kid in iter_subtree(target)):
            return True
    return False


def is_option_group(lines, node, members=None):
    """元素本身是一個控件的一組選項。規則 3 的選項卡群組與 ③ 第 4 條「不算一串」共用這一個判定(名單住 registry title_block):
    option_group_components(RadioGroup / CheckboxGroup)或 role 屬於 option_group_roles(radiogroup)—— 宣告本身就是選項群組;
    role 屬於 option_group_generic_roles(group)只是一般分組(ARIA group),成員全是單選 / 複選控件(is_option_control)才算。
    成員 = 直屬子元素(攤開 Fragment);一串往上找祖先時傳那一串的每一筆(members)。
    2026-12-08 BL-346:原本 role=group 一律算選項群組 —— 給一串加有名字的 role=group(SortableList role="group" aria-label)就被當成
    控件的選項,一串的縫與列內間距誤擋(workspace field-settings-shared.tsx);role 是代理,改量成員(M37)。"""
    attrs = node["attrs"]
    if node["name"] in title_block["option_group_components"] or has_role(attrs, title_block["option_group_roles"]):
        return True
    if not has_role(attrs, title_block["option_group_generic_roles"]):
        return False
    if members is None:
        members = [kid for kid, _ in dom_children(node)]
    return bool(members) and all(is_option_control(lines, member) for member in members)


def is_bordered_node(lines, node):
    """有框內容只看元素本身(規格列舉):DataTable / 搜尋列 / 工具列 / 自帶 border / bounded 邊緣標記;
    或選項卡群組 —— 元素本身是一個控件的一組選項(is_option_group),而且直屬子元素每一張都自帶 border。
    不從「第一個子元素有框」推:容器只是包著有框的東西,本身不是那一個有框內容。"""
    if is_bordered_self(node):
        return True
    kids = node["children"]
    return is_option_group(lines, node) and bool(kids) and all(has_any_utility(kid["attrs"], title_block["bordered_utilities"]) for kid in kids)


def title_block_node_ok(lines, node, utility):
    """規則 3「標題塊」三種寫法之一 → True;其餘(缺標題、底下不是有框內容、數字不是 8)→ False。"""
    attrs = node["attrs"]
    if not re.search(r"\bclass(?:Name)?\s*=", attrs):
        return False
    siblings = node["parent"]["children"] if node["parent"] else []
    at = next((i for i, s in enumerate(siblings) if s is node), -1)
    # 一對一:寫在 {…} 裡(條件 / .map( 產生好幾個)的元素不算這一塊的成員。
    # 標題與有框內容只看「直屬子元素剛好兩個 / 緊接的上下兄弟」;2026-12-01(BL-158)拿掉另外的「兩者相隔不超過 16 行」——
    # 結構上已經相鄰,行距只會在標題列或屬性寫長時誤擋。
    if utility == "gap-2":
        kids = node["children"]
        return (
            has_utility(attrs, "flex") and has_utility(attrs, "flex-col")
            and len(kids) == 2 and not any(kid["in_expr"] for kid in kids)
            and is_heading_row(kids[0]) and is_bordered_node(lines, kids[1])
        )
    if node["in_expr"] or at < 0:
        return False
    if utility == "mb-2":
        if not is_heading_row(node) or at + 1 >= len(siblings):
            return False
        nxt = siblings[at + 1]
        # 同一段距離只由一邊給:下一個兄弟再帶 mt-2 = 疊成 16
        return not nxt["in_expr"] and not has_utility(nxt["attrs"], "mt-2") and is_bordered_node(lines, nxt)
    if utility == "mt-2":
        if not is_bordered_node(lines, node) or at == 0:
            return False
        prev = siblings[at - 1]
        return not prev["in_expr"] and not has_utility(prev["attrs"], "mb-2") and is_heading_row(prev)
    return False


def node_magic_tokens(node):
    return set(magic_token_re.findall(node["attrs"]))


def is_heading_row_gap(node, own):
    """標題列自己的列內微距(2026-11-29,BL-036):元素本身是標題列(不是標題字)、橫排 flex / inline-flex + 交叉軸對齊、
    只帶 gap_utilities(gap-1 / gap-2)—— 標題 ↔ ⓘ 4px(info-tooltip.spec.md「與旁邊文字的距離」)是列內的字距,不是版面間距。"""
    attrs = node["attrs"]
    return (
        bool(own) and own <= allowed_gaps
        and re.search(r"\bclass(?:Name)?\s*=", attrs) is not None
        and has_any_utility(attrs, {"flex"} | inline_displays) and not has_utility(attrs, "flex-col")
        and has_any_utility(attrs, alignments)
        and not is_heading_node(node) and is_heading_row(node)
    )


def line_owners(lines, index, tokens):
    """這一行的寫死間距落在哪些元素上:開標籤跨過這一行、而且自己的 class(不含屬性裡巢狀元素的)帶著這一行的其中一個字。"""
    wanted = set(tokens)
    found = []
    todo = list(jsx_tree(lines)["children"])
    while todo:
        node = todo.pop()
        first, last = node["open_lines"]
        if first <= index <= last and node_magic_tokens(node) & wanted:
            found.append(node)
        todo.extend(rendered_kids(node))
    return found


def owner_micro_route(lines, node, line_tokens):
    """一個 owner 自己走得通任何一條:規格登記的寫法、標題塊、標題列的列內微距(含同時帶 mb-2)、gap-1 / gap-2 那幾條結構。"""
    own = node_magic_tokens(node)
    here = own & set(line_tokens)
    if any(spec_pattern_owner_ok(lines, node, pattern) for pattern in spec_patterns):
        return True
    if len(own) == 1 and own <= set(title_block["spacing_utilities"]) and title_block_node_ok(lines, node, next(iter(own))):
        return True
    if is_heading_row_gap(node, own):
        return True
    # 標題列同時帶列內微距與往下一塊的 mb-2(`flex items-center gap-1 mb-2`):兩個各自成立才放行
    if any(
        u != "gap-2" and u in own and own - {u}
        and title_block_node_ok(lines, node, u) and is_heading_row_gap(node, own - {u})
        for u in title_block["spacing_utilities"]
    ):
        return True
    return bool(here) and here <= allowed_gaps and owner_is_micro(lines, node, here)


def companion_list_ok(lines, node, pattern):
    """item_companions:owner 的直屬子元素有其中一個元件(例:FileUpload),另有一個直屬子元素本身就是這筆登記的清單
    (同一組條件判,但拿掉 item_companions —— 只接一層,不讓「上傳控件 + 另一個並排包」一路往下疊)。清單換成任意深度才有
    FileItem 的包裝(`<Preview>{files.map(…)}</Preview>`)不算,照擋。"""
    companions = set(pattern.get("item_companions", ()))
    if not companions:
        return False
    kids = [kid for kid, _ in dom_children(node)]
    if not any(kid["name"] in companions for kid in kids):
        return False
    inner = {key: value for key, value in pattern.items() if key != "item_companions"}
    return any(kid["name"] not in companions and spec_pattern_owner_ok(lines, kid, inner) for kid in kids)


def row_props(node):
    """只採這個元素上可確定的屬性。展開、重複或動態 class 可能覆蓋幾何。"""
    attrs = jsx_attributes(node["attrs"])
    props = dict(attrs)
    kind, cls = jsx_prop(node, "className")
    if kind == "expr":
        # Item Anatomy 的標準列用 cn 加上依模式選出的垂直留白。
        m = re.fullmatch(r"""\{\s*cn\(\s*(['"])([^'"]*)\1\s*,\s*ROW_TEXT_PADDING(?:\.\w+|\[\w+\]){2}\s*\)\s*\}""", props["className"])
        if not m:
            # 自組卡片的搜尋空狀態可以只移除底部留白。條件改到左右就不採信。
            m = re.fullmatch(r"""\{\s*cn\(\s*(['"])([^'"]*)\1\s*,\s*[\w. =!]+&&\s*(['"])p[tby]-0\3\s*\)\s*\}""", props["className"])
        if m:
            kind, cls = "literal", m[2]
    if len(attrs) != len(props) or "..." in props or kind not in ("absent", "literal"):
        return None, set()
    return props, set((cls or "").split())


def passive_row(node, attrs, classes):
    if attrs is None:
        return False
    return not ({"onClick", "onDoubleClick", "onPointerDown", "onMouseDown", "onKeyDown", "href"} & attrs.keys()
                or ("role" in attrs and jsx_prop(node, "role")[1] not in ("listitem", "row"))
                or any(c.split(":")[-1].lstrip("!").startswith(("cursor-pointer", "bg-")) for c in classes))


def padded_row(node, pattern, tokens):
    """頁面列用容器的左右留白。跨過浮層、另一個框或抵消留白的寫法就不能借用。"""
    props, classes = row_props(node)
    bodies = pattern["padded_by"]
    if (node["name"] not in ("li", "div", "section", "article") or not passive_row(node, props, classes)
            or not tokens <= classes or not classes.intersection(pattern["utilities_any"]) or "style" in props):
        return False
    horizontal = re.compile(r"(?:^|:)[!-]*(?:p[xslre]?|m[xslre]?)-")
    if any(horizontal.search(c) or c.split(":")[-1].lstrip("!").startswith("flex-col") for c in classes):
        return False
    kids = dom_children(node)
    if len(kids) < 2 or kids[0][1] or kids[1][1]:
        return False
    # NotificationSettingsCard 沒有前綴，保留內容接列尾的同一種頁面列。
    first, second = [kid["name"].removeprefix("DS.") for kid, _ in kids[:2]]
    content = ("ItemLabel", "ItemContent")
    if not ((first in content and second == "ItemSuffix") or second in (*content, "div", "span")):
        return False
    parent = node["parent"]
    while parent and parent["name"] is not None:
        if any(node is slot for slot in parent.get("props", [])):
            return False
        name = parent["name"].removeprefix("DS.")
        attrs, classes = row_props(parent)
        if attrs is None or (name not in bodies and name not in FRAGMENT_NAMES
                             and name not in ("article", "aside", "div", "li", "main", "ol", "section", "ul")):
            return False
        edges = [c for c in classes if horizontal.search(c)]
        if "style" in attrs:
            return not edges and bool(re.fullmatch(
                r"""\{\s*\{\s*padding(?:Inline)?\s*:\s*(['"])var\(--layout-space-(?:loose|tight)\)\1\s*,?\s*\}\s*\}""",
                attrs["style"] or ""))
        if edges:
            return len(edges) == 1 and bool(re.fullmatch(r"px?-\[var\(--layout-space-(?:loose|tight)\)\]", edges[0]))
        if name in bodies:
            return True
        if any(c.split(":")[-1].startswith(("bg-", "border", "shadow", "absolute", "fixed")) for c in classes):
            return False
        node, parent = parent, parent["parent"]
    return False


def text_line_height(node, body, caption):
    """文字欄裡一行的高度(px);看不出來回 None(照最大的門檻判)。規格的「兩行字高」只算名字一行、說明一行,所以限幾行都一樣。
    ① 字級寫在這個元素上(`text-body` / `text-caption`;產品自己的元件 = 呼叫的地方給的 className)→ 那一級一行的高。
    ② 名字加標籤的一行(BL-1050):橫排,第一個是 ①、其餘全是 <Tag>(可以是 {cond && <Tag/>})→ 兩者取高的。
    ③ 固定高(BL-1050):骨架與產品自己的元件,呼叫的地方寫 `h-N` / `h-[Npx]` 或 `height={N}`。"""
    attrs, classes = row_props(node)
    level = [px for token, px in (("text-body", body), ("text-caption", caption)) if token in classes]
    name = (node["name"] or "").removeprefix("DS.")
    sized = [c for c in classes if re.search(r"(?:^|:)!?(?:size|h|min-h|max-h|p|py|pt|pb|m|my|mt|mb|border)-", c) or c.split(":")[-1] in ("border", "border-t", "border-b", "border-y")]
    fixed = re.fullmatch(r"h-(?:(\d+(?:\.5)?)|\[(\d+(?:\.\d+)?)px\])", sized[0]) if len(sized) == 1 else None
    fixed = float(fixed[2] or float(fixed[1]) * 4) if fixed else None
    if attrs is not None and "height" in attrs:
        prop = re.fullmatch(r"\{\s*([1-9]\d*)\s*\}", attrs["height"] or "")
        fixed = float(prop[1]) if prop and not sized and name != "Skeleton" else None
    if level:
        # 字級與固定高同時寫(BL-1261):這一行佔的高取大的,最小高同一種算法;不會撐高的(h-auto、min-h-0)當沒寫;
        # 高寫成看不懂的樣子(變數、斷點、行內樣式)→ 看不出來。
        # 沒寫高的照字級算 —— 上下留白與框沿用原判,不在這條規則裡
        tall = [re.fullmatch(r"(?:min-)?h-(?:(\d+(?:\.5)?)|\[(\d+(?:\.\d+)?)px\])", c) for c in sized
                if re.match(r"!?(?:size|h|min-h)-", c.split(":")[-1]) and c not in ("h-auto", "h-fit", "min-h-0", "min-h-auto", "min-h-fit")]
        styled = "height" in ((attrs or {}).get("style") or "").lower()
        if len(level) != 1 or styled or None in tall or ("height" in (attrs or {}) and fixed is None):
            return None
        return max(level[0], fixed or 0, *(float(m[2] or float(m[1]) * 4) for m in tall))
    if attrs is None or "style" in attrs:
        return None
    if not name[:1].isupper():
        kids = dom_children(node)
        # 這一行自己寫了高度、上下留白或框 → 不只是名字與標籤那麼高
        if [c for c in sized if not re.match(r"border-(?!\d|[tby](?:-|$)|\[)", c.split(":")[-1])]:
            return None
        if "flex" not in classes or {"flex-col", "flex-wrap"} & classes or len(kids) < 2 or kids[0][1]:
            return None
        heights = [text_line_height(kids[0][0], body, caption)]
        for kid, _ in kids[1:]:
            props, cls = row_props(kid)
            if (kid["name"].removeprefix("DS.") != "Tag" or props is None or "style" in props
                    or any(re.search(r"(?:^|:)!?(?:size|h|min-h)-", c) for c in cls)):
                return None
            heights.append(TAG_LINE_PX["sm" if "size" in props and jsx_prop(kid, "size")[1] == "sm" else "md"])
        return None if None in heights else max(heights)
    return fixed


# <Tag> 的高(px):components/Tag/tag.tsx TAG_HEIGHT_PX(sm 20、md / lg 24)。量具測試逐值對那一行
TAG_LINE_PX = {"sm": 20, "md": 24}


def tall_prefix_row(lines, node, heights, tokens):
    """只認前綴與同列直屬文字欄。第三顆按鈕或巢狀內容的樣式不能替文字欄作證。"""
    kids = dom_children(node)
    props, classes = row_props(node)
    if (props is None or not tokens <= classes or len(kids) < 2
            or kids[0][1] or kids[1][1]):
        return False
    prefix, column = kids[0][0], kids[1][0]
    icon, prefix_classes = row_props(prefix)
    # 骨架列的前綴也是骨架:高度寫在 className(size-N;或一樣大的 h-N 與 w-N)
    bone = None
    if prefix["name"].removeprefix("DS.") == "Skeleton" and icon is not None:
        sides = {m[1]: m[2] for m in (re.fullmatch(r"(size|h|w)-(\d+)", c) for c in prefix_classes) if m}
        bone = sides.get("size") or (sides.get("h") if sides.get("h") == sides.get("w") else None)
        bone = str(int(bone) * 4) if bone else None
        prefix_classes = {c for c in prefix_classes if not re.fullmatch(r"(?:size|h|w)-\d+", c)}
    if (not (bone or re.fullmatch(r"(?:DS\.)?(?:Avatar|ItemAvatar|[A-Z]\w*Icon|Icon)", prefix["name"]))
            or not passive_row(prefix, icon, prefix_classes) or "style" in icon
            or any(re.search(r"(?:^|:)!?(?:size|h|min-h|max-h)-", c) for c in prefix_classes)):
        return False
    text, cls = row_props(column)
    if (not passive_row(column, text, cls)
            or "justify-center" not in cls or not text.get("style")):
        return False
    kind = column["name"].removeprefix("DS.")
    if kind == "ItemContent":
        mode = jsx_prop(column, "mode")[1] if "mode" in text else "reading"
        size = jsx_prop(column, "size")[1] if "size" in text else "md"
        if mode not in ("reading", "scanning") or size not in ("sm", "md", "lg") or "label" not in text:
            return False
        threshold = heights[mode + ("-lg" if size == "lg" else "")]
    elif kind in ("div", "span") and {"flex", "flex-col"} <= cls:
        kids = dom_children(column)
        if not kids:
            return False
        # 登記的兩行字高 = 名字一行 + 間距 2 + 說明一行 → 反推 body / caption 一行的高(數字由 token-twin-invariant 對 token)
        body = (heights["reading"] - 2) / 2
        caption = heights["body-caption"] - 2 - body
        rows = [text_line_height(kid, body, caption) for kid, _ in kids]
        # 不是剛好兩行、或有一行看不出高度 → 用最大的門檻(照擋的方向)
        threshold = rows[0] + 2 + rows[1] if len(rows) == 2 and None not in rows else max(heights.values())
    else:
        return False
    # 只讀無展開、無計算鍵的行內物件。前綴與文字欄要共用高度。
    ident = r"(?:[1-9][0-9]*|[A-Z_][A-Z_0-9]*)"
    size = re.fullmatch(r"\{\s*(" + ident + r")\s*\}", "{" + bone + "}" if bone else icon.get("size") or "")
    style = re.fullmatch(r"\{\s*\{\s*((?:[\w$]+\s*:\s*[\w$.]+\s*,\s*)*[\w$]+\s*:\s*[\w$.]+\s*,?)\s*\}\s*\}", text["style"])
    if not size or not style:
        return False
    values = re.findall(r"\bminHeight\s*:\s*([\w$.]+)", style[1])
    if values != [size[1]]:
        return False
    px = size[1]
    if not px.isdigit():
        before = jsx_tree(lines)["text"][:node["start_offset"]]
        if len(re.findall(r"(?<![\w$])" + re.escape(px) + r"(?![\w$])", before)) != 1:
            return False
        found = re.findall(r"^const\s+" + re.escape(px) + r"\s*=\s*([1-9][0-9]*)\s*;?\s*$",
                           before, re.M)
        if len(found) != 1:
            return False
        px = found[0]
    return int(px) > threshold


def is_dialog_opener(lines, node, names):
    """只開對話框的搜尋框(action-bar.spec.md「例外」):三個記號都寫在輸入框自己身上;展開屬性可能蓋掉記號,不採信。"""
    if node["name"] in ("div", "span"):
        kids = drawn_children(lines, node)
        return bool(kids) and len(kids) == 1 and kids[0][0]["name"] not in ("div", "span") and is_dialog_opener(lines, kids[0][0], names)
    return (
        (node["name"] or "").removeprefix("DS.") in names
        and "..." not in dict(jsx_attributes(node["attrs"]))
        and jsx_prop(node, "data-opens-dialog")[0] in ("true", "literal")
        and jsx_prop(node, "aria-haspopup") == ("literal", "dialog")
        and jsx_prop(node, "value") == ("literal", "")
    )


def own_parts(node):
    """這一列自己的零件:直屬,或隔著自己不畫框的包裝(HTML 元素、連結、asChild、list_cell 的 wrappers 與 row_parts)。
    產品自己的元件(例:<Card>)看不到裡面,裡面的頭像不替外面這一列作證。"""
    for kid, _ in dom_children(node):
        yield kid
        if (kid["name"][:1].islower() or kid["name"] in list_cell["wrappers"] + list_cell["row_parts"]
                or {"to", "href", "asChild"} & dict(jsx_attributes(kid["attrs"])).keys()):
            yield from own_parts(kid)


def spec_pattern_owner_ok(lines, node, pattern):
    """一個 owner 符合一筆規格登記的寫法:每個條件都對 owner 自己(開標籤、子樹、祖先鏈)判,見檔頭 SPEC_PATTERN_KEYS 的說明。"""
    attrs = node["attrs"]
    own = node_magic_tokens(node)
    if not has_class_attr(node) or not all(has_utility(attrs, utility) for utility in pattern["utilities"]):
        return False
    if "utilities_any" in pattern and not has_any_utility(attrs, pattern["utilities_any"]):
        return False
    if "utilities_none" in pattern and has_any_utility(attrs, pattern["utilities_none"]):
        return False
    if "magic_tokens_exact" in pattern and own != set(pattern["magic_tokens_exact"]):
        return False
    if "magic_tokens_subset" in pattern and not own <= set(pattern["magic_tokens_subset"]):
        return False
    if "owner_any" in pattern and not any(re.search(rx, f"<{node['name']}{attrs}") for rx in pattern["owner_any"]):
        return False
    if "subtree_text_all" in pattern:
        inner = node_inner_text(lines, node)
        if not all(needle in inner for needle in pattern["subtree_text_all"]):
            return False
    if "subtree_components" in pattern:
        wanted = set(pattern["subtree_components"])
        if sum(1 for child in own_parts(node) if child["name"] in wanted) < pattern["subtree_min"]:
            return False
    if "padded_by" in pattern and not padded_row(node, pattern, own | set(pattern["utilities"])):
        return False
    if "prefix_above" in pattern and not tall_prefix_row(lines, node, pattern["prefix_above"], own | set(pattern["utilities"])):
        return False
    if "item_components" in pattern:
        wanted = set(pattern["item_components"])
        if "padded_by" in pattern:
            wanted.update(["DS." + name for name in wanted])
        items = [kid for kid, expr in dom_children(node) if kid["name"] in wanted and (not expr or map_item(lines, node, kid))]
        if len(items) < pattern["item_min"] and not companion_list_ok(lines, node, pattern):
            return False
    if "ancestor_any" in pattern and not has_ancestor(node, set(pattern["ancestor_any"])):
        return False
    if "rows_only" in pattern and not holds_only_rows(lines, node):
        return False
    if "direct_children_all" in pattern:
        # 跟一排 Tag 同一個判法:展開運算式與 .map(,有文字或看不出畫什麼({children}、{items.map(renderCard)})= 不放行
        drawn_steps[0] = 0
        kids = drawn_children(lines, node)
        if kids is None or len(kids) < pattern["direct_children_min"]:
            return False
        if "dialog_opener" in pattern:
            rest = [pair for pair in kids if not is_dialog_opener(lines, pair[0], pattern["dialog_opener"])]
            if len(rest) != len(kids) - 1:
                return False
            kids = rest
        if any(kid["name"].removeprefix("DS.") not in pattern["direct_children_all"] for kid, _ in kids):
            return False
    if "field_children_min" in pattern and not is_rule5_field_row(node, pattern["field_children_min"]):
        return False
    return True


def is_canonical_micro_line(lines, index):
    if index < 0 or index >= len(lines):
        return False
    line = lines[index]
    tokens = magic_token_re.findall(line)
    if not tokens:
        return False

    # 逐元素判(BL-158,M37):這一行的每個寫死間距都要落在某個元素(owner)自己的 class 上,而且每個 owner 自己走得通一條
    # (owner_micro_route)—— 只看它的開標籤(className 可以寫在下一行、開標籤可以拆好幾行)、直屬子元素、子樹、祖先鏈;
    # 不看「往下 N 行」,也不借同一行別的元素(以前一行裡只要有一個 span 帶 flex + 對齊 + gap,整行的 gap 都放行)。
    owners = line_owners(lines, index, tokens)
    if owners:
        covered = set().union(*(node_magic_tokens(owner) for owner in owners))
        return set(tokens) <= covered and all(owner_micro_route(lines, owner, tokens) for owner in owners)

    # 沒有 JSX 元素帶這些字 = class 字串常數(`const pill = "inline-flex items-center gap-1"`):只剩 inline-flex 那一條,
    # class 本身就是證據。要有 class 指定或字串常數 —— JSX 文字裡提到 gap-1 / gap-2 的句子不是可執行的結構證據。
    return (
        all(token in allowed_gaps for token in tokens)
        and re.search(r"\bclass(?:Name)?\s*=|\b(?:const|let|var)\s+[A-Za-z_$][\w$]*\s*=\s*['\"`]", line) is not None
        and has_any_utility(line, alignments) and has_any_utility(line, inline_displays)
    )


# real_marker_starts:寫在註解記號後面的才算標記(-ok / -allow / -skip 家族);唯一一份住 _hook_integrity.sh
exec(os.environ["GOVERNANCE_REAL_MARKER_PY"])


def countable_markers(content):
    lines = content.splitlines()
    result = []
    for index, line in enumerate(lines):
        found = list(marker_re.finditer(line))
        real = real_marker_starts(line) if found else set()
        for match in found:
            marker = match.group(0)
            if re.search(r"-(?:ok|allow|skip)$", marker) and match.start() not in real:
                continue
            if marker == "@layout-space-magic-ok" and (
                is_canonical_micro_line(lines, index)
                or is_canonical_micro_line(lines, index + 1)
            ):
                continue
            result.append(marker)
    return result


def filter_layout_candidates(text, candidate_rows):
    lines = text.splitlines()
    kept = []
    for candidate in candidate_rows:
        if not candidate:
            continue
        match = re.match(r"([0-9]+):(.*)", candidate, re.DOTALL)
        if not match:
            raise ValueError("layout candidate lacks a line number")
        if not is_canonical_micro_line(lines, int(match.group(1)) - 1):
            kept.append(candidate)
    return kept


if mode == "filter-layout-candidates":
    for candidate in filter_layout_candidates(payload, candidates.splitlines()):
        print(candidate)
elif mode == "filter-layout-candidates-files":
    # 好幾個檔一次判(scripts/gates/static/story-layer-drift-invariant.mjs 全樹掃描用):payload = JSON [{"text", "lines": [行號…]}],
    # 每個檔各自建 JSX 樹 —— 不把檔接成一份(接起來時上一檔沒關上的元素會把下一檔的元素收成子元素)。
    # 輸出每個檔「不是 canonical micro」的行號:JSON [[行號…], …],順序與輸入相同。
    files = json.loads(payload)
    if not isinstance(files, list):
        raise ValueError("layout candidate files payload must be a list")
    result = []
    for entry in files:
        if not isinstance(entry, dict) or not isinstance(entry.get("text"), str) or not isinstance(entry.get("lines"), list):
            raise ValueError("layout candidate file entry is invalid")
        rows = entry["text"].splitlines()
        wanted = []
        for number in entry["lines"]:
            if not isinstance(number, int) or number < 1:
                raise ValueError("layout candidate line number is invalid")
            wanted.append(f"{number}:{rows[number - 1] if number <= len(rows) else ''}")
        result.append([int(row.split(":", 1)[0]) for row in filter_layout_candidates(entry["text"], wanted)])
    print(json.dumps(result))
elif mode == "content-markers":
    print("\n".join(countable_markers(payload)))
elif mode == "repo-markers":
    root = os.path.abspath(scan_root)
    root_stat = os.lstat(root)
    if not stat.S_ISDIR(root_stat.st_mode) or stat.S_ISLNK(root_stat.st_mode):
        raise ValueError("repository marker root is unsafe")
    # 同一次 CI 重播共用掃描結果(BL-152 第 2 步):governance:check 重播的是同一份已提交的快照,每個帶標記的檔都重掃一次
    # 整個 app 的結果完全相同,app 越大越慢(每多一個帶標記的檔就多掃一次全部)。checker 每次執行建一個私有暫存夾
    #(GOVERNANCE_REPLAY_MEMO_DIR,0700、同一使用者),第一個算到的子行程寫入、之後的照讀;鍵 = 掃描根的實際路徑。
    # 只認 CI 重播(GOVERNANCE_STATIC_REPLAY=1):寫入當下的檔每次都在變,不能共用。暫存夾或紀錄不合規格一律丟錯(fail closed)。
    # 兩面:hooks/tests/test_check_escape_marker_abuse.sh 預放一筆不同的紀錄 → 結果跟著紀錄走(證明真的讀它);
    # scripts/tests/test-consumer-content-debt.mjs 共用 / 不共用(--replay-reference)兩份報告的診斷逐筆相同。
    memo_path = None
    memo_dir = os.environ.get("GOVERNANCE_REPLAY_MEMO_DIR", "")
    if memo_dir:
        if os.environ.get("GOVERNANCE_STATIC_REPLAY", "0") != "1":
            raise ValueError("replay memo is only valid during static CI replay")
        memo_stat = os.lstat(memo_dir)
        if (
            not os.path.isabs(memo_dir)
            or not stat.S_ISDIR(memo_stat.st_mode)
            or memo_stat.st_uid != os.getuid()
            or memo_stat.st_mode & 0o077
        ):
            raise ValueError("replay memo directory is unsafe")
        memo_root = os.path.realpath(root)
        memo_path = os.path.join(memo_dir, "repo-markers-" + hashlib.sha256(memo_root.encode("utf-8")).hexdigest() + ".json")
        if os.path.lexists(memo_path):
            entry_stat = os.lstat(memo_path)
            if not stat.S_ISREG(entry_stat.st_mode) or entry_stat.st_uid != os.getuid() or entry_stat.st_mode & 0o077:
                raise ValueError("replay memo entry is unsafe")
            with open(memo_path, encoding="utf-8", errors="strict") as source:
                memo = json.load(source)
            if (
                not isinstance(memo, dict)
                or set(memo) != {"schemaVersion", "mode", "root", "markers"}
                or memo["schemaVersion"] != 1
                or memo["mode"] != "repo-markers"
                or memo["root"] != memo_root
                or not isinstance(memo["markers"], list)
                or not all(isinstance(marker, str) for marker in memo["markers"])
            ):
                raise ValueError("replay memo entry is invalid")
            print("\n".join(memo["markers"]))
            sys.exit(0)
    output = []
    # 規範位置的建置輸出只在 app 根(apps/<name>)的直接子資料夾略過;清單正本 scripts/lib/consumer-output-roots.mjs
    #(hook 端寫成字面值,逐字相同由 scripts/tests/test-setup-governance.mjs 守;2026-11-27 上游判定 B4)。
    # root 是 apps/<name> 時 app 根 = root;root 是 apps/ 時 app 根 = root 的每個子資料夾。
    output_names = ('node_modules', 'dist', 'build', 'coverage', 'storybook-static', '.next', '.turbo', '.cache', '.vite')
    app_depth = 0 if os.path.basename(os.path.dirname(root)) == "apps" else 1
    # 巢狀子專案的輸出(apps/<app>/<名稱>/dist;BL-138):名字在清單裡、而且 git 把整個資料夾列為未追蹤且被忽略才略過。
    # 判定與理由同 scripts/lib/consumer-output-roots.mjs untrackedIgnoredOutputDirectories(參數逐字相同由
    # scripts/tests/test-setup-governance.mjs 守);專案根不是 git 頂層 / git 跑不起來 → 不略過(照舊全掃)。
    untracked_ignored_git_args = ('ls-files', '-z', '--others', '--ignored', '--exclude-standard', '--directory')
    project_root = os.path.dirname(os.path.dirname(root)) if app_depth == 0 else os.path.dirname(root)
    nested_outputs = set()
    git_env = {"PATH": os.environ.get("PATH", ""), "GIT_CONFIG_NOSYSTEM": "1", "GIT_CONFIG_GLOBAL": os.devnull, "LC_ALL": "C"}
    try:
        top = subprocess.run(["git", "-c", "core.fsmonitor=false", "rev-parse", "--show-toplevel"], cwd=project_root,
                             env=git_env, capture_output=True, timeout=15, check=False)
        if top.returncode == 0 and os.path.realpath(top.stdout.decode("utf-8").strip()) == os.path.realpath(project_root):
            listed = subprocess.run(["git", "-c", "core.fsmonitor=false", *untracked_ignored_git_args], cwd=project_root,
                                    env=git_env, capture_output=True, timeout=15, check=False)
            if listed.returncode == 0:
                for entry in listed.stdout.decode("utf-8").split("\0"):
                    if not entry.endswith("/"):
                        continue
                    parts = entry[:-1].split("/")
                    if any(part in ("", ".", "..") for part in parts) or parts[-1] not in output_names:
                        continue
                    nested_outputs.add(os.path.realpath(os.path.join(project_root, *parts)))
    except (OSError, subprocess.SubprocessError, UnicodeDecodeError):
        nested_outputs = set()
    for current, dirs, files in os.walk(root, followlinks=False):
        depth = 0 if current == root else len(os.path.relpath(current, root).split(os.sep))
        dirs[:] = sorted(
            name for name in dirs
            if not os.path.islink(os.path.join(current, name))
            and not (depth == app_depth and name in output_names)
            and os.path.realpath(os.path.join(current, name)) not in nested_outputs
        )
        for name in sorted(files):
            if not name.endswith((".ts", ".tsx")):
                continue
            path = os.path.join(current, name)
            entry = os.lstat(path)
            if not stat.S_ISREG(entry.st_mode) or stat.S_ISLNK(entry.st_mode):
                continue
            with open(path, encoding="utf-8", errors="strict") as source:
                output.extend(countable_markers(source.read()))
    if memo_path:
        # 先寫同資料夾的暫存檔再改名(並行的子行程可能同時算到同一格,內容相同,誰最後改名都一樣)
        temporary = f"{memo_path}.{os.getpid()}.tmp"
        descriptor = os.open(temporary, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(descriptor, "w", encoding="utf-8") as target:
            json.dump({"schemaVersion": 1, "mode": "repo-markers", "root": os.path.realpath(root), "markers": output}, target)
        os.replace(temporary, memo_path)
    print("\n".join(output))
else:
    raise ValueError(f"unknown micro-geometry scan mode:{mode}")
PY
}

governance_filter_canonical_micro_geometry() {
  governance_micro_geometry_scan filter-layout-candidates "$1" "$2"
}

# 好幾個檔一次判、每檔各自建樹:$1 = JSON [{"text", "lines"}];印 JSON [[不是 micro 的行號…], …]
governance_filter_canonical_micro_geometry_files() {
  governance_micro_geometry_scan filter-layout-candidates-files "$1"
}

governance_countable_escape_markers() {
  governance_micro_geometry_scan content-markers "$1"
}

governance_countable_repository_escape_markers() {
  governance_micro_geometry_scan repo-markers "" "" "$1"
}
