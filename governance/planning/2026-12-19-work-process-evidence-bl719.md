<!-- Authority/status: governance/planning/registry.json -->
# 多包 / 多步工作流程 v25 的證據:每版目標覆蓋核對綁最終 head、逐句達標才合併(2026-12-19)

> 用途:`packages/design-system/ds-canonical/rules/work-process.md`「合回點」目標覆蓋核對那一段加一句(版本紀錄 v25):核對在最後一包合回後做;沒有這一版的紀錄、基準漏看任一包、有一句目標沒達標、或缺口接手項這一版沒 done 也沒有 user 原話同意延後 → `release:auto` 合併前停,點名不放行。判定與鍵住 `scripts/lib/defense-health.mjs` 檔頭「每版目標覆蓋核對綁最終 head」;紀錄欄位住 `infra/governance/schemas/goal-coverage.schema.json` 的 `review.base` / `review.verdicts`。
> 證據類別:0.1.0-beta.168 自己的整合鏈(git 歷史 + 正本前後比對,下列指令可重現)+ 兩面對照組與突變(品質;AI 判讀,不是 user 決定)。
> 待辦:BL-719(user 原話「請務必確保任務完成後，我原話的所有目標都會達標」,2026-12-19)。版本號:本包第一次交件時(基準 271e76117,v21)寫 v22;之後同段先合回 mpstatic(v22)、wp21(v23)、fable-scope(v24,BL-753 ① 拿掉 reviewerModel、不指定核對模型),本包帶到 6824384a1 後定為 v25(本檔檔名不帶版號,不用改名)。第 1、2 節量的是 271e76117 當時的整合鏈與規則;那時還有核對模型比對,v24 已拿掉(work-process.md 版本紀錄 v24「每版目標覆蓋核對不指定模型(拿掉 reviewerModel)」)。

## 1. 量到的問題:168 的核對之後又有 12 個合回 merge commit(first-parent 上 3 個),沒人重核

整合鏈 HEAD = `271e7611740bb52fd1402525591750e55ff9fcfd`(stage7/mp56,合回第 64 輪)。目標缺口表的 `review` 寫「第七次每版覆蓋核對(包名 goal-review;分支 pkg/b168-goalrev,基準 921df5f5)」,日期 2026-12-18,沒有機器讀得到的基準欄、也沒有逐句判定。

| 讀數 | 值 | 怎麼得到 |
|---|---|---|
| 核對寫的基準是不是 HEAD 的祖先 | 不是(exit 1) | `git merge-base --is-ancestor 921df5f58543a0c32ff1eb36ebef5628a40daff0 HEAD` |
| 整合鏈上同內容的那一個 commit | `d8df264a3`(合回點 168-mp54,12-18 17:35),tree 與 921df5f5 相同 | `git diff --quiet 921df5f58 d8df264a3` → exit 0(鏈重建過,同內容不同 commit) |
| 核對怎麼進整合鏈 | `960804887`(12-18 18:07),一般 commit(cherry-pick,1 個 parent),只改 `governance/backlog/goal-coverage.json` | `git show --stat 960804887` |
| 基準之後的合回 merge commit(第二個 parent 不在 origin/main 上) | 12 個 | `git rev-list --merges --parents d8df264a3..271e76117`,逐個 `git merge-base --is-ancestor <第二個 parent> origin/main` |
| 其中在 first-parent 上的 | 3 個:`e5f67e300` 併入 mp45、mp46、mp51、mp53 修正到 mp54、`7efe2dba9` 併入 fix/privacy、`0e1cf74c5` bl706 | `git log --first-parent --merges d8df264a3..271e76117` |
| 其餘 9 個 | `2438fe472`(表格 B 多宣告的像素基準鍵)、`929586ded`…`f344006e0`(mp45–mp53 修正鏈)、`794789340`(合進 stage7/mp56 的第 58–60 輪) | 同上一列的完整清單 |
| 基準之後 first-parent 上的一般 commit | 20 個(合回第 55–64 輪記帳,另含 `82295109e`、`091a06ac5`、`5484a24c3`、`5f2865fe1` 四個修正) | `git rev-list --first-parent --no-merges --count d8df264a3..271e76117` |
| 基準之後 governance/ 與 tmp/ 以外改到的檔 | 62 個檔,+2134 / −281 | `git diff --stat d8df264a3 271e76117 -- . ':(exclude)governance' ':(exclude)tmp'` |
| 基準之後新開的待辦 | 20 項(BL-705–BL-724;BL-706 done,BL-716、BL-721 in-progress,其餘 open) | 比 `git show d8df264a3:governance/backlog/items.json` 與 HEAD 的 id |
| 基準之後才排進 168 的未結項 | 118 項(含新開;第 60–62 輪把缺口接手項與 57 項改排 168) | 同上,`schedule-deferral.mjs scheduledVersion` 前後比 |
| 基準之後結掉的 | 2 項(BL-507、BL-584) | 同上 |
| 目標句 / 缺口 | goals 18 → 18 句(alsoFrom 66 → 69 條);缺口 24 → 24 列,接手項改了 2 列(G-07 加 BL-707、BL-708;G-34 加 BL-710–713、BL-715、BL-688) | 比兩個 commit 的 `goal-coverage.json` |
| 缺口接手項現況 | 26 項,全部排 168、0 項 done;核對那時排 168 的只有 1 項 | HEAD 正本 |

上面每一列都由本包的唯讀腳本重算(只讀 git 與正本,不連網);同一批數字在任何一份含 `271e76117` 的 clone 都跑得出來。

結論:271e76117 當時的規則只看 `review.version` 等不等於這一版、核對模型對不對,兩項都過;但核對看的是這 12 個合回 merge commit(first-parent 上 3 個;其餘 9 個是修正鏈逐層併入與交件前合整合鏈,不是另外的包)之前的狀態,之後的表格 B、ENG-32 各項、BL-716–BL-718、bl706 沒有被重拆過 —— 「這一版有紀錄」不等於「這一版的成果被核對過」(M37 代理:拿版號字樣代替「核對看過最終 head」)。另一面:就算核對在最終 head 重做,現行規則也不看每句目標達標沒、缺口接手項做完沒 —— 26 項接手項 0 項 done,合併照樣放行。

## 2. 新判定在整合鏈 HEAD 上停在哪些鍵

用本包的 `readGoalReviewBase` / `goalReviewVerdicts` / `goalGapHandover` 對 `271e76117` 的真實正本跑(延後原話語料 = `readDeferralCorpus`,即 governance/memory 標明 user 原話的引號片段 + 逐字稿檔):

- `defense-health/goal-review/stale-0.1.0-beta.168`:`review` 沒有 `base`(舊格式);若把基準寫成 921df5f5 → 判「不在這條分支上」;寫成 HEAD → 這一項消失。
- `defense-health/goal-review/verdicts-0.1.0-beta.168`:`review` 沒有 `verdicts`(舊格式),證明不了 18 句現行目標都判過。
- `defense-health/goal-review/gap-0.1.0-beta.168/<G-##>`:24 列全中(G-02、G-04、G-05、G-07、G-09、G-10、G-11、G-14、G-15、G-17、G-19、G-20、G-21、G-22、G-23、G-25、G-26、G-27、G-28、G-29、G-30、G-31、G-33、G-34),每列的接手項都是 open / in-progress、排 168、沒有延後理由。

共 26 項,全部點名不能放行。解法只有三種:最後一包合回後在最終 head 重做核對(寫 `base` 與 `verdicts`)、把接手項做完(done 且 doneRef 0.1.0-beta.168)、或在接手項寫 `延後理由(user 原話):「…」(出處:…)` 而那句原話逐字在語料裡。

## 3. 兩面對照組與突變(scripts/tests/lib/test-defense-health.mjs,BL-719 四支)

| 對照組 | 紅的那一面 | 綠的那一面 |
|---|---|---|
| 基準(真 git:main → chain,pkg-a、pkg-b、goal-review 三包 `--no-ff` 合回) | 基準 = pkg-a 合回(最後一包 pkg-b 之前)→ outstanding 指名 pkg-b 那個 merge → `stale` | 重做:基準 = pkg-b 合回或 HEAD → 沒有 outstanding |
| 核對自己那一輪 | 側邊同時改目標缺口表與程式 → 算一包 | 側邊只改目標缺口表 → own,不算 |
| 協調者記帳 / 合進 origin/main | — | 基準之後的一般 commit、第二個 parent 在 origin/main 上的 merge → 不算 |
| 基準本身 | 不在分支上 / 找不到 / 不是 40 碼 / 沒寫 → `stale`;git 讀不到 → 量不到 | — |
| 逐句 | 判部分而接手項 open、別版 done、沒寫 items、漏判、判定不是三種之一 → `unmet`;判兩次、判了不合理的句 → `verdicts` | 每句滿足;判部分而接手項這一版 done;被取代的句不用判 |
| 缺口接手項 | 排這一版沒做完、排在已過的版本、別版 done、dropped、往後排沒理由、假原話、原話不到 6 字、依賴、human-only → `gap` | 這一版 done;user 原話延後且原話在語料(記憶檔 / 正本 source)裡 |
| 點名 | 未結待辦 evidence 整條等於鍵 → 照停(只限覆蓋核對那一段) | 目標句整理(goal-removed)照舊點名就放行 |

突變(每個都在原始碼改一處、只跑 BL-719 四支、跑完還原並 `cmp` 確認):拿掉 outstanding 判定、拿掉 untrackable、doneRef 不比版號、缺口延後不限 user 原話、own 判法不看檔名 —— 5 個全紅(各 fail 1)。整支 83 個測試全過。

## 4. M37 三問(檔頭同文)

1. 要保證的性質:BL-719 source[0] 逐字「請務必確保任務完成後，我原話的所有目標都會達標」→ (a) 這一版最後那次核對看過每一包的成果;(b) 每句現行目標判滿足(判部分 / 違反的指到這一版 done 的項),缺口每列接手項這一版 done 或帶 user 原話同意延後。
2. 實際判的值:`review.base` 的 ancestry 與 `base..HEAD` 的合回 merge commit;`review.verdicts` 的字樣與指到項的 status / doneRef;`gaps[].backlog` 每項的 status / doneRef 與 `schedule-deferral.mjs deferrals` 的延後判定(只收 user 原話那一種)。
3. 兩者何時分開:基準是核對者自己寫的;成果不經 merge commit 進來(cherry-pick、協調者把修正做成一般 commit —— 上表 20 個一般 commit 裡就有 4 個修正)看不到;鏈重建過反而誤紅(本版 921df5f5 就是這種,解法照樣是在最終 head 重做);基準之後只改目標缺口表的合回算成核對自己那一輪;「滿足」只看字樣;done 只看正本欄位;延後原話只驗逐字出現,不驗那句話當初是在同意這一項延後。

## 5. 開場固定載入

第一次交件(基準 271e76117)時改前實量 83329 bytes(上限 83595)。帶到 6824384a1(已含 mpstatic v22、wp21 v23、fable-scope v24)後改前實量 83715 bytes(上限 83715,餘 0):AGENTS.md 20119、CLAUDE.md 3857、meta-patterns.md 46068、work-process.md 13671。本句 +173、版本紀錄 v25 一列 +146,共 +319(W1 每版一列、必附證據檔,不能省),改後 84034(`check-agents-bootstrap.mjs` A6 實量):

**合回點(0.1.0-beta.168 pkg/b168-goal,goal 包 v25 改後)開場固定載入上限 = 84034 bytes**

work-process.md 13671 → 13990 bytes。照 A6 慣例釘回實量、不留空位;合回時同段若又有別包先改,照實量重釘本節與 `scripts/gates/static/check-agents-bootstrap.mjs` 的上限。
