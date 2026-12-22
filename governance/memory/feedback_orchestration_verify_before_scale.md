---
name: feedback-orchestration-verify-before-scale
description: 多代理 / 長流程的編排紀律:先小樣本實跑 + 兩面對照再放大;量具量不到 = 儀器失效;交接資料不截斷;併行上限;修補不收斂就停下找根因;zsh 陷阱;被擋照 M36(b'');對 user 的數字從 log 擷取(2026-11-18 對抗稽核);交接常備(任何時刻停下都能被別的 session 接手)與額度用法(2026-11-25);指定用哪個模型只在 user 指名的那個主題(2026-12-20)。只寫原則與指標:流程的步驟、門檻、輪數照 rules/work-process.md,數值見當批交接的 settings
metadata:
  type: feedback
---

新的編排做法(工作流程、合回、量具、監看)一律先用 1–2 個樣本實跑並做兩面對照(故意弄壞會紅、還原會綠),證明可行才放大;不准「先放大、靠事後的檢查或 user 抓錯」。流程本身的改動另照 `packages/design-system/ds-canonical/rules/work-process.md`「迭代」。

**Why:** 2026-11-18 一天內同一族的錯換形狀反覆出現:重複量測、量具把沒跑完的 gate 判成通過、比對工具看不到新檔、子代理回報被截在 4000–6000 字(102 個 notDone 沒人接)、相依檢查被截斷而讓前置不成立的包開工、同時開 14 個代理把負載推到 72(逾時假紅、測試卡死 40 分鐘)、zsh 不拆變數 50+ 次、被擋後換寫法照跑、對 user 報了沒從 log 核對的數字(93/93 實為 91/91)。user 原話:「確定所有時間都花得有意義？最有效率同時確保品質完美？」「root cause 是什麼」「你這邊應該是否優先完成所有跟避免浪費資源同時確保產出品質完美的相關任務？這樣到時候接手的帳號就不會跟你一樣白痴亂揮霍了？」。完整稽核在當批交接資料夾 tmp/work-2026-10-13/batch1-2026-11-10/handoff-2026-11-12/ 的 logs/process-audit-2026-11-18.md(tmp/ 不進 repo)。

**How to apply:**
- 量具 / 閘量不到東西 = 儀器失效,不准讀成通過;上線前先證明它該紅會紅。
- 子代理回報、相依條件、待辦一律給全文路徑,不嵌截斷字串;什麼要寫進追蹤、合回怎麼走,照 `rules/work-process.md`(本檔不重述)。
- 同時跑會跑整串檢查的代理有全機上限,看負載再開;上限與負載門檻的數值見交接 state/schedule.json 的 settings(本檔不抄數字)。
- 修補不收斂 → 停下找根因、改設計,不再修表面。本檔不寫門檻:什麼時候算不收斂、審查與再修照 `rules/work-process.md`,當批的停線輪數見交接 state/schedule.json 的 settings。
- shell 陷阱(zsh 才要先 `emulate sh`,bash 沒有這個指令;`<(…)` 的限制)照 `AGENTS.md`「失敗記憶索引」工具靜默陷阱列;管線結束碼先存檔。
- 被權限 / 分類器擋下的處置只照 `rules/meta-patterns.md` M36(b'') 與 `reference_auto_mode_sandbox_boundaries.md` 第三節(本檔不重述)。
- 推送前本機要跑哪些檢查、推送後怎麼讀回 CI,照 `rules/work-process.md`「合回點」(本檔不重述)。
- 對 user 的數字從 log 用指令擷取、時間用台灣時間、預估附算式與量測條件。
- 要交給 user 決定的項目,先逐項對照 `AGENTS.md#canonical-decision-authority` 的集合(含 Human-only boundaries)與發版同意、「# 自主執行 canonical」分權表(security / dependency / supply chain / CI = AUTO),標出類別;不在 ASK 類 = 自主處理,只寫進 commit / PR 說明 / 交接。「新、高風險、沒先例」不等於要問 user;子代理建議「交 user」也要先過這一關(2026-11-18 SEC1 誤列 user 決策項,user:「我又要決定什麼？確定按照工作流程是我要決定的？」)。
- 流程與工具都住在 repo(`rules/work-process.md`「適用」):多包 / 多步工作的步驟、門檻、輪數只照該檔;交接資料夾只放當批的狀態(例如上面 settings 的數值),不是流程規則或工具的來源。
- 本檔就是 repo 版(`governance/memory/`),以本檔為準;Claude home 的同名檔只是由 repo 單向同步出去、可重建的快取(`governance/memory/README.md`「用途」)。

## 交接常備與額度(2026-11-25 加;不屬下面「來源」重建的 11-18 原文)

1. **交接常備**:每做完一包、每個合回點、進入長等待(等 CI、等 user、預期停工)前,當場更新當批的任務總表與 NEXT-SESSION 交接。放在不會被清的地方:repo 工作目錄下不進版控的 `tmp/`,加上已推上去的工作分支;scratch / `/private/tmp` 3 天沒存取會被系統清掉(`reference_deploy_targets.md`「/tmp scratchpad 的壽命」那一段)。交接必含:做完了什麼(commit)、下一步的確切步驟、怎麼驗證(指令)、已定決策與 user 原話、待 user 回覆的題、只在本機的分支備份(`git bundle`)。標準:任何時刻停下,另一個 session 或另一家 provider 照交接就能無縫接手,不必回頭問。
2. **額度**:agent 看不到額度。user 一說剩多少,就照優先序(先 user 看得到的、會被擋住的,再其他)把額度用到約剩 1–3%,不提早停、不囤;快重置時還有剩就用完。因為第 1 條是常備的,停在哪裡都不會遺失。
3. **效率**:派工預算、分診、只驗改到的檔 → `AGENTS.md`「# 自主執行 canonical」的「分診與預算」與 `packages/design-system/ds-canonical/rules/work-process.md`(本檔不重述)。
4. **避免重讀**(2026-12-20 加):同一包從實作、修正到再驗,由同一位代理做到底(修正 / 再驗用 SendMessage 續原代理,不另派新代理重讀規則與檔案);相關的小包併成一包;預算一次給夠,不做到一半交棒給新人;只讀要的段落與摘要,量測原始輸出寫檔不進脈絡;等鎖、等建置用一次阻塞到結束的指令,不輪詢;脈絡超過約 20 萬 token 先寫精簡狀態檔再回報。原因:快取讀取以十分之一折算仍約佔花費八成,每多一位新代理就把同一批規則與檔案再讀一遍(2026-12-19 14:00Z 起 agent-token-readback 實測)。user 原話(逐字)2026-12-20 9ad80e37「而且你他媽要避免重讀的情況發生吧？重讀不就是最浪費token的嗎」。

機械提醒:user 訊息的同一句(以句號、問號、驚嘆號、分號或換行分句;逗號不分句,例「我的額度，還剩 21%」算一句)裡提到額度 / quota,又帶百分比或「重置 / 用完 / 用光 / 快沒 / 剩」→ `packages/design-system/ds-canonical/hooks/check_propose_without_benchmark.sh` 注入一行指向本節;Netlify 等第三方免費額度的子句不算(例「netlify 免費額度 1,000,000 次」)。

**Why:** user 原話(逐字;日期 + session 前 8 碼,出處 = 該 session 的 Claude 對話紀錄):
- 2026-09-29 1920833e「確保所有任務都沒有因為額度用光而被中斷、弄壞或是被遺漏，確保所有任務都有被持續追蹤直到完美收尾」
- 2026-10-21 1920833e「目前額度已經快要用完了 你看要怎麼收尾比較好 看收尾之後能不能讓我叫 codex 在同一個資料夾接手 然後確保接手的人都可以明確知道該做什麼該怎麼做 並明確知道驗證方式」
- 2026-11-05 95de79d8「我他媽因為額度的關係已經好幾個禮拜都沒有發版 就是因為你消耗了超多token每次都沒有把事情做完就用光了」
- 2026-11-17 96d711a5「剩下一小時的額度不瘋狂使用就浪費了，因為一小時後就要重置了」
- 2026-11-17 96d711a5「請你有效率的利用 token,確保品質也確保速度，然後不要浪費在沒有意義的事情上」
- 2026-11-25 99ca762e「還是要按照工作流程規範有效率的運用資源不浪費時間也不浪費token同時確保產出品質完美吧？真的做不完就是把交接文件寫完整寫完美讓其他 session 可以無痛無縫接軌，最好是用到只剩大概 1-3% 的額度就好，這個上一次就講過了，難道沒有在工作規範ssot內嗎？為何還要我一直講？我以後不管在任何 session 應該都不需要再耳提面命吧？」

「1-3%」這個數字只在 2026-11-25 這句找得到原文;前面幾句是這幾點的來源(AI 歸納,非原話):不因額度中斷或遺漏、可被接手、別浪費、快重置就用完。

## 指定用哪個模型:只在 user 指名的那個主題(2026-12-20 加,BL-753 ②;下列三點是 AI 依原話整理,原話在本節 Why)

1. **只用在指名的主題**:user 點名某個模型(例:Fable 5.2 超高算力)時,只用在那一則原話講的那件事;範圍取原話最窄(那一版、那一項、那一種檢查),不外推成「凡規劃 / 凡核對都用它」。
2. **沒指名不用**:user 沒點名的工作不自己挑那個模型,也不寫進任何規則、設定或判定當固定值(派工照當下環境選,見上一節第 2 點)。
3. **住處**:每版目標覆蓋核對「由沒參與這一版規劃的模型做(不指定是哪一個)」→ `packages/design-system/ds-canonical/rules/work-process.md`「合回點」(v24 拿掉 `goal-coverage.json` 的 `reviewerModel`);引原話取範圍 → `packages/design-system/ds-canonical/skills/propose-options/SKILL.md`「引原話或規格行當依據前,先比原題與所在段落(原 Sub-rule 8)」與 `rules/meta-patterns.md` M36 (a)(本檔不重述)。

**Why:** 每一則點名 Fable 的原話都帶著主題(2026-12-20 逐筆查過待辦正本的 source 與非任務標記):BL-279 source[2](12-06,那一版的防線工作;「你可以評估」= 由 AI 評估要不要用)、BL-341 source[0](12-07,回指同一句,講需要最聰明的大腦規劃的地方)、BL-368 / BL-369 / BL-388 source[0](12-09,空狀態相關規則整理)、BL-421 source[0](12-11,那段目標定框架並驗證)、BL-011 source[12](12-15 ad1ba21e「另外我想調整在下一版的那個待辦，表格整個增刪改的部分包括效能應該請 fable 5.2 超高算力檢查驗證並確保效能已經優化到極限」)、下列第 5 則(12-15,0.1.0-beta.167 那一版的目標覆蓋核對;合回後登記為 BL-753 source[7]);其餘提到 Fable 的(非任務標記)是問句、糾正,或 12-19 兩則「確保 fable 5.2 超高算力用在真的需要他的地方」—— 這兩則沒有點名新的主題,協調者當時照 BL-011 source[12] 的範圍做。AI 把 BL-279 source[2]「你可以評估」寫成每版的固定模型(work-process v12),12-15 user 糾正五則被標成非任務、沒落到任何常設規則,12-19 重犯。user 原話(逐字;日期 + session 前 8 碼):
- 2026-12-15 ad1ba21e「為何會有 fable?」
- 2026-12-15 ad1ba21e「你確定我真的是說全部符合條件的地方都要fable?????」
- 2026-12-15 ad1ba21e「你他媽所有我叫你用fable的地方都有一個主題在吧？你他媽有查證過嗎？」
- 2026-12-15 ad1ba21e「我沒有特別叫你用 fable 的主題，你他媽就不用擅作主張吧？我原話從來沒有說過所有以及永遠都要這樣做，而是根據上下文限縮在那個主題的做法吧？」
- 2026-12-15 ad1ba21e「這版的目標覆蓋核對，交給 Fable 5.2 超高算力做」(主題 = 0.1.0-beta.167 那一版)
- 2026-12-19 9ad80e37「我他媽從來沒有說過要指定模型吧？」
- 2026-12-19 9ad80e37「必須要我主動提起才會用fable」

## 品質是前提,其下才求快求省(2026-11-27 加,11-28 補「如期」;下列三點是 AI 依原話整理,原話在本節 Why)

1. **先後**:產出如預期、完整、如期、完美是前提(規格全做、驗證完整);在此之下以最快、最省時間 / 資源 / token 完成。省的只能是沒有產出價值的重工與等待(重跑別人已驗過的、本機重跑 CI 全套、無證據的新戰場、反覆輪詢、超過預算還派工),不能省規格項或驗證;兩者衝突時品質優先。
2. **做法依環境定**:動手前依當下的機器與環境(本機 / 雲端 session、沙箱與權限邊界、可用工具與傳輸、平行能力與共用資源鎖、模型與 effort 設定)判斷最能達成目標的做法再執行;user 給目標,不逐項下指令(與 `AGENTS.md`「Default = autonomous + complete」、mindset #5「不得用問 user 代替工程判斷」同方向)。已知限制與已驗證的解 → `reference_auto_mode_sandbox_boundaries.md`。**user 指定算力照介面字面對照,不自行升級**:低 = low、中 = medium、高 = high、超高 = xhigh、最高 = max(介面標「3.5× 或更多使用量」)。錨:2026-12-01 user 說「用 fable 5.2 超高算力」,協調者派成 max,user:「我不是說用fable 5.2 「超高」算了嗎？為何是最高？」。**預算用滿 = 交棒、不是停工**:派給某代理的預算用到上限,它交出已完成的部分 + 剩餘清單,由協調者照本 session 的 effort 設定把剩下的做完(已完成的不重做);不得以預算為由留半成品。user 2026-12-01 逐字:「「上限 50 萬 token。超過就停下，先交出已經驗完的部分。」不是停下吧？而是由你繼續按照 session 的 effort 設定繼續把把工作完成吧？」
3. **住處**:DS 端 = `AGENTS.md`「# 自主執行 canonical」第一段;產品端同一條 = `scripts/fork-role-sources/AGENTS.product.md`「Seven working principles」第 7 條(改一處必改另一處);派工沒寫預算的提醒 = `packages/design-system/ds-canonical/hooks/check_audit_sample_escape.sh`。世界級(2026-11-27 讀原文 https://dora.dev/guides/dora-metrics/ ):"DORA's research has repeatedly demonstrated that speed and stability are not tradeoffs." / 同頁引 Dave Farley:"the real trade-off, over long periods of time, is between better software faster and worse software slower." / "Teams should make each change as small as possible to make the delivery process fast and stable."

**Why:** user 原話(逐字;日期 + session 前 8 碼):
- 2026-11-26 e3ca5721「確保在以產出品質如預期完整完美為前提之下盡可能加速,不要浪費資源,不要浪費時間,不要浪費token」
- 2026-11-27 e3ca5721「確保這個 repo 的每一個  session 的工作流程永遠都會以產出品質如預期完整完美為前提之下，盡可能地加速且不浪費時間且不浪費資源且不浪費token。上述應該有在工作流程規範內？確保」(原訊息分兩行)
- 2026-11-27 e3ca5721「但每個機器每個環境每個effort 設定都可能有不同的最佳實務，這個要確保在執行目標之前都要先判斷該怎麼做吧？這個應該也有寫進去對吧？應該不是我一個指令一個動作吧？反正我的目標很明確，你就是要看怎樣才可以達到我要的目標」
- 2026-11-28 17e82e93「確保所有任務永遠都以產出品質如期完美為前提盡可能地加速且不浪費資源且不浪費時間且不浪費token」

相關:[[feedback_audit_discipline_full_sweep_deterministic_preflight]]、[[feedback_ai_ground_truth_unreliable_mechanical_primary]]、[[reference_auto_mode_sandbox_boundaries]]

## 來源

2026-11-22 從 session 寫入紀錄重建本檔的經過(哪幾處不是 2026-11-18 原文逐字、為什麼)→ `packages/design-system/ds-canonical/skills/design-system-audit/references/historical-bugs.md`「核心規則與記憶搬出的經過原文」;2026-12-05 起「被擋」那一條改指向 M36(b'')。
