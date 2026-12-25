<!-- Authority/status: governance/planning/registry.json -->
# 多包 / 多步工作流程 v18 的證據(2026-12-15)

> 用途:`packages/design-system/ds-canonical/rules/work-process.md` v18 兩處的出處 ——「本機檢查」先判有無 CI、有 CI 照實測分本機 / GitHub、量不到列沒量到、使用端 5 項;「合回點」加派工前查各包手寫檔交集與交件前先合整合分支最新 HEAD。只當出處,不是規則;流程只寫在 work-process.md。
> 證據類別:實測(本機收據日誌的檔案時間、GitHub API 唯讀 GET:runs / jobs / annotations,不下載日誌)+ 同一份判定在過去收據與本批各包分支上回放。待辦:BL-575(原是協調者草稿的佔號)(本機與 GitHub 怎麼分沒有量測依據;user 2026-12-15 兩則問句在該項 source)、BL-322。

## 1. 問的是什麼

user 2026-12-15 問本機的檢查全部搬到 GitHub 會不會更有效率、同時確保品質如期完整,以及怎樣才能永遠自動保持最有效率(原話逐字在BL-575 的 source,原是協調者草稿 `cisplit-166-drafts.json` 的一項)。判準(BL-575 建議第 2 點):同一個裁決在哪裡先拿到就放哪裡 —— 寫的當下能判的留 hook;只跟這一包有關、幾分鐘有結果的留本機;跨包、慢、要瀏覽器的交 GitHub;合併前 exact head 全套只在 GitHub 跑一次不變(機器擋:`scripts/lib/ci-full-suite.mjs` 的 classifyFullSuite,release:auto 的 pr-checks 完成條件 exact-head-full-ci-green)。限制:1 chat = 1 branch + 1 PR(AGENTS.md「# Git / release canonical」),各包分支不能各自上 GitHub,所以本機收據是唯一分得清「哪一包紅」的地方 —— 交給 CI 的類別必須在 CI 紅了之後仍對得回是哪一包。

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

## 4. 判定:不寫死名單,照實測算(scripts/lib/check-placement.mjs)

第一版(本包 6e5a5b2b)把「瀏覽器、安裝驗證、hook 全樹重播」寫成交 PR CI 的固定名單。協調者轉 user 原話「會自動合理判準何時該放入 GitHub 何時本機？未來也會自動？」之後改成每一步照實測判,判準只住 `scripts/lib/check-placement.mjs`(表由上往下就是 `classifyStep` 的判序):

| 格 | 判定 | 依據 |
|---|---|---|
| 沒有可讀回的 CI(合回點帳本最近 3 個有實測的合回點都沒有整合分支那一輪的讀數)| 全部本機 | 沒有人會在 GitHub 拿到裁決;沒接 GitHub 的使用端也是這一格 |
| 要瀏覽器、或有只在 CI 才有的行 / 環境 / 簽出 | GitHub | 本機拿不到同一個裁決 |
| 跨包(掃整個 repo、對不出讀什麼、共用設定或 job 環境改了、hook 要全套、讀各包只交草稿的共用檔、讀 Storybook 建置)| GitHub | 別包合進整合分支後裁決才定 |
| 有可讀回的 CI 但秒數判不了(帳本一筆本機樣本都沒有,或門檻量不到)| 只看秒數的步驟本機(「要瀏覽器…」與「跨包…」兩格照舊 GitHub);防線健康列量不到 | 沒量到 ≠ 沒發生(meta-patterns M37 第八種形狀),不當成「沒有實測 → GitHub」整批改判。這一格先判:門檻判不了時,沒有樣本的那一步也是本機 |
| 沒有本機實測秒數(秒數判得了、只是沒有這一步:新加的 CI 步驟)| GitHub | 沒有數字不放本機,免得新步驟兩邊都不跑 |
| 本機秒數 ≤ 門檻 | 本機 | 同一個裁決在本機先拿到 |
| 本機秒數 > 門檻 | GitHub | 同一個裁決在 GitHub 先拿到 |

**門檻怎麼從實測來**:一包合進整合分支後要等的是合回後第一次跑的那一輪 CI(草稿 PR 依改動選 job),含排隊。合回點那幾輪實測(`GET actions/runs/<id>/jobs`,第一個 job 建立到最後一個 job 結束):49488141664 = 1155 秒(43/70 job、最長排隊 136 秒)、49481302703 = 1270 秒(28/62 job、排隊 338 秒)、49500594951 第 2 次跑 = 318 秒(只重跑紅的,不是一輪,不算);main 推送與合併前的全套幾輪(101 個 job)不是合回點那一輪,不算。門檻 = 兩輪中位數 (1155 + 1270) / 2 = **1212.5 秒**(= 量測報告的 19.2 分、21.2 分)。之後每個合回點用最近 3 個有合回後第一輪讀回的合回點重算(1 輪偏慢不翻邊,連 2 輪才翻 —— 窗取 3 的理由;只重跑紅的那一輪、只有本機秒數的合回點不佔窗)。一手來源(https://abseil.io/resources/swe-book/html/ch23.html、https://martinfowler.com/articles/continuousIntegration.html、https://chromium.googlesource.com/chromium/src/+/HEAD/docs/infra/cq.md)三家都給方向不給數字,數字取法是 AI 推導(本包另開待辦回看)。

**讀數只有一份**:合回點帳本一個合回點一筆,本機與 CI 兩半都住同一欄 `ciCost`(cost 包 agent-token-readback `readMergePointCiCost` 寫)。CI 那一半 = `ciCost.after`,形狀就是 defense-health `ciCostSnapshot` 的輸出 `{ basis: 'merge-point-run', runIds: [<run id>], wallMinutes, machineMinutes, jobs }`,另帶 `attempt`(`readRunJobCost` 讀 run 的 run_attempt);check-placement `ledgerCiRound` 照這個形狀讀 —— basis 不是 merge-point-run、runIds 不是恰好一個、牆鐘不是正數都當沒有讀數,牆鐘秒數 = wallMinutes × 60(快照取到 0.01 分,1270 秒讀回 1270.2 秒),門檻只取第一次嘗試。本機那一半 = `ciCost.local = { receipts, heads, seconds, vsCi }`:`seconds` 由各收據唯一的逐步秒數欄 `stepSeconds`(每格 `{ job, step, part?, seconds, status }`,job 是 ci.yml 的 job 鍵,只收 OK / FAIL;跨包那幾行 part = cross、hook 全套 part = full,各成一鍵、不混進同一個中位數)照步驟收成秒數陣列,`vsCi` = cost 包 `localVsCiSteps` 的本機對 CI 同一步。沒有 stepSeconds 的收據記進 `ciCost.unmeasured`(量不到);舊收據的執行器輸出不再讀(它照 job 顯示名對步驟,對不上 job 鍵)。帳本出現 `merge.placement` = 錯誤(`validateLedger`)。兩半各自取窗(規格核對必修 5):有沒有可讀回的 CI 看最近 3 個有實測的合回點(沒有 `ciCost.after` = 那個合回點沒有 CI 讀回,3 個都沒有 → 無 CI、全部本機);門檻看最近 3 個有合回後第一輪讀回的合回點;每一步的本機秒數看最近 3 個有那一步實測的合回點。本機那一半只有一個來源 = 記合回點時 `--receipts` 帶的收據的 `stepSeconds`;協調者這一版每個合回點都記、多半只帶 `--ci-run`(`ciCost.local` = null),這種合回點不佔本機的窗。帳本一筆本機樣本都沒有、或門檻量不到(有 CI 讀回的都只記到重跑那一輪)= 秒數判不了:只看秒數的步驟不改判、照現行在本機跑,防線健康列 `defense-health/check-placement/unmeasured`(沒有待辦點名就合併前停),任一個合回點帶一張有 stepSeconds 的收據就消;那一點是初次量測(判不了 → 判得了,不是政策改變),讀數照印、不列 `defense-health/check-placement/<合回點代號>`,之後在判得了的狀態下再換邊才列(協調者 2026-12-16 定)。`--package` 交 CI 的那一步收據不記秒數,沿用它最後幾次的實測照每次重算的門檻判;從沒在本機跑過的步驟(本機那一半有樣本、只是沒有這一步)照上表交 GitHub,新樣本只來自收據有它的合回點(不帶 --package 的完整收據記得最全)。回放:真帳本 16 筆(0 筆有 ciCost)加一筆只有 CI 讀數(門檻 1140 秒)—— 修前同一步本包快測改判「GitHub — 沒有本機實測秒數」、發現 0 項;修後留本機,列兩項(要瀏覽器 / 只在 CI / 跨包整類換到 GitHub、量不到)。兩面:測試夾具一律用 `ciCostSnapshot(ciJobCost(…))` 真的跑出來的輸出,把 `ledgerCiRound` 改回舊讀法(`after.runId ?? after.id`)或把收據讀回舊欄 `timings`,test-ci-steps-for-changes / test-defense-health / test-agent-token-readback 都紅。換邊由 `defense-health` 每個合回點列進 release:status「防線健康」(鍵 `defense-health/check-placement/<合回點代號>`,沿用到期機制;不看單步秒數的兩類 —— 沒有本機實測的、要瀏覽器 / 只在 CI / 跨包的 —— 整類換邊也列),規則文字不自動改。

**閘**:`test-ci-steps-for-changes.mjs` 把真 ci.yml 每一步(--package、全部列入)跑一次分類,每一步都要落在本機或 GitHub 其中一邊:分到 GitHub 的那一步的 job 要在 pull_request 上跑(`runsOnPullRequest`),分到本機的本機要跑得了;兩邊都沒有 → 紅(合成反例三格都紅)。合併前 exact head 那一輪照 relflow 包的 `scripts/lib/ci-full-suite.mjs`,本包不另寫定義。

**種子實測**(舊收據三份的執行器輸出 + 上面三輪;`$TMPDIR/placement/seed-ledger.json`,未寫進正式帳本 —— 種子是當時一次性讀的;正式帳本由協調者在合回點以 `--record --receipts` 記,只讀收據的 `stepSeconds`,舊收據沒有這一欄記量不到):純看秒數,Select jobs 15 秒、TypeScript project check 194.1 秒、Focus and drag invariants 1108.1 秒、Registered test scripts 183.9 秒、hook 全套 1092.3 秒判本機;Hook CI replay 1671.9 秒、夜間 harness 1785.2 秒判 GitHub。在 677f4612 上照 --package 實排:45 筆執行單位,本機 5 筆(Focus 本包 3 行、Registered tests 2 行、Static nightly 2 行、Focused governance 2 行、control-plane deterministic),其餘交 CI。

## 5. 改後讀數與還沒做準的地方

協調者量測報告(2026-12-15,一包完整收據對 GitHub):本機 cisteps run6 4525.1 秒(hook 全套 1092.3、全樹重播 1169.7、夜間 harness 1785.2)、run5 12547.6 秒(負載 40–122)、cost #3 4237.7 秒、disttag 4986.4 秒、build-storybook 約 407 秒;CI 依改動選 job 一輪 49488141664 19.2 分(43/70 job、最長排隊 2.3 分)、49481302703 21.2 分,全套 33.2–36.2 分(排隊 14.5–19.0 分),只重跑紅的 49500594951 第 2 次 5.3 分。本批本機收據的紅沒有一筆是 CI 抓不到的(677f4612 的靜態紅是 CI 與本機的回寫區間不同,見第 11 節)。

逐筆對照:本批 7 張收據的 20 筆紅落在 9 個「job › 步驟」。2026-12-16 以 `selectableJobs`(`scripts/gates/static/ci-steps-for-changes.mjs`)對真的 `.github/workflows/ci.yml` 重查:9 個 job 都沒有 job 層 `if:`,也不在 ci-scope 可略過的 34 個 job 裡(回的全是 `verify-browser-*`);步驟層的 `if` 只有 verify-static 的 `matrix.part`(a / b 兩格每輪都跑,ci.yml 第 145 行);ci.yml 第 11 行有 `pull_request` 觸發。所以每一筆紅,草稿 PR 依改動選 job 的那一輪也會跑到。

| job › 步驟(ci.yml 行:job / 步驟) | 紅 | 收據(包 head [收據序號]) |
|---|---|---|
| verify-static › Verify the shipped Storybook manifest(133 / 183,part a) | 2 | cites d5c3a959 [4]、disttag 45051e95 [4] |
| verify-static › Focus and drag invariants (static)(133 / 220,part b) | 2 | install 02bc89e5 [5]、disttag 45051e95 [5] |
| verify-static › Registered test scripts nothing was running(133 / 488,part a) | 2 | cites d5c3a959 [6]、prune eadac85a [6] |
| verify-static › Focused governance and release SSOT checks(133 / 826,part a) | 2 | cost ddcc31d3 [9]、prune eadac85a [9] |
| verify-static › Build React 19 consumer template(133 / 911,part a) | 2 | cites d5c3a959 [12]、prune eadac85a [10] |
| pack-release-candidate › Dogfood prepublish(4302 / 4331) | 2 | cites d5c3a959 [92]、prune eadac85a [23] |
| verify-nightly-harness-for-changes › Nightly-only harness tests whose import closure this change touches(4597 / 4646) | 2 | cisteps 677f4612 [30]、cites d5c3a959 [100] |
| hooks-ci-replay › Replay blocking hooks over the DS tree(4439 / 4479) | 5 | cost ddcc31d3 [27]、install 02bc89e5 [95]、codemod c4ddc867 [94]、prune eadac85a [27]、disttag 45051e95 [89] |
| governance-control-plane › Deterministic checks that used to run only in skills / weekly / hooks(4497 / 4551) | 1 | install 02bc89e5 [98] |
| 合計 | 20 | 7 張 |

收據檔(協調者機器的暫存區,行號與內容以 2026-12-16 讀到的為準):cost `/private/tmp/claude-501/ds166-work/cost/tmp/receipt-cost.json`、install `/private/tmp/claude-501/ds166-work/install/tmp/receipt-install.json`、codemod `/private/tmp/claude-501/s/067976180406/scratchpad/drafts-codemod.before-wave3.json`、cisteps `/private/tmp/claude-501/ds166-work/cisteps/tmp/receipt-cisteps-run6-677f4612.json`、cites `/private/tmp/claude/quotes167/others/drafts-cites.json`、prune `/private/tmp/claude/prune166/receipt-prune-eadac85a.json`、disttag `/private/tmp/claude-501/drafts-core.json`(各檔 `localChecks.failed` 原樣)。

回放:同一批收據拿掉交 CI 的三類(重播、安裝驗證、瀏覽器;hook 全套那一欄另算)。45 張合計 1718 分 → 983 分,中位數 34.0 分 → 16.3 分;本批 12 張 506 分 → 387 分。cisteps 第五趟(selector 自己改了、hook 全套 55.5 分)74.2 分 → 18.5 分。

前置(本機建 Storybook 407 秒):前置改成照每一行算(`stepPrep`),只有讀得到 Storybook 建置產出的行才列 build-storybook;--package 把讀 Storybook 建置的行一律算跨包,所以交件收據不再需要 build-storybook。「verify-static 其他步驟不讀 storybook-static」這個前提只對一部分:閉包追得到 storybook-static 的行很多(Focus and drag 那一步跨包 19 行、本包 3 行),因為 launch-browser.mjs、static-route-registry.mjs、storybook-static-snapshot.mjs 這幾支共用 lib 都提到它。保守判(寧可交 CI),精準化另記一項。

## 6. 付費選項(由 user 決定;Human-only:plan 外付費)

repo 公開、帳號是個人 Pro,標準機器不收費。同時上限(docs.github.com/en/actions/reference/limits,總同時 job 數):Free 20、Pro 40、Team 60、Enterprise 500。價格(github.com/pricing):Team 每人每月 4 美元、Enterprise 每人每月 21 美元,都要把 repo 搬到組織。

以 run 49481062699 的 101 個 job 實際長度與建立時間模擬排隊(上游做完才建立,收尾的 fan-in 最後跑):上限 40 模擬 29.4 分(實際 33.3 分,模型少算 3.9 分;模型只排 job 的執行長度,不含開機器與排隊以外的等待)、60 模擬 24.5 分、500 模擬 20.8 分、20 模擬 50.6 分。也就是全套一輪:Team 約快 4.9 分、Enterprise 約快 8.6 分(差值以上限 40 的模擬 29.4 分為基準,不是對實測 33.3 分;0.1.0-beta.167 合回點依 placement 規格核對 N1 補);每月 4 美元 / 21 美元(一人)。更大的機器(larger runners)只有 Team / Enterprise、公開 repo 也計費,沒有估。

## 7. 派工前查手寫檔交集(BL-322)

工具:`node scripts/gates/static/merge-point.mjs --overlap <plan.json>`(派工前,各包預定改的檔)或 `--overlap --base=<ref> <分支> …`(各分支實際改到的檔)。生成檔(build graph 宣告的 outputs)與三份共用檔(只交草稿)不算。

回放本批 15 包(`--base=origin/pkg/b166`,當時 29aa8e71;各包分支從副本 fetch):有改動的 11 包、55 對,有手寫檔交集 23 對。每對用 `git merge-tree --write-tree` 實際合一次:有交集的 23 對裡 11 對撞手寫檔衝突;沒有交集的 32 對裡 3 對撞手寫檔衝突,三對衝突的都是 `scripts/lib/ci-full-suite.mjs` —— cost 包的基底(16d8ef7e)比整合分支舊,那一檔在整合分支上又改過兩次(13810666、29aa8e71),跟計畫交集無關,是交件前沒先合整合分支最新 HEAD 那一型。照計畫交集撞到的手寫檔(scripts/tools/release-orchestrator.mjs、scripts/tests/lib/test-registry-install-verification.mjs、governance/memory/feedback_push_always_call.md)全部在交集名單裡。

0.1.0-beta.161 的錨(BL-322 evidence[0]):trig2c 5 檔、cost 7 檔(兩次)、lists、trace 合回撞手寫檔各退回一輪。

## 8. 開場固定載入

work-process.md 每個 session 開場都載入(`scripts/gates/static/check-agents-bootstrap.mjs` A6)。v18 第一版開場 81,458 → 81,595 bytes(+137)。第二版「本機檢查」整段改寫:先判有無 CI、分工照實測、量不到列沒量到、使用端 5 項、DS repo 專用標記(全段 7 處)、還原 v5 的 axe 那一句(第一版刪掉,全盤稽核判 G2 違);收據那一條留著「只跑改到的檔在 CI 對應的檢查(`ci-steps-for-changes.mjs` 列)」—— cisteps 包草稿與 ci-steps-for-changes.mjs 的引文錨在這一句;「分工」一條另寫一次合一包時不另交收據(第 12 節);work-process.md 9,702 → 11,706 bytes,開場 81,595 → 83,599 bytes(+2,004);合進整合分支(BL-496 先把 AGENTS.md 發版段搬走,開場 78,940)後實量 81,081 bytes(+2,141 = work-process.md 對 main 的 9,565 → 11,706)。先縮過一次(拿掉收據那一條「每個合回點重判」的重述、依據那一行只留兩個數字,−113)。

**開場固定載入上限 = 81989 bytes**:v18 第二版本機檢查整段與版本紀錄一列加上、合進 BL-496 之後實量 81,081;合進整合分支 70e9ccac(govdocs v16 +476 bytes:work-process.md 11,706 → 12,182;meta-patterns.md +3)後實量 81,560;規格核對必修 2 / 3(分工清單補 implements-trace --check-files 與動到 ts 時 build:lib、合回點與依據 v18 那一行標「DS repo 專用」並寫使用端怎麼做,+429 bytes:work-process.md 12,182 → 12,611)後實量 81,989,照 A6 慣例釘回實量、不留空位。

**合回點(0.1.0-beta.167 pkg/b166,placement v18 合進已含 relflow v17 的整合分支 f8c8f66c 後)開場固定載入上限 = 82385 bytes**:本包 81,989 加上 relflow 的 work-process.md +396(v17「合回點」第一段與版本紀錄一列 +384、d53bf59a 把版本紀錄那列的 ci-full-suite.mjs 寫成完整路徑 +12):work-process.md 12,611 → 13,007;AGENTS.md 20,119、CLAUDE.md 3,191、meta-patterns.md 46,068 沒變;本包改號 v17 → v18 位元組不變。照 A6 慣例釘回實量、不留空位。

## 9. 量不到 ≠ 紅(全盤稽核 C2)

0.1.0-beta.167 第二波 cites 收據紅 5 格、codemod 紅 1 格,每包各寫 localChecksWaiver 放行。逐格讀日誌(`/private/tmp/claude/cites-rcpt/ci-steps-run-scM262`):

| 格 | 日誌最後的那一句 | 類 |
|---|---|---|
| [4] Verify the shipped Storybook manifest | `MISSING-BUILD:找不到 …/storybook-static/index.json —— 先跑 npm run build-storybook` | 缺前置 |
| [6] Registered test scripts nothing was running | `packages/design-system/dist 不存在 — 先跑 npm run build:lib` | 缺前置 |
| [12] Build React 19 consumer template | vite resolveId 找不到 DS 的建置產出 | 缺前置 |
| [92] Dogfood prepublish | `npm error code EPERM … /Users/<user>/.npm/_cacache/tmp` | 沙箱(家目錄 npm 快取不可寫) |
| [100] Nightly-only harness | `ENOTEMPTY: directory not empty, rmdir …/.git/objects`(測試收尾) | 真紅(測試收尾與 git 背景維護競速,不是儀器;cisteps 包 940e04a1 已修在根因) |
| codemod [94] Hook CI replay | 一格 ETIMEDOUT、負載 13.5 時單格重跑 9.0 秒綠 | 高負載逾時 |

改法:執行器自己跑前置(build:lib、build-storybook;一張收據建一次;建失敗 → 要它的步驟「沒量到」)、npm 快取沒指定就放暫存區;其餘儀器失效(本 repo 閘的 INSTRUMENT-FAIL / MISSING-BUILD、連不出去、瀏覽器起不來、高負載逾時)記成「沒量到」—— 不算過、不算紅;收據記著有可讀回的 CI → 交 CI 量,讀不到 → merge-point 紅(沒有人會量它)。6 格裡 5 格不再要 waiver;[100] 是真紅,不歸沒量到 —— 修在測試(940e04a1),不是放行。

## 10. 使用端(沒接 GitHub / 只連得到 npm)

work-process.md 經 `fork/skills/bug-fix-rhythm/SKILL.md` 與範本 `.claude/skills/bug-fix-rhythm/SKILL.md` 出貨給使用端,但範本沒有 `scripts/`。第一版寫「交 PR CI」讓沒接 GitHub 的使用端那幾類檢查沒地方跑(全盤稽核 S1,G14 違)。第二版:先判有無 CI(main 有受保護的必過檢查、讀得到這個 PR 的檢查結果);無 CI 全本機;使用端的檢查就是範本 package.json 的 5 項(範本 `.github/workflows/audit.yml` 的 Verify consumer 第 26–56 行跑同一組);只連得到 npm 時 `audit:a11y` 下載不到瀏覽器 = 沒量到,有 GitHub 交 Verify consumer 量,沒有就明列給人看。DS 專用工具的句子同一行標「DS repo 專用」。

## 11. 整合分支的回寫(R1)

pkg/b166 上 6 輪 CI 的 Focus 那一步:16d8ef7e 紅(C6)、b3667ecd 紅(C6)、13810666 綠、29aa8e71 第 2 次綠(那一輪只紅在像素 ×6)、7b16181e 紅(public-surface,帳本 166 節對不上)、677f4612 紅(R1 BL-527)—— 6 輪 4 輪紅、3 種原因,`set -e` 讓後面的紅看不到。677f4612 的 R1 是區間差:CI 對 main..HEAD 判,整合分支上 cisteps 的 commit 提到 BL-527,而 cisteps 的草稿只在最後合回點才套。

改法(兩面實跑,677f4612 上,base = main 375164f8):`merge-point --check-draft` 套上草稿後對 <收據 base>..HEAD 跑同一套 R1;`--apply --only=<包>` 讓各包合進整合分支時在那一包的合併 commit 裡套自己的草稿。照現況(草稿沒套)→ 紅 1 項 R1 BL-527;套上 cisteps 草稿 → 綠;對照:草稿拿掉 BL-527 那一項再套 → 紅。不選「backlog-reconcile 讀未套的草稿」:CI 讀不到各包工作副本裡的草稿。

## 12. 合回點一次合一包時,收據由 PR CI 取代(協調者 22:55 做法的量測依據)

協調者 2026-12-15 22:55 改成一包一包合進 pkg/b166、推、讀 CI,各包不排收據號。條件與本機跑到哪裡為止,照下面的量測定:

- 兩邊都是一次一個:一台機器同時只跑一張收據(排號);ci.yml `concurrency: group: ci-${{ github.ref }}`、`cancel-in-progress: true`,同一條分支新推送會取消上一輪,所以要等上一輪讀完才推下一包。
- 一包的裁決要等多久:本機完整收據 4525.1 秒(cisteps)、4237.7 秒(cost)、4986.4 秒(disttag);合回後 CI 一輪 1155 秒、1270 秒。9 包都交:本機 9 × 4525.1 秒 ≈ 11.3 小時,CI 9 × 1212.5 秒 ≈ 3.0 小時。3.0 小時是下限:改到選 job 的程式(`scripts/gates/static/ci-steps-for-changes.mjs` 與它 import 的檔)或 ci.yml 的 jobs 以外 / ci-scope / fan-in / full-suite 那幾段,那一輪跑全套(同檔 `plan` 的 fullReasons;一輪 33–36 分);全部以 36 分算,9 包約 5.4 小時,仍小於本機的 11.3 小時。
- 收據原本的理由是分得出哪一包紅(第 1 節);一次合一包時那一輪 CI 只含一包的改動,紅的就是那一包,這個理由不在了。本機收據的紅沒有一筆是 CI 抓不到的(第 5 節逐筆對照)。照收據看,每一包的紅都落在每輪都跑的 job:

| 包 | 收據 head | 紅 | 落在哪些 job(第 5 節表) |
|---|---|---|---|
| cost | ddcc31d3 | 2 | verify-static、hooks-ci-replay |
| install | 02bc89e5 | 3 | verify-static、hooks-ci-replay、governance-control-plane |
| codemod | c4ddc867 | 1 | hooks-ci-replay |
| cisteps | 677f4612 | 1 | verify-nightly-harness-for-changes |
| cites | d5c3a959 | 5 | verify-static ×3、pack-release-candidate、verify-nightly-harness-for-changes |
| prune | eadac85a | 5 | verify-static ×3、pack-release-candidate、hooks-ci-replay |
| disttag | 45051e95 | 3 | verify-static ×2、hooks-ci-replay |

- 所以條件 = 有 CI(本機檢查段的兩個條件)+ 合回點一次合一包、那一輪讀完才推下一包;兩者都成立就不另交收據。幾包同一輪 CI(一個合回點合好幾包)時,一輪紅分不出是哪一包,各包仍交 `--package` 收據。
- 本機跑到哪裡為止:只跑本包改到的檔自己的測試與 `--selftest`、改到的 hook 測試、`governance:check` —— 實測各在 1 分內(本包:test-ci-steps-for-changes 47–55 秒、merge-point --selftest 16–26 秒、governance:check 25 秒、implements-trace --check-files 不到 1 秒;cisteps 包改一支 hook 只跑 1 / 83 支 19.6 秒),每包各自跑、不排隊,紅了在包裡修,不佔一輪要排隊的 CI(一輪紅 = 後面每一包多等一輪)。其餘(建 Storybook 407 秒、hook 全套、瀏覽器、安裝驗證)交 CI。
- 協調者原本以 localChecksWaiver 讓 merge-point 收沒有收據的草稿;一次合一包時這是常態,不是例外。本版改了(placement 草稿那一項 BL-568):`merge-point --check-draft` 遇到沒有 localChecks 的草稿不紅,印「本機收據不交,合回點由 PR CI 取代(manifest 的 localChecksWaiver 記 run id)」;合回點 `--apply` 照舊驗 manifest —— 沒有收據又沒寫 localChecksWaiver 仍紅(幾包同一輪 CI 時各包要交收據)。兩面在 `merge-point.mjs --selftest`:交件缺收據 → 0 並印那一句;交了收據就照驗(dirty 仍紅);把交件改回照舊判缺收據、或合回改成缺收據也放行,selftest 都紅。
