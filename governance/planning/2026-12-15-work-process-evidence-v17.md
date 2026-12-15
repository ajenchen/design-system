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
| run 49481062699 那一版(hotfix 166 PR head 510f3c09) | 44 個 | 全套 | 全套(6 個只改版號的檔拿掉了) | 產品範本快照重生:packages/design-system/product-template/ 下 13 個檔(blob + manifest)算產品建置輸入 |

所以「只升版號」這一塊已經不擋;但每個真實發版 PR 還會重生產品範本快照(範本 package.json 的 exact 版號一變,快照的 blob 就變),在目前的分類下照樣全套。只拿掉那 13 個檔重算,run 49481062699 那一版是合併前、要 10 個瀏覽器 job、略過 24 個(全是本機重算,未在 CI 實跑)。快照算不算瀏覽器 job 的輸入要另外證明(M37),不在必修 2 的範圍,記在交件報告給協調者判。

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
