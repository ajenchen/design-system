<!-- Authority/status: governance/planning/registry.json -->
# 多包 / 多步工作流程 v13 的證據(2026-12-08)

> 用途:`packages/design-system/ds-canonical/rules/work-process.md` v13 兩處改動的出處 —— 第 7 點的例外多一支 `scripts/gates/static/merge-point.mjs`,「合回點」加一段(共用檔只交草稿、形狀照 `scripts/schemas/shared-drafts.schema.json`、交件與合回用同一支工具)。只當出處,不是規則;流程只寫在 work-process.md。
> 證據類別:實測事故(0.1.0-beta.161、0.1.0-beta.162 合回點)+ 同任務回放(同一批草稿,舊工具 vs 新工具)。待辦:BL-321。

## 1. 改之前:合回點靠交接夾裡的一支工具,形狀各自發明

- work-process「適用」:「流程與工具都住在 repo;……交接資料夾……不另放流程工具」。0.1.0-beta.161 起合回點卻靠交接夾的 `notes/b161/reports/share-apply.mjs`(套各包共用檔草稿進待辦正本與帳本,再 `backlog.mjs --generate`),草稿形狀只寫在它的檔頭。
- BL-321 evidence[2](0.1.0-beta.161 share2 合回點):第二波 13 份草稿要先轉成 share-apply 認得的形狀(titleEdits、titleReplace、titleAppend、textFixes、整項取代、帳本條目是字串、帳本是陣列 + 檔頭換句 + reviewPage 補丁);照原樣套會丟掉 BL-311 的 quoteCoverage。
- BL-321 evidence[0](0.1.0-beta.161 CI 第 9 輪):合回 commit 60b8c319 的說明提到只在草稿、還沒寫進正本的 BL-316 → backlog-reconcile R2 紅。
- BL-321 evidence[1](0.1.0-beta.161):5555f083 合回時對 `scripts/data/visual-assertions.json` 用 `git show :2` 整份取用,另一邊沒衝突的 Chip 選擇器一起被蓋掉 → 重拍再紅,8fc563c5 補回。

## 2. 0.1.0-beta.162 第一個合回點(18e6a260)又踩到的五種形狀

| # | 形狀 | 出處 | 舊工具的結果 |
|---|---|---|---|
| 1 | 草稿寫 `askUser: false`(正本 schema 只收 true) | `notes/b162/reports/deps-shared-drafts-after-consent.json` 第 7 行;18e6a260 說明「BL-212 不寫 askUser:false(schema 只收 true)」 | 照寫進正本,`backlog.mjs --generate` 才紅,協調者手改 |
| 2 | 帳本條目的 backlog 寫了未做完的項;拿掉後 noVisibleChange 只剩 reason | `rules-shared-drafts.json` dsChanges[0](BL-341 / 328 / 330 / 338)、`stop-shared-drafts.json` dsChanges[0](BL-330);18e6a260 說明「未做完的項不寫 backlog……兩條只剩理由的治理 noVisibleChange 拿掉」 | 套完 `backlog.mjs --check` 紅;拿掉 backlog 後又被 public-surface / release-notes-coverage 擋(「要寫 paths、exports 或 backlog」) |
| 3 | 手動修帳本時用 `JSON.stringify(…, null, 2)` 整份寫回 | 派工單(協調者轉述;沒有提交)。本機重量:同一份帳本 1,264 行,整份 JSON.stringify 後 12,473 行 | 一條一行的排版展開,diff 約 12k 行 |
| 4 | 目標缺口表的佔號沒跟著取號換 | 18e6a260 的 `governance/backlog/goal-coverage.json` G-18:`BL-NEW-1` → `BL-350` 手改 | 手動 sed |
| 5 | 合回衝突只在生成檔與雜湊檔,固定解法 = 取一邊 → governance:generate 重生 | 18e6a260 說明「衝突只在生成檔與雜湊:取一邊後 governance:generate 重生」 | (正確做法;新閘不得誤擋) |

## 3. 同任務回放:同一批草稿,新工具在寫檔之前擋

`applyDrafts`(`scripts/gates/static/merge-point.mjs`)在記憶體裡對 18e6a260 之前的正本(2b8d40ab 的 items.json / ds-changes.json / goal-coverage.json)套同一份 manifest(`notes/b162/reports/share-manifest-b162-merge1.json`,6 份草稿):

- 寫檔之前回 6 個問題,一個檔都不寫:`deps backlog[0](BL-212).askUser:askUser 只收 true(要問 user 才寫)—— 不用問就改成「不寫這欄」`;`rules dsChanges[0](noVisibleChange backlog BL-341 BL-328 BL-330 BL-338)` 四條(各指名一個未做完的編號,並說拿掉後只剩 reason 會被 public-surface / release-notes-coverage 擋);`stop dsChanges[0](noVisibleChange backlog BL-330)` 一條。
- 取號 `ledger BL-NEW-1 → BL-350`,目標缺口表的 `BL-NEW-1` 同時換掉(形狀 4)。
- 解衝突檢查(`--resolutions origin/main..pkg/b162`):10 個 merge commit、有衝突的檔 45 個,整份取一邊的 27 個全是 build graph 宣告的生成檔(形狀 5,放行),0 處違規;本機約 6 秒。b161 5555f083 不在這個 repo 的物件裡,改由 `--selftest` 在臨時 repo 重現同一型(兩邊改同一行 + 被合進來的那一邊另加一行沒衝突的選擇器,整份取 :2 → 紅並只指名該檔)。

## 4. 為什麼第 7 點要寫例外

第 7 點的出處是 v1 回溯「代理花費 72.6% 用在流程工具」(交接夾裡的審查 / 編排工具)。`scripts/gates/static/merge-point.mjs` 不增加審查輪數、不判規格,只把合回點本來就在做的事(套共用檔草稿)從交接夾收進 repo,並把上面五種形狀從「套完才紅、手改」提前到「交件時 / 寫檔前就擋、指名哪一包哪一條」;判定一律呼叫正式檢查同一套函式(`backlog.mjs` 的 validateBacklog / ledgerBacklogProblems / goalCoverageProblems / quoteCoverageProblems、`ledger.mjs` 的 ledgerShapeProblems),不另寫一份。帳本寫回只經 `scripts/lib/ledger-layout.mjs`,排版由 `public-surface-invariant.mjs` 在 CI 驗。CI 多花:`--selftest` 約 20 秒、`--resolutions auto` 約 5 秒(本機量)。

## 5. 開場固定載入的代價

work-process.md 每個 session 開場都載入(`scripts/gates/static/check-agents-bootstrap.mjs` A6)。v13 三處加字壓到一句一段:第 7 點例外只多一個路徑、「合回點」一段不重抄草稿 schema 路徑(工具檔頭寫)、版本紀錄一列,合計 +354 bytes;改前開場正好等於上限 81,828。這一段要每個實作者開場就讀到 —— 0.1.0-beta.161、0.1.0-beta.162 兩個合回點的五種形狀都出在實作者交件時不知道草稿要先驗(第 2 節)。
**開場固定載入上限 = 82182 bytes**:改後實量,照 A6 慣例釘回實量、不留空位。
