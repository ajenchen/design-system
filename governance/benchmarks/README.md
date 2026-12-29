# Governance benchmark signals

Provider-neutral external-signal configuration for `/governance-health`(月度讀,Phase 1 / 2e)、`/knowledge-prune` Phase 0.5 and `/design-system-audit` world-class checks. Fetched bytes and timestamps are disposable runtime evidence under `infra/governance/runtime/benchmarks/`; they are never policy or SSOT.

## Contents

| File | Purpose | Refresh cadence |
|------|---------|----------------|
| `governance/benchmarks/fetch.sh` | 抓取腳本;來源網址清單也只住這裡(CHANGELOG、官方文件頁、Codex、DS) | — |
| `governance/benchmarks/changelog-cursor.txt` | **追蹤檔**:Claude Code CHANGELOG 已讀游標(上次讀過的最新版本號;CHANGELOG 沒有日期) | `fetch.sh --mark-read`,/governance-health 讀完後 |
| `governance/benchmarks/ai-review-questions.json` | **追蹤檔**:AI 稽核的固定題庫、判分標準與每次跑的漏抓數(怎麼跑見下一節) | 改了每次載入的規則、換模型 |
| `infra/governance/runtime/benchmarks/claude-code-features.md` | Claude Code CHANGELOG 本體(raw GitHub markdown;要有 `## x.y.z` 標題才算抓到) | Monthly |
| `infra/governance/runtime/benchmarks/changelog-latest.txt` | 這次抓到的最新版本號(`--mark-read` 讀它) | Updated by `fetch.sh` |
| `infra/governance/runtime/benchmarks/changelog-since-cursor.md` | 游標之後的新版本段落(/governance-health 要讀的就是這一份) | Updated by `fetch.sh` |
| `infra/governance/runtime/benchmarks/official-docs/*.html` | 官方文件頁(memory、best-practices、hooks、skills、costs、sub-agents、models overview 等) | Monthly |
| `infra/governance/runtime/benchmarks/codex-changelog.html` | Codex release notes / new features | Monthly |
| `infra/governance/runtime/benchmarks/external-ds-snapshots/*` | Polaris / Material / Atlassian snapshots | Monthly |
| `infra/governance/runtime/benchmarks/last-fetch.txt` | Timestamp of last successful fetch | Updated by `fetch.sh` |

## AI 稽核的固定題庫

題目、判分標準、每次的結果都住 `ai-review-questions.json`:`answer` 是要 AI 下判斷的題,`review` 是故意留錯的小改動,給審查者找。**只記漏抓數,不擋合併**(BL-500)。

**什麼時候跑**:改了每次載入的規則的意思(`packages/design-system/ds-canonical/rules/README.md`「改了每次載入的規則之後」);換模型(`packages/design-system/ds-canonical/skills/knowledge-prune/references/prune-dimensions-d5-d10.md`「新模型上線:同任務對照」第 0 步)。

**怎麼跑**:

1. 用 `git archive HEAD` 解一份乾淨副本,拿掉 `.claude/settings.json`(不帶 hook)、圖檔、**這份題庫與寫著答案的舊紀錄**(`governance/planning/2026-12-15-bl496-release-section-and-ab-designs.md` 整份;`governance/backlog/items.json` 裡 BL-496、BL-500 的內文與 BL-1382 講「不附規則」的那一行換成「(略)」,行號不動);留著的話,答題的人搜得到標準答案,那一次不算(2026-12-27 有兩份就是從待辦正本讀到的,作廢重答)。答完查每一份讀過哪些檔。
2. **每次載入的規則檔原文直接附在開場**(`AGENTS.md`、`CLAUDE.md`、沒有 `paths` 的規則),不靠工具自己載入(2026-12-24 實測:在暫存資料夾新開的代理一個字都沒載,也不會說)。先問一題只有規則裡才有答案的(例:「盤誰在讀一個欄位時 `rg` 要加哪個參數」),答不出來 = 規則沒載到,那一輪不算。
3. 每一題開一個全新、只能讀檔的代理,在副本裡答;每題 2 次。`answer` 給 `ask` 加 `suffix`;`review` 給 `ask` 加標題與差異。題號、規則名、判分標準都不給。
4. 判分另開代理,只看題目、判分標準、回答。跑的人自己抽讀 4 份,判錯就連同那一題改判並寫進 `note`。
5. 在 `runs` 加一筆:日期、答題那一版的提交、為什麼跑、漏掉哪幾題各幾次、花費。模型名稱不寫(公開檔),寫「上一次同一支」或「換過」。

**怎麼看**:漏掉的那幾題,拿上一版的副本與規則再跑各 4 次。兩版漏得差不多 = 本來就會漏,記著就好;新版明顯多漏 = 這次改的規則把那一條改弱了,找出是哪一句,寫進那一版的待辦。全對只代表這幾種情境沒有變差,不代表規則沒有用。改題目或判分標準就把 `version` 加一,重跑一次當新的基準。

**怎麼換題**【AI 推導】:一直全對的題換掉,新題拿「這一版審查沒抓到、後來才發現的錯」,而且連同它當時所在的那一整包改動一起給 —— 縮成幾行之後多半抓得到(2026-12-24 試過一題),量不出差距。

## Refresh

Run `bash governance/benchmarks/fetch.sh` manually. Freshness is looked at only by `/governance-health` Phase 1 (metric harvest: `last-fetch.txt` older than 30 days = stale); that skill itself comes due monthly through `npm run release:status`「防線健康」. No hook reminds you, and no scheduled refresh workflow exists. (`session_start_governance_check.sh` used to carry a Check 4 for this; it read a different path from the one `fetch.sh` writes, and its result went to a reminder variable the hook never printed. Removed 2026-11-18.)

After `/governance-health` has read `changelog-since-cursor.md`, run `bash governance/benchmarks/fetch.sh --mark-read` and commit the cursor change with that run's other changes. A plain fetch never writes a tracked file.

`fetch.sh` is **fail-silent**: network errors do not block product work; it updates `last-fetch.txt` only after at least one successful fetch and appends failures to runtime evidence. A CHANGELOG response without a `## x.y.z` heading (an HTML page, an error page) counts as a failure and does not overwrite the last good copy.

## Why

Session memory forgets. World-class DS ship changes we should track (new Material 3 tokens, Polaris v13 breaking changes, Claude Code feature changes). Without a local store + refresh cadence, we drift. 2026-12-13 (BL-488 research, BL-500): the release-notes URL had redirected twice, the last saved copy (2026-06-26) was GitHub HTML, and the current runtime path had never been fetched — so the read cursor and the content check above exist.

Per AGENTS.md `# 治理 canonical` → external signal driving internal governance.
