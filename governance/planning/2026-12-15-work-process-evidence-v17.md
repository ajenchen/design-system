<!-- Authority/status: governance/planning/registry.json -->
# 多包 / 多步工作流程 v17 的證據(2026-12-15)

> 用途:`packages/design-system/ds-canonical/rules/work-process.md` v17 兩處的出處 ——「本機檢查」改成瀏覽器、安裝驗證、hook 全樹重播交 PR CI(本機不重跑);「合回點」加派工前查各包手寫檔交集與交件前先合整合分支最新 HEAD。只當出處,不是規則;流程只寫在 work-process.md。
> 證據類別:實測(本機收據日誌的檔案時間、GitHub API 唯讀 GET:runs / jobs / annotations,不下載日誌)+ 同一份判定在過去收據與本批各包分支上回放。待辦:協調者草稿 BL-NEW-1(本機與 GitHub 怎麼分沒有量測依據;user 2026-12-15 兩則問句在該項 source)、BL-322。

## 1. 問的是什麼

user 2026-12-15 問本機的檢查全部搬到 GitHub 會不會更有效率、同時確保品質如期完整,以及怎樣才能永遠自動保持最有效率(原話逐字在協調者草稿 `cisplit-166-drafts.json` BL-NEW-1 的 source,合回時進正本)。判準(BL-NEW-1 建議第 2 點):同一個裁決在哪裡先拿到就放哪裡 —— 寫的當下能判的留 hook;只跟這一包有關、幾分鐘有結果的留本機;跨包、慢、要瀏覽器的交 GitHub;合併前 exact head 全套只在 GitHub 跑一次不變。限制:1 chat = 1 branch + 1 PR(AGENTS.md「# Git / release canonical」),各包分支不能各自上 GitHub,所以本機收據是唯一分得清「哪一包紅」的地方 —— 交給 CI 的類別必須在 CI 紅了之後仍對得回是哪一包。

## 2. 改前讀數:同一類檢查本機 vs CI

本機 = 收據日誌(`ci-steps-for-changes.mjs --run` 每步寫 `<序號>.sh` 再寫 `<序號>.log`,步驟牆鐘 = 兩檔修改時間差;日誌行的秒數同源)。CI = 全套 run 49481062699(pkg/hotfix-166,success,101 個 job,`GET actions/runs/49481062699/jobs` 的 started_at / completed_at)。本機機器負載 25–127(同時 8 包以上在跑)。

| 類 | 步驟 | 本機 | CI |
|---|---|---|---|
| hook 測試全套 | Run the canonical hook test suite(83 支) | 3332.3 秒(`/tmp/claude-501/b527-receipt-run5.out` 第 25 步) | 508 秒(hooks-linux 一個 job 9.3 分) |
| hook 全樹重播 | Replay blocking hooks over the DS tree | 1665.6 秒、2090.7 秒(cost、disttag 收據,一片跑完;兩次都以「子行程 ETIMEDOUT」儀器失效收場) | 155 秒 × 6 片並行(job 2.5–3.5 分) |
| 安裝驗證 | Dogfood prepublish(打包 → 全新消費端安裝 → 建置) | 862.4 秒(`/private/tmp/claude/install166/receipt-run5.log` 第 91 步) | 203 秒(Pack release candidate job 4.7 分);全新消費端 8 格各 1.8–4.0 分,本機本來就只在 CI |
| 瀏覽器 | 各瀏覽器閘 | 有跑到瀏覽器步驟的 6 張收據裡 4 張各 14.1–30.2 分(2026-12-11、12-13),另 2 張 1.6、2.6 分;派工沙箱起不了 Playwright | 73 個 job 各 4.8–18.4 分,並行 |
| 靜態 | Focused governance and release SSOT checks | 500.9 秒 / 866 秒 | 73 秒 |
| 靜態 | Registered test scripts nothing was running | 257.9 秒 / 622 秒 | 83 秒 |
| 靜態 | Focus and drag invariants (static) | 96.9 秒 / 501 秒 | 292 秒 |
| 建置 | TypeScript project check | 54.3 秒 / 38.9 秒 | 22 秒 |
| 建置 | Build React 19 consumer template | 32.5 秒 / 49.4 秒 | 6 秒 |
| 前置 | build:lib / build-storybook | 117 秒 / 407 秒(本包工作樹,負載 111) | 13–20 秒 / 59 秒 |

交 CI 的三類本機比 CI 同一步慢 4–14 倍(重播 10.7–13.5 倍、hook 全套 6.6 倍、安裝 4.2 倍)。留本機的靜態與建置也慢(1.7–11.9 倍),只有一次例外:Focus and drag 本機 96.9 秒比 CI 292 秒快;建置那幾步絕對值都在 1 分以內。

收據整張(過去 5 天 45 張、牆鐘 10 分以上;日誌夾 `ci-steps-run-*` / `*receipt-logs*`):合計 1718 分,中位數 34.0 分;其中 hook 全樹重播 597 分、瀏覽器 87 分、安裝驗證 52 分。本批 12 張 506 分。最長一張 83.1 分(disttag,重播 35.0 分)、74.2 分(cisteps,hook 全套 55.5 分)。

## 3. 紅在哪裡、對不對得回是哪一包

- 本機的重類紅:本批兩次 hook 全樹重播 FAIL(cost、disttag 收據)都是 `chrome_header_dispatcher.sh / PreToolUse / governance/backlog/items.json:子行程 ETIMEDOUT` —— 負載造成的儀器失效,不是被測物的錯;CI 同一步 155 秒 × 6 片綠。
- CI 近 100 次 ci.yml run(2026-12-12 18:27 到 12-15 08:47 UTC,`GET actions/workflows/ci.yml/runs?per_page=100`;紅的 28 次逐一 `GET runs/<id>/jobs?filter=latest`,以 run 計):hooks-linux 紅 0 次、hooks-ci-replay 紅 0 次、pack-release-candidate 紅 0 次、verify-fresh-consumer 紅 2 次(pkg/hotfix-164 開發 mirror 安裝本身,那幾行本機本來就只在 CI)、瀏覽器 job 紅 13 次(本機本來就幾乎不跑)、verify-static 紅 9 次、verify-authority-candidate 紅 12 次、governance-control-plane 紅 2 次、夜間 harness 紅 1 次。
- 交給 CI 的類別紅了怎麼對回哪一包:job / 步驟名說出是哪一類;日誌裡指名的 hook / 檔(重播閘的格式「hook / 事件 / 檔」,本批兩次本機紅即是)在整合分支上是哪一包的 commit 改的,用 `git log -- <檔>` 對回;hook 測試全套的紅印 suite 名,對回用 BL-527 的引用閉包(selectHookSuites)。瀏覽器 job 的 annotation 只有輸出尾段(例 run 49500594951),要開日誌才看得到閘名與 story。
- 靜態類留本機:CI 紅次數僅次於瀏覽器與 verify-authority-candidate(9 次);它判的是這一包改到的檔,在包裡修一輪就好,拖到合回點才紅要多一輪 CI 全套(33.3 分)再退回。

## 4. 判定

| 類 | 放哪 | 理由 |
|---|---|---|
| 瀏覽器步驟(GOVERNANCE_BROWSER_REQUIRED=1 的 job,含 axe 全掃) | PR CI | 本機 14–30 分 / 張、派工沙箱起不了瀏覽器;CI 依同一份對照選 job、合併前 exact head 全套 |
| hook 全樹重播(hooks-ci-replay) | PR CI | 本機 28–35 分 / 張,本批兩次本機紅都是負載假紅;CI 每輪照跑、6 片 2.5–3.5 分 |
| 安裝驗證(pack-release-candidate、verify-fresh-consumer) | PR CI | 本機 862.4 秒、要網路;CI 每輪照跑 |
| hook 測試全套 | PR CI(本機只跑改到的那幾支,BL-527;要全套的那幾種改動 —— runner、選測試的程式本身、ci.yml 這一行 —— 本機改交 CI,等 BL-527 合進整合分支後接) | 3332.3 秒 vs 508 秒;CI hooks-linux 每輪照跑全套 |
| 靜態檢查、建置那幾步、改到的那幾支 hook 測試 | 本機 | 只跟這一包有關,紅了在包裡修一輪 |

品質前提:CI 一格不少。hooks-ci-replay / pack-release-candidate / verify-fresh-consumer / hooks-linux 不在依改動略過的名單(`selectableJobs` 只收瀏覽器 job,測試逐鍵確認);瀏覽器 job 由 CI 用同一份對照選,合併前 exact head 一定有一次全套綠(`scripts/lib/ci-full-suite.mjs`,release:auto 把關)。拿掉的只是本機重跑同一份判定。

另一個浪費(協調者 2026-12-15 通知):install 包第五趟收據跑在實作者同時在改檔的工作樹上,後段結果作廢,約 80 分鐘白跑。`runUnits` 每步跑完比一次 HEAD + 追蹤檔未提交改動的雜湊,跟開跑時不同就停、剩下的步驟記 SKIP、結尾 exit 1 並印出現在的 HEAD 與改到的檔、收據記成 dirty(merge-point 拒收)。

## 5. 改後讀數

回放:同一批收據拿掉交 CI 的三類(重播、安裝驗證、瀏覽器;hook 全套那一欄另算)。45 張合計 1718 分 → 983 分,中位數 34.0 分 → 16.3 分;本批 12 張 506 分 → 387 分。cisteps 第五趟(selector 自己改了、hook 全套 55.5 分)74.2 分 → 18.5 分。

真跑:本包自己的收據要等 BL-527(cisteps 包)合進整合分支後才跑(派工單規定),結果寫在本包報告;合回後 PR CI 的牆鐘由協調者在合回點讀(同一個 jobs GET)。

留在本機最重的是靜態那幾步(改後中位數 16.3 分裡大半)與前置 build-storybook(407 秒,只因 verify-static 一步 Verify the shipped Storybook manifest 要它,而 job 層前置把它算給該 job 每一步)—— 這兩件記進待辦,不在本版改(要先確認 verify-static 其他步驟不讀 storybook-static)。

## 6. 付費選項(由 user 決定;Human-only:plan 外付費)

repo 公開、帳號是個人 Pro,標準機器不收費。同時上限(docs.github.com/en/actions/reference/limits,總同時 job 數):Free 20、Pro 40、Team 60、Enterprise 500。價格(github.com/pricing):Team 每人每月 4 美元、Enterprise 每人每月 21 美元,都要把 repo 搬到組織。

以 run 49481062699 的 101 個 job 實際長度與建立時間模擬排隊(上游做完才建立,收尾的 fan-in 最後跑):上限 40 模擬 29.4 分(實際 33.3 分,模型少算 3.9 分;模型只排 job 的執行長度,不含開機器與排隊以外的等待)、60 模擬 24.5 分、500 模擬 20.8 分、20 模擬 50.6 分。也就是全套一輪:Team 約快 4.9 分、Enterprise 約快 8.6 分;每月 4 美元 / 21 美元(一人)。更大的機器(larger runners)只有 Team / Enterprise、公開 repo 也計費,沒有估。

## 7. 派工前查手寫檔交集(BL-322)

工具:`node scripts/gates/static/merge-point.mjs --overlap <plan.json>`(派工前,各包預定改的檔)或 `--overlap --base=<ref> <分支> …`(各分支實際改到的檔)。生成檔(build graph 宣告的 outputs)與三份共用檔(只交草稿)不算。

回放本批 15 包(`--base=origin/pkg/b166`,當時 29aa8e71;各包分支從副本 fetch):有改動的 11 包、55 對,有手寫檔交集 23 對。每對用 `git merge-tree --write-tree` 實際合一次:有交集的 23 對裡 11 對撞手寫檔衝突;沒有交集的 32 對裡 3 對撞手寫檔衝突,三對衝突的都是 `scripts/lib/ci-full-suite.mjs` —— cost 包的基底(16d8ef7e)比整合分支舊,那一檔在整合分支上又改過兩次(13810666、29aa8e71),跟計畫交集無關,是交件前沒先合整合分支最新 HEAD 那一型。照計畫交集撞到的手寫檔(scripts/tools/release-orchestrator.mjs、scripts/tests/lib/test-registry-install-verification.mjs、governance/memory/feedback_push_always_call.md)全部在交集名單裡。

0.1.0-beta.161 的錨(BL-322 evidence[0]):trig2c 5 檔、cost 7 檔(兩次)、lists、trace 合回撞手寫檔各退回一輪。

## 8. 開場固定載入

work-process.md 每個 session 開場都載入(`scripts/gates/static/check-agents-bootstrap.mjs` A6)。v17:「本機檢查」一句換成交 PR CI 的三類、刪掉 axe 那一句(瀏覽器全交 CI 已含)、「合回點」一句加派工前查交集與交件前先合最新 HEAD、版本紀錄一列;開場 81,458 → 81,595 bytes(+137)。

**開場固定載入上限 = 81595 bytes**:v17 兩處與版本紀錄一列加上後實量,照 A6 慣例釘回實量、不留空位。
