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
- release:auto 判綠時用同一份選法對 exact head 相對 main 重算,不信那一輪自己報的略過清單(M37)。
- 合併後 main 那一輪(push 一律全套)照跑,發布後讀回;紅照現行 rerun / incident 規則。
- 草稿 PR 那一輪(比上次驗過的狀態選 job)不變;CI 設定改了 / 分類不到 / 選 job 的程式本身改了 → 全套不變。
