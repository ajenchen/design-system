<!-- Authority/status: governance/planning/registry.json -->
# 多包 / 多步工作流程 v22 的證據(2026-12-19)

> 用途:`packages/design-system/ds-canonical/rules/work-process.md` v22 ——「合回點」第一句:本機除了合回新產生的變動,另跑輸入是全庫的檢查(跨包連帶效應),本機 / GitHub 照實測分工。工具:`scripts/gates/static/ci-steps-for-changes.mjs --merge-point`(`mergePointPlan`;擴既有工具,第 7 點不另建流程工具)。
> 證據類別:0.1.0-beta.168 合回點 CI 讀回(品質)+ 兩面對照 + 本機實測花費。AI 判讀,不是 user 決定。
> 待辦:BL-716(0.1.0-beta.168 包 mpstatic)。

## 1. 量到的問題(CI 讀回,只讀 run / check-run 結論與 annotations)

| 整合分支 commit | 紅的檢查 | 為什麼合回點本機沒先抓到 |
|---|---|---|
| 2438fe472(第 46 輪) | Governance control plane:code-quality 檔案行數 dropdown-menu.tsx 802 > 800;Verify static (b):backlog-reconcile R1(commit 訊息提到的待辦沒回寫) | backlog-reconcile 讀全庫 commit 訊息與待辦正本,改到的檔對不到;行數那一條見第 4 節 |
| 5484a24c3 | Verify static (b):owner-claims-invariant C6(b) 11 處「檔:行」引用位移 | A 包改檔讓 B 包寫的引用位移,引用住的那個檔沒人改 |
| 5f2865fe1 | Verify static (b):release-notes-coverage-invariant 3 筆(出貨檔改了、變更帳本少一筆) | 協調者修行號的提交碰到三個出貨元件檔,沒先跑全庫那幾行 |

每一次多一輪 CI。這一版合回點帳本 44 筆,第一次讀回 failure 34 筆(不全是這個缺口);CI 一輪牆鐘(帳本 ciCost.after.wallMinutes):168-mp52 20.82 分、168-mp53 34.38 分、168-mp54 33.67 分、168-mp55 20.85 分。

## 2. 為什麼改到的檔挑不到、--package 又把它們交 CI

`ci-steps-for-changes.mjs` 的 `plan` 只挑腳本讀得到改到的檔的步驟;上面三支的輸入是全庫(掃整個 repo / 讀共用的待辦正本、帳本),合回點改到的檔(衝突解法、兩包都改到的檔)常常是空的,一行都挑不到。`--package` 用 `lineCross` 把這幾行判「跨包」交 PR CI —— 對包的工作副本是對的(裁決要等別的包合進整合分支才定),但合回點本身就在整合分支上,那個理由不成立了。

## 3. 做法(判準不另列清單;規格核對必修 1 之後,協調者 2026-12-19 判定)

- 收哪幾行:`lineCrossKind` 判「掃整個 repo」(含 .sh 列整個 repo 的,例 `check_file_size_budget.sh --check-tree`)或「讀共用檔」的行;對不出讀什麼(tsc / vite …)、讀 Storybook 建置、要瀏覽器、只在 CI、引用本機沒有值的 CI 環境變數(env 值含 `${{ }}`,例 Hook CI replay 的 `$REPLAY_SHARD`)、env 只在 CI 有值、讀 `uses:` 簽出的步驟都不收(`mergePointLinesOf`,判法只看 ci.yml)。真 ci.yml 收 70 行、11 步,六個錨與 `--check-tree` 都在。
- 一行一個單位:鍵 = `stepKey(job, step, '全庫行 <那一行>')`,收據逐行記秒數 → `agent-token-readback --record --receipts` 寫進帳本 `ciCost.local`。
- 本機或 GitHub:整組預算 B = P × CI 中位數(`scripts/lib/check-placement.mjs` `mergePointBudget`)。P = 首輪紅的步驟含合回點收行那幾步的合回點數 ÷ 有記這一欄的合回點數(`agent-token-readback` 記 `ci.firstFailures`:jobs API 第 1 次跑 conclusion = failure 的 job 與步驟,不讀 log;跟帳本記的首輪結論對不上 = 量不到);中位數 = 同一批合回點第一輪 CI 牆鐘。只取帳本最近 30 個有記首輪紅步驟的合回點,少於 10 個記沒量到。有逐行本機樣本的照秒數由小到大累加 ≤ B 本機,其餘交 CI;沒有逐行樣本一律交 CI(合回點不套判序 2.5「判不了留本機」);`--measure-lines` 量測模式收的行全部本機跑一遍取樣本。
- 帳本回填:`agent-token-readback --backfill-first-failures`(可重跑、讀出來一樣不寫)把有 runId 的 67 筆補上 `ci.firstFailures`:量到 60、量不到 7(mp3 run 404;mp5 job 還沒跑完;168-mp37 / 40 / 41 / 43 / 44 記 failure 而那一輪第 1 次跑沒有紅的 job,記的 runId 不是首輪那一輪)。

## 4. 兩面對照(0.1.0-beta.168 mpstatic 副本的拋棄式 clone)

夾具:整合分支(928856e31)上開 A 包,只在 `packages/design-system/ds-canonical/hooks/check_naming_and_abstraction.sh` 檔頭加兩行,合回整合分支(no-ff,兩包沒有共同改到的檔)。`historical-bugs.md:327` 引的「hooks/check_naming_and_abstraction.sh:129」因此位移到 131,引用住的檔沒人改。

| 做法 | 指令 | 結果 |
|---|---|---|
| 舊做法(只看合回新產生的變動) | `ci-steps-for-changes.mjs --base=HEAD --json` | 改到的檔 0 個;owner-claims / backlog-reconcile / release-notes-coverage 那幾行都沒挑到 |
| 舊做法 + --package | 同上加 `--package` | 同一行判跨包,SKIP「交 PR CI(--package)」 |
| 合回點模式(紅) | `ci-steps-for-changes.mjs --base=HEAD --merge-point --run` | 列出輸入是全庫的 422 行;「Focus and drag invariants (static)(跨包的 52 行)」第 37 行 `npm run test:owner-claims` 紅(exit 1,265.7 秒):`historical-bugs.md:327 「hooks/check_naming_and_abstraction.sh:129」…現在在第 131 行` |
| 合回點模式(還原後綠) | 拿掉兩行後同一條指令(限 verify-static、pack-release-candidate 兩個 job) | exit 0;13 步本機 11 綠、2 步含只在 CI 的行交 CI、沒量到 0;同一步 52 行全綠(757.4 秒),owner-claims C6 全部一致;牆鐘 1661 秒 |

同一個 clone 另有兩步紅,都不是夾具造成的:「Focused governance and release SSOT checks」是拋棄式 clone 的 `core.hooksPath` 設成 `/dev/null`,治理建置圖拒跑(`Repository-local Git hook path must stay inside the repository`);「Dogfood prepublish」是共用 npm 快取在高負載下 ENOENT。還原那一輪把 `core.hooksPath` 設回 `.husky`。

## 5. 本機實測花費(8 核;0.1.0-beta.168 mpstatic 拋棄式 clone,2026-12-19,同機另有兩包在跑)

紅那一輪(`--base=HEAD --merge-point --run`,完整收據 mode merge-point):99 步裡本機跑 14 步、交 CI 81 步(瀏覽器、只在 CI、判 GitHub)、沒量到 1 步(子行程 stderr 印系統憑證訊息,由 CI 判);本機各步合計 2071.7 秒、前置(build:lib 14 秒、build-storybook 47.6 秒)61.6 秒,牆鐘 2138 秒。負載在 Hook CI replay 那一步從 9.9 升到 92.1(核心數 11 倍以上),秒數偏高、不是乾淨讀數。

| 本機跑的步(秒) | |
|---|---|
| Hook CI replay › Replay blocking hooks over the DS tree(CI 拆 6 片、本機一次跑完) | 1197.8 |
| Focus and drag invariants (static)(跨包的 52 行;紅在第 37 行就停) | 265.7 |
| Registered test scripts nothing was running(跨包的 29 行) | 134.7 |
| Focused governance and release SSOT checks(跨包的 23 行;紅在第一支) | 82.5 |
| Static gates that used to run only nightly(跨包的 22 行) | 58.3 |
| Dogfood prepublish(npm 快取 ENOENT) | 41.1 |
| 其餘 8 步 | 291.6 |

對照:CI 一輪牆鐘 20.82–34.38 分(帳本 168-mp52–55;check-placement 門檻 = 最近三次合回點中位數 2020.2 秒),這一版 44 個合回點裡這一型(跨包連帶的全庫靜態紅)至少 4 次。

## 6. 判讀與沒涵蓋的

- 抓得到:這一型在合回點本機就紅並指名,不用等 CI 一輪。
- 花費:照 check-placement 現況(本機那一半沒有樣本 → 只看秒數的步驟留本機),全庫 422 行全留本機,每個合回點本機約多 2138 秒,與 CI 一輪同一個量級;一大半是 Hook CI replay。協調者點名必含的六支(backlog-reconcile auto、owner-claims、release-notes-coverage、schedule-deferral-gate 對 main、governance-build-graph --check、gate-reachability)都在算出來的清單裡,它們所在的三步在還原後那一輪(負載 9.5→17.9)跑完全部行是 Focus and drag 757.4、Registered test scripts 375.9、Focused governance 225.4 秒(收據不分單行秒數)。
- 收據 mode merge-point 的 stepSeconds 進帳本後,check-placement 才有本機樣本;它的門檻是「本機比 CI 一輪慢才交 GitHub」(2020.2 秒),Hook CI replay 1197.8 秒仍會判本機。合回點是「本機跑完才推送」的串行,本機秒數直接加在合回點的牆鐘上,這個門檻是為包的收據定的;合回點要不要另一個門檻(例:每步本機秒數 × 合回點數 對 跨包紅燈次數 × CI 一輪),是 check-placement 的判準問題,本包沒改它(派工單:照 check-placement 實測分工判、不手寫清單),交協調者定。
- 2438fe472 的檔案行數(dropdown-menu.tsx 802 > 800)不是 lineCross 那一型:那支檢查讀的是改到的檔,行數是 ovsize 包自己的 commit 6629e3884 加的,在那一包的收據就該紅;合回點模式只在那個檔是合回新產生的變動時才會挑到。
