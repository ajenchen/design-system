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

datatable 那三個的閉包裡就寫著 fork/consumer/lock.json 與 managed-files 這兩個路徑;其餘撞的是上層資料夾字面,屬 BL-NEW-1 那一塊(閘的輸入寫成整個上層資料夾),不在本項。這是本機重算,未在 CI 實跑。
