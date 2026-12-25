---
name: project-provider-neutral-governance
description: "Provider-neutral governance 現行索引：AGENTS.md 共用 bootstrap；Claude/Codex/future-provider views 全為生成 adapter；standard release 只依五步 machine SSOT 自動執行。"
metadata:
  node_type: memory
  type: project
  originSessionId: 3fb5856b-7b97-40a4-afa1-5db311326bea
---

**目標**:Claude Code、Codex 與未來 provider 共用同一批 canonical bytes、applicable rule coverage、證據要求與 blocking outcome;provider 差異只出現在生成式 discovery/transport adapter。

**哪件事看哪裡**:
- **共用入口**:`AGENTS.md`;`CLAUDE.md` 是 `@AGENTS.md` + Claude-specific generated-adapter 說明。各套件的短版說明由 `scripts/package-role-sources/` 生成,root→cwd 累積不得超過 Codex 預設 32KiB。
- **誰是正本、誰是產生的**:`infra/governance/protected-root-classification.json`(owner / output / non-authority)、`packages/governance/canonical/manifest.json`(發布輸入)、`scripts/data/governance-build-graph.json`(只從正本產生 Claude / Codex / template / fork / control-plane views)。
- **發版**:五步與每一步的完成條件、擋下的停點只看 `infra/governance/release-workflow.json`(`pr-checks→merge→publish→readback→consumer`);合併前的發版同意閘 = `packages/design-system/ds-canonical/skills/standard-release/SKILL.md` 1.5。其餘 AUTO,只有未決的產品 / UI / UX SSOT 真取捨 ASK。
- **現在到哪**:只由 exact-head deep-audit evidence 與 `npm run release:status` 的 GitHub / npm / consumer 讀回判定。規劃文字、`governance/planning/` 的舊交接、candidate-freeze、offline signatures、72h soak、fleet promotion、activation、certification 都是歷史或額外保證,不能冒充完成,也不能擋標準發版。
- **換模型或加新 provider**:規則、技能、hook 的正本不動,只換產生給它的那一份。模型只判切好、有雜湊的片段,不直接讀 repo;它的對話紀錄不能當「都看過了」的證據。要登記什麼、怎麼認證 → `packages/governance/README.md`「Onboard another model or agent runtime」,沒認證就擋。

**產品 canary(每 session 必知)= `ajenchen/workspace`**(2026-11-25 換上;user 原話:「此外，設計系統 repo 要把 canary 換成 ajenchen/workspace，換過來之後，設計系統出新版時，這個 repo 也會自動收到升級 PR。」)
- **它是誰**:由 `ds-product-template` 生出的真實產品 repo,user 在另一個 session 做產品;用來回饋 DS / template / governance / package 的根因,不是第二個治理 owner。登記在 `infra/governance/inventory/managed-repos.json`。
- **發版時怎麼對它**:第五步自動派工(`design-system-published`)、開升級 PR、讀回 PR 連結與必過檢查;**不合併、不等合併,它的檢查紅也不讓發版失敗**,更**不得為了讓稽核變綠而替它合併**(`design-system-audit` 第 64、66 維把它記成 `consumerOwned`)。「只開 PR、不等合併」是 AI 的工程判斷,依據 AGENTS.md「Decision／Engineering Authority」preview-canary 不得進 blocking graph;判定 `scripts/lib/release-consumer-selection.mjs` 的 `consumerBlocksRelease`。
- **接收端**:接收升級的 workflow 已具備(2026-12-23 讀回;2026-11-25 那時還沒有),必過檢查 = `Verify consumer`。
- **改到 consumer 腳本的發版**(`scripts/`、`package.json` 的 scripts):照一般升級 PR 走,新腳本先只寫進 PR、不執行,合併後才開始用(`template/ds-product-template/docs/04-ds-upgrade.md`「Manual proposal」)。只有改到 `.github/workflows/` 的版本開不出升級 PR(自動化的權杖不能推這種檔),錯誤訊息會寫改在本機跑哪個指令;發版不因此失敗。
- **work-management 已退場**(2026-11-25 user 原話:「work-management 那個 repo不要了可以刪掉了」):清冊、release-rings、發版設定都已移除;它的歷史在 `governance/archive/memory-retired/2026-08-18-prune/`,舊制升級路線原文在 `packages/design-system/ds-canonical/skills/design-system-audit/references/historical-bugs.md`「核心規則與記憶搬出的經過原文」。
