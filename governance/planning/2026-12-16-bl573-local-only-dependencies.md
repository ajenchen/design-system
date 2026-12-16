# BL-573 盤點:改到雲端做之前,只在本機的依賴與替代做法(2026-12-16,0.1.0-beta.168 eng 包)

> 狀態:reference。只做 BL-573 suggestion 的「逐項盤點只在本機的依賴 + 刪除清單草案」;「雲端跑一包、跟本機比牆鐘時間」要開雲端 session,由協調者處理,本檔不含速度數字。
> 規格出處:`governance/backlog/items.json` BL-573(`node scripts/generators/backlog.mjs --brief BL-573`)。
> user 原話(逐字):「如果雲端跟本機差不多快，我這版發佈之後，下一版就移去雲端做同時關閉本機並刪除本機檔案」「此外，如果我會一直換帳號開session適合雲端還是本機？」

## 一、suggestion 列的五項(檔:行為 0.1.0-beta.168 eng 包分支、合進整合分支 cc2a6314b 之後的行號)

| # | 依賴 | 現在在哪裡 | 雲端的替代做法 | 已不需要改程式? | 還沒量到 |
|---|---|---|---|---|---|
| 1 | 發版工具讀 GitHub 權杖 | `scripts/tools/release-orchestrator.mjs:1287` 讀 `~/.config/qijenchen-governance/github-token`;同檔 `:1289` 環境裡已有 `GH_TOKEN` / `GITHUB_TOKEN` 就先用環境的 | 雲端環境設 `GH_TOKEN`(權限與本機那份相同:這個 repo 的 contents / pull requests 讀寫) | 是 —— 讀環境變數那條路已經在 | 雲端用 `GH_TOKEN` 實際合併一次 PR(要雲端 session,協調者做) |
| 2 | 花費帳本與原話核對讀逐字稿 | `scripts/tools/agent-token-readback.mjs:17`、`:54`(`--session=<主 session .jsonl>`,讀本機 `~/.claude/projects/<project>/` 底下的逐字稿與 `subagents/`) | 雲端 session 自己的逐字稿在雲端機器上,同一支工具照樣讀得到「這一個 session」;讀不到的是以前在本機的 session | 是(工具吃路徑參數,不寫死本機) | 雲端逐字稿的存放路徑與格式是否相同(要雲端 session 讀一次) |
| 3 | 交接筆記 | `my-project/tmp/`(`.gitignore:54` 的 `tmp/`,不進 repo) | 要留的先搬進 `governance/planning/`(登記 `governance/planning/registry.json`);雲端每次從 repo 開,只拿得到 repo 裡的 | 是(搬檔,不改程式) | 哪些筆記要留:由協調者逐份判(本包沒有讀主資料夾 tmp/ 的授權範圍) |
| 4 | 發版同意收據 | `infra/governance/release-workflow.json:195`「receiptDir」= 各自 clone 的 `.git/governance-runtime/release-consent`(不進 repo,換一份 clone 就沒有) | 雲端由 hook 在 user 說「發版」時重新記一次(收據綁的是 user 看過的預覽內容,不綁 clone) | 是(機制本來就逐 clone 記) | 雲端 hook 是否照常觸發:歷史實證見 `governance/memory/reference_cloud_governance_loading.md`,本版沒重測 |
| 5 | 瀏覽器預覽檢查(Chrome 外掛、桌面版內建瀏覽器) | 本機桌面 app 的工具;用法與陷阱 `governance/memory/reference_auto_mode_sandbox_boundaries.md:77-90` | 雲端沒有這兩種瀏覽器:畫面讀回改由 CI 的瀏覽器閘與 Netlify 預覽(user 自己開)承擔 | 否 —— 「改畫面加預覽讀回」(AGENTS.md「分診與預算」)在雲端只剩 CI 這一條 | CI 的瀏覽器閘能否涵蓋本機預覽讀回抓到的那幾類(要比對近幾版本機讀回抓到的問題) |

## 二、盤點時多找到的(suggestion 沒列)

| # | 依賴 | 在哪裡 | 雲端怎麼辦 |
|---|---|---|---|
| 6 | CI 重跑憑證 | `scripts/tools/release-orchestrator.mjs:2106` `ACTIONS_RERUN_TOKEN_PATH` = `~/.config/qijenchen-governance/github-actions-rerun-token.txt`;只認這個檔,沒有環境變數那條路(BL-585 也讀它) | 雲端沒有這個檔 → 沒有裁決的 CI 紅不會自動重跑,停下回報(fail-closed,不會出錯但會多等)。要雲端也能重跑,得加一條讀環境變數的路 = 新增讀憑證的程式,屬 work-process「適用」那一問要先講清楚、由 user 授權的範圍 |
| 7 | 產品候選收據 | `infra/governance/release-workflow.json:334`「receiptDir」= `.git/governance-runtime/product-candidate` | 同第 4 項:逐 clone 記,雲端重記 |
| 8 | Claude 的記憶快取 | `~/.claude/projects/<project>/memory/`(CLAUDE.md:只是可重建 cache,正本 `governance/memory/`) | 不用搬:雲端從 repo 的 `governance/memory/` 讀;`npm run sync-memory` 只是本機的單向複製 |

## 三、換帳號(source[1])

BL-573 evidence[2] 已查的官方文件結論不變:雲端環境與 GitHub 連線綁 claude.ai 帳號,每換一個帳號都要重設 GitHub 與環境(第 1、6 項的權杖也要每個帳號各設一次);本機換帳號只要重新登入,權杖檔、副本、交接筆記、逐字稿都留在機器上。

## 四、刪除清單草案(給 user 確認;本包不刪任何東西)

刪之前的前提:上面第 1、4、5 項的「還沒量到」由協調者在雲端 session 量完,而且速度比較有數字(BL-573 suggestion 第一句)。

1. **可以刪**:本機的 repo 副本與 worktree(`/private/tmp/claude-501/ds*` 這類工作副本;程式都在 GitHub)。
2. **刪之前先搬**:`my-project/tmp/` 裡要留的交接筆記 → `governance/planning/`(第 3 項)。
3. **刪之前先在雲端設好**:`GH_TOKEN`(第 1 項)。第 6 項的重跑憑證要不要給雲端,先決定要不要加讀環境變數那條路(見第二節第 6 項)。
4. **不要刪,或刪之前要知道後果**:
   - `my-project` 本身在 Google 雲端硬碟同步資料夾(BL-573 evidence[1]):在本機刪除會同步刪掉雲端硬碟上那一份。要保留就先把它移出同步資料夾,或在雲端硬碟上另存一份。
   - `~/.config/qijenchen-governance/` 的兩個權杖檔:刪了本機就不能再發版或重跑 CI;要回本機做時得重建。
   - `~/.claude/projects/` 的逐字稿:刪了以後,花費帳本與原話核對就讀不到以前在本機的 session(第 2 項)。
