<!-- Authority/status: governance/planning/registry.json -->
# 多包 / 多步工作流程 v29 的證據(2026-12-22)

> 用途:`packages/design-system/ds-canonical/rules/work-process.md` v29 的兩處小改。
> 證據類別:照規則寫的指令實跑的結果。AI 判讀,不是 user 決定。流程步驟、門檻、次數都沒有改。

## 1. 推送前那條指令補 `--run`

- 2026-12-22 照 v28「合回點」寫的指令實跑:`node scripts/gates/static/ci-steps-for-changes.mjs --merge-point --cheap-static` 印「--cheap-static 只能跟 --merge-point --run 一起用」並失敗。
- 改法:規則與該工具檔頭引的那一句補 `--run`,照抄就跑得起來。

## 2. 派工檢查只在 DS repo

- `scripts/data/fork-hook-classification.json` 沒有把 `check_audit_sample_escape.sh` 出貨給使用端,規則卻寫成到處都會擋。
- 改法:寫明由 DS repo 擋、不出貨給使用端;要求本身(每次派工寫一行)不變。
