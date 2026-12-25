<!-- Authority/status: governance/planning/registry.json -->
# 多包 / 多步工作流程 v23 的證據(2026-12-19)

> 用途:`packages/design-system/ds-canonical/rules/work-process.md` v23 ——「本機檢查」便宜全庫靜態在總量上限內本機跑、儀器宣告不是被測物記沒量到、排隊清工具取的死號;「合回點」推前至少跑便宜全庫靜態那組、紅了只推修正。工具:`scripts/lib/check-placement.mjs`(`cheapStaticThreshold` / `cheapLineVerdict` / `mergePointBudget` saved / `cheapStaticSelection`)、`scripts/gates/static/ci-steps-for-changes.mjs`(`--package` 便宜行、`--merge-point --cheap-static`、`reapDeadTickets`)、`scripts/gates/browser/data-table-scroll-perception.mjs`(送幀缺口那一句加 INSTRUMENT-FAIL)。
> 證據類別:0.1.0-beta.168 合回點 CI 讀回逐輪根因(品質)+ 兩面對照 + 本機實測花費。AI 判讀,不是 user 決定。
> 出處:協調者交給 0.1.0-beta.168 包 wp21 的根因分析(交接夾 `notes/b168/ci-red-rootcause-168.md`,169 行;只讀分析,讀 GitHub check-run annotations 與合回點帳本)。第 1 節的數字與句子逐字摘自它;第 3、4 節是本包自己的實測與推算,第 5 節是本包的判讀。

## 1. 量到的問題(逐字摘數字)

- 0.1.0-beta.168 合回點第一次 CI 讀回 34 / 44 輪紅。44 筆的 ciCost.local 全是 null(node 讀帳本、數非 null 筆數 = 0)。
- A+B+C 三類靜態紅出現在 27 / 34 輪。
- 有做兩面對照的 5 支裡,4 支在包自己的 HEAD 就紅、在合回前整合分支是綠:
  - mp6 gate-reachability:97e88cb4c rc=1 / e4ad936f4 rc=0
  - mp37 gate-reachability 與 release-notes-coverage:cd9965a18 rc=1 / 4b7235f63 rc=0
  - mp44 owner-claims:bb4abf036 rc=1 / be077f407 rc=0
  - mp46 code-quality-audit P0:26ae87ece rc=1 / 2a79da564 rc=0
- 包收據用 --package 跑,這些行被標成「交 PR CI(--package):跨包」。
- 第二大根因是已知紅沒修就推下一包,共 15 輪。依據:15 輪帶著已知紅推出(類別 D);film TypeError 混在延續紅裡 8 輪。
- datatable-handles 在 5 支 run 逐字讀到同一句「5 次都碰到擷取送幀缺口:這台機器目前擷取不完整(不是表格)」:50282532561、50288233054、50340831184、50372546715、50393262551。這是儀器說「不是表格」卻仍讓必過 job 紅。
- 這組行由 168 實際紅過的行選出:owner-claims、gate-reachability、release-notes-coverage、code-quality-audit --scope=all --check、backlog-reconcile auto、audit-spec-deadlinks --check、code-pointer-liveness、ci-workflow-scope.test、check:agents-bootstrap、check_file_size_budget --check-tree。
- 不跑整套 --merge-point:mpstatic 收據 69 行要 862.6 s(負載 15–28 / 8 核);整份收據牆鐘 2138 s,其中 hook replay 1197.8 s。
- 增加的本機時間:每個合回點約 106 s。各支單次秒數相加:7 + 20 + 15 + 6 + 2 + 5 + 21 + 7.6 + 18.5 + 3.7 ≈ 106 s。
- 「這組行由實際紅過的選出」要隨帳本的 firstFailures 更新,不寫死在規則裡。
- 預期效益:直接省 5–7 輪 CI(約 164–230 分鐘)。
- 帳本中位數每輪 32.8 分鐘,換算約 164–230 分鐘 CI 牆鐘,還要加上每輪的協調等待與修正推送。
- 本次自己的量測在 08:13:43Z 拿號,排在 5 張號後面(tbar-gov、三張 tblb、ci-steps),到約 08:29Z 都沒拿到 check 鎖。

## 2. 做法

| 規則 | 工具 | 判準 |
|---|---|---|
| 便宜全庫靜態本機跑(「本機檢查」) | check-placement `cheapStaticThreshold` / `cheapLineVerdict` / `mergePointBudget`(saved)/ `cheapStaticSelection`;ci-steps `--package` | 門檻 = 合回後第一輪 CI 最快 job 的中位數(窗 3 輪,`PLACEMENT_WINDOW`);一行的本機秒數(帳本逐行樣本)≤ 門檻 = 便宜。便宜的行再照總量上限收(規格核對必修 2,協調者採甲):上限 = 每個合回點預期省下的 CI 秒數 = P × CI 中位數,P 只算首輪紅的步驟(匯總 job 除外)全在收行的那幾步裡的合回點(窗同合回點預算,`MERGE_POINT_BUDGET_WINDOW`);累加沿用合回點預算的 `mergePointDecisions`,先排窗內首輪紅過的步驟(次數多的先),同次數依秒數由小到大;超過上限的交 CI。門檻、樣本或上限量不到 → 交 CI(沒量到 ≠ 便宜) |
| 合回點推前至少跑便宜那組 | ci-steps `--merge-point --cheap-static`(只能搭 `--run`,不能搭 `--measure-lines`) | 合回點收的行裡便宜而且在同一個總量上限內的本機跑;改到的檔對應的檢查、hook replay、瀏覽器、不便宜、超過上限或量不到的行一律交 CI |
| 紅了只推修正 | 不加工具 | 合回點那一句改寫 |
| 儀器宣告不是被測物記沒量到 | 感知閘送幀缺口那一句加 `INSTRUMENT-FAIL:`;既有 `.github/workflows/ci-instrument-rerun.yml` 接手 | 同一輪每個失敗步驟都印 INSTRUMENT-FAIL 時,rerun-failed-jobs 在另一台 runner 重跑一次(第 1 次嘗試才按);判準不動,再紅照樣紅 |
| 排隊清死號 | ci-steps `reapDeadTickets` / `ticketOwnerAlive` / `ticketPid` / `isToolTicket` | 只清本工具自己取的號(`<秒數>-ci-steps-<pid>`,pid 是排隊加執行全程都活著的那支行程);`kill -0` 回 ESRCH 才算死;EPERM 算活著;判不了當活著;號名沒有 pid 不判。手寫號 pid 不在只提醒一次,不清號、不碰鎖(規格核對必修 1)。死號排第一、而且清號前後鎖是同一把才一起還鎖 |

規格 5 的「在 CI 換一台 runner 再跑」:用既有的 ci-instrument-rerun(它的 rerun job 本來就有 `actions: write`,判定 job 只有 `actions: read`),沒有新增讀憑證的程式、沒有改任何 `permissions`。它原本不接 handles 的原因是那一句沒有標記(其他兩條儀器失效的句子有)。

## 3. 兩面對照

| 對照 | 改前 | 改後 |
|---|---|---|
| 26ae87ece(ovsize 單包,dropdown-menu.tsx 802 行)`--run --package --job=governance-control-plane`,同一份預覽帳本 | code-quality-audit 那一行在「(跨包的 12 行)」整筆 SKIP:「交 PR CI(--package):跨包(輸入超出本包改動):讀共用檔 packages/design-system/ds-changes.json」 | 本機 13 行便宜全庫行逐行跑,code-quality-audit 那一行 FAIL(2.7s,exit 1):「dropdown-menu.tsx:1  802 lines > 800 transition cap」「Total: 241(P0=1 / P1=240)」 |
| 收據工具測試的突變:`--package` 便宜行那段關掉 | `test-ci-steps-for-changes.mjs` 紅:「改後本機跑「npm run test:owner-claims」:undefined」 | 151 格全過 |
| 突變:`ticketOwnerAlive` 把 EPERM 也當死 | 紅:「EPERM 算活著、只有 ESRCH 算死、判不了當活著」 | 全過 |
| 突變:`acquireLock` 不清死號 | 紅:「死號被清、它留下的鎖一起還 → 不必等」 | 全過 |
| 清死號(規格核對必修 1;真資料夾、真已結束的一次性 shell pid) | 手寫號 `1000-tbar-cal-<pid>` 排第一、鎖在:修前號與鎖都被拆 | 修後:手寫號 → 清 0 張、號與鎖都在,印一次 NOTE;同一個 pid 換成工具號 `1000-ci-steps-<pid>` → 清掉、鎖一起還。突變(拿掉工具號判斷)→ 紅:「手寫號 pid 不在 → 不清」 |
| 總量上限(規格核對必修 2)判定表 | 修前:過了逐行門檻就本機,沒有總量 | 修後:上限 35 秒時先排紅過的步驟、累計超過的那一行交 CI;上限 25 秒時有 / 沒有排序兩面結果不同;上限量不到 → 便宜行全部交 CI。突變三組(拿掉上限、上限量不到留本機、不先排紅過的)都紅;包收據只看逐行門檻的突變也紅 |
| ci-instrument-rerun 的「判」原文吃送幀缺口那一句(句子取自閘的原始碼) | 修前那一句:rerun=false | 帶 INSTRUMENT-FAIL:rerun=true;拿掉標記的對照組 rerun=false |

預覽帳本:真帳本(合回點帳本最後一筆 168-mp55)只在 scratchpad 複本上把 mpstatic 量測輪收據(head 3e5761b9e)的逐行秒數記進 `ciCost.local`,模擬協調者下一次 `agent-token-readback --record --receipts`;真帳本沒動。

## 4. 本機實測花費

- 便宜門檻(真帳本最近 3 輪):便宜門檻 85.8 秒 = 合回後第一輪 CI 最快 job 的中位數(168-mp53 85.8 秒、168-mp54 63 秒、168-mp55 88.2 秒)。
- 修前(只有逐行門檻):用 mpstatic 量測輪的逐行秒數預估,收行 69 行合計 862.6 秒;便宜 67 行合計 630.5 秒;不便宜 2 行(merge-point.mjs --selftest 104.5s、test:public-surface 127.6s)。門檻幾乎什麼都沒篩掉(規格核對必修 2)。
- 總量上限(真帳本、真 ci.yml,規格核對必修 2 之後):總量上限 = 每個合回點預期省下的 CI 秒數 = P 3/30(首輪紅的步驟 —— 匯總 job 除外 —— 全在收行的那幾步裡)× CI 中位數 1956 秒 = 195.6 秒(合回點 168-mp16…168-mp55)。命中的 3 個:168-mp16、168-mp30、168-mp31。對照:合回點預算 B(有一步命中就算)是 P 13/30,847.6 秒。窗是合回點預算既有的 30 個;規格核對用全部 44 個合回點估的約 313 秒,照現行的窗算出來是 195.6 秒。
- 修後預估(真帳本 + mpstatic 量測輪逐行秒數當一筆預覽樣本):本機 35 / 70 行,合計 195.1 秒(先排的步驟:Focus and drag invariants (static) 首輪紅 10 次,14 行 134.9 秒;首輪紅 9 次的兩步 12 行 50.9 秒;其餘 9 行 9.3 秒)。根因報告那 10 支裡收進 6 支(owner-claims、release-notes-coverage、code-quality-audit、backlog-reconcile auto、check:agents-bootstrap、check_file_size_budget --check-tree);gate-reachability、code-pointer-liveness、audit-spec-deadlinks、ci-workflow-scope.test 這 4 支所在的步驟在窗內首輪紅 0–2 次,排在後面、上限用完了,交 CI。
- 真帳本現況:帳本沒有逐行本機樣本,`--merge-point --cheap-static` 實跑本機 0 行、全部交 CI,並印出門檻、上限與「這一行沒有逐行本機樣本」的理由。
- 那份量測在負載 15–28 / 8 核下跑,逐行秒數偏高;前置建置(build:lib / build-storybook)不算進單行秒數(與「本機檢查」的既有分工一致)。
- 26ae87ece 對照組改後本機 13 行(governance-control-plane 一個 job):最慢 test-fork-governance 43.8s,code-quality-audit 2.7s。這一組是修上限之前做的(只有逐行門檻)。

## 5. 判讀與沒涵蓋的

- 真帳本到 168-mp55 沒有任何一筆 `ciCost.local`,所以合回點帳本照現況讀時,便宜判定全部「量不到」,工具照舊交 CI 並印出理由;協調者下一次記帳帶 `--receipts`(含 mpstatic 量測輪收據)之後才生效。
- 花費與收益:修前便宜那組 630.5 秒,大於推前只跑靜態每個合回點預期省下的 CI 時間(第 1 節:5–7 輪、約 164–230 分鐘,分到 44 個合回點);修後上限照帳本算成 195.6 秒,一個合回點本機最多多跑這麼久。上限照步驟算(GitHub 只給到步驟、不給到行),一步紅過、步裡每一行都跟著先排,紅過次數多的大步驟會吃掉大半上限 —— 根因那 10 支有 4 支因此排不進(第 4 節);要改成照行排,得先有逐行的首輪紅紀錄。
- 排隊清死號:wp21 開工時 `ds168-locks/check.q` 排第一的 `1797667877-tblb-39286`,`kill -0 39286` 回 ESRCH,當時判成號主已不在。規格核對指出:手寫號常用一次性 shell 的 `$$`,pid 不在不等於持號的代理不在(現場 `1797669638-tbar-cal-44450` 的 pid 早已不在,`check` 鎖卻是它之後才拿的)。所以只清本工具自己取的號(`<秒數>-ci-steps-<pid>`),手寫號只提醒、不清號、不碰鎖(核對必修 1)。
- ci-instrument-rerun 只在同一輪每一個失敗 job 都是儀器失效時重跑;同一輪還有別的紅時不重跑 —— 這正是「紅了只推修正」要減少的情況。
- 「紅了只推修正」沒有機械強制面:合回點推送是協調者手動做的,這一版只改規則句(帳本 ci.firstFailures 讀回看得到延續紅,但沒有閘擋推送);failure-class-registry.json 登記為 AI 仍要做。

## 6. 較早的版本紀錄(v9–v22;2026-12-19 從住處逐字搬來)

| 版本 | 日期 | 改了什麼 | 證據 |
|---|---|---|---|
| v9 | 2026-12-02 | 本機檢查由 ci-steps-for-changes 列;第 7 點除外 | `governance/planning/2026-12-02-work-process-evidence-v9.md` |
| v10 | 2026-12-07 | 規格 = --brief 輸出,派工單只引編號;報告第一張表逐句判定 | `governance/planning/2026-12-07-work-process-evidence-v10.md` |
| v11 | 2026-12-07 | 合回點實測指向寫入者檔頭 | `governance/planning/2026-12-07-work-process-evidence-v11.md` |
| v12 | 2026-12-08 | 合回點:每版推最後一輪前做一次目標覆蓋核對 | `governance/planning/2026-12-08-work-process-evidence-v12.md` |
| v13 | 2026-12-08 | 合回點工具收進 repo;第 7 點例外 | `governance/planning/2026-12-08-work-process-evidence-v13.md` |
| v14 | 2026-12-09 | 合回點:草稿 PR 依改動選 job;合併前全套 | `governance/planning/2026-12-09-work-process-evidence-v14.md` |
| v15 | 2026-12-11 | 目標覆蓋核對逐塊比組成欄 | `governance/planning/2026-12-11-work-process-evidence-v15.md` |
| v16 | 2026-12-15 | 非必修發現進草稿;版本計畫只住正本 | `governance/planning/2026-12-15-work-process-evidence-v16.md` |
| v17 | 2026-12-15 | 合回點:合併前全套的判定只引 scripts/lib/ci-full-suite.mjs(相對 main 依改動選 job) | `governance/planning/2026-12-15-work-process-evidence-v17.md` |
| v18 | 2026-12-15 | 本機檢查先判有無 CI、照實測分工、量不到列沒量到、使用端 5 項;派工前查手寫檔交集 | `governance/planning/2026-12-15-work-process-evidence-v18.md` |
| v19 | 2026-12-15 | 草稿三欄、新項排程與同族;包 × 目標表、搬段落例外 | `governance/planning/2026-12-15-work-process-evidence-v19.md` |
| v20 | 2026-12-16 | 同目標不同項只標出、不擋;部分 / 違反要指到未結項 | `governance/planning/2026-12-16-work-process-evidence-v20.md` |
| v21 | 2026-12-16 | 改到預覽看得見的元件原始碼要附逐狀態對照收據,缺了交件檢查紅;規格核對逐處判差異原因 | `governance/planning/2026-12-16-work-process-evidence-v21.md` |
| v22 | 2026-12-19 | 合回點本機另跑全庫靜態檢查 | `governance/planning/2026-12-19-work-process-evidence-v22.md` |
