<!-- Authority/status: governance/planning/registry.json -->
# 多包 / 多步工作流程 v17 的證據(2026-12-15)

> 用途:`packages/design-system/ds-canonical/rules/work-process.md` v17「合回點」—— 合併前那一輪從「exact head 要有一次全套綠」改成「exact head 依它相對 main 的全部改動選 job,選到的都要綠;CI 設定改了、分類不到、讀不出 → 全套」。只當出處,規則住 work-process.md。
> 證據類別:實測花費(GitHub CI run 讀回)+ 新判定在真實 run 上的回放 + 兩面測試。待辦:BL-NEW-4(協調者附加)。
> user 原話(2026-12-15,BL-NEW-6 source[1]):「然後167沒有要改任何畫面，除非bug，所以應該檢查非常快」。

## 1. 改前讀數

量法:GitHub jobs API(`actions/runs/<id>/jobs?filter=latest`),每個 job `completed_at − started_at` 相加 = 機器分鐘;牆鐘 = 最早 started_at 到最晚 completed_at。名字用 `scripts/lib/ci-full-suite.mjs` 的 `expectedCiJobNames` 展開、`skippableJobs` 對名(不靠名字樣式猜)。

| run | 那一輪 | job | 機器 | 牆鐘 |
|---|---|---|---|---|
| 49481062699(PR 全套) | 合併前全套 | 101 個(必過那一組 100 個) | 890 分 | 33.2 分 |
| 同上,可依改動略過的瀏覽器 job | 34 個可選上游展開 | 73 個 | 804 分 | — |
| 同上,其餘 | | 28 個 | 85 分 | — |
| 49488141664(PR 草稿依改動) | 對照 | 70 個(43 個跑、27 個略過) | 223 分 | 19.2 分 |

只改治理文件 / 待辦的一版,合併前那一輪原本照樣要跑那 73 個瀏覽器 job(機器 804 分);它們的輸入(產品原始碼、範例、token、瀏覽器閘、scripts/lib、CI 設定、鎖檔、Storybook 設定)一個字都沒動。

真實發版 PR 實測(規格核對必修 2,核對者的三組;`--scope --pre-merge --base=<main> --head=<那一版>`,同一支選法):

| 那一版(比較基準:main 375164f8,scratch 那一列例外) | 改到的檔 | 修前 | 修後(只升版號不算) | 修後還全套的原因 |
|---|---|---|---|---|
| 只升版號的 scratch commit 16de6968(lock、3 個 package.json、2 個外掛清單,6 個檔,相對 eeeaf8ff) | 6 個 | 全套(鎖檔 + 外掛清單分類不到) | 合併前,0 個瀏覽器 job、略過 34 個 | — |
| hotfix 166 合進 main 的 d944c7ad | 46 個 | 全套 | 全套(6 個只改版號的檔拿掉了) | 改了選 job 的程式本身(scripts/lib/ci-full-suite.mjs),本來就該全套 |
| run 49481062699 那一版(hotfix 166 PR head 510f3c09) | 44 個 | 全套 | 全套(6 個只改版號的檔拿掉了) | 產品範本快照重生:packages/design-system/product-template/ 下 13 個檔(blob + manifest)算產品建置輸入(§4 之後:合併前,要 10 個、略過 24 個) |

所以「只升版號」這一塊已經不擋;但每個真實發版 PR 還會重生產品範本快照(範本 package.json 的 exact 版號一變,快照的 blob 就變),在目前的分類下照樣全套。只拿掉那 13 個檔重算,run 49481062699 那一版是合併前、要 10 個瀏覽器 job、略過 24 個(全是本機重算,未在 CI 實跑)。快照算不算瀏覽器 job 的輸入要另外證明(M37),不在必修 2 的範圍;協調者把它升 ③ 在同一包做掉,證明與讀數見 §4。

只改版號的檔為什麼可以不算:版號同步(scripts/generators/sync-version-to-all-manifests.mjs)只寫各 package.json / 外掛清單的 version 與鎖檔 root、workspace 條目的 version;瀏覽器 job 沒有讀它們的地方 —— 建置把 version 寫進 build-info.json(scripts/gates/static/gen-build-info.mjs:46),但讀 build-info 的只取 commit / dirty / builtAt(scripts/lib/launch-browser.mjs:288、scripts/lib/browser-build-artifact.mjs:113),產品原始碼與 Storybook 設定不 import 任何 package.json。判法是結構化比(兩邊解析、拿掉那幾個 version 欄再逐字比),依賴條目(node_modules/…)任何欄位變、或解析失敗、或沒有舊版可比 → 照舊算改到。

## 2. 改後判定(選法只有一份:`scripts/gates/static/ci-steps-for-changes.mjs --scope --pre-merge`)

| 相對 main 改到的檔 | mode | 要跑的瀏覽器 job | 略過 |
|---|---|---|---|
| governance/backlog/items.json | pre-merge | 0 | 34 |
| governance/planning/registry.json | pre-merge | 0 | 34 |
| AGENTS.md | pre-merge | 0 | 34 |
| packages/design-system/ds-changes.json | pre-merge | 6 | 28 |
| scripts/tools/release-orchestrator.mjs | pre-merge | 7 | 27 |
| 一支 .tsx(button.tsx) | full | 34 | 0 |
| .github/workflows/ci.yml | full(CI 設定改了) | 34 | 0 |
| .github/workflows/verify-published-consumer.yml | full(CI 設定改了) | 34 | 0 |
| 分類不到的路徑 | full | 34 | 0 |

兩面測試:`scripts/tests/gates/static/test-ci-steps-for-changes.mjs`「合併前那一輪(premerge…)」與 `infra/governance/test/release-workflow.test.mjs`「BL-NEW-4 合併前那一輪…」——只改治理文件 → 不要求瀏覽器 job;改 .tsx → 要求;改 ci.yml → 全套;選法讀不出 → unreadable(release:auto 不放行);略過的 job 在比較基準 main 那一輪不是綠 → 紅;選法說要跑卻略過 → 紅;略過了卻出現必過名字的綠 → 紅(名字分流壞了)。

## 3. 品質不降的理由

- 略過的 job 必須在比較基準(merge-base 那個 main commit)那一輪 push CI 是 completed / success(`baseEvidenceVerdict`);讀不到、還在跑、不是綠 → 不算綠。等價證據要量,不是推定。
- 這件事量兩次,用同一支讀法(`scripts/lib/ci-full-suite.mjs` 的 readBaseCiEvidence + baseEvidenceVerdict):必過的「Full suite」那一個 CI job 自己用 workflow 的 GITHUB_TOKEN(actions: read)讀比較基準 main 那一輪(合併 commit 的 HEAD^1,ci-scope 輸出的 verified-base);release:auto 合併前再用自己重算的選法讀一次。本機以真 GitHub API 重放 CI 那一側:34 個鍵 / 73 個名字對 main d944c7ad 那一輪(run 49500806794)→ 綠;同一份輸入把一個名字改成不存在 → 紅(缺席);比較基準換成沒有 push 那一輪的 commit → 紅(讀不到)。main 那一輪還在跑時每 30 秒重讀,最多 20 分,到期仍在跑 → 紅。
- release:auto 判綠時用同一份選法對 exact head 相對 main 重算,不信那一輪自己報的略過清單(M37)。
- 合併後 main 那一輪(push 一律全套)照跑,發布後讀回;紅照現行 rerun / incident 規則。
- 草稿 PR 那一輪(比上次驗過的狀態選 job)不變;CI 設定改了 / 分類不到 / 選 job 的程式本身改了 → 全套不變。
- 發布後讀回 main 那一輪:被取消 / 逾時 = 沒有裁決(與發布前同一個分法),重讀、不開 incident;有一個 job 真的失敗 → 照 incident(`releaseMainCiRedVerdict`)。
- 殘留風險(規格核對 §2(a),這個做法自己接受的前提):選法對照表若漏列某個 job 讀的檔,那個 job 依改動略過,發布內容上就沒有人跑過它。改前是合併前全套先抓到;改後要到合併之後 main 那一輪(push 一律全套)才抓到,這時版號已經燒掉。擋它的是選法自己的規則(分類不到 / 選 job 的程式改了 / CI 設定改了 → 全套)與 main 那一輪的發布後讀回,不是合併前的全套。

## 4. 產品範本快照只重生時不算瀏覽器 job 的輸入(BL-NEW-3)

協調者依 user 2026-12-15「然後167沒有要改任何畫面，除非bug，所以應該檢查非常快」升 ③:每個真實發版 PR 都重生 `packages/design-system/product-template/`(範本 package.json 的 exact 版號一變,快照的 blob 與 manifest 就變),不做的話 §1 的「只升版號不算」對真實發版 PR 省不到。

### (1) 沒有瀏覽器 job 讀快照(M37:逐 job 看程式閉包,不靠路徑名推)

做法(本機一次性腳本,沒進 repo):34 個可略過的瀏覽器 job 鍵(73 個名字)逐一取它自己的步驟與 PREP 上游(`buildUpstreams`)的指令行,經 `scriptsOfCommand` → `importClosure` 展開成程式閉包,共 261 個檔;在這些檔裡找快照路徑字面(`packages/design-system/product-template`、`PRODUCT_TEMPLATE_PAYLOAD`、`product-template/manifest`、`product-template/blobs`)→ 0 個。再用選法自己的 `readsOfLine` + `footprintHit` 拿 manifest.json 與一個 blob 去撞每一行 → 6 個 job 撞到,全是寫成上層資料夾的字面,逐一看它實際讀什麼:

| job | 撞到的字面 | 實際讀的(檔:行) | 讀快照? |
|---|---|---|---|
| verify-browser-datatable / -pinned / -baseline | 參考版建置那一行 `(cd tmp/ref-src && npm run build:lib && … build-storybook)` 的 `packages/design-system` | lib 建置是入口式(packages/design-system/vite.config.ts lib.entry = src/index.ts + 元件 + token);Storybook 收 `packages/design-system/src/**` 與 `../apps/**` 的 stories(packages/storybook-config/addons-preset.ts sharedStoryGlobs、.storybook/main.ts:21),沒有 staticDirs;建置宣告的輸入 `BUILD_INPUTS` = packages/design-system/src、packages/storybook-config、.storybook、apps、src(scripts/lib/browser-build-artifact.mjs:49),上傳的 `ARTIFACT_TREES` = storybook-static、兩份 dist(同檔:46) | 否 |
| verify-browser-datatable / -pinned / -dpr2 | scripts/gates/browser/data-table-fast-scroll.mjs 的 `packages` | `runtimeSourceDiffers` 只算 `^(packages\|src)/.*\.(tsx?\|jsx?\|css)$`(:132),.blob / .json 不算 | 否 |
| verify-browser-control-groups | `npm run test:overlay-story-contract` 的 `packages` | scripts/gates/browser/overlay-story-contract-invariant.mjs 只走 packages/design-system/src 的 .ts / .tsx / .md(:79、:97)與 scripts 的 .mjs(:99) | 否 |
| verify-browser-range-latest | scripts/gates/static/ds-range-latest-root.mjs 的 `packages/design-system` | 讀 packages/design-system/package.json 的範圍(:238)、複製 packages/design-system/src 與 tsconfig(:249、:250) | 否 |

另在 packages/design-system/src、packages/storybook-config、apps、.storybook、packages/design-system/vite.config.ts 找 `product-template`:只有兩則提到範本 repo 名的註解(apps/template/tsconfig.json:6、packages/design-system/src/styles/base.css:3),沒有讀快照資料夾的。讀快照的只有產生器自己(governance build graph 的 product-template-payload 那一段,governance:check 每輪都驗)與 npm 套件(packages/design-system/package.json `files` 收 product-template,給 init 用)—— 都不是瀏覽器 job。

### (2) 判法:快照剛好等於產生器照這一版的來源重生的結果,才不算

`scripts/gates/static/ci-steps-for-changes.mjs` 的 `selectForGroups` 在選 job 前先拿掉兩種檔:只改版號同步欄位的(§1)與只重生的產品範本快照(`PRODUCT_TEMPLATE_SNAPSHOT`)。後者由 `snapshotRegeneratedInWorktree` 判,判法不另寫:跑同一支產生器 `scripts/generators/build-product-template-payload.mjs --check`(重新產生到暫存資料夾,`payloadDrift` 逐項比 manifest 位元組、每一列的內容雜湊與權限、每個 blob 的內容雜湊、多出與缺少的檔),exit 0 而且印出「一致」那一行才算。量的是工作樹:CI 是 PR 的 merge commit;本機 `--head` 時工作樹要等於那一版,否則不算。手改快照任何一個檔、產生器跑不起來、沒有「一致」那一行、工作樹不是那一版 → 照舊算產品建置輸入(全套),理由印在報告「產品範本快照照算改到:…」。快照的來源(apps/template、scripts、template/ds-product-template、DS package.json 的版號)本身的改動照樣在改動清單裡,依各自的規則選。一輪只量一次;本機量一次 --check 0.90 秒(負載 4.7)。ci-scope 那個 job 已經 `npm run setup:dependencies` 與完整 fetch,產生器跑得起來。

### (3) 兩面驗

- 單元(`scripts/tests/gates/static/test-ci-steps-for-changes.mjs`):只重生 → 合併前、0 個瀏覽器 job、略過理由「只重生了產品範本快照(2 個檔),不算任何 job 的輸入」、只量一次;有漂移 → 全套 34 個;沒量(預設)→ 全套;快照只重生但同一版改了 .tsx → 全套;量法本身:exit 0 且有「一致」→ 算,漂移 → 不算,exit 0 卻沒有那一行 → 不算,工作樹不是 --head → 不算,沙箱的憑證雜訊不進理由。
- 端到端(`--scope --ci`,本機 scratch clone 造 merge commit,比較基準 = 本包 6e623e90;先在它上面同步版號,含範本 package.json):
  - 照產生器重生快照(manifest 1 個、blob 刪 2 個、加 2 個,共 5 個檔)→ 合併前,跑 2 / 略過 32;那 2 個(verify-browser-overlay、verify-browser-interaction)是因為 template/ds-product-template/package.json 撞到字面 `template`,不是快照。
  - 同一版再手改一個 blob(多寫一個位元組)→ 全套 34 / 0,理由「產品範本快照照算改到:產生器 --check 沒說一致(exit 1):… 不同:blobs/2acd039e….blob 內容與檔名雜湊不符」。

### (4) 用 510f3c09 重算(run 49481062699 那一版,相對 main 375164f8)

本機重算,快照在 510f3c09 的簽出上跑它自己的產生器 --check(一致:346 檔 / 243 blob,0.1.0-beta.166):44 個檔,6 個只改版號、13 個只重生快照 → 合併前,要 10 個瀏覽器 job、略過 24 個。照 run 49481062699 各 job 的實際時間:要跑的 10 個鍵 = 21 個 job、215 機器分;略過的 24 個鍵 = 52 個 job、589 機器分(瀏覽器 job 全部 804 分)。還選到的 10 個都是那一版真的改到的來源(不是快照)撞到閘寫的路徑字面:

- 8 個因 packages/ 下真的改到的檔(例 packages/design-system/ds-canonical/fork/consumer/lock.json 與 managed-files,fork 消費端鎖檔每版重生)與 scripts/ 下的修正(例 scripts/lib/registry-install-runner.mjs,hotfix 166 本身):verify-browser-datatable、-pinned、-baseline(字面就是 fork/consumer/lock.json 與 managed-files)、control-groups、-dpr2(`packages`、`scripts`)、range-latest(`packages/design-system`、`scripts`)、field-dialog-steps(`packages/design-system/ds-canonical`、`scripts`)、layout(`packages/design-system/ds-canonical`);
- 2 個因 template/ds-product-template/** 撞到 `template`:verify-browser-overlay、verify-browser-interaction。

datatable 那三個的閉包裡就寫著 fork/consumer/lock.json 與 managed-files 這兩個路徑;其餘撞的是上層資料夾字面,屬 BL-NEW-1 那一塊(閘的輸入寫成整個上層資料夾),不在本項。這是本機重算,未在 CI 實跑。BL-NEW-1 做完之後的重算見 §5(4)。

## 5. 閘的輸入縮到它真的讀的(BL-NEW-1;核對者 N1)

協調者把草稿 BL-NEW-1 排進 167,依據 user 2026-12-15 原話:「除了「表格與元件功能、沒接 GitHub 的使用端相關」之外的項目，我覺得可以收在167就收，因為這些項目也都不變畫面且這整個過程會經過我睡覺的時間，所以你不如就做好做滿」。核對者 N1 加兩個檔:真實版號同步還會改 packages/governance/canonical/provider-lifecycle.json(追加帳本)與 template/ds-product-template/package.json(exact 依賴),兩者撞到上層資料夾字面,真實發版 PR 仍選到 7–10 個瀏覽器 job。目標:只改治理文件 → 0 個瀏覽器 job;510f3c09 重算 → 只剩真的讀到改動來源的 job。

### (1) 改前讀數(本包 71c3f8b9 的選法,單一檔當改動)

| 改到的檔 | 瀏覽器 job | 撞到的字面(檔:行) |
|---|---|---|
| ds-canonical 任一文件(例 rules/work-process.md、references/ssot-index.md、fork/consumer/lock.json) | 8 | DataTable 三個:參考建置那一行收進候選的 gen-llms-txt.mjs:33 `packages/design-system`;datatable / -pinned / -dpr2:data-table-fast-scroll.mjs:116 的 `packages`(註解);control-groups:overlay-story-contract-invariant.mjs:190 `packages/`;range-latest:ds-range-latest-root.mjs:246 `packages/design-system`;field-dialog-steps、layout:token-creation-invariant.mjs:164 `packages/design-system/ds-canonical`(經 token-twin-invariant / 密度子樹對照 import 整支閘) |
| packages/design-system/ds-changes.json | 6 | 同上去掉 field-dialog-steps、layout |
| packages/governance/canonical/provider-lifecycle.json(N1) | 5 | DataTable 三個:參考建置裝依賴那一行(`--root=tmp/ref-src`)的程式閉包 infra/governance/lib/harness-registry.mjs:543 `packages/governance`;datatable / -pinned / -dpr2、control-groups:`packages` |
| template/ds-product-template/package.json(N1) | 2 | overlay:form-gap-token-invariant.mjs:50 `template`;interaction:agent-panel-reopen-state.mjs:133 `createElement('template')` |

### (2) 逐一縮;每支先證明它不讀被排除的路徑

| # | 哪一支 | 證據(它實際讀什麼) | 怎麼縮 | 行為 |
|---|---|---|---|---|
| A | DataTable 三個 job 參考建置那一行 `(cd tmp/ref-src && npm run build:lib && … npm run build-storybook)` | tmp/ref-src 是 `git worktree add tmp/ref-src "$REF_SHA"` 簽出的 main;`cd` 之後 npm 讀那棵樹的 package.json、跑那棵樹的建置腳本。選法的逐指令判讀(lineFacts)本來就寫「cd 到 repo 外之後讀的是另一棵樹,不算候選的檔」,但 readsOfLine 另外併了不懂 cd 的舊量法(scriptsOfCommand),把候選的 gen-ds-story-manifest / gen-llms-txt / gen-build-info 收回來 | readsOfLine 不從舊量法收回 cd 出去之後跑的別名 / 腳本(lineFacts 記在 awayAliases / awayScripts);同一行在 repo 裡也跑同名的照收。lineFacts 的 cd 範圍改成到右括號 / 右大括號為止(修前 cd 一出去就算到行尾,`(cd x && …) && npm run y` 的 y 會被當成別棵樹的,這次拿它去掉舊量法的展開,範圍必須準),`cd "$GITHUB_WORKSPACE"` 回到 repo、`cd -` 回上一個位置 | 選法 |
| B | DataTable 三個 job 參考建置裝依賴那一行 `node "$GITHUB_WORKSPACE/scripts/gates/static/setup-authority-governance.mjs" --dependencies-only --root=tmp/ref-src …`(候選改了 lock 才走) | fs 追蹤(把 node:fs 的讀檔類函式包起來,記下候選 repo 底下被讀的路徑,實際呼叫 runAuthorityDependencySetup({ root: 參考樹 })):模組載入讀 9 個程式檔;呼叫時只讀 DEPENDENCY_PROGRAM_PATHS 那 5 個程式檔(setup-authority-governance.mjs:37–43);harness-registry 只在 runAuthorityAllHarnessStep 動態 import(:159),`--dependencies-only` 走不到,模組載入也沒載它。安裝輸入(package.json、package-lock.json、.npmrc)讀 --root 那棵樹。追蹤停在下載 npm(沙箱連不到 registry.npmjs.org);之後只在 --root 那棵樹跑 npm,afterStage 再比參考樹的工作樹指紋與 programRoot 的那 5 個程式檔(:205–208) | 只收逐字這個形狀的那一行(FOREIGN_TREE_PROGRAM):程式閉包照算,閉包寫的路徑字面 / 樣式不算。別支程式的 --root(例 ds-source-harness 仍讀候選的建置與夾具)照一般規則 | 選法 |
| C | scripts/gates/browser/data-table-fast-scroll.mjs:113–118 | 那兩個字面在 runtimeSourceDiffers 的說明註解裡;程式只讀 `git diff --name-only` 的檔名,用 `/^(packages\|src)\/.*\.(tsx?\|jsx?\|css)$/` 篩(:132) | 註解裡的資料夾名不加引號 | 不變(只改註解) |
| D | scripts/gates/browser/overlay-story-contract-invariant.mjs:190 | readSources 收的 .ts / .tsx 只來自 walk(packages/design-system/src)(:97);scripts 那一趟只收 .mjs(:99) | 篩法從 `packages/` 寫成它真正的範圍 `packages/design-system/src/` | 不變(等價) |
| E | scripts/gates/static/ds-range-latest-root.mjs:246 | 那是在輸出樹(--out)建資料夾,不是讀 repo;讀的是 packages/design-system/package.json(:238)、src 與 tsconfig.json(:249–250) | 輸出樹直接建到 src 那一層;cpSync 複製進既有資料夾與先建上一層結果相同(本機實測兩種寫法得到同一棵樹) | 不變 |
| F | scripts/gates/static/token-creation-invariant.mjs:164(C11 掃整個 ds-canonical) | 瀏覽器那兩支只 import DS_ROOT、REGISTRY_PATH、lookup(token-twin-invariant.mjs:44、test-density-subtree-token-parity.mjs:39);閘本體沒有模組層讀檔(主程式在 isDirectRun 之後) | 三個常數與查法搬到 scripts/lib/token-registry-lookup.mjs(純常數 + 純函式),閘本體照舊 re-export;兩支瀏覽器腳本改從那裡 import | 不變(同一份程式換住處) |
| G | scripts/gates/browser/form-gap-token-invariant.mjs:50 | walk 只收 .tsx(跳過 node_modules / dist / 點開頭的資料夾) | 四個根寫成 glob(`…/**/*.tsx`),根 = glob 在 `/**` 之前那一段 | 不變(同一組根) |
| H | scripts/gates/browser/agent-panel-reopen-state.mjs:133 | `document.createElement('template')` 是頁面裡的 HTML 標籤名 | 選法收字面前先拿掉 createElement 的參數(TAG_NAME_ARG) | 選法 |

### (3) 兩面驗

- 單元(`scripts/tests/gates/static/test-ci-steps-for-changes.mjs`):「BL-NEW-1:只改 ds-canonical 文件 / 變更帳本 / provider-lifecycle 帳本 / 範本 package.json → 瀏覽器 job 一個都不選」7 個檔各 0;對照組逐一指名該選的 job —— scripts/lib/token-registry-lookup.mjs → field-dialog-steps、layout;範本裡的 .tsx → 只選 verify-browser-overlay;scripts/tools/release-orchestrator.mjs → control-groups、field-dialog-steps、range-latest;data-table-fast-scroll.mjs 與 --root 那一行的程式閉包(harness-registry.mjs)→ DataTable 三個。「另一棵樹(BL-NEW-1)」:舊量法自己照舊展開(證明拿掉的是合併、不是展開壞了);參考建置那一行 0 檔 0 字面;repo 裡跑同一個別名照收;同一行在 repo 裡也跑同名照收;`--root` 那一行對 provider-lifecycle.json、fork 鎖檔、範本鎖檔不命中,同一支程式不帶 --root 照命中;真 ci.yml 逐字是這個形狀的行 = 3(形狀改了就紅);agent-panel-reopen-state.mjs 原文仍有 createElement('template')、footprint 沒有 template、同檔真的路徑照收。lineFacts 那格加子殼層 / 函式本體 / cd 回來的三種。
- ci.yml 每一行的判讀(800 行)改前改後逐行比:對不出(unknown)一行都沒變;檔與別名只有參考建置那 3 行變(收回的 3 支建置腳本拿掉);路徑字面變少的是上表那幾支所在的行;token-creation-invariant 與 gen-figma-make-artifacts 的閉包多 1 個檔(新的 lib)。
- 全掃(本機一次性腳本,沒進 repo):`git ls-files` 列出 ds-canonical、governance、packages/governance/canonical、template(.tsx 以外)、docs、.claude / .agents / .codex、generated 與所有 .md,共 2459 個檔,每個檔單獨當改動跑 selectJobs,改前(71c3f8b9)與改後各一次:依改動選到至少一個瀏覽器 job 的檔從 1600 個降到 218 個;分類不到(全套)的 11 個兩邊相同(10 個是清單本身把非 ASCII 檔名寫成跳脫字串、不是真路徑,1 個是 .changeset/README.md,見 (5))。下表不含這 11 個。

  | 範圍 | 檔數 | 改前:選到瀏覽器 job 的檔 / 涉及的 job | 改後 | 改後還選到的是誰、為什麼 |
  |---|---|---|---|---|
  | packages/design-system/ds-canonical | 1000 | 1000 / 11 | 86 / 3 | product-story-film 技能 81 個 → verify-browser-film(那個 job 用 bash 跑這個技能底下的腳本,整個技能資料夾算它的範圍);focus-canonical.md → verify-browser-focus-inputs(focus-indicator-invariants.mjs:9 註明它守的 SSOT 就是這份);技能引擎的 styles.css 各份 → verify-browser-overlay-rows(test:global-body-font 掃每一個追蹤中的 *.css) |
  | packages/design-system/ds-changes.json | 1 | 1 / 6 | 0 / 0 | — |
  | packages/governance/canonical | 20 | 20 / 7 | 1 / 2 | providers.json → range-latest、field-dialog-steps,見 (5) |
  | template(.tsx 以外) | 277 | 277 / 6 | 3 / 1 | 三份 *.css → overlay-rows(同上,掃每一個 *.css) |
  | .claude / .agents / .codex | 836 | 152 / 4 | 2 / 1 | 兩份技能引擎 styles.css → overlay-rows |
  | generated | 4 | 4 / 3 | 0 / 0 | — |
  | governance | 164 | 2 / 2 | 2 / 2 | 兩支閘的檔頭寫明出處的那兩份(tree-view-keyboard-route-invariant.mjs:15 的決定來源、visual-audit.mjs:1030 的近親說明) |
  | docs | 2 | 2 / 32 | 2 / 32 | 見 (5) |
  | 其餘 .md | 145 | 142 / 34 | 122 / 34 | 112 份是 packages/design-system/src 底下的 .md(規格與說明)(產品建置輸入,不在本項);packages/design-system/tools、packages/storybook-config 的 README(同屬產品建置輸入);CONTRIBUTING.md、scripts 底下的 .md 見 (5) |

### (4) 用 510f3c09 重算(run 49481062699 那一版,相對 main 375164f8)

同 §4(4) 的做法(快照在 510f3c09 的簽出上跑它自己的產生器 --check):44 個檔,6 個只改版號、13 個只重生快照 → 合併前,要 3 個、略過 31 個。照 run 49481062699 各 job 的實際時間:要跑的 3 個鍵 = 5 個 job、52 機器分;略過的 31 個鍵 = 68 個 job、752 機器分(瀏覽器 job 全部 804 分)。BL-NEW-1 之前是要 10 個、略過 24 個(589 機器分)。

還選到的 3 個都是真的逐支讀 scripts 底下程式內容的閘,撞到它們的是那一版真的改到的 scripts/lib/registry-install-runner.mjs、registry-install-verification.mjs 與其測試(hotfix 166 本身):

| job | 讀什麼(檔:行) |
|---|---|
| verify-browser-control-groups(23.4 分) | overlay-story-contract-invariant.mjs:99 讀 scripts 底下每一支 .mjs,S3 找閘夾具裡的 `<DialogContent autoHeight>`(:289) |
| verify-browser-range-latest(12.1 分) | ds-range-latest-root.mjs 的 --run 先跑 laneClassificationProblems(:219),讀每一支 .mjs 找誰 import ds-source-harness(:104–107);lane 裡的閘依檔名找路徑再 spawn(:295),寫成整個 scripts 是對 spawn 出去那幾支閉包的保守收法 |
| verify-browser-field-dialog-steps(16.7 分) | test-open-story.mjs:1067 讀 scripts 底下每一支非測試 .mjs,找呼叫 prepareVisualBaselineFile 的程式 |

這是本機重算,未在 CI 實跑。

其中 field-dialog-steps 是多選:test-open-story.mjs:1067 讀的是「本分類管的腳本」清單(scripts 第一層 + 分類樹,不含 scripts/lib;scripts/lib/script-placement.mjs 的 managedScriptPathsOnDisk)裡檔名不是 test- 開頭的 .mjs,510f3c09 改的兩支 lib 不在清單裡、那支測試被檔名排掉;選到它的是 script-placement.mjs 整支寫的 scripts 字面(閉包以檔為單位)。range-latest 讀到的是那支測試(在 scripts/tests 底下,lane 歸類讀每一支本分類管的 .mjs)。

### (5) 量了、判不做的

- 上面那 3 支是「讀程式內容的靜態檢查」住在瀏覽器 job 裡:改任何 scripts/*.mjs 都會選到這 3 個 job(5 個 job、52 機器分)。搬到靜態 job 是改 CI 的 job 結構,不在 BL-NEW-1 的規格(閘的輸入寫得過寬),也沒有讀不到的風險;記一項新待辦(草稿 BL-NEW-5),價值閘 recordOnly。range-latest 的 lane 歸類另在 verify-static 的 `ds-range-latest-root.mjs --check` 跑一次(ci.yml:892),--run 裡那一次是同一份判定的重複;但 --run 依檔名找 lane 閘路徑(:295)仍要讀 scripts 的清單,只拿掉歸類那一次選法照樣選到它,省不到,不做。
- 全掃剩下的(同一項 BL-NEW-5 記下,頻率 = 2026-09-01 起 99 個 commit 裡改到它的個數,都落在同時改了來源的發版 / 批次 commit):
  - docs/ 兩份說明 → 32 個瀏覽器 job(4 / 99)。字面是 Storybook 的 `'docs'`(index 條目的 type、view mode、資料標籤),在瀏覽器閘閉包裡約 15 處,其中一處在 scripts/lib/launch-browser.mjs:1460(幾乎每支瀏覽器閘都 import 它)。要縮得逐處宣告或加一條 Storybook 專用的判讀;改 launch-browser.mjs 本身會讓那一版的本機收據與 CI 把每支瀏覽器閘重跑一次。不做。
  - CONTRIBUTING.md → verify-browser-a11y(21.9 分;5 / 99):scripts/lib/provider-lifecycle.mjs:16 拿檔名判 provider 不得宣告的產品文件,不讀檔;那支 lib 在 setup:dependencies 的準備閉包裡,改它每個瀏覽器 job 都會重選一次。不做。
  - packages/governance/canonical/providers.json → range-latest、field-dialog-steps(28.8 分;5 / 99):script-placement.mjs:51 的常數給放置判定用,那兩支只用 managedScriptPathsOnDisk / scriptPathsByName;可比照 token-registry-lookup 拆出只列清單的 lib,但 510f3c09 那種改動照樣選到它們(見 (4)),不做。scripts 底下的 .md(角色來源、夾具、.gate-bundles 的 README)→ 同三個 job,原因同 (4)。
  - .changeset/README.md、.changeset/config.json → 分類不到、全套(3 / 99):沒有任何 job 的程式寫到它,是「分類不到一律全套」的 fail closed;要不全套得先證明沒有 job 讀它、再加分類,不在本項。

## 6. 合併前全套只有一個定義(全盤稽核 167 P7 / C3)

### (1) 改什麼

- 稽核發現(協調者全盤稽核 2026-12-15):「合併前全套」三處各寫一份 —— work-process.md「合回點」把判法寫成一句長句、release:auto 的停點註解與訊息各自改寫一次、BL-340 要設成必過的檢查名另在 ciaccel 草稿提。誰先改,另外兩處的說明就變錯。
- 唯一定義 = `scripts/lib/ci-full-suite.mjs`:檔頭定義「全套」;略過的 job 的等價證據只由 `baseEvidenceVerdict` 判,必過的 Full suite(ci-steps-for-changes `fullSuiteVerdict`)與 release:auto(`classifyFullSuite`)兩層都呼叫它;必過檢查名 = `FULL_SUITE_CHECK_NAME`(infra/governance/desired/github.json 的 context 由 ci-workflow-scope 測試斷言逐字相同)。檔頭加一句「怎樣算過只住本檔」,並以 `@implements …work-process.md#合回點` 綁住規則句(規則句一改,它跟著紅)。
- 規則句改成只引它、不重述判法;release:auto 的停點(pr-checks 完成條件的訊息、fullSuiteStepStatus 說明、合併前停下的兩則訊息)與 ci-steps-for-changes 的兩則 CI 提示改成引它。判定、名字、停點行為都沒變。
- 出貨面(全盤稽核共同規則 §3):work-process.md 隨 ds-canonical 出貨,合回點那段只在 DS repo 成立 → 同一行標「本段 DS repo 專用」,使用端替代做法 = 範本 `.github/workflows/audit.yml` 那五項(governance:check、typecheck、lint:imports、build、audit:a11y;沒接 GitHub 就本機跑)。
- 「依據」段 v17 那一行刪掉:v5–v15 都沒有依據行,量測數字只住本檔(版本紀錄那一列已指向本檔);work-process.md 每個 session 開場都載入,數字寫兩處既重複、又讓每個 session 多讀。

### (2) 開場固定載入

改前實量 81458 bytes(上限 81467):AGENTS.md 22637、CLAUDE.md 3191、meta-patterns.md 46065、work-process.md 9565。本包改後 work-process.md 9949(+384:合回點標 DS repo 專用與使用端替代做法、版本紀錄一列;依據行刪掉抵掉其餘)。

**開場固定載入上限 = 81842 bytes**:照 A6 慣例釘回實量、不留空位。placement、govdocs 也改了上限,合回點重量一次。

**合回點(0.1.0-beta.167 pkg/b166,relflow 合進已含 tokens、govdocs 的整合分支後)開場固定載入上限 = 79803 bytes**:本包 v17 的增量疊在 79,419(tokens BL-496 搬段 + govdocs v16)之上後 A6 實量;照 A6 慣例釘回實量、不留空位。之後再合進改到開場檔的包(placement、quotes)要再量。

### (3) 一手來源(兩個原本只有 AI 推導的決定)

「合併後 main 的 tree = PR head 的 tree 就不等 main CI 再發布」與「依改動略過的 job 拿比較基準 main 那一輪的結果當證據」,同一個前提:輸入沒變、上次是綠的結果可以沿用。讀過的一手來源:

- Bazel user manual `--cache_test_results`(https://bazel.build/docs/user-manual):預設 auto 只在測試或它的依賴改了、測試標 external、要求 `--runs_per_test`、上次失敗這四種情況重跑 —— 輸入沒變而且上次通過就沿用。
- LUCI lucicfg `luci.cq_tryjob_verifier`(https://chromium.googlesource.com/infra/luci/luci-go/+/HEAD/lucicfg/doc/README.md):`disable_reuse` 預設關,CQ 可以沿用這次嘗試開始之前就已成功的 build;`location_filters` 讓 CQ 看 CL 改到的檔決定略過某個 verifier。
- GitHub merge queue(https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue):必過檢查跑在「最新的目標分支 + PR」的暫存分支上,過了就是那一個暫存分支併進目標分支,用來保證目標分支不被不相容的改動弄壞。
- Turborepo caching(https://turborepo.dev/docs/crafting-your-repository/caching):輸入指紋已在快取就沿用結果與日誌;前提是任務是決定性的(同樣輸入同樣輸出)。

依來源核對的兩個前提:(a) Bazel 的 external 測試一律重跑、Turborepo 假設任務是決定性的 —— 可略過的 34 個鍵全是 Storybook 瀏覽器閘(ci.yml 帶 ci-scope 條件的 job 逐一列過),不連 registry / GitHub,連網的安裝驗證類 job 不在可略過那一組;有沒有隨日期變的瀏覽器閘沒逐支證明,由合併後 main 那一輪(push 一律全套)照跑與發布後讀回承接。(b) Bazel 只沿用通過的結果 —— baseEvidenceVerdict 要每個略過的 job 在比較基準那一輪 completed / success,不是就紅。兩條都與來源一致,做法不用改。
