# Governance benchmark signals

Provider-neutral external-signal configuration for `/governance-health`(月度讀,Phase 1 / 2e)、`/knowledge-prune` Phase 0.5 and `/design-system-audit` world-class checks. Fetched bytes and timestamps are disposable runtime evidence under `infra/governance/runtime/benchmarks/`; they are never policy or SSOT.

## Contents

| File | Purpose | Refresh cadence |
|------|---------|----------------|
| `governance/benchmarks/fetch.sh` | 抓取腳本;來源網址清單也只住這裡(CHANGELOG、官方文件頁、Codex、DS) | — |
| `governance/benchmarks/changelog-cursor.txt` | **追蹤檔**:Claude Code CHANGELOG 已讀游標(上次讀過的最新版本號;CHANGELOG 沒有日期) | `fetch.sh --mark-read`,/governance-health 讀完後 |
| `infra/governance/runtime/benchmarks/claude-code-features.md` | Claude Code CHANGELOG 本體(raw GitHub markdown;要有 `## x.y.z` 標題才算抓到) | Monthly |
| `infra/governance/runtime/benchmarks/changelog-latest.txt` | 這次抓到的最新版本號(`--mark-read` 讀它) | Updated by `fetch.sh` |
| `infra/governance/runtime/benchmarks/changelog-since-cursor.md` | 游標之後的新版本段落(/governance-health 要讀的就是這一份) | Updated by `fetch.sh` |
| `infra/governance/runtime/benchmarks/official-docs/*.html` | 官方文件頁(memory、best-practices、hooks、skills、costs、sub-agents、models overview 等) | Monthly |
| `infra/governance/runtime/benchmarks/codex-changelog.html` | Codex release notes / new features | Monthly |
| `infra/governance/runtime/benchmarks/external-ds-snapshots/*` | Polaris / Material / Atlassian snapshots | Monthly |
| `infra/governance/runtime/benchmarks/last-fetch.txt` | Timestamp of last successful fetch | Updated by `fetch.sh` |

## Refresh

Run `bash governance/benchmarks/fetch.sh` manually. Freshness is looked at only by `/governance-health` Phase 1 (metric harvest: `last-fetch.txt` older than 30 days = stale); that skill itself comes due monthly through `npm run release:status`「防線健康」. No hook reminds you, and no scheduled refresh workflow exists. (`session_start_governance_check.sh` used to carry a Check 4 for this; it read a different path from the one `fetch.sh` writes, and its result went to a reminder variable the hook never printed. Removed 2026-11-18.)

After `/governance-health` has read `changelog-since-cursor.md`, run `bash governance/benchmarks/fetch.sh --mark-read` and commit the cursor change with that run's other changes. A plain fetch never writes a tracked file.

`fetch.sh` is **fail-silent**: network errors do not block product work; it updates `last-fetch.txt` only after at least one successful fetch and appends failures to runtime evidence. A CHANGELOG response without a `## x.y.z` heading (an HTML page, an error page) counts as a failure and does not overwrite the last good copy.

## Why

Session memory forgets. World-class DS ship changes we should track (new Material 3 tokens, Polaris v13 breaking changes, Claude Code feature changes). Without a local store + refresh cadence, we drift. 2026-12-13 (BL-488 research, BL-500): the release-notes URL had redirected twice, the last saved copy (2026-06-26) was GitHub HTML, and the current runtime path had never been fetched — so the read cursor and the content check above exist.

Per AGENTS.md `# 治理 canonical` → external signal driving internal governance.
