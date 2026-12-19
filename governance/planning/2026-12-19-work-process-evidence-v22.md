<!-- Authority/status: governance/planning/registry.json -->
# 多包 / 多步工作流程 v22 的證據(2026-12-19)

> 用途:`packages/design-system/ds-canonical/rules/work-process.md` v22 ——「合回點」第一句:本機除了合回新產生的變動,另跑輸入是全庫的檢查(跨包連帶效應),本機 / GitHub 照實測分工。工具:`scripts/gates/static/ci-steps-for-changes.mjs --merge-point`(`mergePointPlan`;擴既有工具,第 7 點不另建流程工具)。
> 證據類別:0.1.0-beta.168 合回點 CI 讀回(品質)+ 兩面對照 + 本機實測花費。AI 判讀,不是 user 決定。
> 待辦:BL-716(0.1.0-beta.168 包 mpstatic)。

## 1. 量到的問題(CI 讀回,只讀 run / check-run 結論與 annotations)

| 整合分支 commit | 紅的檢查 | 為什麼合回點本機沒先抓到 |
|---|---|---|
| 2438fe472(第 46 輪) | Governance control plane:code-quality 檔案行數 dropdown-menu.tsx 802 > 800;Verify static (b):backlog-reconcile R1(commit 訊息提到的待辦沒回寫) | backlog-reconcile 讀全庫 commit 訊息與待辦正本,改到的檔對不到;行數那一條修好後也在合回點收行裡(`code-quality-audit.mjs --scope=all --check`、`check_file_size_budget.sh --check-tree`) |
| 5484a24c3 | Verify static (b):owner-claims-invariant C6(b) 11 處「檔:行」引用位移 | A 包改檔讓 B 包寫的引用位移,引用住的那個檔沒人改 |
| 5f2865fe1 | Verify static (b):release-notes-coverage-invariant 3 筆(出貨檔改了、變更帳本少一筆) | 協調者修行號的提交碰到三個出貨元件檔,沒先跑全庫那幾行 |

每一次多一輪 CI。這一版合回點帳本 44 筆(本包 HEAD 的帳本,到 168-mp55),第一次讀回 failure 34 筆(不全是這個缺口);CI 一輪牆鐘(帳本 ciCost.after.wallMinutes):168-mp52 20.82 分、168-mp53 34.38 分、168-mp54 33.67 分、168-mp55 20.85 分。

## 2. 為什麼改到的檔挑不到、--package 又把它們交 CI

`ci-steps-for-changes.mjs` 的 `plan` 只挑腳本讀得到改到的檔的步驟;上面三支的輸入是全庫(掃整個 repo / 讀共用的待辦正本、帳本),合回點改到的檔(衝突解法、兩包都改到的檔)常常是空的,一行都挑不到。`--package` 用 `lineCross` 把這幾行判「跨包」交 PR CI —— 對包的工作副本是對的(裁決要等別的包合進整合分支才定),但合回點本身就在整合分支上,那個理由不成立了。

## 3. 做法(判準不另列清單;規格核對必修 1 之後,協調者 2026-12-19 判定)

- 收哪幾行:`lineCrossKind` 判「掃整個 repo」(含 .sh 列整個 repo 的,例 `check_file_size_budget.sh --check-tree`)或「讀共用檔」的行;對不出讀什麼(tsc / vite …)、讀 Storybook 建置、要瀏覽器、只在 CI、引用本機沒有值的 CI 環境變數(env 值含 `${{ }}`,例 Hook CI replay 的 `$REPLAY_SHARD`)、env 只在 CI 有值、讀 `uses:` 簽出的步驟都不收(`mergePointLinesOf`,判法只看 ci.yml)。真 ci.yml 收 70 行、11 步,六個錨與 `--check-tree` 都在。
- 一行一個單位:鍵 = `stepKey(job, step, '全庫行 <那一行>')`,收據逐行記秒數 → `agent-token-readback --record --receipts` 寫進帳本 `ciCost.local`。
- 本機或 GitHub:整組預算 B = P × CI 中位數(`scripts/lib/check-placement.mjs` `mergePointBudget`)。P = 首輪紅的步驟含合回點收行那幾步的合回點數 ÷ 有記這一欄的合回點數(`agent-token-readback` 記 `ci.firstFailures`:jobs API 第 1 次跑 conclusion = failure 的 job 與步驟,不讀 log;跟帳本記的首輪結論對不上 = 量不到);中位數 = 同一批合回點第一輪 CI 牆鐘。只取帳本最近 30 個有記首輪紅步驟的合回點,少於 10 個記沒量到。有逐行本機樣本的照秒數由小到大累加 ≤ B 本機,其餘交 CI;沒有逐行樣本一律交 CI(合回點不套判序 2.5「判不了留本機」);`--measure-lines` 量測模式收的行全部本機跑一遍取樣本。
- 帳本回填:`agent-token-readback --backfill-first-failures`(可重跑、讀出來一樣不寫)把有 runId 的 67 筆補上 `ci.firstFailures`:量到 60、量不到 7(mp3 run 404;mp5 job 還沒跑完;168-mp37 / 40 / 41 / 43 / 44 記 failure 而那一輪第 1 次跑沒有紅的 job,記的 runId 不是首輪那一輪)。

## 4. 兩面對照(0.1.0-beta.168 mpstatic 副本的拋棄式 clone;必修 1 修好後重跑)

夾具:A 包只在 `packages/design-system/ds-canonical/hooks/check_naming_and_abstraction.sh` 檔頭加兩行,no-ff 合回(兩包沒有共同改到的檔)。`historical-bugs.md:327` 引的「hooks/check_naming_and_abstraction.sh:129」因此位移到 131,引用住的檔沒人改。帳本最新一筆(168-mp55)的 `ciCost.local` 用第 5 節量測輪的收據模擬協調者下一次 `--record --receipts`(只在 clone)。

| 做法 | 指令 | 結果 |
|---|---|---|
| 舊做法(只看合回新產生的變動) | `ci-steps-for-changes.mjs --base=HEAD --json` | 改到的檔 0 個;owner-claims / backlog-reconcile / release-notes-coverage / `--check-tree` 一行都沒挑到 |
| 合回點模式(紅;HEAD 8f15588ad + 夾具) | `ci-steps-for-changes.mjs --base=HEAD --merge-point --run` | 收 70 行;B = P 13/30 × CI 中位數 1956 秒 = 847.6 秒 → 本機 68 行、交 CI 1 行(`test:public-surface` 127.6 秒,累計會超過 B)、沒量到 1 行(子行程 stderr 印系統憑證訊息,整步由 CI 判)。`npm run test:owner-claims` 紅(exit 1,6.3 秒):`historical-bugs.md:327 「hooks/check_naming_and_abstraction.sh:129」…現在在第 131 行`;牆鐘 741 秒 |
| 合回點模式(還原後綠;HEAD 01a09d6ef,沒有夾具) | 同一條指令 | 本機 68 行(67 綠、1 紅)、交 CI 1 行、沒量到 1 行;owner-claims(3.6 秒)、agents-bootstrap、governance-build-graph --check 都綠。紅的那一行是 `test:gate-reachability`:01a09d6ef 縮短版本紀錄那一列後,work-process-ssot-invariant.mjs 宣告的檔頭段雜湊沒重蓋(本包的漏,下一個 commit 重蓋);牆鐘 607 秒 |

紅那一輪另有兩行紅:`check:agents-bootstrap`(A6 開場固定載入 83611 > 83595 bytes,是本包 v22 那一句造成的真問題,01a09d6ef 縮短版本紀錄那一列修掉,這正是合回點本機要先抓的那一型)與 `governance-build-graph.mjs --check`(夾具的 commit 關掉 hook、沒重產 control-plane 快照,是夾具造成的;還原那一輪的 clone 照常重產)。

修前(f7158c5bf 那一版,422 行全留本機)同一個夾具:本機跑 14 步共 2071.7 秒、前置 61.6 秒、牆鐘 2138 秒,其中 Hook CI replay(matrix 分片行,本機掃整棵樹)1197.8 秒。

## 5. 本機實測花費(8 核;同機另有別包在跑)

量測輪(`--merge-point --run --measure-lines`,HEAD 3e5761b9e,負載 15–25):收的 70 行逐行本機跑,69 行有秒數、1 行沒量到;69 行合計 862.6 秒,前置 build:lib 77.8 秒、build-storybook 76.2 秒,牆鐘 1131 秒(含等收據鎖 2 分)。由小到大:最快的 50 行合計 191.9 秒,最慢的 5 行是 `test:public-surface` 127.6、`merge-point.mjs --selftest` 104.5、`test:release-consent` 84.2、`test-fork-governance` 44.9、`test-ci-steps-for-changes` 43.7 秒。

| 合回點本機那一輪 | 本機行 | 逐行合計 | 前置 | 牆鐘 |
|---|---|---|---|---|
| 修前(422 行全留本機,負載 9.9→92.1) | — | 2071.7 秒(14 步) | 61.6 秒 | 2138 秒 |
| 修好後,紅(負載約 4–8) | 68 行 | 669.9 秒 | 61.3 秒(build:lib 12.3、build-storybook 49) | 741 秒 |
| 修好後,還原後綠 | 68 行 | 536.1 秒 | 61.5 秒(build:lib 14.9、build-storybook 46.6) | 607 秒 |

協調者點名必含的六支與 `--check-tree`(紅那一輪逐行):backlog-reconcile auto 2.7、owner-claims 6.3、release-notes-coverage 19.1、schedule-deferral-gate 對 main 0.1、governance-build-graph --check 11.6、gate-reachability 26.0、`--check-tree` 12.1 秒,合計 77.9 秒。

## 6. 判讀與沒涵蓋的

- 抓得到:四種跨包連帶(行號位移、帳本少一筆、待辦沒回寫、兩包加起來超過行數上限)都屬合回點收的全庫檢查;實測只造了行號位移一種夾具,在合回點本機紅並指名,其餘三種沒另造夾具量;重跑還抓到本包自己 v22 那一句讓開場固定載入超過上限。
- 花費:合回點本機牆鐘從 2138 秒降到 741 秒,不再含 Hook CI replay 分片行(1197.8 秒)。沒到 BL-716 標題的「幾秒到一兩分鐘」,卡在三處(BL-567):(1) P 只量得到步驟粒度(jobs API 到步驟為止、不讀 log),收行的 11 步首輪紅 13/30,BL-716 記的真正是合回點收行那一型 4/44,P 與 B 都是上界;(2) 有秒數的 69 行全部本機也只要 862.6 秒,B = 847.6 秒只排除最慢那一行;(3) 前置建置秒數不在累加裡,收行有 51 行判要 build:lib(其中 45 行還要 build-storybook),本機有任何一行就付前置。
- 沒有逐行樣本的新收行一律交 CI,本機樣本只在量測輪(`--measure-lines`)或那一行本機跑過之後才有,不會自己長出來(BL-567)。本包 HEAD 的帳本逐行樣本是 0 筆,收的 70 行全部交 CI;把量測輪收據(交件資料夾 mpstatic-meas-receipt.json)一起記進帳本後重算,本機 68 行、交 CI 2 行(複驗實測)。所以合回本包那一輪記帳要帶上這份收據,第一筆逐行樣本進帳本後本機另跑才成立。
- 帳本回填:有 runId 的 67 筆量到 60;168-mp37 / 40 / 41 / 43 / 44 記 failure 而記的 run 第 1 次跑沒有紅的 job,記成量不到(記的 runId 不是首輪那一輪),不進 P 的分母。
