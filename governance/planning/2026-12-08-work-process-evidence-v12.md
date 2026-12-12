<!-- Authority/status: governance/planning/registry.json -->
# 多包 / 多步工作流程 v12 的證據(2026-12-08)

> 用途:`packages/design-system/ds-canonical/rules/work-process.md` v12「合回點」加的那一段(每版推最後一輪前做一次目標覆蓋核對),這份檔是那一段的出處。它只當出處,不是規則;流程只寫在 work-process.md。
> 證據類別:盤點(哪些不合理處要 user 追問才查出)+ 實測花費(一次核對花多少,從本機對話紀錄的 `usage` 欄位讀回)。待辦:BL-341。規劃全文:`governance/planning/2026-12-08-goal-coverage-plan.md`(第 2 段 2.0)。

## 1. 改之前:沒有任何東西每版從目標往下重拆

- BL-341 evidence[2]:0.1.0-beta.161 對話裡,BL-330、BL-335、BL-336、BL-338、BL-339、BL-340 六項都是 user 追問後才查出。
- BL-341 evidence[3]:0.1.0-beta.161 收尾,Fable 5.2 只在核對 / 稽核出場 17 次。其中一次是由 user 原話往下拆的目標覆蓋核對(0.1.0-beta.161 交接資料夾 `reports/coverage-review.md`),已點出「不浪費 token / 自我迭代零量具」是第 3 大缺口;那一版只補了量具(v11 的合回點實測),沒補上限與停點,收尾也沒有重跑同一次核對。
- 所以「由目標往下拆」在 0.1.0-beta.161 是一次性的,下一版沒有任何步驟、檔案或檢查會讀它;v11 以前的「合回點」只記每個合回點的實測,沒有每版一次的目標核對。

## 2. 實測:一次核對花多少

| 哪一次 | 模型 | 新處理的 token | 快取讀取 | 回合 | 牆鐘 | 出處 |
|---|---|---|---|---|---|---|
| 0.1.0-beta.161 目標覆蓋核對 | Fable 5.2 | 約 0.61M(輸出 97,356 + 快取寫入 515,655;input 未列) | 17,272,942 | 74 個回合 | 報告自述「約 09:3x–10:2x」(沒有逐筆時間) | `reports/coverage-review.md:13`(寫報告前從對話紀錄實讀) |
| 0.1.0-beta.162 目標拆解規劃(本次) | `claude-fable-5-2` | 431,800(input 50 + 輸出 111,401 + 快取寫入 320,349) | 4,955,791 | 25 則回覆、38 次工具呼叫 | 約 20 分(02:06:40Z–02:26:37Z) | 交件自報「新處理約 0.43M token、約 38 回合、約 20 分鐘」;2026-12-08 從本機子代理對話紀錄重讀,數字如左 |

- 名詞同 v11 證據檔:「新處理的」= input + output + 快取寫入。回覆數照 `scripts/tools/agent-token-readback.mjs` 的數法(同一則回覆的多筆紀錄只算一次);交件自報的「38 回合」是工具呼叫次數。
- 兩次的範圍不同:161 那次是核對(讀六包的工作樹與報告),162 這次是拆解加整套配套規劃(讀規則檔與程式)。規劃 2.0 據此估每版一次核對約 0.6–1M 新處理 token、約 60 分鐘。

## 3. 換什麼、怎麼管它的花費

- 換的是「user 追問才查出」的次數:0.1.0-beta.161 是六項(第 1 節)。
- 每版一次的核對本身是治理花費,受 `packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md`「檢查的帳」的上限管;規劃 2.0「花費與划不划算」寫了同一件事。
- 這不是「每一包」第 7 點說的審查輪數:那一條管每包,這是每版一次。

## 4. 改了什麼(只當出處)

- `work-process.md`「合回點」加一段:每版推最後一輪前,由 `governance/backlog/goal-coverage.json` 的 `reviewerModel` 指定、沒參與這一版規劃的模型,從目標原話往下重拆,固定回答 A / B / C 三題,結果寫回同檔的 `review` 與 `gaps`;沒有這一版的紀錄 → `release:auto` 合併前停。
- 同一天 `meta-patterns.md` M10 第 3 維加一句指過來(這一維每版做一次並留紀錄)。
- 機械面(目標缺口檔、`backlog.mjs --check` 的判定、`release:status` 防線健康的目標缺口行與 `defense-health/goal-review/version-<版號>` 發現)照規劃第 3 段步驟 G1、G2 在同一版落地;判定與鍵以 `scripts/lib/defense-health.mjs` 檔頭為準。

## 5. 開場固定載入變大多少(`scripts/gates/static/check-agents-bootstrap.mjs` A6 上限的出處)

- 改前實量 79,240 bytes(AGENTS.md + CLAUDE.md + `rules/meta-patterns.md` + `rules/work-process.md`),上限 79,425。
- 這一版規則包:meta-patterns.md +1,725(M10 / M7 / M32 / M37 四句,規劃逐字、不能縮)、work-process.md +850(本檔第 4 節那一段 + 版本紀錄一列)、AGENTS.md +13(派工預算加「治理佔比」)。
- **開場固定載入上限 = 81828 bytes**:改後實量,照 A6 慣例釘回實量、不留空位。
