#!/bin/bash
# @implements AGENTS.md#每次任務前的 6 條 mindset 「**不得用問 user 代替工程判斷**」 sha:bf5d58ccf74c
# Only subscribed to structured question events. Never read choices as a user reply.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd -P)"
source "$here/lib/_provider_paths.sh"
root="$(governance_corpus_root)"
exec node "$here/lib/ask-route.mjs" --root "$root" --questions
