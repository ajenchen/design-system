# 待辦正本(整個 repo 唯一住處)

> **錨(user 2026-11-28 14:1x,逐字)**:「反正整個repo的待辦都整理乾淨，同一個root cause的不要重複，你自己發現然後自己列的任務，那些不動 ssot ui/ux的就是照你建議自己逐步修好，⏎⏎真的判斷要讓我看到的就是按照建議的排序讓我看」(⏎ = 原訊息換行)。同日更早:「確保整個 repo 的待辦都有統一管理」;14:3x:「確保那些待辦都是有查證過確認在當前狀態下依然是真的問題就好」。

## 四個檔

| 檔 | 是什麼 | 誰改 |
|---|---|---|
| `items.json` | 正本:每一項待辦(user 交代的、要 user 拍板的、AI 自己發現的、下游回報的) | 手改(Edit 逐項改),改完跑 `npm run governance:generate` |
| `user-view.md` | 給 user 看的那份:只列 user 交代的(`user-directed`)與要 user 拍板的(`user-decision`),照 `order` 排,AI 自己處理的只印一行總數 | `scripts/generators/backlog.mjs --generate` 產生,**不手改** |
| `goal-coverage.json` | 目標缺口表(BL-341):user 的目標由上往下拆成幾塊(`blocks`,`quotes` = 目標原話的逐字片段,原話本身只住 `goal` 指的那一項 `source`;`goal.frame` = 整句的主幹,只准原話開頭到第一段塊引文之前那一段),每塊列它要量的每一樣(`components`,BL-421:`quote` 逐字取自 `from` 那一行或那則原話、`measure` 寫可重現的數法),每一樣要嘛有現有手段(`means`,檔:行)、要嘛有缺口(`gaps`,每個缺口指向接手的未結待辦)。缺口數只准縮、新增要點名(`release:status` 防線健康的目標缺口行,`scripts/lib/defense-health.mjs`);每版推最後一輪前由 `reviewerModel` 重拆一次,結果寫回 `review` 與 `gaps`(`packages/design-system/ds-canonical/rules/work-process.md`「合回點」)。`scripts/generators/backlog.mjs --check` 驗:欄位合 schema、塊的原話片段逐字、八塊的片段合起來蓋滿目標原話(標點、連接詞除外;沒蓋到的段列出)、每個組成逐字在出處而且有手段或缺口(兩者都沒有 = 掉了)、每個缺口掛在它那一塊的某個組成上並指向存在且未結的待辦(已結 → 紅:補上了就刪缺口,沒補上就換去處)、手段的檔在 repo 且行號在檔內 | 每版覆蓋核對(包名 `goal-review`)手改,改完 `npm run governance:check` |
| `../../infra/governance/schemas/backlog.schema.json`、`goal-coverage.schema.json` | 欄位規格 | 改欄位時才動 |

## 規則(`scripts/generators/backlog.mjs --check` 守,在 `npm run governance:check` 裡跑)

1. **只有這裡**:交接資料夾(`tmp/**`)、規劃文件、規格、程式註解都不另列待辦 —— 交接資料夾只寫 `BL-編號`;規格的「待 user 決定 / 待決 / 待定」那一句必須帶 `BL-編號`(題目與狀態住這裡,規格仍是畫面的正本);程式的 `TODO` / `FIXME` 註解必須帶 `BL-編號`。新建檔名像 TODO / TRACKER / OPEN-ITEMS / backlog / 待辦 的清單檔:已提交的會讓檢查紅(歷史 reference 檔列在 `scripts/generators/backlog.mjs` 的允許清單),寫入當下由 `enforce_home_charter.sh` 擋(只在有本正本的 repo 生效)。
2. **同一個根因只有一項**:同根因的舊編號放 `oldIds`、細節放 `parts`;未結項的 `rootCause` 不得重複,同一句 user 原話不得出現在兩個未結項。
3. **user 類要有原話**:`user-directed`(user 交代之後要做)與 `user-decision`(要 user 拍板的產品／UI／UX 真取捨,`scope` = `product-ui-ux-decision`)必附 `source`(逐字原話 + 日期 + 出處)、`order` 與 `orderReason`。沒有原話的不得標這兩類 —— AI 判定要問 user 但還沒問過的,標 `engineering` + `askUser: true`,下一份決策頁一次問,問了有原話再改類別。
4. **AI 自己發現的**(`engineering` / `consumer-report`)必附 `valueGate`(① 看得到的錯 / ② CI 紅或弄壞既有 / ③ user 要求 / `recordOnly` 只記)與 `suggestion`(建議做法),由協調者照 `packages/design-system/ds-canonical/rules/work-process.md` 分批自動做,不進 user 的視圖。**編號大於 BL-438 的**這兩類(規則上線後新登記的)另附 `goalLink`:它對到 `goal-coverage.json` 哪一塊的哪個組成(`{ block, component }`),對不到寫 `{ none: 理由 }`;對到的組成沒有任何現有手段(= 目標缺口)時,未結項不得標 `recordOnly`,而且要寫進那個組成的缺口列(`--check` 守;BL-421 (2),起因:BL-420 的目標缺口被登記成只記)。舊項不追溯。
5. **未結項要有查證**:`open` / `in-progress` / `blocked` 必附 `verifiedAt`(查證時的 commit 短碼)與 `evidence`(檔:行,或指令與輸出)。查不到、已修好、前提已不在的不收進來。`done` 必附 `doneRef`(版號或 commit),`dropped` 必附 `droppedReason`;做完改狀態,不刪項。
6. **給 user 看之前先重跑查證**:`node scripts/tools/verify-backlog.mjs governance/backlog/items.json` 重跑有 `verifyCmd` 的項(輸出含 `fixedSignal` = 已解);沒有 `verifyCmd` 的照 `evidence` 人工核對一次。已解的先改成 `done` 再產生視圖、再給 user。
7. **做過的事當場回寫**(`scripts/gates/static/backlog-reconcile.mjs`,CI 必跑):PR 裡任何 commit 訊息提到未結的 `BL-編號`,同一個 PR 就要改到正本的那一項(做完 → `done` + `doneRef`;做了一部分 → 標題與證據改成只剩什麼;只是查過 → 至少更新 `verifiedAt`)。這個 PR 新增或改過的未結項,`verifiedAt` 一律寫查證時 **origin/main** 的 commit —— 分支 commit 在 squash 合併後查不到。已推的 commit 訊息寫了不是待辦的 `BL-` 字樣(例:測試夾具的合成編號)不改寫歷史,由同一個 PR 後面的 commit 加一行勘誤 `Backlog-Id-Errata: <commit 短碼> <BL-編號…> <理由>`(只放行那個 commit 的那幾個字樣;正本真的有的編號不能勘誤掉;格式與判定在該檔檔頭,BL-321)。錨(2026-12-01):0.1.0-beta.154 發版訊息寫了 BL-004、正本沒回寫,下一個 session 把做完的週 / 日 / 議程當成沒做列給 user;user:「行事曆各種檢視不是已經做完了嗎？若是的話，你他媽是否又沒有自動自主整理待辦事項？root cause是啥？又沒按照工作規範整理？」

8. **user 明示暫緩 / 不用管的,不得再來擾亂**(`userHold` 欄位,schema 與 `scripts/generators/backlog.mjs --selftest` 守):user 說過「先不決定 / 之後再說 / 不要做 / 不用管」的項,把那句原話寫進 `userHold`(日期 + 逐字 + 出處),狀態只能是 `blocked`(暫緩)或 `dropped`(不做),不得 `askUser`;給 user 的視圖不列進表格,只在最後一行列編號;user 自己提起才拿出來。範圍取 user 原話的字面(M36 / `feedback_propose_discipline.md` Sub-rule 8),不得自行擴大。錨(2026-12-01):BL-010 user 11-26 說「先不決定,之後再說」,下一輪仍被排進決策研究;user:「確保所有真的該做的都沒有遺漏 也確保已經做完的或是我明示不用管的不要來擾亂」。**已定案、user 說不要再問的事也照這條登記**(`dropped` + `userHold`),而且**同一個根因不得換一個編號重開**(`--check`:未結項的 `rootCause` 等於任何帶 `userHold` 的項 → 紅;`--decisions` 會在題目後面列出「不得再問」的根因,出題前先對一次);審查或 a11y 閘冒出的發現碰到已定案的事 = 不是必修、不出題。錨(2026-12-01):類別色實心底的前景(綠色配白是基準,user 2026-11-26 定)被以 WCAG 3:1 為由重新列成決策題,還連帶叫實作者把勾選框改成另一套配色;user:「我他媽不是已經說過 tag 那題了嗎？ green 6 配白色是可以接受的，對比對大於這個的就是一樣邏輯，你他媽不要再來給我亂」。
9. **決策頁只從正本出題**:給 user 拍板的題目一律取自 `node scripts/generators/backlog.mjs --decisions`(未結、沒卡住、沒有 `userHold` 的 `user-decision` 與 `askUser`)。研究中冒出的新題先登記成 `askUser`(或 user 有原話時 `user-decision`)再出題;做完、不做、暫緩的進不了這份清單。

10. **做完的對到變更帳本**(`scripts/generators/backlog.mjs --check` 與 `--selftest` 守;寫法:`packages/design-system/ds-canonical/references/props-naming.md`「解掉的待辦編號」):`done` 且 `doneRef` 是版號的項,`packages/design-system/ds-changes.json` 那一版要有條目帶 `backlog: ["BL-編號"]` 寫到它(那一節已發布 → 下一版用勘誤補登),或那一版或之後的 `noVisibleChange` 寫 `{ backlog, reason }`(沒有畫面 / API 變化);帳本寫到的編號必須是 `done`、版本對得上。產品端的 `governance:check` 拿這份對照擋還留著的暫時做法(`// @ds-workaround BL-編號: 理由`)與還在等的列。錨(2026-12-01,BL-066):workspace 回報 0.1.0-beta.151 / 153 已修的事,下游的列與暫時做法到 157 才發現 —— 帳本整份只出現一次待辦編號。

11. **user 類的原話逐句覆蓋**(`quoteCoverage`;`scripts/generators/backlog.mjs --check` 與 `--selftest` 守):`user-directed` / `user-decision` 的 `source` 每一句逐字、照順序列成一列 —— 不准併句、拆句、換字。切句照 `scripts/lib/sentence-segments.mjs` 的 `splitSentences`(`scripts/generators/backlog.mjs` 與 `@takes-over` 逐句覆蓋同一支)(Unicode UAX #29 句界的子集:句末問號 / 驚嘆號 / 句號與換行 `⏎` 之後斷,半形句點不斷;出處與唯一的偏離寫在函式上方)。每一列標一種狀態:`landed`(落地處 `檔:行` + 錨點逐字片段,錨點要在那個檔裡;`tmp/` 交接夾不算落地處)、`out-of-scope`(理由 + 去處 BL 編號:要存在、不是自己、沒有 dropped)、`pending-merge`(落在還沒合回的包,`planned` 寫預定檔)、`open`(還沒對到落地處)、`split`(見下)。每一種狀態都可以帶 `reason`,`--brief` 一律印出。
    - **一句有幾個要求,每一個都有落地處或去處,才能標 `landed` / `out-of-scope`**;只做到一部分就分段:`split` + `parts`(每段 = 這一句的逐字片段 + 自己的狀態,照順序、不重疊,段與段之間只准剩標點與空白 —— 機器驗得到漏了哪一段)。沒有包處理的那一段照實標 `open`、理由寫「沒有包處理」,不得併進別段的 `pending-merge`,合回時才不會整句被改成已落地。
    - 未結項:表要在、句子要齊,`landed`(含分段)要驗得過,其餘可以是 `pending-merge` / `open`。
    - `done`(與沒有 `userHold` 的 `dropped`):每一列(與每一段)都要 `landed` 或 `out-of-scope`,而且每一列有規格核對的判定 `review: { verdict: "做到", by: "<核對報告 / 模型>" }`。
    - **核對怎麼用這張表**(`packages/design-system/ds-canonical/rules/work-process.md` 第 1、2 點):規格基準 = `--brief` 的輸出(user 類:原話逐字 + 本表;其餘類:該項全文),不得只用派工單、title / suggestion 或任何 AI 摘要 —— 摘要會把原話縮窄,實作與核對都跟著窄。核對報告第一張表 = 本表逐列判定(一句一列,不併句、不換字),再判派工單其餘項目;協調者照報告寫回各列 `review`(`by` 記核對報告與模型)。
    - **哪些是機器驗、哪些靠人**:CI(`governance:check` 的 backlog 一段)驗得到 —— 句子齊、逐字、照順序;落地處的檔在 repo 追蹤、錨點在檔裡、行號在檔內;去處存在且沒 dropped;分段沒漏字;做完的項沒有待合回 / 未落地、每一列有「做到」。派工時擋得到(`check_audit_sample_escape.sh`,Agent / Task / Workflow 派工)—— prompt 與它指到的 `tmp/` 交接檔(`.md`,路徑以空白、引號、括號或「、,;:。」隔開都讀得到)裡,寫了 `--brief` 的那一行指定第幾列、又沒寫「全文」。驗不到、靠人 —— 用 SendMessage 續派、改寫成摘要不提 `--brief`、第幾列寫在別一行,或交接檔不在 `tmp/`、路徑含空白、份數或大小超過 hook 檔頭寫的上限(靠協調者);核對報告有沒有逐句判(靠核對者);`review` 是不是照報告寫(`by` 是自由文字,靠協調者);錨點那一段是不是真的做到那一句(靠核對者);user 說的話有沒有逐字進 `source`(靠登記的人,見 BL-314)。
    - 不需要表的:engineering / consumer-report、`0.1.0-beta.161` 以前做完的歷史項(doneRef 是 commit 的歷史項逐項列在 `HISTORICAL_COMMIT_DONE`)、user 說不做的(`dropped` + `userHold`)。
    - 加新項、補一則原話:`node scripts/generators/backlog.mjs --scaffold BL-xxx` 印出逐字句子(已有的列保留狀態)。派工單只寫 BL 編號並附 `node scripts/generators/backlog.mjs --brief BL-xxx` 的輸出**全文**(任何一類都印得出),不另寫規格摘要、不指定只看其中幾列 —— 這包只負責其中幾列時另寫一行「負責第 N 列」,規格仍是全文(錨:BL-502,派工單只給第 20–21 列,實作者看不到 source[6])。
    - 錨(2026-12-07,BL-314):BL-279 的原話「此外，同一項領域的檢查等內容是否都要確保有足夠SSOT?這樣所有檢查等才能最新？」被設計草稿縮成「門檻數字讀 spec / token」,規格核對又拿 AI 的對照表當基準,縮窄一路沒人抓到。user:「其實這次的任務我本身就有要求要SSOT，我甚至忘記我5/27有提過類似要求，我是昨天的時候跟 AI 講了以下原話，接著AI把他整理進去了待辦，所以可能是AI沒有強調到SSOT?」

12. **user 類項上的判定逐則點名原話**(`decisions`;`scripts/generators/backlog.mjs --check` 與 `--selftest` 守,BL-502):協調者在 user 類項上下判定 —— 接受偏離標竿、改或留舊行為、結構取捨、自己定或交 user —— 寫成該項 `decisions` 的一筆:`id`(D1、D2…)、日期、誰判、題目、判定,與 `sourceChecks`:本項**每一則** `source` 一列,判「相關」(引那一則的逐字片段 `quote`、寫怎麼守 `how`)、「無關」(寫理由)或「衝突」(兩則以上原話相拉、協調者不選:引片段、寫理由、`to` = 交 user 的未結 `user-decision` 或 `askUser` 項)。判定還靠別項的原話時(例:BL-481 source[2])加一列帶 `item`。user 拍板之後把「衝突」照答覆改判「相關」。工程項上的判定若依據 user 類項的原話,記在那一項(`refs` 寫工程項編號)。evidence 只寫一行指過去:「判定紀錄 D<n>」。`--brief` 把判定紀錄印在逐句覆蓋表後面(AI 的判定,不是規格基準)。
    - 機器驗:每筆判定點名本項全部原話(少一則、重複、不存在 → 紅;user 補一則新原話,每筆判定都要補判那一則);相關 / 衝突的片段逐字在那一則裡;衝突的去處存在、是交 user 的項、還沒做完;2026-12-14 之後(2026-12-15 起)user 類項的 evidence 寫了「協調者判定 / 決定 / 拍板 / 裁示 / 答」卻沒指到存在的判定紀錄 → 紅(字樣取自正本實際用過的寫法;沒寫日期的照驗)。靠人:判得對不對(相關判成無關、怎麼守寫得空泛)由規格核對逐列看;換個說法寫判定、不用上述字樣的抓不到。
    - 錨(2026-12-14,BL-502):協調者在 BL-011 上一天三個判定(Tab 順序、表格結構採甲、BL-483 的 Space 時機)都沒有逐則對該項全部原話 —— 結構採甲只引了實作者的量測,漏了 source[6]「標竿訂好之後就是直接照著跑」。user:「…是否除了這邊之外，你也犯了相同類似的錯誤？應該要確保都有謹記我當初的原話的目標，然後判斷到底要不要遵守，對吧？」

## 怎麼加一項

取下一個號(`BL-` + 三位數,不重用)、照 schema 填(user 類的 `quoteCoverage` 用 `--scaffold` 產生,見第 11 條)、`rootCause` 先在現有未結項裡找 —— 找到就併進那一項(舊編號加進 `oldIds`),找不到才新開。改完 `npm run governance:generate`,再 `npm run governance:check`。

**user 追問才查出的,加一條標記**(目標缺口 G-13,BL-341):這一項是 user 追問、糾正之後才查出來的(不是 AI 自己先發現的),`evidence` 加一條整條等於 `found-by/user-followup` 的字串(寫在敘述裡不算)。`npm run release:status` 防線健康的「user 追問才查出」一行照這個標記與收到那天分版數,只印不擋;收到那天 = `source` 最早的日期,沒有 `source` 才依序取 `evidence` 第一個完整日期 —— 資料夾名裡的不算(備份資料夾 `wip-2026-11-25-backup/` 的 2026-11-25 是建資料夾那天),檔名裡的照算(下游原文存檔 `consumer-feedback/2026-12-05-….md` 的日期就是收到那天),都沒有 = 分不了版、照實印。算法 = `scripts/lib/defense-health.mjs` `userFollowupCount` / `itemReceivedOn`(下游回報趨勢的「新收」同一個判法)。
