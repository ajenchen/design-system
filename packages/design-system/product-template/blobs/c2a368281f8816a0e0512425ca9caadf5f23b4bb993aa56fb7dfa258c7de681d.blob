#!/bin/bash
# Cloud setup for Claude Code on the web and Codex Cloud (README "Local, cloud, and container setup"
# holds the only description and the environment's few-line Setup script that runs this file).
# Installs the exact Node.js in scripts/.node-version from the official nodejs.org release, verified
# against the release's SHASUMS256.txt, puts its bin directory first on PATH for later shells (a marked
# block at the top of ~/.bashrc), then runs `npm run setup:all` with it and returns that exit status.
# Any failure exits non-zero. `--pin-session-path <file>` installs nothing: when that Node.js is in place
# it appends the same PATH line to <file> (the SessionStart hooks pass the provider's session environment
# file), otherwise it prints one warning line on stderr and exits 1.
# Managed file: delivered by `npm run sync-all`; do not edit by hand.
set -uo pipefail
cd "$(dirname "$0")/.." || exit 1
PIN_FILE=""
case "${1:-}" in
  "") ;;
  --pin-session-path)
    PIN_FILE="${2:-}"
    [ -n "$PIN_FILE" ] || { echo "cloud-setup: --pin-session-path needs the session environment file" >&2; exit 2; }
    ;;
  *) echo "cloud-setup: unknown argument: $1" >&2; exit 2 ;;
esac
NODE_VERSION="$(tr -d '[:space:]' 2>/dev/null < scripts/.node-version)"
if ! [[ "$NODE_VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "cloud-setup: $(pwd)/scripts/.node-version must hold one exact X.Y.Z version" >&2
  exit 1
fi
NODE_ROOT="${CLOUD_SETUP_NODE_ROOT:-/opt}"
case "$NODE_ROOT" in
  /*) ;;
  *) echo "cloud-setup: CLOUD_SETUP_NODE_ROOT must be an absolute path" >&2; exit 1 ;;
esac
case "$NODE_ROOT" in
  *[\"\$\`\\]* | *$'\n'*)
    echo "cloud-setup: CLOUD_SETUP_NODE_ROOT must not contain quotes, dollar signs, backquotes, backslashes or newlines" >&2
    exit 1
    ;;
esac
NODE_HOME="$NODE_ROOT/node-v$NODE_VERSION"
# The one line that puts this Node.js first for every later shell. $PATH stays literal so the shell that
# reads the line expands it; the session environment file and ~/.bashrc both get exactly this line.
PATH_LINE="export PATH=\"$NODE_HOME/bin:\$PATH\""
if [ -n "$PIN_FILE" ]; then
  found="$("$NODE_HOME/bin/node" --version 2>/dev/null)"
  if [ "$found" != "v$NODE_VERSION" ]; then
    echo "cloud-setup: session PATH not pinned: $NODE_HOME/bin/node is ${found:-missing}, scripts/.node-version says v$NODE_VERSION; run bash scripts/cloud-setup.sh, then start a new session" >&2
    exit 1
  fi
  grep -qxF "$PATH_LINE" "$PIN_FILE" 2>/dev/null || printf '%s\n' "$PATH_LINE" >> "$PIN_FILE" ||
    { echo "cloud-setup: session PATH not pinned: cannot write $PIN_FILE" >&2; exit 1; }
  exit 0
fi
case "$(uname -m)" in
  x86_64) NODE_ARCH=x64 ;;
  aarch64 | arm64) NODE_ARCH=arm64 ;;
  *) echo "cloud-setup: no official Node.js build for $(uname -m)" >&2; exit 1 ;;
esac
LINK_DIR="${CLOUD_SETUP_LINK_DIR:-/usr/local/bin}"
NODE_TARBALL="node-v$NODE_VERSION-linux-$NODE_ARCH.tar.gz"
if [ "$("$NODE_HOME/bin/node" --version 2>/dev/null)" != "v$NODE_VERSION" ]; then
  work="$(mktemp -d)" && [ -n "$work" ] || { echo "cloud-setup: mktemp failed" >&2; exit 1; }
  url="https://nodejs.org/dist/v$NODE_VERSION"
  if ! curl -fsSL --retry 3 -o "$work/SHASUMS256.txt" "$url/SHASUMS256.txt" ||
    ! curl -fsSL --retry 3 -o "$work/$NODE_TARBALL" "$url/$NODE_TARBALL"; then
    echo "cloud-setup: cannot download Node.js v$NODE_VERSION from nodejs.org" >&2
    exit 1
  fi
  if ! (cd "$work" && grep -E "^[0-9a-f]{64}  $NODE_TARBALL\$" SHASUMS256.txt | sha256sum --check --strict --status -); then
    echo "cloud-setup: $NODE_TARBALL does not match the release SHASUMS256.txt" >&2
    exit 1
  fi
  rm -rf "$NODE_HOME.partial" && mkdir -p "$NODE_HOME.partial" &&
    tar -xzf "$work/$NODE_TARBALL" -C "$NODE_HOME.partial" --strip-components=1 &&
    rm -rf "$NODE_HOME" && mv "$NODE_HOME.partial" "$NODE_HOME" ||
    { echo "cloud-setup: cannot install Node.js into $NODE_HOME" >&2; exit 1; }
  rm -rf "$work"
fi
for tool in node npm npx; do ln -sfn "$NODE_HOME/bin/$tool" "$LINK_DIR/$tool" || exit 1; done
# Codex Cloud runs this file in a separate shell from the agent and documents ~/.bashrc for what must
# persist. The block goes at the top, ahead of any "return when not interactive" guard; a rerun replaces
# it (one block, whatever the version), and an unclosed marker line is kept as ordinary text.
BASHRC_BEGIN="# >>> scripts/cloud-setup.sh: Node.js from scripts/.node-version first on PATH >>>"
BASHRC_END="# <<< scripts/cloud-setup.sh <<<"
[ -n "${HOME:-}" ] || { echo "cloud-setup: HOME is not set; cannot write ~/.bashrc" >&2; exit 1; }
bashrc="$HOME/.bashrc"
rest=""
if [ -f "$bashrc" ]; then
  rest="$(awk -v b="$BASHRC_BEGIN" -v e="$BASHRC_END" '
    !skip && $0 == b { skip = 1; held = $0 ORS; next }
    skip { held = held $0 ORS; if ($0 == e) { skip = 0; held = "" }; next }
    { print }
    END { if (skip) printf "%s", held }' "$bashrc")" || { echo "cloud-setup: cannot read $bashrc" >&2; exit 1; }
fi
{ printf '%s\n%s\n%s\n' "$BASHRC_BEGIN" "$PATH_LINE" "$BASHRC_END"; [ -z "$rest" ] || printf '%s\n' "$rest"; } > "$bashrc" ||
  { echo "cloud-setup: cannot write $bashrc" >&2; exit 1; }
export PATH="$NODE_HOME/bin:$PATH"
echo "cloud-setup: Node.js $(node --version) from $NODE_HOME"
exec npm run setup:all
