---
name: reference-cloud-governance-loading
description: "2026-06 Claude Code 雲端 adapter 的 point-in-time 實證；僅供歷史追溯，不是目前 cloud certification"
metadata:
  node_type: memory
  type: reference
  originSessionId: 3fb5856b-7b97-40a4-afa1-5db311326bea
---

# 雲端 sandbox 治理載入：歷史實證與目前契約

## 目前架構契約

- Canonical authority = provider-neutral corpus + registry/materializer；`.claude`、`.agents`、Codex hooks 與未來 provider surface 都只是 generated delivery/discovery adapter。
- 每個 fresh local/hosted checkout 都必在該環境的 setup lifecycle 顯式跑 **`npm run setup:all`**(照 committed exact versions/lock 裝、驗簽、跑 hard gate);SessionStart 不 install、不 refresh、不把 mutable tag 當輸入。
- Cloud/local/remote/CI 套同一 hard-gate contract，但 certification 是 per target/per snapshot:當前 certification 必由 registry-declared target 的新鮮、target-bound signed evidence 與外部 enforcement readback 決定,缺任一項即 `not-certified`。「adapter 檔存在」「以前 fire 過」「plugin 顯示 installed」都不能替代。

## 多個 repo 的雲端工作階段不載入 hook(2026-12-22 實測 + 官方文件)

- **規則正本**(要靠 hook 的工作只接這一個 repo 開)= Claude 專屬的 generated adapter `CLAUDE.md`「Hooks(write-time 加速器,非信任邊界)」(canonical `packages/design-system/ds-canonical/adapters/claude-root-instructions.md`)。本段留實測與官方原文。
- 接兩個以上 repo 時,工作階段開在各 checkout 的上一層,不讀各 repo 的 hook。官方寫明:「a session with several repositories
  starts above the clones and reads only the `enabledPlugins` and `extraKnownMarketplaces` keys from each repository's
  `.claude/settings.json`, not permission rules, hooks, `env`, or other keys.」(https://code.claude.com/docs/en/settings.md)
  repo 的 hook 只在「if the session started with one repository and none was added since」時帶進來
  (https://code.claude.com/docs/en/cloud-environments.md)。
- 實測(CLI 2.1.355,每格一次):單一 repo 起點五種 hook 都跑;上一層起點、上一層加 `--add-dir` 兩個 repo 都是 0;起點 A 再加 B 只跑 A 的,跟上面官方那句不同、分不出哪個較新 → 中途加 repo 之後不保證有 hook,照只接一個 repo 開。
- 專案(project)裡的雲端對話串一律不跑,只接一個 repo 也一樣:「a cloud thread in a [project] doesn't run hooks from a repository's
  `.claude/settings.json`, whatever the number of repositories」(https://code.claude.com/docs/en/cloud-environments.md,2026-12-29 讀)。
- 看到有 SessionStart 不代表 repo 的 hook 有載入:雲端平台自己的環境安裝也會觸發一則。以 `npm run release:status` 印的
  「這個工作階段有載入 / 沒載入本 repo 的 hook」為準;沒載入的那一段,擋下 0 次不是沒犯。

## 2026-06 point-in-time 實證(歷史證據)

只綁定 2026-06-16/17 當時的 Claude Code 版本、cloud target、snapshot 與 prerelease,不能證明目前版本,也不能外推到其他 provider 或所有 cloud;引用前依目前版本重驗。
- 當時 `/plugin install` 回報成功但第一個 cloud session 的 hooks 未 fire，且 project `enabledPlugins` 曾被忽略(anthropics/claude-code#63028/#62174)。這就是治理本體隨 npm 出貨、薄啟動檔 committed 在產品 repo 的 `governance/bin/`、不靠 plugin 的理由;不是「plugin 永遠不可用」。
- 2026-06-17 的單一 claude.ai/code 真機 session 同時看到 proactive 指引、且手刻 `<table>` 時收到 BLOCKER。只證明那個 target/snapshot 的兩條路徑，**不得再描述為「cloud 100% 蓋章」或所有環境無條件生效**。

## Mid-session reload(2026-06-18 歷史行為筆記)

當時 hook / settings / preamble 三軌的 reload 行為只代表該版本,不是目前契約。原文 → `packages/design-system/ds-canonical/skills/design-system-audit/references/historical-bugs.md`「核心規則與記憶搬出的經過原文」。
