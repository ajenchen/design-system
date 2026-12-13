<!-- Authority/status: governance/planning/registry.json -->
# DS 鎖檔維護證據(2026-12-06,0.1.0-beta.161,BL-233)

本檔是 `scripts/gates/static/check-lockfile-lag.mjs` 檔頭「落後時的鎖檔維護」第一次照做的證據,也是那四步為什麼這樣寫的出處。

## 為什麼要定期維護、為什麼是唯讀排程
DS 的瀏覽器閘照鎖檔裝依賴,消費端照 `packages/design-system/package.json` 的 `^` 範圍裝到更新版(BL-214 錨例:@radix-ui/react-popover 鎖 1.1.15、workspace 拿到 1.3.1)。範圍內最新 lane(`scripts/gates/static/ds-range-latest-root.mjs`)只涵蓋不用 storybook 的閘。MUI 每月跑一次 renovate lockFileMaintenance(BL-233 evidence 的一手引文)。本 repo 不得有會開 PR / 推分支的排程(AGENTS.md「# Git / release canonical」:1 chat = 1 branch + 1 PR、禁 direct push main),所以機制是唯讀紅燈:`packaging-canary.yml` 的 `lockfile-lag` job 每週一查,DS dependencies 有範圍內較新版、且比鎖檔新的最早一版已發布超過 30 天就紅(每月一次的節奏;剛發布的新版不催);紅了由下一個發版 PR 做維護。紅燈的觀眾是既有的 `release:status` / `release:auto` 排程監看(`scripts/tools/release-orchestrator.mjs` `listScheduledWorkflows` 從 workflow 檔機械列出每一支排程、`scheduledMonitorsForReport` 印最新結論並列出沒綠的 job),每次發版都會印,不靠人記得去看。不採「發版前硬擋」:排程監看依 canonical 一律只講不擋,鎖檔落後不是 release blocker。PR 的 CI 只跑配對 meta-test(不連網)。

## 這次做了什麼(治理版 npm 11.19.0,本機)
1. `npm update --package-lock-only` 先試:鎖檔裡 npm 內建子套件 143 筆整批消失(只改鎖檔時 npm 不開 npm 自己的封存),弱點稽核的形狀會跟著變 → 不用。改跑不加 `--package-lock-only` 的 `npm update --ignore-scripts`:143 筆留著(npm 內建 tar 仍記 7.5.19)。
2. 量具與渲染器維持原版本:playwright / playwright-core 1.59.1(`ci.yml` 與 `visual-regression.yml` 的容器映像是 `playwright:v1.59.1-noble`,tag 必須等於鎖檔版本)、@axe-core/playwright 4.11.2 + axe-core 4.11.3(a11y 閘的規則集;storybook addon-a11y 的 `^4.2.0` 由同一份滿足)、pixelmatch 7.1.0(像素比對器)。`package.json` 一個字都沒改。
3. 供應鏈閘:`npm audit signatures` 第一次跑擋在 esbuild 0.28.2 —— `https://registry.npmjs.org/-/npm/v1/attestations/esbuild@0.28.2` 回 200、`text/plain`、4 位元組「OK」,不是 attestation bundle(同一條路對 esbuild 0.28.1 回 14,325 位元組 JSON、對 tar 7.5.24 回 14,645 位元組,所以不是代理);packument 對 0.28.2 宣告了 attestation 與兩個簽章。esbuild 整族維持原結構(根目錄 0.25.12、@size-limit/esbuild 底下 0.28.1)後:620 個套件簽章驗過、306 個 attestation 驗過,exit 0。全新快取 `npm audit --json --package-lock-only`:24 筆(全是 npm 內建,與維護前同一組名字),正式 evaluator 以修補層 7.5.24 receipt 判 24 筆全放行。
4. 鎖檔 idempotent(再跑一次 `npm install --package-lock-only` 位元組不變)、`npm ls --all` exit 0。

結果:鎖檔 782 → 771 筆;版本變動 229、新增 11、移除 22。DS dependencies 變動 27 個,例:Radix popover 1.1.15 → 1.3.2、popper(遞移)1.2.8 → 1.4.1、dismissable-layer 1.1.11 → 1.2.2、@floating-ui/dom 1.7.6 → 1.8.0、date-fns 4.1.0 → 4.4.0、recharts 3.8.1 → 3.11.3、tailwind-merge 3.5.0 → 3.7.3;tailwindcss(peer,根目錄開發用)4.2.2 → 4.3.5;apps/template 的 react 19.2.6 → 19.3.1。

## 檢查本身的兩面對照(真 registry,2026-12-06)
| 鎖檔 | `check-lockfile-lag.mjs` |
|---|---|
| 維護前(6fa5c6ff) | exit 1,27 個 lock-lag(Radix 19 個落後 183 天、@tanstack/react-virtual 233 天、tailwind-merge 210 天…) |
| 維護後 | exit 0(42 個依賴,查 registry 38 個;4 個精確釘版不查) |

meta-test 對照:把判定改成永遠不報 lock-lag → selftest 與「超過寬限」那格都紅;還原 → 綠。

## 留給 CI 與合回點
storybook 型瀏覽器閘與視覺回歸只在 CI 跑(`rules/work-process.md`「本機檢查」);新 Radix / tailwindcss 若讓閘紅,那正是消費端看得到的版本(BL-214 的病);視覺基準若因此變動,照 AGENTS.md「Visual baseline」由 user 拍板。量具三項(playwright、axe、pixelmatch)與 esbuild 0.28.2 另記待辦,各自帶對照組升。
