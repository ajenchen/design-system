<!-- Authority/status: governance/planning/registry.json -->
# 多包 / 多步工作流程 v28 的證據(2026-12-22)

> 用途:`packages/design-system/ds-canonical/rules/work-process.md` v28 的三處小改。
> 證據類別:這一版(0.1.0-beta.168)包裡實際讀錯 / 漏派的紀錄 + 開場檔實測 bytes。AI 判讀,不是 user 決定。

## 1. 逐狀態對照的範圍寫在句首(BL-676)

- 0.1.0-beta.168 tbl 包讀 v21「每一包」第 1 點時記下:「DS repo 專用」只標在句尾,使用端分不出是整句不適用,還是只有「交件檢查會紅」那半句不適用;同檔其他段都把範圍放在段首或句首。
- 改法:範圍移到句首並寫明到哪裡為止、使用端照哪一段;要求本身一字未改。

## 2. 目標覆蓋核對讀完整輸出(BL-523 (3))

- 核對的 B、C 兩題(哪幾支檢查判回覆用字、哪幾道檢查沒抓到真問題、治理佔多少)要讀的是 `npm run release:status` 防線健康的資訊行;本機預設只印失敗行與其段落、最後幾行(`scripts/lib/output-summary.mjs` 檔頭),資訊行不在裡面。0.1.0-beta.164 的核對者(commit 749f4083)因此記為觀察。
- 2026-12-22 實測(本包工作樹,讀 GitHub 現況):同一份報告全文 218 行,預設印 126 行、略過 92 行資訊行;含「零捕獲」的 5 行、「檢查的帳」1 行、「治理」3 行全在略過的那 92 行裡 —— 只讀預設輸出答不了 B、C 兩題。
- 改法:寫明用 `GOVERNANCE_FULL_OUTPUT=1` 讀(同一支工具既有的開關,不加新開關)。

## 3. 交件夾放什麼(BL-744)

- 0.1.0-beta.168 協調者漏派規格核對,已交件的包閒置數小時(待辦 BL-744 evidence[0],2026-12-19);「每一包」第 2 點每包都要核對,但沒有任何東西讀得出「交件了、還沒派」。
- 交件夾的放法各包本來就一致(`tmp/merge<版>/<包>/`,草稿 `<包>.json`、交件報告檔名含 handin、核對報告檔名含 review),只是沒寫在流程裡;寫下來之後 `scripts/lib/defense-health.mjs` `handinsAwaitingReview` 在 `release:status` 列出漏派的包與交件時間(只印不擋)。
- 兩面對照:`scripts/tests/lib/test-defense-health.mjs`「BL-744 …」—— 有草稿與交件報告、沒有核對報告 → 列出;有核對報告 / 已在合回點帳本 / 沒有交件報告 → 不列。

## 4. 搬出來的版本紀錄(v23–v25,逐字)

| 版本 | 日期 | 改了什麼 | 證據 |
|---|---|---|---|
| v23 | 2026-12-19 | 便宜全庫靜態在總量上限內本機跑(包收據、合回點推前);紅了只推修正;儀器宣告不是被測物記沒量到;排隊清工具取的死號 | `governance/planning/2026-12-19-work-process-evidence-v23.md` |
| v24 | 2026-12-20 | 每版目標覆蓋核對不指定模型(拿掉 reviewerModel) | `governance/planning/2026-12-20-work-process-evidence-v24.md` |
| v25 | 2026-12-20 | 目標覆蓋核對綁最終 head、逐句達標才合併 | `governance/planning/2026-12-19-work-process-evidence-bl719.md` |

## 5. 開場固定載入檔實測

- 改前四檔(AGENTS.md + CLAUDE.md + rules/meta-patterns.md + rules/work-process.md)= 84794 bytes = 上限(`scripts/gates/static/check-agents-bootstrap.mjs` `OPENING_FILES_MAX_BYTES`)。
- 改後 = 84789 bytes,沒有超過上限,上限不動(第 4 節三列搬出 544 bytes,抵掉本版新增的句子與一列版本紀錄)。
