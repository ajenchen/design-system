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
- **換模型或加新 provider**:判斷由 content-addressed bounded shards + closed reducer 供給 adapter;新 provider 走 registry / profile / schema / fixture / certification 接軌,未認證即 fail closed。

**產品 canary(每 session 必知)= `ajenchen/workspace`**(2026-11-25 換上;user 原話:「此外，設計系統 repo 要把 canary 換成 ajenchen/workspace，換過來之後，設計系統出新版時，這個 repo 也會自動收到升級 PR。」)
- **它是誰**:由 `ds-product-template` 生出的真實產品 repo,user 在另一個 session 做產品;用來回饋 DS / template / governance / package 的根因,不是第二個治理 owner。登記在 `infra/governance/inventory/managed-repos.json`。
- **發版時怎麼對它**:第五步自動派工(`design-system-published`)、開升級 PR、讀回 PR 連結與必過檢查;**不合併、不等合併,它的檢查紅也不讓發版失敗**,更**不得為了讓稽核變綠而替它合併**(dim 64/66 把它記成 `consumerOwned`)。「只開 PR、不等合併」是 AI 的工程判斷,依據 AGENTS.md「Decision／Engineering Authority」preview-canary 不得進 blocking graph;判定 `scripts/lib/release-consumer-selection.mjs` 的 `consumerBlocksRelease`。
- **接收端**:接收升級的 workflow 已具備(2026-12-23 讀回;2026-11-25 那時還沒有),必過檢查 = `Verify consumer`。
- **改到 consumer 腳本的發版**(受保護 control-plane 路徑的前綴含整個 `scripts/`):它走 recurring reviewed control-plane 路線(`template/ds-product-template/docs/04-ds-upgrade.md`「Recurring reviewed control-plane updates」),接收 workflow 會 fail closed、開不出升級 PR,屬預期。走 `plan-control-plane-update` 時,先照前例 #68 / #81 / #165 把候選推到目標版。
- **work-management 已退場**(2026-11-25 user 原話:「work-management 那個 repo不要了可以刪掉了」):清冊、release-rings、發版設定都已移除;它的歷史在 `governance/archive/memory-retired/2026-08-18-prune/`,舊制升級路線原文在 `packages/design-system/ds-canonical/skills/design-system-audit/references/historical-bugs.md`「核心規則與記憶搬出的經過原文」。
