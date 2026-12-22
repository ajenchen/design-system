---
name: Propose discipline (2-in-1 consolidated 2026-05-28) — 中文人話 + file:line cite
description: User 決策 propose 必過 2 規則:(1) 用中文具體人話講(發生什麼/影響/選項 outcome)禁 jargon(2) 含「規定/必配/canonical 寫」claim 必附 file:line cite,沒 cite = 瞎掰自動撤回
type: feedback
originSessionId: 41fa83c2-f951-431e-911e-ed3ceb185903
---
# Propose Discipline — 2 rules consolidated

User 2026-05-15 + 2026-05-27 系列 directives codified per Rule-of-3 absorb principle;原 2 file(`feedback_propose_in_plain_chinese.md` + `feedback_propose_without_cite_fabrication_2026_05_27.md`)合併本檔。

## Sub-rule 1 — 中文人話(原 propose_in_plain_chinese;2026-05-31 擴大至所有 reply)
**Rule**:propose 給 user 拍板的決策必用中文具體人話講,禁術語 jargon。**2026-05-31 擴大**:不只 propose —— **所有給 user 的 reply / 清單 / summary** 都必繁中人話。User 看不懂英文,整段/整句英文 = reply 對 user 無效 = 白做。唯一例外:不可避免的識別碼(檔名 / token 名 / commit hash / 指令)出現時必緊跟中文解釋。工具輸出(CI log / git output)要引用 → 摘成中文重點,禁貼原始英文 dump。**做事中途插的文字 user 都看得到**(2026-11-15):只寫 user 需要知道的(發現的問題、要 user 決定的、做完的結果),一律中文;沒有必要的進度句不寫。user 原話「為何你他媽又一直回覆我英文？到底要我教你幾次？」「若是沒必要讓我知道的垃圾訊息，你評估真的是垃圾，那就不用讓我看到吧？」;機械 = 同一支 hook 的中途文字檢查。
**Anchor(2026-05-15 + 2026-05-31)**:05-15 user verbatim「已經跟你說過任何要我決策的東西請講具體人話,為何又跟智障一樣講人聽不懂的話呢? 我們 infra 不是應該已經有規定了嗎? 到底要如何避免你又這樣智障?」(本條起點;出處 `governance/archive/memory-retired/2026-05-28-consolidate/feedback_propose_in_plain_chinese.md:26`,已拿掉原檔粗體;下方 Format 的「發生什麼 / 影響 / 選項結果」三段不是原話,是 AI 寫進原檔的整理【AI 推導】,同檔 :19-22);05-31 user verbatim「你他媽問題後面一長串英文是怎樣?我看不懂英文」。
**Anchor(2026-07-18,第 3 次犯 — 這次是工具/開發術語)**:user verbatim「幹你娘可以講中文嗎?不是講過了?」。整個 session 一直裸夾 `tsc / build:lib / typecheck:stories / preflight / smoke / commit / merge / tree clean / branch / grep / playwright` 等**工具與開發術語**(前兩次抓的是 DS 術語,這次是 dev/工具術語,同一 failure mode)。→ 工具/指令名也算 jargon,必翻中文。**必翻對照**:
- tsc/build/typecheck →「程式碼(型別)檢查」;preflight →「發版前總檢查」;smoke →「頁面實跑測試」
- commit/tree clean/merge/branch →「存進版本紀錄/沒有未存改動/合併回主線/分支」
- grep/rg/playwright/screenshot/gate/verified/done →「全庫搜尋/自動化瀏覽器測試/截圖/把關/驗過了/做完了」

**Format**:`### 決策 N:<一句話標題>` → **現況**(目前行為,人話)→ **影響**(不改/改了會怎樣)→ **選項** A/B/C 各附後果 → **我推** X 因 Y。
**禁止**:`L1-L7` / `canonical` / `primitive` / `SSOT` / `consume` / `traits` / `M-rule` / `cva` / `tier` / `tokens` / `wrapper` 等內部術語 propose 內裸用。翻譯:canonical/primitive/SSOT/spec →「主檔或標準寫法/共用零件/單一資料源/規格檔」;consume/traits/tier →「沿用/行為類型/層級」;tokens/wrapper →「設計變數/外殼」。
**Mechanical enforcement**:`packages/design-system/ds-canonical/hooks/check_propose_discipline.sh` r1(2026-06-11 merge)由 provider adapters 接入，結束前會擋三種:最後一則回覆以英文為主(程式碼、路徑、網址以外的英文字 ≥ 30 且多於漢字一半,r1-reply,`check_propose_discipline.sh:276-282`)、要拍板的回覆有一行只列內部代號沒有中文說明(r1-codes,`:283-293`)、做事中途的文字以英文為主(r1-mid,`:188-195`)。**沒有術語偵測**:原本「要拍板的回覆術語 ≥ 10 個 → 只出聲提醒」那段 2026-12-20 照 `hooks/README.md` 第 5 條退場(重播誤報 32%–46%,BL-760);中文語法夾術語、英文不到 30 字的拍板回覆,機器不擋,只靠下方「How to apply」4-test 第 (1) 題送出前自查。拿上面「禁止」與「必翻對照」的字逐字比也不行(BL-806 判定不設檢查):規格核對者 2026-12-20 重播 254 則要拍板的回覆,96 則會中,而抽到的那一則中的是必寫的範圍代號 —— 規則准許「識別碼後面緊跟中文解釋」,字樣比對分不出裸用與有解釋的。

## Sub-rule 2 — file:line cite(原 propose_without_cite_fabrication)
**Rule**:propose 含 claim「規定 / 必配 / canonical 寫 / spec 說 / 文件規定」必附 inline file:line cite。沒 cite = 視為瞎掰,自動撤回。
**Format**:`**現況 + cite**:per <file>:<line> 「<逐字引文>」 → <推論>`
**禁止**:「DS canonical 規定 X」/「spec 寫 Y」/「per 規範 Z」沒 cite;「per memory」也不算 cite(memory 不是 SSOT,需指向 spec.md / code)。
**Anchor**:2026-05-27 user verbatim「誰跟你說的?」— 我曾 cite「caption + muted SSOT 規定」但 grep `semantic.css:49` 是 use-case 描述非 rule。建議 propose 全 retract。
**Mechanical enforcement**:同一 canonical hook 的 r2 由 provider adapters 接入，偵測 propose pattern + canonical claim 但無 file:line cite → BLOCKER。

## How to apply
每次 propose / 列 option 前 inline 跑 4-test(per M18 Q0):(1) 0 jargon?(2)「規定/必配」claim 有 file:line?(3) A/B/C + outcome?(4) 有「我推」+ 理由?任一 NO → 自動撤回,不送 user。**被 Stop hook 擋下之後(2026-11-28)**:只補一句更正(哪一句改成什麼),不把整則回覆重發 —— 被擋的那則 user 已經看到,整則重發 = 同樣的內容送兩次、擋幾次就重複幾次;根本解是第一次就照 Sub-rule 1(中文)、Sub-rule 2(cite)與 stop_self_audit Mechanism 13 該不該問(同句寫合法 scope id 與出處,AGENTS.md#canonical-decision-authority)寫好。user 原話(2026-11-28,逐字):「為何妳現在的回覆都要重複很多次？一直傳重複的訊息給我？root cause ?」

## 對齊原則
M18 Q0(本 rule 是「人話」+「cite」的具體化)/ M22 benchmark cite mandate / mindset #1 不取巧(用 jargon、沒 cite 都是取巧)/ Linux kernel patch 每 claim cite source。
## Sub-rule:選項題最終訊息必自包含(2026-06-11 第 2 次 mobile 摺疊事故)
**Rule**:turn 的「最後一條訊息」若要 user 拍板選項,必須**完整重述每個選項的人話說明 + 建議 + 理由**,禁止「選 (a) 還是 (b)」引用前文 — 手機 app 會摺疊訊息中段(tool call 之間的文字),user 只看得到最後一條。
**Anchor**:2026-06-11 R2 拍板題 6/8 完整說明寫在中段、結尾只剩「選 (a) 還是 (b)」→ user 截圖怒「叫你解釋然後又沒解釋」(同 2026-06-10 沙箱三步驟事故同 failure mode)。
## Sub-rule:URL 必獨立成行、後面不准黏任何文字(2026-06-12 第 2 次警告)
**Why**:URL 跟中文/括號黏在同一行,auto-linker 會把後綴吃進連結或讓 user 手機上點不準。User verbatim:「我不是警告過你不要再把連結混入其他文字了嗎?這樣我他媽要怎麼直接點進去正確的連結??」(前次警告 + 2026-06-12 再犯:`...netlify.app(Netlify 建置 2-3 分鐘)`)。

**How to apply**:任何 URL 一律單獨一行、行內只有 URL 本身;說明文字放上一行或下一行。Markdown link 形式 `[文字](url)` 也行,但裸 URL 絕不與其他字元同行。

## Sub-rule 3 — user 以問句結尾必正面回答(2026-08-09)
**Rule / How to apply**:固定規則住 `packages/design-system/ds-canonical/skills/propose-options/SKILL.md`「回覆與決策頁紀律」「問句必正面回答,禁虛構矛盾(原 Sub-rule 3)」,本條只留原話、錨例與為什麼(2026-12-06 搬出)。

**Anchor(2026-08-09)**:user verbatim「我他媽每次以問句結尾,你他媽經常都不正面回答,難怪你會經常不知道結論到底是什麼啊,我問你好不好、行不行,你難道就不能腳踏實地好好評估正面回覆嗎?」+ 同則「到底是誰說這裡衝突了?我他媽沒說過這裡衝突吧?你提及此又說其實沒衝突是什麼意思?浪費我的時間?」。

**Why**:不正面回答會造成**結論漂移**——user 以為講定了,AI 沒登記成結論,下一輪就被當未決題重辯。與 [[meta-patterns]] M10 sub-rule「已成立的結論必須當場登記進總帳」是同一個 failure 的兩端。「禁虛構矛盾」屬既有錯誤類型「自己製造矛盾(加戲)」。

**Anchor(2026-12-07,BL-331;固定規則住同一 SKILL 段的下一節「一題只答一次」)**:161 收尾對話裡,AI 答完 → 推播 → 用 Yield 原地等 CI 2–3 分 → 回來把同一題重寫一遍,連三題;另一題先答「對」才去查。user verbatim「所以同一個問題要分兩次答覆我是合理的嗎？那我到底要相信哪個？為何不能有效率地一次給我最正確的答案不要囉嗦？」+ 下一則「Root cause是什麼？」(原文在待辦正本 BL-331 evidence[0])。
**Why**:兩條提醒一起把 AI 推向「沒查證先下結論、查完再補一段」—— 問句注入寫「先回一句(答案、或要怎麼查)」,AI 選了先給沒查過的答案;結束前「開頭 400 字沒表態就警告」沒有「要查證的題目先查再答」的例外。加上答完原地等背景工作、回來重述。兩段說法不同時 user 不知道該信哪一段,第二段又多花等待與額度。 **Anchor(2026-12-16;固定規則住同一節「一題只答一次」第 4 點,機械面住那一節的「機械面」)**:0.1.0-beta.168 協調者的回覆被結束前檢查(M13 / r2 / M10 / M6)擋下後把整則重送,推播之後又接一段重述,同一則內容給了 user 2–3 次。user verbatim「為何同樣的內容要重複傳給我那麼多次？工作規範有允許這樣嗎？？？」

## Sub-rule 4 — 規則改動必附「具體情境 → 具體結果」表(2026-08-09)
**Rule**:任何版位／互動規則的改動,**不得只寫機制**。必須同時附一張表:**列出具體情境,逐格寫出直接答案**(會不會 X / 會不會 Y / 使用者看到什麼 / 關掉回到哪)。寫完機制就交出去 = 逼 user 自己推,而且推不出來就得一題一題戳。

**Anchor(2026-08-09)**:改完「一律疊加、不分類」之後,我寫了整段機制說明,卻沒有回答最直接的問題「從 agent 點的預覽到底會不會蓋住 agent?會不會重置舞台?」。user verbatim:「你他媽你腦袋真的有清楚嗎?那 Ai agent 點下去的預覽modal到底是會不會蓋住 Ai agent?還是重置舞台?你他媽話都講得不清楚,難怪規格書寫得跟屎一樣…你到底要怎樣才能強迫自己思考周到?每次都要我一個一個戳?」

**Why**:機制正確 ≠ 讀者能推出結果。規則交錯時(疊加/重置/幾何/來源)人腦要同時持有四個維度才推得出一格答案——那是作者的工作,不是讀者的。

**How to apply**:改規則 → 立刻自己跑 6-10 個具體情境 → 每格寫**直接答案**(會/不會,不是「依 X 而定」)→ 表放在規則正上方或正下方。**表跑不出來 = 規則還沒定完,不准交。** **數值寫畫面上看到的(2026-11-28)**:講間距 / 尺寸給 user 時,寫畫面上量得到的值,連清單、元件自帶的內距一起算,不只寫改到的那一層;錨:把 Popover 主體內距 12 → 0 寫成「0/0」,清單外層還自帶上下 8,畫面其實是 12/12 → 8/8,user 原話「但裡面不是還是有8/8嗎？」。

## Sub-rule 5 — 提「建 token」前必先過 token-system.spec.md「判斷流程」(2026-09-16;2026-11-17 指標改住處)
**Rule**:任何提案或回覆出現「建 token / 立成 token / 新 token」,必先逐題貼出 `packages/design-system/src/tokens/token-system.spec.md`「判斷流程」的答案(第 0 題 (a)(b)(c) 哪一條成立、第二個讀者是誰;第 1、2 題分類;命名照 `rules/ui-development.md`「Token 命名 4 條硬規則」),沒貼 = 撤回。(當年的 README「新增 token 的 criteria」段已併入該處,README:3 改指 token-system.spec.md。)
**Anchor(2026-09-16)**:工具列搜尋框下限 160px,我憑 M17「三處以上要抽出來」直接寫「四處消費所以立成 token」,沒讀 README、沒提名字;user:「為何你這次又沒有仔細全盤查證 ds 的 token 建立守則??」。真相:消費者只有四支示範、零元件,該抽 `stories-helpers/` 零件不是 token。
**Why**:M17 是 token / primitive / utility 三選一,我把它預設成 token;README 早寫明消費者定義,缺的是提案前的強制對照(AGENTS.md 任務導航表「新增 token」列本來就要求先讀)。

## Sub-rule 6 — 題目交給 user 之前必過四道篩(2026-09-25)
**Rule**:任何一題要列給 user 決定前,逐題回答四問,任一題答「是」就**不准問**,改成直接照答案做或直接收掉:(1) user 已經說過的原則推得出答案嗎?(例:「點擊範圍跟看得到的範圍對齊」→ 按鈕之間的空隙不可能算點到);(2) 世界級其實一致嗎?(一致就照做,不叫選擇題;例:選單按下就開 —— Radix 與 React Aria 同為按下開,React Aria 原始碼註解 "For consistency with native, open the menu on mouse/key down");(3) 現行規格已經寫明而且沒壞嗎?(例:側欄列按下不變化,規格明文);(4) 是已經發版、跟這次任務無關的舊事嗎?**研究清單上的題目 ≠ 要問的題目**,轉交前必過篩;題目也要寫成「畫面上看得到什麼 → 要你選什麼」,禁止只給代號。理由:一題假議題的代價是 user 對所有決策的信任。
**Anchor(2026-09-25)**:把一份 AI 自己寫的研究題單(F 模型 D3)原封轉給 user,四題裡三題早有答案、一題是已發版的舊事。user:「你是認真在問我這個問題？你為什麼會認為可以？」「你他媽為何現在才在問我這個問題？世界級的設計在這裡是有分歧嗎？你他媽是真的有理由另闢那麼多新戰場嗎？」「這個早就決定拍板了，你他媽可以不要拿已經發版的東西再來問我嗎？除非跟這次的任務有關，否則不要在那邊翻舊帳，明明就發版了」。

## Sub-rule 7 — 給 user 的決策頁一律開新的,只放「要你決定」與「要你看」(2026-10-27)
**Rule / How to apply**:固定規則(新頁、兩類內容、判讀四類、「要你看」範圍、查證頁範圍、基準圖審核頁、不等 CI)住 `packages/design-system/ds-canonical/skills/propose-options/SKILL.md`「回覆與決策頁紀律」「給 user 的決策頁:開新頁,只放「要你決定」與「要你看」(原 Sub-rule 7)」,本條只留原話、錨例與為什麼(2026-12-06 搬出)。
**Anchor(2026-10-27 10:43)**:user verbatim(原訊息分三行)「到時候按照工作流程規範把真的需要我決策的東西以及需要我看的」「整理成一份新的 artifact,不要混在舊的內容」「避免造成我的閲讀負擔」。
**Why**:舊確認頁 v1→v10 一路追加,已答與未答混在一起,user 每次都要重讀全部才找得到新題。
**「要你看」的範圍(2026-11-06 補)的出處**:「每張「之後」圖附量到的數字對規則」那一條是【AI 推導】(舊交接 A36、查無 user 原話;BL-034),只放圖不附數字 = 要 user 自己量。**查證頁 / 對照頁 / 研究頁同一條範圍(2026-11-28)**的 user 原話(逐字):「「留白規則的對照頁」沒有因為新規則改變的不用給我看，不要有重複，確保給我看的真的是要給我看的」
**Anchor(2026-11-06,user 看到「要你看」第 60 題)**:user verbatim「我看到第60題了，我他媽覺得很奇怪，為何單純文字改動也要截圖讓我比對？光為了文字改動而進行截圖這件事就十分奇怪了，結果還要我比對？且非範例的文字部分的內容的版面調整也十分minor，確定token有用在刀口上？ 文字內容的部分不就確保描述有SSOT沒有矛盾即可嗎？你要我看圖面的變化幹嘛？浪費我的token也浪費我的時間欸」(同則後段講備註題怎麼處理,此處不引)。同批第 10 題留言:「Dialog 的設計規格的範例拿掉的脈絡是什麼？你這樣去脈絡化解釋這些東西，我他媽怎麼看得懂？」→ 每項帶脈絡。**Why**:這條 11-06 只寫在暫存筆記,沒進 repo;11-10 第 1 批的代理提示詞就漏了「文字改動只做一致性檢查、意思變了改列決策題」與四道篩。寫在這裡,之後產「要你看」頁的人讀得到。
**基準圖審核頁同一條(2026-11-17 補;不等 CI 2026-11-29 補)**:規則見上方指向那一節第 5 點。背景:重拍審核包只要有一個像素不同就列為可核准(`scripts/tools/apply-approved-baselines.mjs`);用審核包的「舊基準圖 vs 新圖」判斷這次 PR 改了什麼,會把舊基準圖落後的差異也算進來。
**Anchor(2026-11-17)**:第一版審核頁列了 106 張。user verbatim「然後不要給我看我不需要看的東西」「我只需要看元件或是範例本身或是 ssot 有動到的部分,我不是都一直強調ssot嗎？」「其他storybook上輔助說明的文字之類等完全不影響消費者的調整應該不需要我再次檢查吧？那些東西你自己檢查確認就好了吧？」→ 改版剩 22 張 / 6 組。2026-11-29(協調者排成 CI 跑完才出頁)user 逐字「所以圖還會變？如果圖不會變的話到底為何不先給我看？工作流程規範？」→「不等 CI」。

## Sub-rule 8 — 引 user 原話或規格行當依據前,先比「它回答的那一題 / 它所在的段落」不是比「關鍵字」(2026-10-28;2026-11-15 補範圍與效率版;2026-11-24 補規格行與子代理的題目框架)
**Rule / How to apply**:固定規則(原題比對、範圍取字面、規格行放回所在段落、子代理引文與待決題、效率版五點、Mechanism 8b)住 `packages/design-system/ds-canonical/skills/propose-options/SKILL.md`「回覆與決策頁紀律」「引原話或規格行當依據前,先比原題與所在段落(原 Sub-rule 8)」,本條只留錨例與為什麼(2026-12-06 搬出)。
**Anchor**:一週內三犯 —— 09-18「因為視覺就是要在各種情況營造對稱感吧？」(講 DatePicker 兩張月曆)被套到容器底部;04-29 cell 問句被標成定案;09-04 D12「按鈕可能已經蓋到了表格的捲軸，但點按鈕仍應該觸發按鈕的事件」(講 z-index 高於表格的浮動鈕)被套到側欄自己的捲軸蓋自己的列鈕,還據此改了全 DS 捲軸行為。user 10-28:「我不太明白你最近為什麼都要把我之前的話去脈絡化來解讀」「root cause是什麼？」
**Why**:「每個改動都要附 user 依據」的規矩,讓找依據的人去語料裡搜關鍵字湊引文;脈絡稽核只比對主題字眼(按鈕 / 捲軸),沒比對情境條件;主 session 又直接轉述子代理結論。
**Anchor 2–4(2026-11-15 / 2026-11-24 兩則,第四至六犯:原話範圍讀寬、規格行、子代理的題目框架)**:原文與 user 原話 → `packages/design-system/ds-canonical/skills/design-system-audit/references/historical-bugs.md`「核心規則與記憶搬出的經過原文」。
**效率版的由來**:user 11-15 第二則要的平衡 —— 不去脈絡化,也不浪費 token(五點本文見上方指向)。規格行這一款為何不做機械檢查(2026-11-24 評估)→ 原文在上一行指的同一段。**重評(2026-12-20,BL-753 ⑦;12-19 重犯:子代理交件寫「要 user 對這一張說可以改」(Rating 尺寸對照基準圖),協調者沒查 DS 既有立場就轉問 user;user 原話「這是什麼東西？確定按照工作規範是要問我的？沒有圖？」)**:11-24 的結論照舊 —— 「規格行放回所在段落讀」本身仍是 AI 要做的事,不做機械檢查(那次量過用字判不準)。這次重犯的路徑不是引錯規格行,是把子代理的待決題原樣轉給 user;那一步有兩個交件物可判,改成機械擋在轉問之前:① 回覆裡屬產品取捨(product-ui-ux-decision)的問句,同段要「DS 查過:」與「它改的規格:<spec 檔>:<行>」(或「段名」),寫不出 → 擋、提示改 AI 自查(`packages/design-system/ds-canonical/hooks/lib/ask-route.mjs` changedSpecProblem;本機 1874 份對話紀錄 25368 則回覆重跑,新擋 1 則,那則確實沒寫它改的規格);② 子代理草稿標 askUser 的項,證據同一句要有「DS 既有立場:<檔>:<行>」與「為什麼收斂不了:」,沒有 → merge-point --check-draft / --apply 紅並指名那一項;報告裡請 user 決定的句子只列出、不擋(用字判,在 0.1.0-beta.168 的 168 份交件 / 核對報告上抓到 72 件、0 件寫了立場,抽看 12 件是描述句、否定句(「沒有交給 user 決定的事」)與表格列,擋了就是誤擋;`scripts/gates/static/merge-point.mjs` userAskProblems)。

## Sub-rule 9 — token 只花在 user 要的任務上:沒證明是問題不開新戰場、決議過或要你先忽略的不翻冷飯(2026-11-04;同晚兩次更正)
**Anchor**:user 2026-11-04 23:16 原話「請確保你沒有沒來由另開新戰場且也沒有把以前決議過或是明確要你先忽略的事情又重新拿出來冷飯熱炒浪費我的時間也浪費我的token,確保你他媽把所有token都用在真的要你做的任務上 我他媽已經連續好幾個禮拜token都被你用光結果任務都沒做完」。**更正 1**(11-04 23:45 記入):user 23:40 原話「並不是說完全不能另開新戰場，我他媽上面講得很明確吧？要有條件的開，確認真的是問題才開，且若已經做了且確定有合理的理由，你確定要全砍？」。**更正 2**(11-05 00:05 記入,撤回 AI 23:50 自己加的一句:既有、已發布的樣式跟規格對不上也不翻案、不問):user 原話「你他媽這是什麼因噎廢食？？？？？跟規格對不上肯定是要翻案要修的確保ssot不是才是最重要的目標嗎？？？？？？且之前的設計或許真的可能有問題啊，可以在我要求 deep audit或是特別針對某部份研究時去深入研究啊 針對這個問題的處理的問題，我認為就只是針對某些地方的對比度的檢查可以先從寬 而不是叫你完全耍廢忽視真的是問題的問題欸」。出處:`tmp/work-2026-10-13/ssot-consolidated/memory-rules-rescued-2026-11-03.md:30`、`:33`、`:34`(11-04 只寫進 home 快取 `feedback_token_budget_scope.md`、沒進 repo,開 session 的記憶同步會把它蓋掉;本條是 repo 版。token 帳見 `tmp/work-2026-10-13/MASTER-TODO.md` §0c)。
**Rule**(AI 依上面三段原話整理、已含兩次更正,不是 user 逐字):每項先標來源(user 要的 / 交付必需 / AI 自己發現的)。AI 自己發現的分三類 —— ① 已實測或重現、違反既有規格、看得到的錯或讓 CI 誤判 → 做;② 已經做完而且理由成立 → 保留,不為了省 token 全砍;③ 只是待查 / 核對 / 讀回、沒證明出過問題的工具改良 → 不開,只記。**程式跟規格對不上 = 照修,不管多舊**;重開 user 拍板過的設計本身好不好,只在 user 要求深度稽核或指定研究那一塊時;某些地方的對比度檢查先從寬(錨例:有色 Tag 淡底字),仍追蹤、不忽視。列題給 user 前先查 user 是否說過「先忽略 / 維持 / 照你建議」(查法照 Sub-rule 8 效率版)。跨 provider 的獨立 / 對抗審查只在明確要求時設(AGENTS.md「Independent second opinion」);多包工作的審查照 `packages/design-system/ds-canonical/rules/work-process.md`;代理一段只做一件事,結果寫檔、回覆只回結論。
**How to apply**:價值閘、審查幾輪、實作 / 審查分工與本機 / CI 各跑什麼,照 `packages/design-system/ds-canonical/rules/work-process.md`(本條不重述);小修正能擴既有閘就擴,不每項新寫一支閘。**待辦給 user 看只列「user 要的」(2026-11-28)**:整個 repo 的待辦唯一住處 = `governance/backlog/items.json`(規則與錨在同資料夾 `README.md`,`scripts/generators/backlog.mjs` 守;給 user 看的是產生的 `user-view.md`,只列 user 交代的與要 user 拍板的;交接資料夾只寫 BL 編號,不複製);AI 自己發現、不改產品／UI／UX SSOT 的工程項照上面的分類與價值閘自己做完,不列給 user。錨(user 2026-11-28 14:1x,逐字;⏎ = 換行)「反正整個repo的待辦都整理乾淨，同一個root cause的不要重複，你自己發現然後自己列的任務，那些不動 ssot ui/ux的就是照你建議自己逐步修好，⏎⏎真的判斷要讓我看到的就是按照建議的排序讓我看」。錨:user 2026-11-28 原話「感覺上面很多都是你自己發現然後自己列的任務，那些不動 ssot ui/ux的就是照你建議自己逐步修好，我根本沒有想要深入看到那些東西，那些對我就是雜訊，反正你就是自動會處理完就好，不要我耳提面命」;同日「Table優化的部分肯定有，之前在其他session就有明確要你列成待辦，而且上一次你也是忘記你有列過，你他媽到底把它放到 repo 哪裡去？是否有一堆東西都是這樣？」(表格一次到位升級只記在交接資料夾,開新資料夾時兩度沒搬)。

## Sub-rule 10 — user 看過的東西要改 → 出新的成品;要 user 看的畫面直接截圖放進新成品(2026-11-25 / 2026-11-26)
**Anchor**:user 2026-11-25 逐字「你之後要改我看的東西請用新的成品」(決策總帳 NEW-ARTIFACT 列);2026-11-26 對話逐字(問句)「你要不要把要我看的畫面直接截圖給我放在新的成品看就好？應該沒有很多吧？」(`tmp/work-2026-11-25-backup/notes/decisions/round7-answers.md:10`;之後預覽檢視改成截圖成品)。
**Rule**:user 已經看過的頁面(決策頁、說明頁、研究成品、確認頁)只要內容要改,一律出**新的成品(新網址)**,不在舊頁上改、不沿用舊網址重新發布;要 user 用眼睛判斷的畫面,直接截圖放進那份新成品,不叫 user 自己開預覽站去找。Sub-rule 7 管「決策頁放什麼」,本條管「改的時候用哪一份」,兩條一起用。**Why**:在舊頁上改,user 分不出哪些是新的、得整頁重讀(同 Sub-rule 7 的 v1→v10 教訓);叫 user 自己開預覽找畫面,多花 user 的時間。**How to apply**:發布前先問「這個網址 user 看過嗎」—— 看過就換新檔路徑;截圖只放這次要 user 看的那幾張(範圍照 Sub-rule 7「要你看」),頁上寫明是哪一份舊頁的後續。
## Sub-rule 11 — 下游 / 消費者回報一律走收件分流,不照單全收(2026-11-27)
**Anchor**(兩則 user 原話,逐字;出處 = 2026-11-27 DS 對話 session e3ca5721,第一則 00:39 全文,第二則 14:04 是那則訊息的最後一段):「這些問題不應該照單全收對吧？你應該要仔細評估並確實查證到底是否是真的問題，是bug就自動修一修，會影響 UI/UX的SSOT才交給我決策，確保言簡意賅具體人話說明，然後問題要有整理過，不要有重複或是可以舉一反三就能夠推導出來的問題」;「請確保這個 repo 接收到所有下游或是消費者的問題都會仔細研究查證確保是真正的問題，若是 bug 就自動修正，若跟 UI/UX SSOT 有關的問題才給我決策，並確保所有問題都不重複，要改的或要決策的都有確保是 root cause，可以無腦推斷可以不用再重複要我確認，確保 ds repo 接收到任何回饋永遠都會這樣做，我們應該已經有定義類似工作流程規範了，你看我上述說法是否合理，合理的話就確保」。
**Rule**:流程本體 = `packages/design-system/ds-canonical/skills/consumer-feedback-triage/SKILL.md`(本條不重述);機械觸發 = `packages/design-system/ds-canonical/hooks/check_propose_without_benchmark.sh`「第四件事」(另一個 session 傳來、像回報的訊息 → 注入指向,不擋)。**Why**【AI 推導】:repo 正本原本只有實作與審查(`rules/work-process.md`)和問 user 的題目怎麼篩(本檔 Sub-rule 6–10),「收件 → 逐條查證 → 分類 → 根因 → 去重」這一段只住在交接資料夾的單批成品裡,每批靠當下的人記得。
