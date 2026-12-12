<!-- Authority/status: governance/planning/registry.json -->
# 0.1.0-beta.162 目標拆解與三條根因的落地規劃(BL-341)

- 規劃者:Fable 5.2(`claude-fable-5-2`),2026-12-08。只做規劃,不實作。協調者 2026-12-08 原樣收進 repo(交接夾原檔 `notes/b162/reports/goal-breakdown.md`);第 2 段 2.D 的正本改法已照做(見 BL-341 evidence)。
- 規格基準:`node scripts/generators/backlog.mjs --brief BL-341` 的輸出(`notes/b162/brief-BL-341.md`)。
- 實況:`/private/tmp/claude-501/ds162-goal`(detached `d7989568` = origin/main `84eb821f` + 升版號與 162 待辦草稿)。全程唯讀:沒有改 repo、沒有 commit、沒有推、沒有觸發 workflow、沒有下載 CI 日誌。唯一寫入是本檔。
- 對照組:161 的覆蓋核對 `notes/b161/reports/coverage-review.md`(下稱「上一輪」)。
- 每個判斷的證據在第 1 段後半的「工程對照」。沒查到的一律寫「未查證」,集中列在檔末。

---

## 第 1 段:目標拆解表(給 user 看)

### 你的目標(原話,逐字)

> 「你確保想出一個可以自動永續發展且確保SSOT的最佳實務，並確保所有都是以確保產出品質如期完美完整為前提之下盡可能地加速且最有效率且不浪費token且彷彿有腦袋一樣能夠自動自我迭代更新以確保永遠符合目標」(2026-12-06)

12-07 你又補了一句:「為何又要我問才發現有不合理的地方？…到底應該要檢查什麼最有效率？」

### 拆成 8 塊,最缺的排最前面

| 排序 | 這塊是什麼 | 現在靠什麼做到 | 缺什麼 | 待辦 |
|---|---|---|---|---|
| 1 | **不用你追問**(該想到的自己想到) | 你交代的話會逐句登記,做完逐句對 | ① 沒有人每一版從你的目標往下重看一次;161 有六件事是你問了才查出 ② 你的話如果被記成「AI 自己發現的」,就不逐句對,現在有 21 項 ③ 逐句的表做完沒人回頭更新,有 10 列過期 | BL-341、BL-314;② 沒有 |
| 2 | **每道檢查要划算**(不浪費 token) | 每做完一批會記花了多少 token、多少用在產品;超過事先講好的預算會停 | ① 161 的兩筆紀錄裡,花在產品畫面的一筆 6.9%、一筆 0%,其餘都在檢查與流程,沒有上限 ② 沒有一道檢查有「抓到幾次真問題、誤擋幾次、花多少」的帳 ③ 回覆結束前的檢查一個對話擋了 53 次,沒留任何紀錄 | BL-338、BL-330 |
| 3 | **機器接手後不能少做**(給你看的東西) | 檢視頁由機器決定放哪些項目,不該看的不放 | 機器接手時,原本 AI 照規範做的事(白話、附圖、手機看得懂)沒有人逐條點過「以後誰做」,就掉了。現在沒有任何東西擋這種事再發生 | BL-328 |
| 4 | **快、如期** | 本機只跑改到的檢查;自動檢查快超時會提早列出 | ① 只改一行待辦文字,也要等全套約 90 項自動檢查、約 35 分鐘 ②「如期」完全沒有讀數(多久發一版、卡在哪) | BL-340;② 沒有 |
| 5 | **改一處,全部跟著改**(SSOT) | 檢查會寫明「我守的是哪條規則的哪一段」,那段改一個字,檢查就亮紅燈逼人看。已接 867 處 | ① 規則共 2,778 段,判過的 516 段,不到兩成;沒判的就算這次改到也不會被要求判 ② 一條規則只守了一半,看不出來 ③ 技能的內容有沒有跟著規則走,沒量過 | BL-311、BL-335、BL-336、BL-339 |
| 6 | **自己會改進**(有腦袋) | 每次發版前自動列出 11 種「防線出問題」,沒有待辦認領就不准合併 | ① 只會發現「壞掉」,不會發現「不划算」或「方向漏了」(第 1、2 塊)②「你追問才查出」的次數沒有人數 ③ 每一批是哪個模型核對的,沒有留在正式紀錄裡 | BL-313、BL-279;② 沒有 |
| 7 | **長久不變肥**(自動永續) | 規則檔有行數上限;例外名單只准變短、都有到期日;每季清一次 | ① 39 份例外名單的到期日全是同一天(2027-03-07),到時會一起卡住發版 ② 腳本 720 支平放一層 ③ 治理花費沒有上限(同第 2 塊) | BL-335、BL-315、BL-338 |
| 8 | **做出來的東西是對的**(品質本體) | 22 種出過的錯,17 種有「故意弄壞會亮紅燈」的自動檢查,5 種靠 AI 稽核 | ① 夜間定期檢查 6 支有 5 支是紅的(一支連續 115 次),其中一支沒有待辦認領 ② 下游產品回報的問題沒有趨勢讀數 | BL-055、BL-290、BL-280;兩處沒有 |

合計 18 個缺口(逐條編號在第 2 段 2.0)。

### 為什麼這樣拆

待辦建議的是六塊(時間 / token / 品質 / 不遺漏 / 自我迭代 / SSOT)。我調成八塊,三個改動:

- **加「長久不變肥」**。它是你原話的第一個要求(「自動永續發展」),量法跟別塊不同:看的是檢查、規則、例外名單的總量會不會只增不減。你 12-07 也問過「規則越來越多會怎麼辦？」
- **品質拆成兩塊(第 3、第 8)**。第 8 塊手段最多、燈大多是綠的;第 3 塊完全沒手段。併在一起,第 3 塊會被第 8 塊的綠燈蓋住。
- **「不浪費 token」改叫「每道檢查要划算」**。實測 token 最大的去處就是檢查與流程本身,所以要量的是每道檢查值不值得。

「最佳實務」與「永遠符合目標」沒有單獨一塊:前者是每一塊做法的要求(有沒有對照業界),後者就是第 1 塊的「每一版重看一次」。

### 三條根因各打到哪幾塊

| 根因 | 一句話 | 打到 |
|---|---|---|
| A 只加不取代 | 機器接手 AI 的工作時,原本的規範要逐條點名誰來做 | 第 3 塊 |
| B 查成品不查字面 | 檢查看做出來的東西,不是看回覆裡出現哪些字 | 第 2、4 塊 |
| C 檢查要划算 | 每道檢查記帳,不划算的放寬或拿掉,治理花費有上限 | 第 2、6、7 塊 |

### 要你決定的事

沒有。這份規劃裡的都是工程判斷(`AGENTS.md:128` 起「自主執行 canonical」的分權表),不涉及產品 / 畫面 / 操作的取捨。

---

### 工程對照(給協調者;可用術語)

每塊的證據。指令都在 `cd /private/tmp/claude-501/ds162-goal` 之後跑。`RS` = `npm run -s release:status` 在 d7989568 的輸出(2026-12-08 實跑,exit 0)。`GR` = `node scripts/gates/static/gate-reachability-invariant.mjs` 的輸出(同日實跑,exit 0,4.6 秒)。

**E1 不用你追問**

- 現有手段:`quoteCoverage` 逐句表與 `--brief`(`governance/backlog/README.md:28–34`;`scripts/generators/backlog.mjs:120` `splitSentences`、`:193` 只給 user 類;CI = `ci.yml:156–158`,job `verify-static`)。
- 現有手段只有文字的:M10 自檢第 (3) 維(`packages/design-system/ds-canonical/rules/meta-patterns.md:33`)。`grep -rn -l 目標覆蓋 scripts packages/design-system/ds-canonical infra governance/memory AGENTS.md` 只回 `scripts/lib/defense-health.mjs`(:256,一句註解)、`self-verify.md`(:19)、`meta-patterns.md`、`historical-bugs.md` —— 沒有任何程式讀「目標」。
- 缺 ①:BL-341 evidence[2][3](六項 user 追問才查出;161 收尾沒重跑覆蓋核對)。
- 缺 ②:未結的 engineering / consumer-report 130 項裡,21 項的 title / suggestion / evidence 帶 user 逐字原話(BL-028 046 121 122 169 212 219 274 275 328 329 330 331 335 336 337 338 339 340 341 343),`backlog.mjs:193` 不准這兩類有逐句表。BL-341 evidence[0] 那句「為何又要我問才發現…」不在任何一項的 `source`(只在 BL-341 / BL-342 / BL-343 的 evidence)。機器驗不到「user 說的話有沒有逐字進 source」是 README 自己寫明的(`README.md:33`)。
- 缺 ③:未結 user 類項的逐句表有 12 列(含分段)標 `pending-merge`,其中 10 列的預定檔已在這棵樹上(BL-311 六列、BL-279 兩列、BL-313 兩列;例:BL-313 預定的 `scripts/tools/agent-token-readback.mjs`、`governance/merge-points/ledger.json` 都已存在)。機器不逼未結項在合回後翻狀態(`README.md:30`)。

**E2 每道檢查要划算**

- 現有手段:`scripts/tools/agent-token-readback.mjs:2–45`(讀本機對話紀錄的 usage、派工預算、產品類 / 工具類切法 `:149–153`);`governance/merge-points/ledger.json`(2 筆);`scripts/lib/defense-health.mjs:180` `classifyMergePoints`(超預算、必修連升、CI 首讀連續沒綠 → 發現);`:277` `defenseFindings` + `:357` `defenseMergeStop`(沒點名就停)。
- 缺 ①:RS「合回點趨勢…b161-final 5,483,029 / 203,317,158、產品類 6.9%、必修 14、CI 首讀 failure(到綠 3 輪) → b161-pagefix 520,365 / 21,941,440、產品類 0%」。上限:0 處(BL-338)。協調者自己的花費沒有歸到任何一包(ledger 第二筆 `coordinator.tokens.fresh` 3,850,604)。
- 缺 ②:`failure-class-registry.json` `defenses` 153 列,有 `costSeconds` 的 42 列、`_meta.defenseRule`(:7)自己寫「粗估,AI 推導」;有 `catches` 的 11 列。零捕獲只算 PR CI job、觀察窗 50 次(`defense-health.mjs:57`、`:399`),RS 這次印「零捕獲退場候選:量不到」。
- 缺 ③:`grep -c 'Stop hook feedback' scripts/tools/agent-token-readback.mjs scripts/lib/defense-health.mjs` 都是 0;hook 觸發紀錄的遙測預設關(`hooks/_log-fire.sh:111`)。53 次的數法與分布在 BL-330。
- 現成但沒人算的:核對划不划算 = ledger 每包的 `perRole.review.fresh` 對 `requiredFixes`(例:trace 核對 221,027 新處理 token、必修 4;page 核對 39,642、必修 2)。

**E3 機器接手後不能少做**

- 現有手段:`scripts/gates/static/user-review-page.mjs:14–18`(5 句 `@implements`)、`hooks/lib/review-page-guard.mjs:4–5`(2 句),都指 `propose-options/SKILL.md#給 user 的決策頁`(:156–163)。
- 缺:那一段照 `splitSentences` 切出 16 句,有宣告引到的 6 句;而且「每一項帶脈絡…禁止只丟代號;每張『之後』圖附量到的數字對規則」是同一句,宣告只引後半,前半沒人守卻算有蓋到。接手的句子在 `SKILL.md:162`(「由 … `--page` 產生骨架、AI 只填說明區塊;手寫的頁發布時被 hook … 擋」)。原則只在記憶檔一行(`governance/memory/feedback_ai_ground_truth_unreliable_mechanical_primary.md:69`「新 layer always expand never replace」),沒有機械面。
- 反方向判定是「一段有任何一條宣告就算有人守」(`scripts/lib/implements-trace.mjs:25` (h);`gate-reachability-invariant.mjs:1114`、`:1149`)。

**E4 快、如期**

- 現有手段:`scripts/gates/static/ci-steps-for-changes.mjs:3–12`(本機照改到的檔列步驟);CI 時間餘裕(`defense-health.mjs:339`;RS 印 24 個 job 逼近上限)。
- 缺 ①:`ci.yml` 4,248 行、`jobs:` 底下 42 個 job 定義(matrix 展開前),`grep -n -E 'paths:|paths-ignore|changed-files' .github/workflows/ci.yml` 無輸出 = 沒有照改到的檔選 job。89–90 個 job、約 871 機器分鐘、約 35 分鐘是 BL-340 的數字,這次沒重量(不准讀 CI)。
- 缺 ②:`grep -n -E 'leadTime|lead-time|如期' scripts/lib/defense-health.mjs scripts/lib/failure-class-coverage.mjs scripts/tools/release-orchestrator.mjs` 只回一行無關註解(`release-orchestrator.mjs:2555`)。BL-313 逐句表第 3 段「並確保所有都是以確保產出品質如期完美完整為前提之下」狀態 `open`、理由「沒有包處理」。user 講過如期的後果:`governance/memory/feedback_orchestration_verify_before_scale.md:36`(11-05「好幾個禮拜都沒有發版」)。

**E5 SSOT**

- 現有手段:`scripts/lib/implements-trace.mjs:9–27`(宣告格式;綁整段雜湊;(a)–(h) 全部擋);GR:「宣告 867 處、375 段規則;引文對不上 0 筆」。
- 缺 ①:GR「反方向:規則檔 143 份、2778 段;有實作或列『只有文字』516 段;還沒逐段判 2262 段」「既有規則檔還沒逐段判完 132 份」。名單內整份跳過:`gate-reachability-invariant.mjs:1151`、`:1154`(BL-335)。
- 缺 ②③:見 E3 末行(BL-336);技能每支宣告一條就離開名單(上一輪 G1 (e);BL-339)。另 GR「必須宣告的腳本沒有宣告 107 支」。

**E6 自己會改進**

- 現有手段:`defense-health.mjs:1–11`(11 種發現、沒有未結待辦點名就不合併;停點登記在 `infra/governance/release-workflow.json:50–51`)。RS「發現 11 項:有未結待辦點名 9 項、沒有 2 項 —— release:auto 不合併」。
- 缺 ①:11 種發現都是「壞掉 / 量不到 / 到期」類(`defense-health.mjs:277–340` 的鍵);沒有「不划算」「目標缺口」類。
- 缺 ②:未結 engineering 裡 `valueGate` = ③ 的 15 項可以當讀數來源,現在沒有任何程式數它(`grep -c valueGate scripts/lib/defense-health.mjs` = 0)。
- 缺 ③:BL-279 逐句表第 16 列(「紀錄只在 tmp/ 交接夾、repo 裡沒有落地處」)。ledger 的每包只存代理 id,不存模型(讀法其實讀得到:`agent-token-readback.mjs:75`)。

**E7 長久不變肥**

- 現有手段:`AGENTS.md:42`(三層 anti-bloat)、`:44`(加規則前 3 題);`check_file_size_budget.sh --check-tree`(PR CI,`ci.yml` job `governance-control-plane`「Deterministic checks…」那一步);凍結名單到期(`rule-placement.md:165`;RS「只准縮的名單 39 份,過期 0 份」)。
- 缺 ①:RS 逐份列出的 39 份,到期日全是 2027-03-07。
- 缺 ②:`ls scripts/*.mjs | wc -l` = 720(BL-315 記 922 個檔,含子目錄,這次沒重數)。
- 另:名單「變長」的比對只讀一個檔(`defense-health.mjs:169` `FROZEN_LIST_FILES`、`:789`);到期判定(`:147` `frozenListDueFindings`)只數長度與到期日,不比變長。其餘 38 份靠各自的閘擋新增,而「同一個 PR 一起改名單檔就過得了閘」是 `:255` 註解自己寫的 —— 各份的閘是否都有這個洞,沒有逐份查。RS 那一行還印成「凍結名單 undefined:沒有一份比 origin/main 長」(標籤是 undefined)。

**E8 品質本體**

- 現有手段:RS 最後一行「22 類 —— protected 17 類裡 17 類有紅燈證明的防線、judgment 5 類由 AI 稽核兜底…宣告 catches 的防線 11 道,有紅燈證明 9 道」。
- 缺 ①:RS「共 6 支:5 紅…」;`governance-harnesses.yml` 連續 115 次沒全綠(BL-055)、`a11y-and-size.yml` 連 5 次(BL-290)、`ci-instrument-rerun.yml` 該出手 48 次成功 0 次(BL-280)、`packaging-canary.yml` 連 2 次且「沒有任何未結待辦點名它」(失敗的 job 是「Rule-provenance debt due dates(BL-311)」)。
- 缺 ②:`grep -n consumer-report scripts/lib/defense-health.mjs scripts/tools/release-orchestrator.mjs` = 0 行(正本有 consumer-report 81 項,done 72)。

**跟上一輪(161 覆蓋核對)對照**

| 上一輪缺口 | 現在 | 還剩 |
|---|---|---|
| 第 1:原話到核對基準沒有機械面 | 161 落地逐句表(user 類) | E1 缺 ①②③ |
| 第 2:規則 ↔ 檢查只做一個方向 | 反方向 (h) 已落地,綁整段雜湊 | 2,262 段沒判;只守一半看不出 |
| 第 3:token / 自我迭代零量具 | 讀回腳本、合回點紀錄、11 種發現會停 | 沒有上限、沒有每道檢查的帳 |
| 第 4:不該看的不給看 | 產生器 + 發布前守門已落地 | 七條漏路這次沒逐條重查(未查證);新冒出 E3 |
| 第 5:凍結名單當終點 | 39 份有到期日與讀者 | 同一天到期;變長只比一個檔 |
| 第 6:所有 infra 沒逐項列 | 防線清單 85 → 153 列(含 hook 52、husky 1、protection 3、consumer 9、adapter 2) | 大致收掉 |
| 第 7:核對用哪個模型沒紀錄 | 沒變 | E6 缺 ③ |
| 第 8:刪與改沒有判 | 防線有 `catches` 欄(11 列) | 這次沒重查(未查證) |

**162 開工現況(順手看到,協調者要知道)**

1. RS 現在有 2 項發現沒人點名,`release:auto` 會停:`defense-health/schedule/packaging-canary.yml` 與 `defense-health/ci-headroom/24`(後者就是 BL-348 講的「鍵帶數字」)。
2. RS 印「🔧 /canonical-reviewer:該跑」與「🔔 /governance-health:到期」。
3. E7 末行的 undefined 標籤。

---

## 第 2 段:三條根因的落地規格

先講共用的底座(2.0),因為三條根因的「稽核」都掛在它上面。

### 2.0 底座:目標缺口表的固定住處 + 每版一次覆蓋核對

**為什麼需要**:BL-341 要求「每版發版前 release:status 印這張表的缺口數(只准縮),新增缺口要點名」。第 1 段那張表現在只是一份報告,下一版沒有任何東西會讀它。

**住處**:新檔 `governance/backlog/goal-coverage.json`(待辦資料夾的第四個檔)。選這裡的理由:缺口每一條都指向待辦編號,要驗「那一項還沒結」;目標原話要驗「逐字出自某一項的 source」—— 兩件事 `scripts/generators/backlog.mjs --check` 都已經會做,而且它已在 `governance:check` 與 PR CI 裡(`ci.yml:156–158`)。不新開資料夾(新資料夾要過資訊架構 charter,BL-315)。

形狀(頂層 `gaps` 要是平的陣列,現成的「名單變長」判定才數得到,見下;那支判定會數這個檔每一個頂層欄位,所以新增一塊 `blocks` 也會被當成變長、同樣要點名):

```json
{
  "schemaVersion": 1,
  "goal": { "backlog": "BL-313", "source": 0 },
  "reviewerModel": "claude-fable-5-2",
  "blocks": [ { "id": "no-miss", "rank": 1, "quote": "<目標原話的逐字片段>", "plain": "<給 user 看的一句白話>", "means": [ { "what": "<白話>", "ref": "<檔:行>" } ] } ],
  "gaps": [ { "id": "G-01", "block": "no-miss", "plain": "<白話一句>", "backlog": "BL-341", "since": "0.1.0-beta.162" } ],
  "review": { "version": "0.1.0-beta.162", "date": "2026-12-08", "model": "claude-fable-5-2", "gapsBefore": null, "gapsAfter": 18, "answers": { "A": "…", "B": "…", "C": "…" } }
}
```

初始 18 個缺口(塊 → 缺口 → 待辦):

| 編號 | 塊 | 缺口 | 待辦 |
|---|---|---|---|
| G-01 | 1 | 沒有每版從目標往下重拆 | BL-341 |
| G-02 | 1 | user 的話記在工程類項時不逐句對(21 項) | 沒有 → 建議併 BL-314 當 part |
| G-03 | 1 | 逐句表合回後沒翻(10 列) | BL-314 |
| G-04 | 2 | 治理花費沒有上限 | BL-338 |
| G-05 | 2 | 每道檢查沒有真擋 / 誤擋 / 花費的帳 | BL-338 |
| G-06 | 2 | 結束前檢查判回覆用字,擋下沒紀錄 | BL-330 |
| G-07 | 3 | 機器接手時沒逐條點名 | BL-328 |
| G-08 | 4 | 只改文字也跑全套 | BL-340 |
| G-09 | 4 | 「如期」沒有讀數 | 沒有 → 建議記成 BL-313 的 part(它的逐句表第 3 段本來就 open) |
| G-10 | 5 | 沒判的規則段改到也不判 | BL-335 |
| G-11 | 5 | 規則只守一半看不出 | BL-336 |
| G-12 | 5 | 技能內容連動沒量 | BL-339 |
| G-13 | 6 | 「user 追問才查出」的次數沒人數 | 沒有 → 建議併 BL-341 |
| G-14 | 6 | 核對用哪個模型沒有正式紀錄 | BL-279(逐句表第 16 列) |
| G-15 | 7 | 39 份名單同一天到期 | BL-335 |
| G-16 | 7 | 腳本平放一層 | BL-315 |
| G-17 | 8 | 夜間檢查 5 / 6 紅,一支沒人認領 | BL-055、BL-290、BL-280;packaging-canary 沒有 |
| G-18 | 8 | 下游回報沒有趨勢讀數 | 沒有 |

**規則(逐字)**

(a) `packages/design-system/ds-canonical/rules/meta-patterns.md` M10(:33),接在「…一律加『找最大的沒被處理的塊』這個角度。」之後、同一格內:

> 這一維**每版做一次並留紀錄**:步驟住 `rules/work-process.md`「合回點」,缺口住 `governance/backlog/goal-coverage.json`(只准縮,新增要點名),機械面 = `release:status`「防線健康」的目標缺口行。

(b) `packages/design-system/ds-canonical/rules/work-process.md`「合回點」,在 :43(每個合回點記一次實測)之後加一段:

> 每版推最後一輪前做一次目標覆蓋核對:由沒參與這一版規劃的模型(現行指定見 `governance/backlog/goal-coverage.json` 的 `reviewerModel`),從同檔的目標原話往下重拆,固定回答三題 ——(A)這一版有沒有機制接手了原本由 AI 或人寫的產出,那份產出的規則逐句點過了沒;(B)哪幾支檢查還在判回覆用字、誤擋多少;(C)哪幾道檢查連續沒抓到真問題或誤擋過半、治理佔了多少。結果寫回同檔的 `review` 與 `gaps`。沒有這一版的紀錄 → `release:auto` 合併前停(判定與鍵:`scripts/lib/defense-health.mjs` 檔頭)。這是每版一次的核對,不是第 7 點說的每包審查輪數。

這是流程改動,照「迭代」(`work-process.md:59–61`)要 v12 一列、檔頭版本、證據檔 `governance/planning/2026-12-08-work-process-evidence-v12.md` 並登記 `registry.json`。證據內容:BL-341 evidence[2][3];上一輪核對一次的實測花費(`coverage-review.md:13`:輸出 97,356 + 快取寫入 515,655 ≈ 0.61M 新處理 token、74 回合);這一次的花費(見回報)。

**檢查**

| 判什麼 | 擴哪支 | 兩面對照 | CI |
|---|---|---|---|
| `blocks[].quote` 逐字出自 `goal` 指的那一項 source;每個缺口有待辦編號、而且那一項未結(已結 → 紅,逼人刪缺口或換去處);`means[].ref` 的檔存在、行號在檔內 | `scripts/generators/backlog.mjs --check`(落地處驗法已有,第 11 條) | `--selftest` 加四格:改一個字的 quote → 紅;缺口指向 done 的項 → 紅;缺口沒寫待辦 → 紅;還原 → 綠 | 既有 `ci.yml:156–158`(`verify-static`),不加步驟 |
| 缺口數比 origin/main 多 → 發現 `defense-health/list-growth/gaps/<數>`,沒有未結待辦點名就停 | `defense-health.mjs:169` `FROZEN_LIST_FILES` 加這個檔(一行);`frozenListGrowth`(:258)原樣可用 | `test-defense-health.mjs` 判定表加兩格:18 → 19 沒點名 → 停;點名 → 過 | 既有 `ci.yml:4036`(`governance-control-plane`) |
| 這一版沒有核對紀錄(`review.version` ≠ `package.json` 版號)→ 發現 `defense-health/goal-review/version-<版號>` | `defenseFindings`(:277)加一種 | 同上判定表:版號不符 → 發現;相符 → 無;檔讀不到 → 量不到(不當成有做) | 同上 |
| 核對的模型不是自己填的:合回點紀錄裡包名 `goal-review` 的那一包,帶對話紀錄讀出的模型(`agent-token-readback.mjs:75` 已解析),要等於 `reviewerModel` | `agent-token-readback.mjs` `groupByPackage`(:300)多存 `models`;`classifyMergePoints`(:180)多判一條 | `test-agent-token-readback.mjs` 夾具:模型不符 → 發現;相符 → 無 | 既有 `ci.yml:4039` |
| `release:status` 印一行「目標缺口:N 個(origin/main M 個);最大的一塊:…」 | `formatDefenseHealthLines`(:591) | 判定表比輸出字串 | 同上 |

**稽核**:每版一次,協調者在推最後一輪前派工(包名 `goal-review`,派工單只引 BL-341 的 `--brief`);跑的人 = `reviewerModel`(目前 Fable 5.2,user 2026-12-08 指示;換模型只改那個欄位)。讀的紀錄:`goal-coverage.json`、`governance/merge-points/ledger.json`、RS 全文。沒做會怎樣被發現:RS 印發現、`release:auto` 合併前停。

**花費與划不划算**:三個檢查都是既有測試檔加判定格,CI 增加不到 1 秒(`backlog --check` 現在 0.5 秒、`test-defense-health` 0.6 秒,實測)。貴的是每版那一次核對:約 0.6–1M 新處理 token、約 60 分鐘。它要換的是「user 追問才查出」的次數(161 是六項)。這一筆算治理花費,受 2.C 的上限管。

### 2.A 只加不取代

**根因**:機器接手 AI 的產出時,沒有人把負責那份產出的規則逐條點過,沒被機器接住的就沒人做了。錨例是 161 的 `3ab4dcf4`(檢視頁改由機器產生)。

**規則**:併進 M7(「新 protocol / skill / rule 寫完,必反向 cross-check」;它的 M34 子規則已經是「hook 比規格窄」這一型)。不併 M32 / M37 的理由:那兩條管「量具量的不是那個性質」,這一條管的是「新機制上線時漏盤點」,是 M7 的本題。M7 只有 1 處實作宣告,改它重蓋的成本最低。

`meta-patterns.md` M7(:30),接在 M34 子規則之後(逐字):

> **+ Sub-rule 接手不取代(2026-12-08,BL-328)**:任何機制(產生器、骨架、自動填寫、只准 AI 填某一區的守門)接手原本由 AI 或人照某段規則寫的產出時,接手的程式在檔頭逐段宣告 `@takes-over <canonical 檔>#<段>`(管那份產出的每一段規則都要列),該段的每一句(一句有幾個要求就分段)只能是兩種:**機器擋**(有 `@implements` 引到那一段字)或 **AI 仍要做**(列進 `failure-class-registry.json` `textOnlyRules`,理由寫明 AI 在產出的哪一區做);兩種都不是 → 紅。機器只擋下限,不得把 AI 仍要做的那一區關掉。機械面 = `scripts/gates/static/gate-reachability-invariant.mjs`;錨例 → historical-bugs.md「M7」。

錨例的經過寫進 `historical-bugs.md`(M-rule 那一格有長度提醒,`check_file_size_budget.sh:312–321`)。

**檢查**

- 擴哪支:`scripts/lib/implements-trace.mjs`(解析 `@takes-over`、逐句分段覆蓋)+ `scripts/gates/static/gate-reachability-invariant.mjs`(把結果併進紅燈)。逐句與分段的演算法不新寫:搬 `scripts/generators/backlog.mjs:120` 的 `splitSentences` 與第 11 條的分段驗法(「段與段之間只准剩標點與空白」)到共用 lib,兩邊同一支。
- 判什麼:
  1. 被 `@takes-over` 指到的段,切句後每一個字(標點、空白、markdown 記號除外)都要落在某條 `@implements` 的引文裡,或某筆 `textOnlyRules` 的片段裡(`textOnlyRules` 加選填欄 `quote`)。沒落到的片段逐條列出、紅。
  2. 被指到的段不吃 `ruleCoveragePending` 的豁免(同 BL-335「改到就要判」的做法)。
  3. 絆線:canonical 的技能 / 規則文字寫「由 `scripts/…` 產生」而那支腳本沒有 `@takes-over` 指回那一段 → 紅。這是字面代理,只抓得到「技能明寫改由機器產生」這一型(錨例的 `SKILL.md:162` 就是);沒明寫的靠每版稽核的 A 題。
- 兩面對照(`--selftest` 的合成規則檔,同現有反方向對照組的做法,`gate-reachability-invariant.mjs:1117–1121`):合成一段三句,合成產生器宣告接手;一句有引文、一句列「AI 仍要做」、一句兩者皆無 → 紅且指名第三句;補上 → 綠。一句兩個要求只引後半 → 紅且指名前半。段在 pending 名單上 → 照樣判。絆線:合成技能句「由 `scripts/x.mjs` 產生」而 x 沒宣告 → 紅;加宣告 → 綠。
- CI:既有 `npm run test:gate-reachability`(`package.json:119`;`ci.yml:385`,job `verify-static`)。不加步驟。

**稽核**:每版覆蓋核對的 A 題。讀 `git diff --stat origin/main...HEAD -- scripts packages/design-system/ds-canonical/hooks`、這一版技能檔的差異、`@takes-over` 的增減;答案寫進 `review.answers.A`(找到幾個接手、宣告了沒)。

**花費與划不划算**:主判定現在 4.6 秒,多切幾段句子是毫秒級;token 0。預期抓到:下一次有人把某份產出改成機器產生。發生過 1 次,代價是 user 兩次糾正加一整項 BL-328。第一次套用的人工:`propose-options`「給 user 的決策頁」16 句要逐句標(其中 6 句已有引文)。不做的:一次把 2,778 段全部改成逐句(BL-335 的業界對照是改到才清);不寫另一支偵測「誰是產生器」的掃描。

**限制(寫明)**:這個檢查只管「寫在 canonical 檔裡的規則句」。BL-328 掉的四樣裡有兩樣現在指不到:白話住在記憶檔(`governance/memory/feedback_propose_discipline.md:11` Sub-rule 1),記憶檔不在宣告能指的範圍(`implements-trace.mjs` `CANONICAL_PATTERNS`);手機版面在 `propose-options/SKILL.md`、`rules/*.md`、產生器三處都 grep 不到規則句(`grep -n -E '手機|RWD|viewport|響應式'` 只中記憶檔 :36、:39 兩條別的規則)。所以 A2 要先把這兩條寫成「給 user 的決策頁」裡的規則句,出處用 BL-328 evidence[0] 那句 user 原話(「而且檢視頁還沒有RWD,然後有按照ds規範言簡意賅具體中文且沒有術語的人話…」)。哪幾段規則管某份產出,是宣告時的判斷,由每版稽核複核。另外 `propose-options/SKILL.md` 目前在「還沒逐段判」名單上(`gate-reachability-baseline.json` `ruleCoveragePending`),這就是為什麼第 2 條「不吃豁免」不能省。

### 2.B 查成品不查字面

**根因**:結束前檢查拿「回覆裡出現哪些字」代替「交付物有沒有那個問題」。161 一個對話擋 53 次(BL-330)。

**規則**:併進 M37(禁以當下剛好成立的觀察量代替要保證的性質)。回覆用字就是代理量。M37 有 11 處實作宣告,改它要重蓋 11 處(見第 3 段 R 步)。

`meta-patterns.md` M37(:54),接在第十種形狀那一段之後、格尾「形狀目錄」之前(逐字):

> **第十三種形狀(2026-12-08,BL-330):拿「回覆裡出現哪些字」代替「交付物有沒有那個問題」**。結束前檢查與寫入前放行檢查,判的對象先是交付物(檔案差異、工具呼叫紀錄、待辦正本、頁面清單);交付物讀不到那個性質、只能判回覆文字的,在 `failure-class-registry.json` `stopChecks` 標 `reply-text` 並寫為什麼改不了,由機器記誤擋(擋下後只改了說法、交付物沒變),超過門檻就點名改判或降成提醒(門檻住 `rule-placement.md`「檢查的帳」)。錨例 → historical-bugs.md「M37 第十三種形狀」。

**檢查**

- 現況:Stop 登記 4 支(`stop_passive_logging.sh`、`stop_self_audit.sh`、`check_propose_discipline.sh`、`stop_repository_text_checks.sh`)。`stop_self_audit.sh`(1,600 行)裡會擋的段在 :1405–1583(Mechanism 1、4、5、6、7、7c、8b、10、10b、12、13)。依檔頭註解初判:判工具呼叫或紀錄檔的有 6(推播,:1156)、12(發版自我稽核,:982);判回覆句子的有 13(該不該問,:1066–1072,自己寫「字串比對輔助」)、9、10、8、8b,以及 `check_propose_discipline.sh` 的 r1 白話、r2 出處(:2–10)。**這個分類只讀了檔頭與 13、6 兩段,沒有逐支讀判定碼**,要 B1 先量才定。
- 做法(三件,都擴既有的):
  1. **每次擋下帶機器讀得到的標籤**。所有會擋的 Stop 檢查改走同一個出口(共用 helper),輸出帶 `[stop:<id>]`;`<id>` 要登記在 `failure-class-registry.json` 新欄 `stopChecks`(`judges`: `deliverable` / `reply-text`;`reply-text` 必填 `whyNotDeliverable`)。標籤會進對話紀錄,所以不必開遙測、hook 不必多寫任何檔。
  2. **從對話紀錄數帳**(在 2.C 的讀回腳本做):每個 `<id>` 擋幾次;擋下後下一則回覆有沒有寫檔類工具呼叫(有 = 補了東西;只有文字 = 只改說法)。
  3. **逐支處理**:B1 量完,誤擋的照 BL-330 已知形狀修判定(把 user 問句重述成標題、描述用的「強制」、BL-334 的「收回」);能改查交付物的改;改不了的留 `reply-text` 受門檻管。
- 兩面對照:
  - `hooks/tests/test_stop_self_audit.sh`:加一支沒登記 `<id>` 就擋的合成檢查 → 測試紅;登記 → 綠。每個已知誤擋形狀各一組(誤擋句 → 不擋;真違規句 → 照擋)。
  - `scripts/tests/tools/test-agent-token-readback.mjs` 夾具:`[stop:M13]` 後接純文字回覆 → 記「只改說法」;後接 Edit → 記「補了東西」。
- CI:既有 `npm run hooks:test`(`ci.yml:3911`,job `hooks-linux`)與 `ci.yml:4039`。不加步驟。

**M37 三問(對這個量法自己問)**:要保證的性質是「擋下後交付物真的變好」;拿來判的是「下一則有沒有寫檔類工具呼叫」;兩者會分開(AI 可以跑一個無關的寫入)。所以「只改說法」的次數是誤擋的**下限**,不是全部。規則與報表都照下限寫,不宣稱是誤擋率本身。

**稽核**:每版覆蓋核對的 B 題。讀合回點紀錄的擋下帳,列擋最多的三支、各自只改說法的比例、這一版有幾支從 `reply-text` 改成 `deliverable`。

**花費與划不划算**:CI 增加 = hook 測試多幾格(秒級);執行期 0(標籤只是輸出多幾個字)。預期換回:161 那 53 次裡的誤擋回合(每次擋 = 多一輪回覆的時間與 token;真誤擋幾次要 B1 量)。不做的:預設打開 hook 遙測來記擋下(對話紀錄已經有);替每個機制各寫一支新檢查。

**跟 BL-326 的衝突(要知道)**:BL-326 想加一支「回覆裡的圖與連結」的 Stop 檢查,那是一支新的判回覆文字的檢查。照本規則它出生就要標 `reply-text`、進帳、受門檻管。

### 2.C 檢查要划算

**根因**:沒有任何一道檢查有划不划算的帳,治理花費沒有上限,所以不合理處(全套重跑、誤擋、花費)都要 user 追問才看得到。

**規則**:兩處。

(i) 新檢查出生時那一關,併進 M32「寫完任一閘立刻問四題」(:52)。「**四**題」改「**五**題」,在第四題之後加(逐字):

> 「**它划算嗎**(一次花多少機器時間 / 多幾個回合與 token、預期多久抓到一次真問題;寫不出就不加,能擴既有閘就擴)」

M32 有 14 處實作宣告要重蓋。

(ii) 上線後的帳與停點,放 `skills/design-system-audit/references/rule-placement.md`,在 `## 觸發層級` 整節之後(:175 之後、:176 `## 搬動規則的雙向處理` 之前)**新開同級一節**。不寫進「觸發層級」裡面的理由:那一節有 54 處實作宣告綁整節雜湊,加一行要重蓋 54 處;同級新節不動它。逐字:

> ## 檢查的帳:每道防線划不划算(本節是唯一住處)
>
> - 每道防線(`failure-class-registry.json` `defenses` 每一列、`stopChecks` 每一支)由機器記三個讀數:**真擋**(擋下後交付物有改;CI = 那個 job 紅過而且不是重跑就綠)、**誤擋**(擋下後只改了說法;CI = 重跑就綠)、**花費**(CI 機器分鐘;被擋多出的回合與 token;技能一次執行的 token)。讀數住 `governance/merge-points/ledger.json`,由 `scripts/tools/agent-token-readback.mjs --record` 與 `scripts/lib/defense-health.mjs` 算,不由人填;讀不到 = 量不到,不當成 0。
> - `release:status`「防線健康」列帳。下列各算一項發現,沒有未結待辦點名 → 與 T3 同一個合併前停點:判回覆文字的檢查只改說法的比例過半(樣本至少 10 次);有出手、連續 2 版零真擋;這一版「不是 user 點名的治理」佔比超過 `ledger.json` `caps` 的上限。
> - 被點名的防線三選一:改成查交付物、放寬、移除(退場判法照 `/knowledge-prune`「只移除有證據的噪音」)。
> - 門檻(過半、10 次、2 版)是 AI 推導的初值:過半 = 這道檢查製造的重工比它擋下的多;2 版沿用「觸發層級」的連續 2 次;兩版實測後重定,改值只改本節。

(iii) `AGENTS.md:130`「派工先寫預算(代理數/花費/牆鐘)」改成「(代理數/花費/牆鐘/治理佔比)」。多 5 個字;`AGENTS.md` 現在 22,567 bytes(上限 32KiB)。這一節有 3 處實作宣告要重蓋。

**檢查**

- 帳的來源,能用現成的都用現成的:

| 哪一類防線 | 真擋 | 誤擋 | 花費 | 現在有沒有 |
|---|---|---|---|---|
| PR CI 的 job | 紅過、不是重跑就綠(`zeroCatchCandidates`,:399) | 重跑就綠(`groupFalseReds`,:380) | job 分鐘(CI 時間餘裕已在讀) | 都有,只差並成一張表 |
| 結束前檢查 | 擋下後有寫檔類工具呼叫 | 擋下後只改說法 | 擋下後到下一則 user 訊息之間的 token | 沒有,靠 2.B 的標籤 |
| 規格核對 | 每包必修數(ledger `requiredFixes`) | — | 核對的 token(ledger `perRole.review.fresh`) | 都有,只差印出來 |
| AI 跑的技能 | 量不到(發現數沒有機器讀得到的格式) | — | ledger `skills`(已記) | 花費有、真擋量不到,照實印量不到 |

- 擴哪支:`scripts/tools/agent-token-readback.mjs`(讀標籤、每包抓 `BL-編號`、每包存模型、ledger schema 加欄;`validateLedger` :344)+ `scripts/lib/defense-health.mjs`(列帳、三種新發現)。
- 治理佔比怎麼算:這一版 ledger 各筆的新處理 token 分三份 —— 產品類(寫過預覽看得見的檔,現有切法 `:149–153`)/ user 點名的治理(那一包的 BL 是 user 類,或 `valueGate` ①②③)/ 其餘(含協調者沒歸到包的)。上限判「其餘」的佔比。
- 上限的初值:**現在定不出來**。BL-338 寫「依近三版實測」,ledger 只有 161 的兩筆,再加 11-20 那次的 72.6%(`work-process.md:53`)。做法:162 開工時協調者先在 `ledger.json` `caps` 寫這一版的版預算(總量與「其餘」佔比的計畫值、理由),判定先比「計畫對實際」;162 收尾有第三筆實測後,把預設上限寫進 `caps`。沒寫版預算也沒有預設 → 量不到,算一項發現(不當成沒超)。
- 兩面對照(`test-defense-health.mjs` 判定表):擋 12 次、只改說法 8 次 → 發現;3 次 → 無;樣本 4 次 → 量不到。兩版都有出手、真擋都是 0 → 發現;第二版真擋 1 → 無。計畫 60%、實際 80% → 發現;55% → 無;沒計畫沒預設 → 量不到的發現。
- CI:既有 `ci.yml:4036`、`:4039`。不加步驟。新常數(過半、10、2)各掛 `@value-source` 指上面那一節的句子(門檻出處名單只准縮,RS 現在 116 個)。

**稽核**:每版覆蓋核對的 C 題。讀 RS 的帳與 ledger;列出被點名的防線、各自三選一的處置、這一版三份佔比;檢查上一版被點名的有沒有真的處置。處置本身交 `/knowledge-prune`(它已經接零捕獲候選,`knowledge-prune/SKILL.md:25`)。

**花費與划不划算**:CI 增加不到 1 秒(純函式判定表);讀對話紀錄在本機、合回點本來就在讀;token 0。預期換回:治理佔比有停點(161 是產品類 6.9%);誤擋多的檢查會被點名;核對划不划算第一次看得到。不做的:替每道防線人工填成本(42 列粗估已證明沒人維護);自動開待辦(沒點名就停已經逼人登記,自動開只會多出噪音項);新的 CI job。

### 2.D 與既有待辦的關係(建議的正本改法)

依據:`governance/backlog/README.md:16`(同根因只有一項,舊編號放 `oldIds`、細節放 `parts`;同一句原話不得在兩個未結項)。以下是建議,協調者定。

| 項 | 判定 | 建議改法 |
|---|---|---|
| BL-341 | 留。完成條件 = 2.0 落地 + 第一次每版核對跑過 | suggestion 的 (A)(B)(C) 三段改成指向 BL-328 / BL-330 / BL-338;G-13 併成它的 part |
| BL-328 | **A 的唯一項**。它的 suggestion 已經寫了原則(「always expand never replace」)與範圍(所有機器產生、給 user 讀的東西) | 標題改成根因句;`parts`:(1) 通則:`@takes-over` + 逐句標記(2.A)(2) 檢視頁骨架與白話(3) `user-view.md`(4) reviewPage 排除理由 |
| BL-330 | **B 的唯一項**(brief 已定) | 標題改成根因句;併入 BL-334(同根因:字表比對,加進 `oldIds`);「誤擋要被看見、列誤擋率」那半句移到 BL-338,帳只建一份 |
| BL-338 | **C 的唯一項**(brief 已定) | 標題改成「每道檢查沒有划不划算的帳,治理花費沒有上限」;`parts`:帳 / 三種發現 / 版預算與上限 |
| BL-335、BL-336、BL-339 | 三項與 BL-311 **同根因**(規則改了,實作它的檢查、技能不跟著改),是 BL-311 逐句表第 4、9 列「還沒對到落地處」的具體內容 | 併進 BL-311 當 `parts`,三個編號進 `oldIds`;三項 evidence 裡 12-07 的 user 原話搬進 BL-311 `source`、用 `--scaffold` 進逐句表(順手收掉 G-02 的三項)。2.A 用到的逐句分段引擎就是原 BL-336 那一段,排在 A 之前做 |
| BL-340 | 不併。根因是「CI 不照改到的檔選 job」,跟「沒有帳」不同;但它的「先量」由 2.C 的帳提供 | `valueGate` 由 `recordOnly` 改 ③(BL-341 的 title 把「CI 全套重跑」列為 user 追問才查出的不合理處);排在 C2 之後 |
| BL-313 | 不併(量具已落地,它是目標原話的 source 所在) | 逐句表:兩段 `pending-merge` 翻成已落地並補核對判定;「不浪費token」那段分出上限的去處 → BL-338;「品質如期」那段仍 open,記 G-09 |
| BL-311 | 留,吸收上面三項 | 六列 `pending-merge` 翻狀態 |
| BL-279 | 不併(根因是觸發模型) | 兩列 `pending-merge` 翻狀態;第 16 列等 2.0 的核對模型紀錄落地後指過去 |
| 不併的同族 | BL-274(放行檢查靠關鍵字猜;進行中,寫入前的閘,有自己的範圍)—— B 的帳要涵蓋它;BL-331(提醒把 AI 推向先答後查)、BL-332(讀錯資料夾)、BL-333(叫 AI 把指令交給 user)—— 根因不是查字面 | 不動 |

「搬 user 原話進 source」那一步要先確認同一句不會同時落在兩個未結項(`backlog.mjs:341–343` 會紅):BL-335 / 336 / 338 / 339 的 evidence 共用同一句 12-07 原話,只能進一項的 source(建議 BL-311),BL-338 留它自己那一句。

---

## 第 3 段:實作清單

### 步驟

大小:S = 一個檔、半小時內;M = 幾個檔加測試;L = 跨模組。驗收指令都在 repo 根目錄跑。

| 步 | 做什麼 | 改哪些檔 | 驗收 | 大小 | 先後 |
|---|---|---|---|---|---|
| S0 | 正本整理(2.D 全表);逐句表 10 列翻狀態 | `governance/backlog/items.json` | `npm run governance:generate && npm run governance:check`;`node scripts/generators/backlog.mjs --brief BL-311 BL-328 BL-330 BL-338` 讀回 | M | **最先**。之後每一包的規格 = 這些項的 `--brief` |
| R | 規則文字一包做完:M10、M7、M37、M32、work-process v12 + 證據檔 + registry、rule-placement 新節、AGENTS.md 5 字、historical-bugs 三段錨例 | `rules/meta-patterns.md`、`rules/work-process.md`、`references/rule-placement.md`(design-system-audit 下)、`AGENTS.md`、`historical-bugs.md`、`governance/planning/` 新檔與 `registry.json`;重蓋宣告的檔(M10 5 處、M7 1、M37 11、M32 14、AGENTS 自主執行 3、work-process 合回點 1) | `node scripts/lib/implements-trace.mjs --who=<檔>#<段>` 列出要重蓋的 → `--stamp-files=` + 各加一行 `@implements-reviewed`;`npm run governance:generate`;`npm run test:gate-reachability`;`node scripts/gates/static/work-process-ssot-invariant.mjs`;`bash packages/design-system/ds-canonical/hooks/check_file_size_budget.sh --check-tree < /dev/null` | M | S0 之後。**單獨一包、不拆**(四條都改同一個檔,拆了會互撞)。注意:`rule-placement.md` 不在「還沒逐段判」名單上,新開的「檢查的帳」一節在同一個 PR 頭要有實作宣告(C2 的程式會宣告),C2 合回前本機這一步會紅,屬預期 |
| G1 | 目標缺口表:新檔、schema、`--check` 四條判定、`--selftest`、README 加一列 | `governance/backlog/goal-coverage.json`、`infra/governance/schemas/` 新 schema、`scripts/generators/backlog.mjs`、`governance/backlog/README.md` | `node scripts/generators/backlog.mjs --check`;`node scripts/generators/backlog.mjs --selftest`(四格弄壞各自紅) | M | S0 之後;可與 R 平行 |
| G2 | 缺口變長要點名、每版核對到期、RS 印一行;順手修 undefined 標籤 | `scripts/lib/defense-health.mjs`、`scripts/tests/lib/test-defense-health.mjs` | `node --test scripts/tests/lib/test-defense-health.mjs`;`npm run -s release:status` 看到「目標缺口:18 個」 | S–M | G1 之後 |
| A1 | 逐句分段引擎搬到共用 lib;`@takes-over` 解析與強制覆蓋;絆線;selftest | `scripts/lib/`(新共用檔或併入 `user-verbatim.mjs`)、`scripts/generators/backlog.mjs`、`scripts/lib/implements-trace.mjs`、`scripts/gates/static/gate-reachability-invariant.mjs` | `npm run test:gate-reachability`(主判定綠 + selftest 四組對照);`node scripts/generators/backlog.mjs --selftest` 仍綠 | L | S0、R 之後 |
| A2 | 第一次套用:先把白話、手機版面兩條補成「給 user 的決策頁」的規則句(附 user 原話出處);檢視頁產生器宣告接手,那一段逐句標(現有 16 句,6 句已有引文) | `skills/propose-options/SKILL.md`、`scripts/gates/static/user-review-page.mjs`、`failure-class-registry.json`(`textOnlyRules`) | `npm run test:gate-reachability`;`node scripts/gates/static/user-review-page.mjs --selftest` | M | A1 之後。產出 = BL-328 的完整待修清單 |
| A3 | 盤點其他接手者,各自管它的是哪幾段規則。已知一個:`backlog.mjs --generate` 寫 `user-view.md`(`scripts/generators/backlog.mjs:22`、`:38`、`:425`)。`compile-stories.mjs` 檔頭寫只印到 stdout 並驗漂移(:2–13),看起來不是接手者(只讀了檔頭) | 只讀;結果寫進 BL-328 evidence | 清單每筆附 檔:行 | S | 隨時可做,唯讀 |
| B1 | 先量:讀 161 那個 session 的對話紀錄,53 次逐次判真擋 / 只改說法;逐支讀判定碼,定 `judges` | 只讀;結果寫 `governance/planning/` 證據檔 | 每支附次數、樣本句、判定 | S–M | 隨時可做,唯讀 |
| B2 | 共同出口 + `[stop:<id>]` 標籤 + `stopChecks` 登記 | `hooks/stop_self_audit.sh`、`hooks/check_propose_discipline.sh`、hook 共用 lib、`failure-class-registry.json`、`hooks/tests/test_stop_self_audit.sh` | `npm run hooks:test -- test_stop_self_audit.sh test_check_propose_discipline.sh`;沒登記的合成檢查 → 紅 | M | R 之後 |
| B3 | 修已知誤擋形狀(含 BL-334);能改查交付物的改 | 同 B2 的 hook 與 `hooks/lib/ask-route.mjs` | 每個形狀一組兩面測試 | M(B1 後才定得準) | B1、B2 之後 |
| C1 | 讀回腳本:讀標籤算擋下帳、每包抓 BL 編號、每包存模型、ledger schema 加欄 | `scripts/tools/agent-token-readback.mjs`、`scripts/tests/tools/test-agent-token-readback.mjs`、`governance/merge-points/ledger.json`(`caps` 與新欄) | `node --test scripts/tests/tools/test-agent-token-readback.mjs` | M | BL / 模型那一半可立刻做;標籤那一半在 B2 之後 |
| C2 | 防線健康列帳 + 三種新發現 + 核對模型比對 | `scripts/lib/defense-health.mjs`、`scripts/tests/lib/test-defense-health.mjs` | `node --test scripts/tests/lib/test-defense-health.mjs`;RS 出現帳 | M | C1、G2 之後(同一個檔,接在 G2 後面做,不平行) |
| C3 | 162 的版預算寫進 `caps`;162 收尾定預設上限 | `governance/merge-points/ledger.json` | RS 的治理佔比行不再是量不到 | S | C1 之後 |
| V | 第一次每版核對(就是 162 的收尾那一次) | `goal-coverage.json` 的 `review`、`gaps` | RS 沒有 `goal-review` 發現 | 一次派工 | 全部之後 |

### 哪些可以平行、哪些會互撞

- 立刻可開、互不相干:**A3、B1**(唯讀)。
- S0 做完後可平行的三條線:**R**|**G1 → G2**|(R 完成後)**A1 → A2** 與 **B2 → B3**。
- 會互撞的手寫檔(161 的教訓,BL-321、BL-322):
  - `failure-class-registry.json`:A2(`textOnlyRules`)、B2(`stopChecks`)、G2(若登記 `frozenListDue`)都要改 —— 三包各改不同的頂層欄位,合回順序固定 A2 → B2 → G2,或由協調者代改。
  - `scripts/lib/defense-health.mjs` 與它的測試:G2 與 C2 —— 排成先後,不平行。
  - `scripts/generators/backlog.mjs`:G1 與 A1(搬 `splitSentences`)—— A1 排在 G1 之後。
- BL-340(CI 照改到的檔選 job)不在這份清單裡,排在 C2 之後,用帳的數字當它的「先量」。

### 每版的定期機制

| 什麼時候 | 誰 | 做什麼 | 沒做會怎樣被發現 |
|---|---|---|---|
| 開工 | 協調者 | 在 `ledger.json` `caps` 寫這一版的版預算(總量、「其餘治理」佔比、理由) | RS 治理佔比行印量不到 → 一項發現 → 合併前停 |
| 每個合回點 | 協調者 | `agent-token-readback.mjs --record`(已有規則,`work-process.md:43`);C1 之後同一次會帶出擋下帳與各包模型 | 已有:缺紀錄的發現(`defense-health.mjs` 檔頭 :13–24) |
| 推最後一輪前 | 協調者派 `reviewerModel`(目前 Fable 5.2),包名 `goal-review` | 重拆目標、答 A / B / C 三題、更新 `gaps` 與 `review` | `review.version` 對不上版號 → `defense-health/goal-review/version-<版號>` → 合併前停;模型對不上 → 同樣是發現 |
| 每次 `release:status` | 機器 | 印目標缺口數、檢查的帳、治理佔比 | 缺口變多沒點名、誤擋過半、連兩版零真擋、佔比超標 → 各一項發現 → 合併前停 |
| 被點名之後 | 協調者交 `/knowledge-prune` | 三選一:改查交付物、放寬、移除 | 下一版的 C 題會查上一版被點名的有沒有處置 |

---

## 自檢(M10 三個維度)

1. **逐句證據**:第 1 段每個數字都對得到「工程對照」的指令或 檔:行;沿用別處數字的(BL-340 的 job 數與分鐘、BL-330 的 53 次、BL-315 的 922)都標了出處、寫明這次沒重量。
2. **結論兩兩相容**:
   - 2.A 要逐句標記,2.C 與 BL-335 說不要一次補完 —— 相容:只有被 `@takes-over` 指到的段與這次改到的段要逐句。
   - 2.B 要少判回覆文字,BL-326 想加一支判回覆的檢查 —— 有張力,已寫明新檢查出生就進帳。
   - 2.0 每版多一次核對,`work-process.md:24` 說不另加審查輪數 —— 那一條管每包;這是每版一次的流程改動,照「迭代」附證據走 v12。
   - 每版核對自己是治理花費 —— 受 2.C 的上限管,預算寫在 2.0。
   - 重蓋宣告的成本(M-rule 四條共 31 處,另 AGENTS 3 處、work-process 1 處)與「檢查要划算」—— 這是把規則併進既有 M-rule 的一次性代價;C 的帳那一節改用同級新節,避開了 54 處。
3. **目標覆蓋**:原話的每一段都落在某一塊(自動永續 → 7;SSOT → 5;品質如期完美完整 → 3、4、8;加速最有效率 → 4;不浪費 token → 2;自我迭代 → 6;永遠符合目標、沒想到的 → 1)。最大的沒手段的塊 = 第 1 塊,排第一。

## 未完成 / 未查證

- 結束前檢查各機制的判定碼沒有逐支讀(只讀了檔頭、Mechanism 13 與 6 兩段)。2.B 的 `deliverable` / `reply-text` 分類是初判,以 B1 的結果為準。
- 161 那 53 次擋下,逐次是真擋還是誤擋:沒判(對話紀錄在本機,這次沒讀)。
- 其他產生器接手了哪幾段規則:只確認 `backlog.mjs --generate` 會寫給 user 讀的檔,管它的規則段沒查;沒有全庫盤點(A3)。
- 上一輪第 4 項(不該看的不給看)的七條漏路、第 8 項(刪與改)的現況:沒重查。
- 凍結名單其餘 38 份各自的閘,擋不擋「同一個 PR 改名單」:沒有逐份查。
- CI 的 job 數、機器分鐘、排隊時間:沿用 BL-340,沒重量。
- 治理佔比上限的初值:沒有三版資料,這份規劃定不出數字(做法見 2.C)。
- 「最佳實務」那一段(每個機制有沒有業界對照)沒有逐項查。
