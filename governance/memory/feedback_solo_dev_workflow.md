---
name: Solo repository workflow — one branch, one PR, protected main
description: 1 chat = 1 branch + 1 PR;合併前要 user 說「發版」(綁 user 看過的預覽內容);開口要「發版」前先跑機器自我稽核;user 要做的只有四件。步驟與閘的正本在 standard-release SKILL 與 release-workflow.json,本檔留 user 原話與起因
type: feedback
---
# Solo repository workflow — one branch, one PR, protected main

## Invariants

- One chat (session) = one working branch = one pull request; never edit or push directly on `main`; the PR is the only merge path, and required CI plus resolved review threads are the `pr-checks` completion gates(AGENTS.md「# Git / release canonical」;`check_solo_workflow.sh` R1 以 session_id 執法、R2 擋直推 main).
- The PR author cannot meaningfully self-approve, so the ruleset uses zero required human approvals; protected checks, resolved conversations, protected-main merge/readback, immutable publish, exact release readback, and exact consumer readback are the authority. Creating or updating the one PR needs no second confirmation.
- Merging requires the user's「發版」receipt. 綁什麼、何時失效、問句／否定、一份同意 = 一次 final release,只住 `packages/design-system/ds-canonical/skills/standard-release/SKILL.md` 1.5 與 `infra/governance/release-workflow.json`(細則 = `bindingRationale`);判準實作 `scripts/lib/release-consent-language.mjs`(hook 與 `npm run release:consent` 共用),內容變了還算不算涵蓋 = `scripts/tools/release-orchestrator.mjs` `consentReviewCoverage`。本檔只留由來與 user 原話:(a)2026-09-02 user directive(preview on Netlify → user confirms → user says 發版 → merge/publish)。(b)2026-09-20:綁 commit、綁分支都讓同一份工作被迫重講,連發 beta.135–139 五版、user 重講五次(user 原話:「你他媽我從頭到尾就這樣要求,也沒有新增任何設計需求?你他媽到底是要我說發版說到何時?」)。(c)2026-12-12(BL-458):「內容一變就要重新確認」比 user 要的更嚴,user 原話(逐字):「有圖給我看就先給我，最後成品頁只放我沒確認過的，都沒有圖要確認就直接發版」「但我事先說好且最終也確認沒有任何要待我確認的圖，那要可以直接發吧？」「發版閘改成我原話預期的樣子」。(d)(c)講的是說過「發版」之後還算不算數;什麼算說過,只認直接說「發版」:「沒有圖要確認就直接發版」這類條件句不是叫你現在發,照 BL-455 不記錄。
- **開口要「發版」之前先跑機器可讀項目自我稽核(2026-11-21 落地)**:請 user 說「發版」/「可以改，發版」這一類的回覆(推播與提問選項也算)之前,先跑 `node scripts/tools/release-self-audit.mjs record`,拿到一份**綁同一份產品指紋與同一個 HEAD、未解 0、由腳本照機器讀回產生**的紀錄(`.git/governance-runtime/release-self-audit/current.json`);缺任一項,`stop_self_audit.sh` Mechanism 12 擋 turn。之後任何新 commit(只改治理檔也算 —— CI 可能已經紅了)都要重跑。清單只有機器讀回(工作樹、預覽綁定、PR 必過檢查),AI 記在別處的待辦它看不到 —— 零未解 ≠ 沒有遺漏,那一半仍要在回覆裡照實列。起因:2026-11-17 AI 回報只剩兩件就請 user 發版,追問後自查才查出 24 項。user 2026-11-17 20:01(台灣時間)原話:「你他媽確定沒有遺漏或亂做其他東西了齁？不要每次我還要再三詢問你你他媽才會知道自己錯在哪」。
- A GitHub App may open propagation/upgrade PRs. It may never write `main` directly or bypass required checks.
- Dependency inputs are exact versions. `beta`, `latest`, ranges, and unattended `npm update` are forbidden for governed consumers.
- **發版要確保下游建得起等價環境(BL-220)**(2026-12-04 user 原話:「此外，每次發版都要確保 npm package 可以如期建置等價環境，且不會壞掉不會被阻擋」):三層(合併前 = 本 commit 打包、發布後 = npm 上的 exact 版、每天 = npm 上最新發布版)的完成條件與執行面只住 `infra/governance/release-workflow.json`(readback 的 `npm-exact-version-fresh-consumer`、`automation.publishedConsumerWorkflow`)與待辦 BL-220,本檔不重述。
- **產品 canary(ajenchen/workspace)每次發版自動收到升級 PR,合併由它自己決定** → 身分與操作住 `governance/memory/project_provider_neutral_governance.md`「產品 canary」。`upgrade: on-request`(只在 user 以 `RELEASE_REQUESTED_CONSUMERS=<owner>/<repo>` 明確要求時才碰)這個機制保留但目前沒有 consumer 使用;它是為 work-management 加的(2026-11-05 user 原話:「以後WM的升級都不要自動做除非我有特別要求」),該 repo 已於 2026-11-25 退場。
## 步驟與閘(正本在別處)

- 改檔、開 PR、預覽、發版同意、五步、讀回、清分支 → `packages/design-system/ds-canonical/skills/standard-release/SKILL.md`;完成條件與擋下的停點 → `infra/governance/release-workflow.json`。
- 一個 session 一條分支(R1)、禁直接推 main(R2)、救援用的 break-glass 與記不到的情況 → `packages/design-system/ds-canonical/hooks/check_solo_workflow.sh` 檔頭。

## Decision authority at merge

決策分權只照 `AGENTS.md#canonical-decision-authority`(含 Human-only boundaries)與 `skills/standard-release/SKILL.md` 1.5 的發版同意(user 的閘,不是可自解的鎖);本檔不重述。

**user 要做的只有四件(2026-11-28)**:產品／UI／UX SSOT 真取捨、視覺基準說「可以改」、發版同意(說「發版」)、真 human-only(哪幾項照上一段的 Human-only boundaries;發版流程的機器清單 = `infra/governance/release-workflow.json` 的 `decisionAuthority.humanOnly`)。這四件是照上一段那兩處整理的,不是 user 逐字。被鎖時怎麼做、哪些指令不交給 user → meta-patterns M36(b)(b′) 與 `reference_auto_mode_sandbox_boundaries.md`(本檔不重述)。起因:2026-11-28 主資料夾要切到 PR 分支,協調者沒先試就把三行 git 交給 user、標成 account-holder-platform-action。user 原話(2026-11-28 09:25 台灣時間,session 17e82e93,逐字):「那就分兩次發，但為何又要我下指令？按照工作流程規範不是不應該作繭自縛嗎？root cause?我的工作不是用來幫你在終端機下指令的欸，你應該記得哪些工作才是我真的要做的吧？」

## Why the old flow was retired

2026-07-20 migrated from the 2026-05 no-PR/direct-main flow: it solved branch/PR sprawl but left `main` directly writable, so remote hard gates were impossible. That migration also dropped the user's preview-then-consent step by mistake(the user's 2026-05-15 / 2026-05-29 words「部署出來讓人驗證,驗證完成之後再推去 main」were never revoked); beta.131 / #122 shipped while the user was still reviewing drafts. The consent receipt gate restored it on 2026-09-02.
