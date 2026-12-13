#!/bin/bash
# Provider/canonical path resolver for canonical hooks.
#
# This file is sourced. Keep provider facts in packages/governance/canonical/providers.json;
# hooks consume those facts through these functions instead of naming .claude/.codex homes.

governance_corpus_root() {
  local root="${GOVERNANCE_CORPUS_ROOT:-}"
  if [ -z "$root" ]; then
    local helper_dir
    helper_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" 2>/dev/null && pwd -P)" || return 1
    root="$(git -C "$helper_dir" rev-parse --show-toplevel 2>/dev/null || true)"
  fi
  [ -n "$root" ] && [ -d "$root" ] || return 1
  (cd "$root" 2>/dev/null && pwd -P)
}

governance_provider_registry_file() {
  local corpus registry
  corpus="$(governance_corpus_root)" || return 1
  registry="${GOVERNANCE_PROVIDER_REGISTRY:-$corpus/packages/governance/canonical/providers.json}"
  registry="$(python3 - "$corpus" "$registry" <<'PY'
import os
import sys

root = os.path.abspath(sys.argv[1])
raw = sys.argv[2]
target = os.path.abspath(raw if os.path.isabs(raw) else os.path.join(root, raw))
try:
    if os.path.commonpath([root, target]) != root:
        raise ValueError('outside corpus')
except ValueError:
    raise SystemExit(2)
cursor = root
for segment in os.path.relpath(target, root).split(os.sep):
    if segment == '.':
        continue
    cursor = os.path.join(cursor, segment)
    if not os.path.lexists(cursor):
        break
    if os.path.islink(cursor):
        raise SystemExit(2)
print(target)
PY
)" || return 1
  [ -f "$registry" ] && [ ! -L "$registry" ] || return 1
  printf '%s\n' "$registry"
}

governance_registry_repository_path() {
  local value="$1"
  [ -n "$value" ] || return 1
  case "$value" in
    /*|*\\*|*//*|*$'\n'*|*$'\r'*) return 1 ;;
  esac
  case "/$value/" in
    */../*|*/./*) return 1 ;;
  esac
  printf '%s\n' "${value#./}"
}

governance_canonical_relative_root() {
  local key="$1" registry value
  registry="$(governance_provider_registry_file)" || return 1
  value=$(jq -er --arg key "$key" '.canonical.roots[$key] | select(type == "string" and length > 0)' "$registry" 2>/dev/null) || return 1
  governance_registry_repository_path "$value"
}

governance_canonical_root() {
  local corpus relative
  corpus="$(governance_corpus_root)" || return 1
  relative="$(governance_canonical_relative_root "$1")" || return 1
  printf '%s\n' "$corpus/$relative"
}

governance_provider_string_field() {
  local field="$1" registry provider value
  provider="${GOVERNANCE_PROVIDER:-${GOVERNANCE_SELF_PROVIDER:-}}"
  printf '%s' "$provider" | grep -qE '^[a-z][a-z0-9-]*$' || return 1
  registry="$(governance_provider_registry_file)" || return 1
  case "$field" in
    instructionEntry|sharedInstructionEntry|skillDirectory|hookConfig) ;;
    *) return 1 ;;
  esac
  value=$(jq -er --arg id "$provider" --arg field "$field" '
    first(.providers[] | select(.id == $id) | .[$field])
    | select(type == "string" and length > 0)
  ' "$registry" 2>/dev/null) || return 1
  governance_registry_repository_path "$value"
}

governance_provider_managed_roots() {
  local registry provider values value count index=0
  provider="${GOVERNANCE_PROVIDER:-${GOVERNANCE_SELF_PROVIDER:-}}"
  printf '%s' "$provider" | grep -qE '^[a-z][a-z0-9-]*$' || return 1
  registry="$(governance_provider_registry_file)" || return 1
  values=$(jq -cer --arg id "$provider" '
    first(.providers[] | select(.id == $id)) as $provider
    | select($provider != null)
    | [
        $provider.skillDirectory,
        ($provider.adapter.repositoryManagedTrees // {} | to_entries[]?.value)
      ]
    | map(select(type == "string" and length > 0))
    | unique
  ' "$registry" 2>/dev/null) || return 1
  count=$(printf '%s' "$values" | jq -er 'length' 2>/dev/null) || return 1
  while [ "$index" -lt "$count" ]; do
    value=$(printf '%s' "$values" | jq -er --argjson index "$index" '.[$index]' 2>/dev/null) || return 1
    governance_registry_repository_path "$value" || return 1
    index=$((index + 1))
  done
}

governance_provider_skill_entry_file() {
  local registry provider
  provider="${GOVERNANCE_PROVIDER:-${GOVERNANCE_SELF_PROVIDER:-}}"
  printf '%s' "$provider" | grep -qE '^[a-z][a-z0-9-]*$' || return 1
  registry="$(governance_provider_registry_file)" || return 1
  jq -er --arg id "$provider" '
    first(.providers[] | select(.id == $id)) as $provider
    | $provider.adapter.skillView.materializerId as $materializer
    | select($materializer | type == "string")
    | .canonical.materializers.skillViews[$materializer].entryFile
    | select(type == "string" and test("^[A-Z][A-Z0-9_-]*\\.md$"))
  ' "$registry" 2>/dev/null
}

governance_project_root() {
  local project="${GOVERNANCE_PROJECT_DIR:-$(pwd)}"
  [ -n "$project" ] && [ -d "$project" ] || return 1
  (cd "$project" 2>/dev/null && pwd -P)
}

governance_project_relative_path() {
  local project target="$1"
  project="$(governance_project_root)" || return 1
  python3 - "$project" "$target" <<'PY'
import os
import sys

root = os.path.realpath(os.path.abspath(sys.argv[1]))
raw = sys.argv[2]
target = os.path.realpath(os.path.abspath(raw if os.path.isabs(raw) else os.path.join(root, raw)))
try:
    if os.path.commonpath([root, target]) != root:
        raise ValueError('outside project')
except ValueError:
    raise SystemExit(2)
print(os.path.relpath(target, root).replace(os.sep, '/'))
PY
}

# 編輯檔屬於哪一個 apps/<name>(2026-11-27 規格核對必修 1 + M10 同族:escape marker 計數根與 app story title
# 共用這一支)。取「相對專案根的路徑」在 apps/ 之後的**第一段**:巢狀 apps/alpha/src/apps/zzz/… → alpha;
# 專案根本身在 …/apps/proj/ 底下也不會取到 proj(以前兩處各用貪婪 sed 抓整條路徑最後一個 apps/<x>/)。
# 不在任何 app 底下、在專案外、或名字不像資料夾名 → 印空字串(回 0)。
governance_app_name_for_path() {
  local rel app=''
  rel="$(governance_project_relative_path "$1" 2>/dev/null)" || rel=''
  case "$rel" in
    apps/*/*) app="${rel#apps/}"; app="${app%%/*}" ;;
  esac
  case "$app" in
    ''|.*|*[!A-Za-z0-9._-]*) app='' ;;
  esac
  printf '%s' "$app"
}

# 編輯檔屬於哪一個登記過的產品共用層(2026-12-06,BL-153):產品自有的 governance/shared-workspaces.json
# 形狀封閉 {"schemaVersion":1,"sharedWorkspaces":["packages/<小寫名>",…],"hosts"?:["apps/<小寫名>",…]}(hosts 可省略,
# BL-422 組合殼;形狀與 scripts/lib/product-workspaces.mjs readSharedWorkspaceRegistry 相同,三處一起改 —— 只認兩個鍵的話,
# 產品一加 hosts,這裡會靜默當成沒有共用層);編輯檔相對專案根的路徑在 packages/ 之後的
# 第一段是登記過的名字 → 印 packages/<名字>。不在任何登記過的共用層、沒有登記檔、登記檔是連結或形狀不對 → 印空字串(回 0):
# 登記檔壞了由 governance:check 擋,hook 這端視同沒有共用層。只認登記、不看 package.json workspaces:DS 作者 repo 的
# workspaces 本來就有 packages/*,拿 workspaces 判斷會把 DS 原始碼當產品共用層(M37)。block_prototype_imports.py 讀同一份登記。
governance_shared_workspace_for_path() {
  local rel name project registry
  case "$1" in *packages/*) ;; *) return 0 ;; esac
  rel="$(governance_project_relative_path "$1" 2>/dev/null)" || rel=''
  case "$rel" in
    packages/*/*) name="${rel#packages/}"; name="${name%%/*}" ;;
    *) return 0 ;;
  esac
  case "$name" in
    [a-z0-9]*) ;;
    *) return 0 ;;
  esac
  case "$name" in
    *[!a-z0-9._-]*) return 0 ;;
  esac
  project="$(governance_project_root 2>/dev/null)" || return 0
  registry="$project/governance/shared-workspaces.json"
  [ -f "$registry" ] && [ ! -L "$registry" ] || return 0
  jq -e --arg workspace "packages/$name" '
    type == "object"
    and ((keys | sort) == ["schemaVersion", "sharedWorkspaces"] or (keys | sort) == ["hosts", "schemaVersion", "sharedWorkspaces"])
    and .schemaVersion == 1
    and (.sharedWorkspaces | type == "array")
    and all(.sharedWorkspaces[]; type == "string" and test("^packages/[a-z0-9][a-z0-9._-]*$"))
    and ((.sharedWorkspaces | length) == (.sharedWorkspaces | unique | length))
    and ((has("hosts") | not)
      or ((.hosts | type == "array")
        and all(.hosts[]; type == "string" and test("^apps/[a-z0-9][a-z0-9._-]*$"))
        and ((.hosts | length) == (.hosts | unique | length))))
    and any(.sharedWorkspaces[]; . == $workspace)
  ' "$registry" >/dev/null 2>&1 || return 0
  printf 'packages/%s' "$name"
}

# 同上,只回狀態:在登記過的共用層 → 0,否則 → 1(重播 hook 的範圍判斷用)
governance_in_shared_workspace() {
  [ -n "$(governance_shared_workspace_for_path "$1")" ]
}

governance_path_is_under() {
  local candidate="${1#./}" root="${2#./}"
  root="${root%/}"
  [ -n "$root" ] || return 1
  case "$candidate" in
    "$root"|"$root"/*) return 0 ;;
    *) return 1 ;;
  esac
}
