<!-- Authority/status: governance/planning/registry.json -->
# 多包 / 多步工作流程 v8 的證據(2026-11-29)

> 用途:`packages/design-system/ds-canonical/rules/work-process.md` v8「合回點」補的那一句(推最後一輪 CI 前先跑 `npm run release:status`,pr-checks 那一欄全清才推)的出處。只當出處,不是規則;流程只住在那一檔。
> 證據類別:實測事故 + 實測花費(GitHub Actions API 讀回的 CI 起訖時間)。不是同任務對照。

## 1. 0.1.0-beta.154 多跑一輪 CI

- 154 合回後、發版同意落地(768b77b5)之後,最後一輪內容 CI 是 8a92d5c6(PR #181,CI run 46258140748):2026-11-29T11:37:11Z 開始、12:07:23Z 結束,結果 success。
- CI 綠之後跑 `release:auto`,停在 pr-checks 的 `version-not-bumped`:`packages/design-system/package.json` 還是 0.1.0-beta.153,沒有東西可發。
- 協調者在推最後一輪之前(狀態列 18:4x,台灣時間)跑過 `release:status`,當時就已經印出「pr-checks version-not-bumped」,卻沒有先處理就推了。
- 補升版號的 commit cd5b344e(「release: 版號 0.1.0-beta.153 → 0.1.0-beta.154」,CI run 46260877228):12:10:26Z 開始、12:36:15Z 結束 = 多跑的一輪,約 25.8 分鐘(只算 CI 牆鐘,不含等待與重跑 release:auto)。
- user 原話(逐字,2026-11-29 晚):「有夠白痴」(交接 `tmp/work-2026-11-25-backup/notes/NEXT-SESSION-155.md` 第 2 節第 3 項;狀態列 `notes/S2-status-1128-pm.md` 檔尾 11-29 晚)。

## 2. 為什麼是 release:status 的 pr-checks 欄

- `release:status`(`scripts/tools/release-orchestrator.mjs status`)是唯讀的;pr-checks 欄列出的就是 `release:auto` 合併前會擋下的項目(版號沒升 = `version-not-bumped`,`scripts/tools/release-orchestrator.mjs` 的 versionBump 判定)。最後一輪推之前讀它一次,花幾秒;漏看一次的代價是一整輪 CI(上節約 25.8 分鐘)。
- 升版號的做法照 152 那次(commit a7c5e3d8):改 `packages/design-system/package.json` 版號 → 跑 `node scripts/generators/sync-version-to-all-manifests.mjs` 同步其他清單 → 帳本開新版那一節 → `governance:generate`。

## 3. 為什麼寫進 work-process.md「合回點」,不另立規則檔

- 「推送 → 讀回 CI」這一步本來就只住在 `work-process.md`「合回點」;這次只在推送前補一個讀回動作,不新增步驟、不新增工具(第 7 點:不為流程本身另建工具)。
- 發版五步本身住 `infra/governance/release-workflow.json`;本檔不重述。
