<!-- Authority/status: governance/planning/registry.json -->
# governance/planning/ Charter

## 權威模型

本目錄同時保存 active plan 與歷史 decision record，但只有 `registry.json` 中
`status: active` 且 `executable: true` 的文件可作為執行軌道。`awaiting-approval` 只可
用於 genuine product／UI／UX SSOT 的 P2H 取捨，且必須等 user 明確拍板；純工程／治理
plan 不得使用此狀態。`reference/completed/rejected/superseded` 一律不能被模型自行重啟。

`node scripts/tools/validate-planning-registry.mjs` 會驗證 registry 與實際檔案 exact inventory、狀態/可執行
布林、完成/拒絕檔名、regular-file/no-symlink 與每份文件的 registry pointer。新增 plan 但漏登記會直接失敗。

## 收什麼

歸屬判法只住 `packages/design-system/ds-canonical/skills/design-system-audit/references/rule-placement.md`「Level 9 — Planning」;本檔只說怎麼放、怎麼收尾。三種都收,登記時 `registry.json` 的 `reason` 寫清楚是哪一種:

- **計畫與提案**:多步驟、要跨 session 接手的。寫明步驟、做到什麼算完成、什麼條件才開始;純工程步驟不得寫成等人核准。
- **時點證據**:某一天的量測、對照、研究。寫明日期與量法,之後不改寫。
- **交接紀錄**:跨 session 接手要用的現況。

## 不收

| 內容 | 去處 |
|---|---|
| 要做的事、做到哪裡 | `governance/backlog/items.json`(唯一的待辦,`governance/backlog/README.md` 規則 1) |
| 元件與樣式的規則 | 該元件的 `*.spec.md` |
| 使用者偏好、反覆出現的回饋 | `governance/memory/` |

## 跟 memory 的分工

memory 只放一行摘要,指到這裡的檔;完整內容住這裡。

## Plan 完成後處理

- **執行中 key learning** → session 結束 commit 到 planning doc(append「Execution notes」節)
- **完成後**:rename `plan-foo.md.completed.YYYYMMDD.md` 歸檔 OR retire(視是否再參考)
- **放棄**:rename `plan-foo.md.rejected.YYYYMMDD.md` + 寫 rejection rationale + **首段 H1 加「— REJECTED YYYY-MM-DD」suffix + 第一段顯式列「禁止重啟」+「正確 anchor」**(2026-05-09 加嚴 — 過往 rejected plan doc 只 status 標記不夠強,AI 會把當作 "PLANNED future plan" 重提;rename + H1 suffix + 禁止重啟 三層才能阻止鬼打牆)
- **M29 Anchor Preflight 補充**:做 cell / Field / DataTable 視覺結構 propose 前必 grep `*.rejected.*.md`,若命中 → 該 plan 是已 reject 路徑,不可作為 candidate option
