<!-- Authority/status: governance/planning/registry.json -->
# 多包 / 多步工作流程 v21 的證據(2026-12-16)

> 用途:`packages/design-system/ds-canonical/rules/work-process.md` v21 ——「每一包」第 1 點:改到預覽看得見的元件原始碼要附逐狀態對照收據、缺了交件檢查紅;第 2 點:規格核對逐處判差異原因;第 7 點:流程工具例外加 `scripts/tools/state-compare.mjs`。`scripts/gates/static/merge-point.mjs --check-draft` 加 `stateCompareProblems`,`scripts/schemas/shared-drafts.schema.json` 加 `stateCompare` 欄。
> 證據類別:同一批改動「既有檢查全綠」對「逐狀態對照」的對照(品質)+ 本機實測花費。AI 判讀,不是 user 決定。
> 待辦:BL-509 建議 (2)(0.1.0-beta.168 包 tbl)。

## 1. 量到的問題(`governance/backlog/items.json` BL-509 evidence,逐字摘數字)

| 改動 | 當時的證明 | 逐狀態對照量到的 |
|---|---|---|
| 0.1.0-beta.163 表格 B(fdbc7776)對起點 ff73b1e2 | data-table-invariants 1806 條全過、field-open-border / data-table-click-outside / data-table-in-field-width 全綠 | 淺色 136 張逐格截圖 124 相同;差異全歸兩類焦點問題 —— B-10 試算表根節點 2px 內描邊被黏頂表頭與釘選 lane 蓋掉內側 1px、B-11 點唯讀格後焦點留在 BODY |
| 0.1.0-beta.163 BL-481 提示層減重(宣稱看得見不變) | 沒有逐狀態對照「鍵盤焦點在收成只剩圖示的按鈕上」這一格 | 2026-12-15 回歸:Tooltip 不開(action-bar-toolbar 閘 F2 紅) |
| d42c4b42 表格升 TanStack Table 9(commit 寫「範例欄定義機械替換，畫面不變」) | 只有檢查綠燈 | 協調者補跑同一套逐格對照:淺色、深色各 136 張全部相同(這次沒改壞,但「畫面不變」原本沒有證據) |

同族第二次:BL-329(0.1.0-beta.162)是同一盲點(檢視頁只拍靜止圖、滑過 / 點擊才出現的改動拍不到),當時只修檢視頁。`packages/design-system/ds-canonical/rules/meta-patterns.md`「判斷 meta-principle 是否漏寫的 test」:同一族第二次出現 → 補機械強制面。所以 v21 不只寫一句「要對照」,而是交件檢查缺收據就紅。

## 2. 觸發條件為什麼看改到的檔、不看說法(M37)

要保證的性質逐字是「改到元件的包,改前改後每個狀態都被比過」。拿「commit 或回報有沒有寫『畫面不變』」來判是代理 —— 沒寫那句的改動照樣可能改壞(BL-481 就是)。v21 直接量改到的檔:`scripts/tools/release-orchestrator.mjs` 的 `PRODUCT_VISIBLE`(發版同意綁的同一份,不另立清單)扣掉範例檔(`*.stories.*` / `*.mdx`:改範例本身就是要改畫面,由成品頁與規格核對看)與只改註解 / 空白的檔(`scripts/gates/static/user-review-page.mjs` 的 `stripComments`,同一支)。有意改畫面的包照樣要收據 —— 差異寫原因即可,規格核對判原因對不對。

收據對不對得上這一包,也不看名字:起點建置裡每支觸發的檔要等於 `changedRange.base` 那一版、修後建置要等於 `changedRange.head` 那一版(git blob 相同);之後只改看不見的檔不用重拍,改了看得見的就要重拍。

## 3. 本機實測花費(8 核,負載 5–7;0.1.0-beta.168 包 tbl 副本,2026-12-16)

- `node scripts/tools/state-compare.mjs --shoot`:表格 2 則範例(inline-edit、inline-edit-with-spreadsheet-overlay)× 淺深色 = 72 格,兩次各 37 秒、38 秒;`--diff` 3 秒;同一份建置拍兩次 0 差異(儀器穩定)。約 0.5 秒一格。
- 一份 Storybook 建置(`npm run build-storybook`,有快取)57 秒。
- `--selftest` 瀏覽器那一半 47 秒(15 / 15 過)。
- 換算:一個元件 10 則範例 × 淺深色 × 每則 18 格(靜止 1、滑過 6、點擊 6、Tab 5)= 360 格,約 3 分鐘一份建置,起點與修後兩份約 6 分鐘,加兩次建置約 8 分鐘。不做的代價見第 1 節的表:問題要 user 問了才逐格比出來,BL-481 已實際回歸一次。

## 4. 對照組(兩面)

- `scripts/gates/static/merge-point.mjs --selftest`(i) 段,臨時 git repo、真的 `PRODUCT_VISIBLE` / `stripComments` / `receiptProblems`:元件原始碼改了沒收據 → 紅並指名那支檔;只改註解與範例 → 不用收據;收據拍 base 與改動那一版、之後只改看不見的檔 → 綠;收據有沒寫原因的差異 → 紅;收據之後又改了看得見的檔 → 紅;起點建置不是開工前那一版 → 紅;範例沒有一則出自改到的元件資料夾 → 紅;修後 commit 不在 repo → 紅;收據檔不存在 → 紅。另加接線:`runCheckDraft` 對真正本、`stateCompare` 指到讀不到的收據 → exit 1。
- `scripts/tools/state-compare.mjs --selftest`:「拿掉第一個停點」那個對照組原本取選擇器的第一個命中(看不見的元素),第 1 下 Tab 照舊落在同一處 → 對照組量不到(紅);改成照瀏覽器 Tab 順序算真正的第一個停點後,四個注入(滑過底色、aria-label、拿掉停點、同建置拍兩次)都紅 / 綠在該在的格。
- 真資料:用工作樹有未提交改動時建的 Storybook 拍的收據,`--diff` 印「起點 / 修後建置時工作樹有未提交的改動」並 exit 1 —— 「拍的不是任何一個 commit」那一條在真資料上會紅。

## 5. 範圍

- 只在交件(`--check-draft`)驗:收據檔在實作者的暫存區,合回時不一定讀得到;合回前由規格核對(第 2 點)逐處判差異原因。
- 不屬於單一元件資料夾的檔(token、共用 lib、`.storybook/`)只要求收據本身合格,挑哪些範例由規格核對判。
- 使用端沒有這支工具(DS repo 專用)。

## 6. 較早的版本紀錄(v1–v8;2026-12-17 從住處逐字搬來)

為什麼搬:v21 在「每一包」加的三句讓住處多 844 bytes(14217 → 15061),開場固定載入的四個檔合計 84439 bytes,超過上限 83595(`scripts/gates/static/check-agents-bootstrap.mjs` A6;0.1.0-beta.168 整合分支 CI 49907116669 的 Verify static (b) 紅在這裡)。規則句被 `scripts/gates/static/merge-point.mjs`、`scripts/tools/state-compare.mjs` 與 `scripts/data/failure-class-registry.json` 逐字引用,不能縮;版本紀錄較早的八列每次對話都載入、卻只在查沿革時才讀,所以搬到這裡,住處留一行指向。

搬完的實測:住處 15061 → 13951 bytes(比 v20 的 14217 少 266);開場四檔合計 84439 → 83329 bytes,上限 83595 不動。

| 版本 | 日期 | 改了什麼 | 證據 |
|---|---|---|---|
| v1 | 2026-11-20 | 首版;取代 AGENTS.md「verify-to-perfection」與交接「修到某一輪 0 條必修」的多輪審查 | `governance/planning/2026-11-20-work-process-evidence.md` |
| v2 | 2026-11-22 | 加兩句:選做法前先查監督邊界;收尾頁照 Sub-rule 7 篩 | `governance/planning/2026-11-22-work-process-evidence.md` |
| v3 | 2026-11-22 | 「每一包」加第 8 點:改到範例時實作與規格核對都照 story-rules.md 兩段核對 | `governance/planning/2026-11-22-work-process-evidence-v3.md` |
| v4 | 2026-11-26 | 加「本機檢查」;合回點不重跑全套;核對者不重跑同 commit | `governance/planning/2026-11-26-work-process-evidence-v4.md` |
| v5 | 2026-11-26 | axe 只由 CI 判 | `governance/planning/2026-11-26-work-process-evidence-v5.md` |
| v6 | 2026-11-28 | 第 1 點加一句:規則落地改到 user 定過的畫面就停下回報 | `governance/planning/2026-11-28-work-process-evidence-v6.md` |
| v7 | 2026-11-28 | 「適用」:交接夾不另列待辦 | `governance/planning/2026-11-28-work-process-evidence-v7.md` |
| v8 | 2026-11-29 | 合回點:推最後一輪前清 pr-checks;依據段精簡 | `governance/planning/2026-11-29-work-process-evidence-v8.md` |
