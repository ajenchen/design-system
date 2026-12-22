#!/usr/bin/env python3
# 規則出處(@implements;scripts/lib/implements-trace.mjs 判逐字):
# @implements AGENTS.md#元件完成 + Exploration 「正式 `packages/design-system/src/`,比稿 `src/explorations/`(`*.v1.stories.tsx` + `notes.md`,定案才升級 patterns/ 或 components/)」 sha:3b1de36a379b
import json
import hashlib
import os
import re
import subprocess
import sys
import tempfile
import time

def integrity_failure(message):
    print(f"GOVERNANCE_INTEGRITY: {message}", file=sys.stderr)
    raise SystemExit(70)


def resolve_project_root():
    configured = os.environ.get('GOVERNANCE_PROJECT_DIR')
    if configured and os.path.isdir(configured):
        return os.path.realpath(os.path.abspath(configured))
    try:
        return subprocess.check_output(
            ['git', '-C', os.path.dirname(os.path.abspath(__file__)), 'rev-parse', '--show-toplevel'],
            text=True,
            stderr=subprocess.DEVNULL,
        ).strip()
    except Exception:
        # The caller classifies this as an integrity fault before path-scoped enforcement runs.
        return ''

PROJECT_ROOT = resolve_project_root()

def governance_runtime_state_dir():
    """Return the trusted provider-neutral state directory, or None.

    Telemetry is opt-in and may only live below the repository's governance
    runtime root.  This mirrors _log-fire.sh without assuming a Claude or Codex
    discovery directory.
    """
    if os.environ.get('GOVERNANCE_TELEMETRY_OPT_IN', '0') != '1':
        return None
    if os.environ.get('GOVERNANCE_READ_ONLY', '0') == '1':
        return None
    if not PROJECT_ROOT or not os.path.isdir(PROJECT_ROOT):
        return None

    try:
        git_dir = subprocess.check_output(
            ['git', '-C', PROJECT_ROOT, 'rev-parse', '--absolute-git-dir'],
            text=True,
            stderr=subprocess.DEVNULL,
        ).strip()
    except Exception:
        root_hash = hashlib.sha256(PROJECT_ROOT.encode()).hexdigest()[:16]
        runtime_parent = os.path.realpath(
            os.path.abspath(os.environ.get('TMPDIR') or tempfile.gettempdir())
        )
        allowed_root = os.path.join(runtime_parent, 'governance-runtime', root_hash)
    else:
        runtime_parent = os.path.realpath(os.path.abspath(git_dir))
        allowed_root = os.path.join(runtime_parent, 'governance-runtime')

    def safe_runtime_path(root, candidate):
        root = os.path.abspath(root)
        target = os.path.abspath(candidate)
        try:
            if os.path.commonpath([root, target]) != root:
                return None
        except ValueError:
            return None
        cursor = root
        if os.path.lexists(cursor) and os.path.islink(cursor):
            return None
        relative = os.path.relpath(target, root)
        if relative != '.':
            for segment in relative.split(os.sep):
                cursor = os.path.join(cursor, segment)
                if not os.path.lexists(cursor):
                    break
                if os.path.islink(cursor):
                    return None
        return target

    runtime_root = safe_runtime_path(
        runtime_parent,
        os.environ.get('GOVERNANCE_RUNTIME_ROOT', allowed_root),
    )
    if runtime_root != allowed_root:
        return None

    state_dir = safe_runtime_path(
        runtime_root,
        os.environ.get('GOVERNANCE_STATE_DIR', runtime_root),
    )
    if state_dir is None:
        return None
    return state_dir


# Per-hook fire logging (enables provider-neutral dead-hook detection). It is
# disabled by default and never recreates a provider discovery directory.
try:
    _log_dir = governance_runtime_state_dir()
    if not _log_dir:
        raise RuntimeError('governance telemetry is disabled or untrusted')
    os.makedirs(_log_dir, exist_ok=True)
    with open(os.path.join(_log_dir, 'hook-fires-per-hook.jsonl'), 'a') as _f:
        _f.write(json.dumps({'ts': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'hook': os.path.basename(__file__)}) + '\n')
except Exception:
    pass

# Project root for absolute→relative path normalization (real Edit/Write events carry absolute
# file_path; prefix matching must use the same explicit/git-resolved root as enforcement).

def to_project_relative(path):
    if os.path.isabs(path) and PROJECT_ROOT:
        return os.path.relpath(os.path.realpath(path), PROJECT_ROOT)
    return path

def load_event():
    try:
        event = json.load(sys.stdin)
    except Exception as error:
        integrity_failure(f"prototype import hook input could not be parsed:{error.__class__.__name__}")
    if not isinstance(event, dict):
        integrity_failure("prototype import hook input must be an object")
    if "tool_name" in event and not isinstance(event["tool_name"], str):
        integrity_failure("prototype import hook tool_name must be a string")
    tool_input = event.get("tool_input", {})
    if not isinstance(tool_input, dict):
        integrity_failure("prototype import hook tool_input must be an object")
    for key in ("file_path",):
        if key in tool_input and not isinstance(tool_input[key], str):
            integrity_failure(f"prototype import hook {key} must be a string")
    for key in ("edits", "files"):
        values = tool_input.get(key)
        if values is None:
            continue
        if not isinstance(values, list):
            integrity_failure(f"prototype import hook {key} must be an array")
        for item in values:
            if not isinstance(item, dict):
                integrity_failure(f"prototype import hook {key} entries must be objects")
            if "file_path" in item and not isinstance(item["file_path"], str):
                integrity_failure(f"prototype import hook {key}.file_path must be a string")
    return event

def collect_file_paths(tool_input):
    paths = []

    if not isinstance(tool_input, dict):
        return paths

    file_path = tool_input.get("file_path")
    if isinstance(file_path, str):
        paths.append(file_path)

    edits = tool_input.get("edits")
    if isinstance(edits, list):
        for item in edits:
            if isinstance(item, dict):
                p = item.get("file_path")
                if isinstance(p, str):
                    paths.append(p)

    files = tool_input.get("files")
    if isinstance(files, list):
        for item in files:
            if isinstance(item, dict):
                p = item.get("file_path")
                if isinstance(p, str):
                    paths.append(p)

    return list(dict.fromkeys(paths))

# 重播預篩宣告(BL-152,格式與檢查住 scripts/lib/replay-path-scope.mjs):should_check 只看這兩種副檔名
# @replay-path-suffixes: .ts .tsx
REPLAY_PATH_SUFFIXES = (".ts", ".tsx")


SHARED_WORKSPACES_REGISTRY = "governance/shared-workspaces.json"
SHARED_WORKSPACE_ENTRY = re.compile(r"^packages/[a-z0-9][a-z0-9._-]*$")
HOST_WORKSPACE_ENTRY = re.compile(r"^apps/[a-z0-9][a-z0-9._-]*$")
SHARED_WORKSPACES_KEY_SETS = (["schemaVersion", "sharedWorkspaces"], ["hosts", "schemaVersion", "sharedWorkspaces"])


def registered_shared_workspaces():
    # 產品登記過的共用層(BL-153):與 hooks/lib/_provider_paths.sh governance_shared_workspace_for_path 讀同一份登記、
    # 同一個形狀判定;沒有登記檔、是連結或形狀不對 → 視同沒有共用層(登記檔壞了由 governance:check 擋)。
    # 可省略的 hosts(BL-422 組合殼,apps/<小寫名>)照 scripts/lib/product-workspaces.mjs 同一個寫法驗;只認兩個鍵的話,
    # 產品一加 hosts,這裡會靜默當成沒有共用層。
    if not PROJECT_ROOT:
        return set()
    path = os.path.join(PROJECT_ROOT, SHARED_WORKSPACES_REGISTRY)
    try:
        if os.path.islink(path) or not os.path.isfile(path):
            return set()
        with open(path, encoding="utf-8") as handle:
            value = json.load(handle)
    except (OSError, ValueError):
        return set()
    if not isinstance(value, dict) or sorted(value) not in SHARED_WORKSPACES_KEY_SETS:
        return set()
    version = value["schemaVersion"]
    if isinstance(version, bool) or not isinstance(version, (int, float)) or version != 1:
        return set()
    entries = value["sharedWorkspaces"]
    if not isinstance(entries, list) or not all(isinstance(entry, str) and SHARED_WORKSPACE_ENTRY.match(entry) for entry in entries):
        return set()
    if len(set(entries)) != len(entries):
        return set()
    hosts = value.get("hosts", [])
    if not isinstance(hosts, list) or not all(isinstance(entry, str) and HOST_WORKSPACE_ENTRY.match(entry) for entry in hosts):
        return set()
    if len(set(hosts)) != len(hosts):
        return set()
    return set(entries)


def should_check(path):
    normalized = path.replace("\\", "/").removeprefix("./")
    if normalized.startswith("../") or normalized.startswith("/"):
        return False
    if normalized.startswith("src/"):
        source_relative = normalized[len("src/"):]
    else:
        match = re.match(r"^apps/[^/]+/src/(.+)$", normalized)
        shared = re.match(r"^(packages/[^/]+)/src/(.+)$", normalized)
        if match:
            source_relative = match.group(1)
        elif shared and shared.group(1) in registered_shared_workspaces():
            source_relative = shared.group(2)
        else:
            return False
    if source_relative.startswith("explorations/"):
        return False
    return normalized.endswith(REPLAY_PATH_SUFFIXES)

# 逐行豁免(2026-11-27 r72;以前這條沒有任何出口):import 那一行或它上一行寫 `@exploration-import-ok: <理由>`
# (例:暫時把比稿頁接進產品 demo 給 stakeholder 看)。冒號後要有理由,只寫冒號或只剩註解收尾照擋。
# 內容預篩宣告(BL-626,格式與檢查同上一支宣告):四個樣式都含 explorations/
# @replay-content-any: explorations/
REPLAY_CONTENT_ANY = ("explorations/",)
EXPLORATION_IMPORT_OK = re.compile(r'@exploration-import-ok:[ \t]*(?!\*/|-->)\S')


def contains_exploration_import(content):
    patterns = [
        r'from\s+[\'"].*src/explorations/.*[\'"]',
        r'from\s+[\'"].*explorations/.*[\'"]',
        r'import\s+[\'"].*src/explorations/.*[\'"]',
        r'import\s+[\'"].*explorations/.*[\'"]'
    ]
    lines = content.split('\n')
    for index, line in enumerate(lines):
        if not any(re.search(p, line) for p in patterns):
            continue
        previous = lines[index - 1] if index > 0 else ''
        if EXPLORATION_IMPORT_OK.search(line) or EXPLORATION_IMPORT_OK.search(previous):
            continue
        return True
    return False

def main():
    event = load_event()
    if not PROJECT_ROOT or not os.path.isdir(PROJECT_ROOT):
        integrity_failure("prototype import hook project root could not be resolved")

    tool_input = event.get("tool_input", {})
    touched_paths = collect_file_paths(tool_input)

    offenders = []

    for path in touched_paths:
        rel_path = to_project_relative(path)
        if not should_check(rel_path):
            continue
        abs_path = path if os.path.isabs(path) else os.path.join(PROJECT_ROOT, path)
        if not os.path.lexists(abs_path):
            integrity_failure(f"prototype import target is missing:{rel_path}")
        if os.path.islink(abs_path) or not os.path.isfile(abs_path):
            integrity_failure(f"prototype import target is unsafe:{rel_path}")

        try:
            with open(abs_path, "r", encoding="utf-8") as f:
                content = f.read()
        except Exception as error:
            integrity_failure(
                f"prototype import target could not be read:{rel_path}:{error.__class__.__name__}"
            )

        if not any(word in content for word in REPLAY_CONTENT_ANY):
            continue
        if contains_exploration_import(content):
            offenders.append(rel_path)

    if offenders:
        lines = [
            "Blocked: 正式程式碼不得 import src/explorations/ 內的檔案。"
        ]
        lines.extend(f"- {p}" for p in offenders)
        lines.append(
            "有合理理由(例:暫時把比稿頁接進產品 demo)可自行豁免:在那一行 import 或它上一行寫 "
            "// @exploration-import-ok: <理由>(理由必填;不必等 DS 同意,DS 會定期看豁免清單補情境)。"
        )
        print("\n".join(lines), file=sys.stderr)
        sys.exit(2)

    sys.exit(0)

if __name__ == "__main__":
    main()
