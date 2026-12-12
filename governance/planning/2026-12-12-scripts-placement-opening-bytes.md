<!-- Authority/status: governance/planning/registry.json -->
# scripts/ 分子資料夾後開場固定載入的實量(2026-12-12)

> 用途:`scripts/gates/static/check-agents-bootstrap.mjs` A6 上限的出處。待辦:BL-315(scripts/ 依「自己是什麼」分子資料夾,同一個 PR 改完所有呼叫點)。
> 證據類別:搬檔前後同一組開場檔的位元組實量。

## 1. 實量

開場固定載入 = AGENTS.md + CLAUDE.md + `packages/design-system/ds-canonical/rules/` 底下沒有 paths 前置設定的規則檔(A6 名單由目錄機械算)。

| 檔 | 搬檔前(637188ea) | 搬檔後 | 差 | 改到的行 |
|---|---|---|---|---|
| AGENTS.md | 22,580 | 22,637 | +57 | 5 |
| CLAUDE.md | 3,186 | 3,191 | +5 | 1 |
| meta-patterns.md | 47,332 | 47,391 | +59 | 5 |
| work-process.md | 9,496 | 9,565 | +69 | 5 |
| 合計 | 82,594 | 82,784 | +190 | 16 |

增加的位元組全部來自路徑改寫:被搬到 `scripts/gates/static/`、`scripts/gates/browser/`、`scripts/tools/`、`scripts/generators/`、`scripts/tests/` 的腳本,
開場檔裡寫的是完整路徑,搬檔後路徑變長。句子與規則一字未改;改回舊路徑會讓懸空引用閘(`check-dangling-infra-ref.mjs`)與工作流程閘的「引用路徑存在」紅。

搬檔前開場正好等於上限(82,594),沒有餘裕吸收路徑變長;要縮回去只能刪規則句,不在 BL-315 範圍。

**開場固定載入上限 = 82784 bytes**:BL-315 搬檔後實量,照 A6 慣例釘回實量、不留空位。
