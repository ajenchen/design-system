<!-- Authority/status: governance/planning/registry.json -->
# 多包 / 多步工作流程 v9 的證據(2026-12-02)

> 用途:`packages/design-system/ds-canonical/rules/work-process.md` v9「本機檢查」加的那一條(「改到的檔在 CI 對應的檢查」改由 `node scripts/gates/static/ci-steps-for-changes.mjs` 列)與第 7 點補的例外的出處。只當出處,不是規則;流程只住在那一檔。
> 證據類別:實測事故(GitHub Actions API 讀回的 PR CI 紅)+ 同任務回放(同一段改動,工具列出的步驟 vs 當時本機跑過的檢查)。待辦:BL-052。

## 1. 事故:0.1.0-beta.158 一天內 PR CI 紅了五次,都是本機沒跑到的步驟

GitHub API(`actions/runs/<id>/jobs`,2026-12-02 讀)pkg/b158 的 PR CI,紅的 job 與步驟(`Verify(tsc + tests + compile + build)` 是匯總,不列):

| 紅的那一輪(head) | 上一輪綠 / 比較起點 | 紅的步驟 | 實際紅的閘 |
|---|---|---|---|
| run 46650663010(e6b60262,包 B) | 42a1aba2 | Verify static「Registered test scripts nothing was running」 | test:gate-control-group |
| run 46633927792(3e02a5b2,包 C 之後的合回點) | f1714e33 | Verify browser(layout body edges sweep)(2/3) | layout-body-edges |
| run 46623005978(f9c2ad45) | b54c6389 | Verify static「Static gates that used to run only nightly」 | exemption-expiry |
| run 46611839437(b54c6389) | 452f9ddd | Verify static「Registered test scripts nothing was running」 | audit-gate-meta-test-coverage |
| run 46661381967(fa16224c,包 L 之後) | e6b60262 | Verify browser(layout body edges sweep) 三片 | layout-body-edges(包 L 改了 DatePicker.Range 兩端的讀屏名稱) |

另:fa16224c 上本機跑 `node scripts/gates/static/release-notes-coverage-invariant.mjs` 紅 1 筆(`packages/design-system/src/components/Empty/empty.anatomy.stories.tsx` 沒登記;包 L f214b78f 改了那個檔的複查日期,commit 訊息寫「release-notes-coverage 0」)。

各實作者 commit 訊息列的本機檢查都是「自己判斷相關」的那幾支(例:包 L f214b78f 第 23 行列 build:lib / typecheck:stories / owner-claims / reciprocal-pointers / code-pointer-liveness / release-notes-coverage),沒有一支列出上表紅的那一支。

## 2. 同任務回放:同一段改動,工具列不列得出紅的那一步

`node scripts/gates/static/ci-steps-for-changes.mjs --base=<起點> --head=<紅的那一輪> --json`(回放用那一輪的 ci.yml 與 package.json 別名;腳本內容讀工作樹 = 近似)。ci.yml 共 178 個帶指令的步驟、612 行指令。

| 紅的那一輪 | 改到的檔 | 列出的步驟 | 紅的那一步有沒有列 | 列它的理由(節錄) |
|---|---|---|---|---|
| e6b60262 | 114 | 67 | 有 | gate-control-group 原始碼寫到的路徑 `.github/workflows` / `scripts` / `package.json` |
| 3e02a5b2 | 70 | 67 | 有 | 瀏覽器 job 建 Storybook + 改到 36 個原始碼;閘寫到 `packages/design-system/src` |
| f9c2ad45 | 18 | 67 | 有 | exemption-expiry 寫到 `packages/design-system/src` 等 |
| b54c6389 | 168 | 68 | 有 | audit-gate-meta-test-coverage 寫到 `scripts` / `infra` / `governance` |
| fa16224c | 142 | 67 | 有 | 改到 layout-body-edges import 的 `scripts/gates/browser/header-first-gap-invariant.mjs`;瀏覽器 job 建 Storybook + 改到 97 個原始碼 |
| f214b78f(包 L 單一 commit) | 135 | 67 | 有(release-notes-coverage、layout-body-edges 都列) | release-notes-coverage 寫到 `packages/design-system/src`;layout-body-edges 同上 |

紅的那一步 6 / 6 都列出(含 coordinator 點名的 layout-body-edges 與 release-notes-coverage)。代價:這幾段都是整包改動(18–168 個檔、含 DS 原始碼),列出 67–68 步;其中非瀏覽器步驟 16–17 步、187–209 行指令,瀏覽器步驟 51 步(工具改成逐行比 ci.yml、再加第 5 節「掃整個 repo 的閘一律列」之後重跑的數字)。小改動的例子:只改 `scripts/gates/browser/layout-body-edges-invariant.mjs` 與它的例外檔 → 23 步(多半是寫到 `scripts` 的全庫閘、掃整個 repo 的閘與 shell 迴圈那幾步保守列出)。

## 3. 為什麼本機只全跑「非瀏覽器」那一半

- v4 證據(`governance/planning/2026-11-26-work-process-evidence-v4.md`):本機照 CI 逐條跑一輪機器 294 分、牆鐘約 130 分,CI 同一套 20 分 58 秒;瀏覽器那一半在本機最貴、而且是 mac 假紅的主要來源。
- 第 1 節五次紅裡,三次是 Verify static 的非瀏覽器步驟(gate-control-group / audit-gate-meta-test-coverage / exemption-expiry),release-notes-coverage 也在 Verify static;這幾步本機合計是分鐘級。
- 瀏覽器步驟:理由是「腳本本身 / 它 import 的模組 / ci.yml 這一步 / package.json 別名改了」的,改的就是那支閘,本機跑;只因「這個 job 建 Storybook、改到原始碼」或「閘寫到的路徑」而列的,交給 CI(合回點讀回 CI 時對照這份清單,紅了照「合回點」修)。fa16224c 那一次 layout-body-edges 的理由含「改到它 import 的 header-first-gap-invariant.mjs」→ 本機會跑到;3e02a5b2 那一次只因建置與路徑而列 → 交給 CI。

## 4. 為什麼第 7 點要寫例外

第 7 點「不為流程本身另建工具」的出處是 v1 回溯「代理花費 72.6% 用在流程工具」(交接夾裡的審查 / 編排工具)。`scripts/gates/static/ci-steps-for-changes.mjs` 不增加審查輪數、不判紅綠,只把 v4 起就要求的「改到的檔在 CI 對應的檢查」從人的直覺換成讀 ci.yml;它住在 repo、不住交接夾,名字不含閘字樣、`gate-reachability-invariant.mjs` 的 GATE_LIKE 不收它。

## 5. 規格核對補:掃整個 repo、原始碼沒寫掃描路徑的那一族(2026-12-02)

規格核對指出:repository-hygiene 用 git ls-files 掃整個 repo,原始碼裡沒有掃描路徑字面,第一版工具對「新增根目錄檔 / 頂層資料夾(R2,`scripts/gates/static/repository-hygiene-invariant.mjs:222`、`:236-239`)、內容相同的新檔(R4)、殘留檔(R1)」都列不出它 —— 正是 BL-052 證據裡 bbee1e67 那一型(`.node-version`、`scripts/.node-version` 未登記,Verify static 第 10 步 R2 / R4 紅;原 commit 已被 squash,這裡用同形狀的改動回放)。

同族盤點(CI 指令自己的腳本呼叫 `git ls-files` 而且不帶路徑 = 掃整個 repo):`scripts/gates/static/repository-hygiene-invariant.mjs`、`scripts/tests/gates/static/test-repository-hygiene-invariant.mjs`、`scripts/gates/static/governance-build-graph.mjs`(--check 含特權閉包:BL-052 證據 457e61b7「gate-contract 與 .node-version 在特權閉包外(R96)」那一型)、`scripts/gates/static/release-notes-coverage-invariant.mjs`(未追蹤檔)、`scripts/gates/static/closed-git-foreign-owner-invariant.mjs`;再驗補一支 `scripts/gates/browser/global-body-font-invariant.mjs`(`ls-files -- '*.css'`:git pathspec 開頭的 `*` 跨資料夾比對,等於整個 repo 的 CSS;修前 `--files=newdir/theme.css` 沒列 `test:global-body-font`,修後列出)。帶路徑的(例 composite-role-keyboard 只掃 `packages/design-system/src`、cloud-portability 只掃 `.claude` 等)不算,照原本的路徑比對。修法:這幾支改到任何檔都列。

`node scripts/gates/static/ci-steps-for-changes.mjs --files=<檔> --json`,看這五支有沒有列出:

| 改動(同形狀) | 修前 | 修後 |
|---|---|---|
| 新增根目錄檔 `notes.txt`(R2) | 16 步,五支都沒列 | 18 步,五支都列 |
| 新增頂層資料夾 `newhome/README.md`(R2) | 16 步,五支都沒列 | 18 步,五支都列 |
| 內容相同的新檔 `scripts/copy-of-node-version`(R4,bbee1e67 那一型) | 21 步,五支都沒列 | 22 步,五支都列 |
| 殘留檔 `packages/design-system/src/components/Button/.DS_Store`(R1) | 修前 --json 輸出被截斷(工具在管線上 process.exit 之前沒寫完,同時修掉) | 69 步,五支都列 |

第 2 節六段回放重跑後紅的那一步仍 6 / 6 列出,repository-hygiene 六段都列。同一輪也改:參數寫法封閉(`--base fa16224c` 空白分隔 → exit 2 報錯,修前默默改用分岔點到 HEAD 的範圍);只能在 CI 機器跑的行(sudo / apt-get / `$RUNNER_TEMP` / `${{ … }}` / `$GITHUB_*`)標「只在 CI」、不進本機指令清單。
