---
name: propose-options
description: Auto-invoke when listing options / 建議 / 候選方案,或做給 user 看的決策頁、檢視頁、待辦視圖之前。每個選項先過自檢(問題真的存在 / DS 既有寫法 / ≥ 3 家世界級 / SSOT 住處 / 下游 / 議題全對應),沒過的不當選項給。不適用:user 已明說要做什麼、純說明現況、直接修 bug。
---

<!-- _generated: canonical provider skill projection; source: skills/propose-options/SKILL.md; provider: claude; do not edit this adapter view. -->

<!-- provider-binding: profile=repository-legacy-surfaces-v1; provider=claude; strategy=generated-binding-header; assumptionCount=2; assumptionFingerprint=sha256:13927565dd57d3bc827a95fa37ab32fbc265c7e50194ff8cb8b634f3d4c87118; evidence=packages/governance/canonical/providers.json#claude -->

## Provider binding contract

This canonical workflow contains a committed inventory of legacy assumptions. Resolve them exactly as follows; an unavailable resolution or inventory drift is `ADAPTER-BLOCKED`:

- `provider-identity`: Treat historical provider names as provenance labels, never as the current runtime identity.
- `provider-surface-path`: Resolve legacy repository paths through generated views while treating ds-canonical as the semantic owner.

> **Product-role projection(build 自動)**:本 skill 的執行步驟已只保留本 product repo 實際存在的指令。DS-author-only executor 會被改寫為 browser/manual/product-CI 等價驗證,不得在 product 中嘗試不存在的腳本。
<!-- @implements node_modules/@qijenchen/design-system/ds-canonical/rules/meta-patterns.md#M18 「列 option / 建議前必 inline 跑 **Q0 Pre-ASK self-verify problem 真存在**」 -->
<!-- @implements AGENTS.md#每次任務前的 6 條 mindset 「提建議也算定 pattern,給 option 必對照 DS canonical + ≥3 家世界級,**禁憑印象列部分家**」 -->
<!-- @implements AGENTS.md#自主執行 canonical 「**Propose 前自驗**:propose／列 option／宣稱發現「問題」前照 `propose-options` SKILL Q0(M18)」 -->

# /propose-options — 提案前自檢

**目的**:Claude 對 user 提建議、列選項前,**先跑下面的自檢題**,沒過的不當選項給 user 選。依據:user 質問「為什麼會給錯誤建議?如果我答應了會直接執行嗎?」—— 平台沒有「回覆送出前」的事件可掛 hook,所以靠本 skill 在提案當下跑(AGENTS.md mindset #1 / #2 / #5 / #6 在提案時的落地)。

## When to invoke

**要跑**(不靠 user 提醒):
- 寫「Option A / B / C」「選 A / B」「3 個方向」這類列表,或「c. d. e.」候選清單
- 寫「建議做」「該做」「提議」
- 寫「你同意我就做 X」這類提案
- 選項底下還有子選項:每一層各跑一次;疊到 3 層以上,AI 先把題目重整再列【AI 推導 2026-12-23】

**不跑**:
- user 已明說要做 X → 直接做
- 純說明現況,沒有要選
- 直接修的 bug,沒有選項 → commit 訊息仍寫一句根因

---

## Workflow(每題必過,缺一就 reject 此 option)

每個選項過以下每一題,答案寫進「Workflow Output Format」那張表。沒過的不列成選項,每一個另寫一行「查過不建議:<原因>」,user 看得到擋掉了什麼。

### Q0 — **Pre-ASK self-verify problem 真存在**

**問**:這個問題真的存在嗎?(錨:曾一次丟三題給 user 拍板,查完三題都不是問題 —— 規格已寫完整、零件早就全用上、現況是有意的設計。user 白花時間,之後的題也不敢信。)

**先查四件**(少一件就不准提):
1. 全庫搜尋:「該改的 X 元件」真的沒用那個零件嗎?(`rg "<primitive>" node_modules/@qijenchen/design-system/src/components/<X>`)
2. 讀相關 spec.md:現況是不是規格寫明的有意設計、例外或合法分支?是 → 「改 A 比較統一」不成立。
3. 讀實際用到它的地方:同一種寫法已在 ≥ 3 處正常運作 → 它就是現行標準寫法,不是問題;規格寫了該換的除外(程式跟規格對不上就照修,見「token 只花在 user 要的任務上(原 Sub-rule 9)」)。
4. 反問:user 答 A 之後要動哪幾個檔?每個檔真的有問題,還是我假設的?

**過了才能提**:
- 兩種題都要:問題所在的 檔:行(大範圍搬遷逐一列出要動的);選項含「不動(理由)」,而且查過它不是逃避
- 說現況「錯」的題:附證明「現況違反規格」的規格段落
- 規格沒寫、要 user 選的題:問 user 的 product-ui-ux-decision 題,同段寫「DS 查過:<spec 檔>:<行>」,列出查過、確認沒有答案的 owner spec(查到答案就照它做,不問)。那幾行是不是真的沒答案要自己讀(錨:疊在遮罩上的元素能不能點,`dialog.spec.md`「並存」早有答案,卻兩次丟給 user)

### Q1 — M8 World-class benchmark
**問**:≥ 3 家世界級設計系統 / 框架有同樣做法嗎?寫出具體實作名、API 或文件網址;不到 3 家 = 還沒成熟,不列成選項。
例:✅「Polaris IconButton padding-free / Atlassian button-iconOnly p:0 / Material UI MuiSvgIcon flex-shrink:0」 ❌「感覺合理」

### Q1' — **M23 DS internal canonical 優先 grep**
**問**:顏色、尺寸、間距、字級、狀態、名稱這類決定,先搜過 `node_modules/@qijenchen/design-system/src/tokens/` 與近親元件的 spec / tsx 嗎?DS 已經有 → 照它,Q1 的外部對照只當輔證;沒搜就搬外部做法 = 沒過。
錨:箭頭圖示照 Ant 等 5 家用淡色,蓋掉 DS 內 icon-only Button 預設的 neutral-9,user 糾正 4 輪。

### Q2 — M17 SSOT 必可傳播
**問**:動到的規則有程式能用的單一來源嗎(token / 共用零件 / utility)?只多寫一行 markdown、沒有東西會擋 = 沒過。
例:✅「新 utility class `ICON_ONLY_BASE`,兩個元件 import」 ❌「spec 寫一行,未來誰記得就好」

### Q3 — Rule-of-3 SSOT placement
**問**:同一件事現在寫在幾處?≥ 3 處 → 選一個主人,其他改一行指標;還要新增一處完整描述 = 沒過。

### Q4 — M10 下游吸收
**問**:加了這個之後,哪些既有規則 / 記憶 / 案例可以拿掉?有重疊但要並存的,寫出範圍差在哪;只加不減又沒檢查過 = 沒過。

### Q5 — Issue list 100% mapped
**問**:計畫或選項改版時,user 提過的**每一點**都對到這一版的步驟 / 選項嗎?沒對到的逐條標 `done` / `folded into Step X` / `informational(無實作)` / `dropped(原因)` / `pending`;默默漏掉 = 沒過。

---

## Workflow Output Format

給 user 的題目用選擇題工具問,寫法照下面「要 user 在選項間拍板」;沒有工具時才照「中文人話」的 **Format** 寫。下面的自檢表 AI 自己填、自己留著,不貼給 user;欄名與內容都寫人話,不寫 M 編號與內部術語:

```markdown
| 選項 | DS 現有寫法 | 世界級(≥ 3 家) | 規則住哪、誰會擋 | 重複幾處 | 可以拿掉什麼 | 對到你提的第幾點 | 結論 |
|---|---|---|---|---|---|---|---|
| A | 已有 X 變數,照它 | Polaris / Atlassian / Material 同一做法 | 抽成共用樣式,兩處引用 | 不新增 | 3 條重複說明 | 1、2、4–8 | **推薦** |
```

**改版計畫時另附完整對照表**(只列新步驟,user 會看不到原本那一點去哪了):

```markdown
| # | 你提的(照提出順序) | 處理 |
|---|---|---|
| 1 | <user 原文 issue> | Step X / informational / dropped(reason) |
```

---

## 回覆與決策頁紀律(固定子規則;user 原話與錨例住 governance/memory/feedback_propose_discipline.md 同名 Sub-rule,DS repo 專用;使用端照本段做即可)

### 送出前四問(原 How to apply)
**規則**:提案或選項送出前逐題自問,有一題答否就先改好、不送:(1) 沒有術語嗎?(2) 說「規定 / 必配」的都附 檔:行 嗎?(3) 每個選項都並排寫了優點與缺點嗎?(4) 寫了我推哪一個和理由嗎?
**數字與時間**:對 user 講的數字用指令從紀錄擷取,時間用台灣時間,預估附算式與量測條件。

### 中文人話(原 Sub-rule 1)
**規則**:propose 給 user 拍板的決策必用中文具體人話講,禁術語 jargon。不只 propose —— **所有給 user 的 reply / 清單 / summary** 都必繁中人話。User 看不懂英文,整段/整句英文 = reply 對 user 無效 = 白做。唯一例外:不可避免的識別碼(檔名 / token 名 / commit hash / 指令)出現時必緊跟中文解釋。工具輸出(CI log / git output)要引用 → 摘成中文重點,禁貼原始英文 dump。**做事中途插的文字 user 都看得到**:只寫 user 需要知道的(發現的問題、要 user 決定的、做完的結果),一律中文;沒有必要的進度句不寫。
**必翻對照**:
- tsc/build/typecheck →「程式碼(型別)檢查」;preflight →「發版前總檢查」;smoke →「頁面實跑測試」
- commit/tree clean/merge/branch →「存進版本紀錄/沒有未存改動/合併回主線/分支」
- grep/rg/playwright/screenshot/gate/verified/done →「全庫搜尋/自動化瀏覽器測試/截圖/把關/驗過了/做完了」
**Format**:`### <要決定的那一件事,一句話>` → **現況**(一句)→ **選項表**(一個選項一列,優點與缺點並排;缺點含代價與風險;「不做」也是一列【AI 推導】)→ 標出**我推**哪一個、為什麼 → 最後一段只放要他回答的那一句;產品取捨題在同一段後面接一行出處(決策類別、DS 查過、它改的規格),檢查只認同一段。其他內部做法與規則名稱不寫,除非會影響他選哪一個。
**禁止**:`L1-L7` / `canonical` / `primitive` / `SSOT` / `consume` / `traits` / `M-rule` / `cva` / `tier` / `tokens` / `wrapper` 等內部術語 propose 內裸用。翻譯:canonical/primitive/SSOT/spec →「主檔或標準寫法/共用零件/單一資料源/規格檔」;consume/traits/tier →「沿用/行為類型/層級」;tokens/wrapper →「設計變數/外殼」。

### 說「有規定」必附 檔:行(原 Sub-rule 2)
**規則**:propose 含 claim「規定 / 必配 / canonical 寫 / spec 說 / 文件規定」必附 inline file:line cite。沒 cite = 視為瞎掰,自動撤回。
**Format**:`**現況 + cite**:per <file>:<line> 「<逐字引文>」 → <推論>`
**禁止**:「DS canonical 規定 X」/「spec 寫 Y」/「per 規範 Z」沒 cite;「per memory」也不算 cite(memory 不是 SSOT,需指向 spec.md / code)。

### 選項題的最後一則訊息必自包含
**規則**:要 user 拍板選項的那一則完整回覆(推播後那一句、被擋後的更正不算,但要寫明選項在上一則),必須**完整重述每個選項的人話說明 + 建議 + 理由**(用選擇題工具時寫在題目與選項說明裡),禁止「選 (a) 還是 (b)」引用前文 — 手機 app 會摺疊訊息中段(tool call 之間的文字),user 只看得到最後一條。

### 網址獨立成行
**規則**:任何 URL 一律單獨一行、行內只有 URL 本身;說明文字放上一行或下一行。Markdown link 形式 `[文字](url)` 也行,但裸 URL 絕不與其他字元同行。

### 要 user 在選項間拍板,用結構化選擇題工具
**規則**:凡要 user 在產品選項間拍板,一律結構化選擇題(題目裡寫 target 名;要改元件檔的題目點名要改的檔、直接問「用哪一個」,題目那一句不寫「要不要 / 是否 / 建議」—— 寫了,核准就對不到要改的檔;建議與理由寫在選項裡),不用散文列選項再等 user 打字。每個選項的說明寫「優點…;缺點…」,現況與出處寫進題目(檢查只看題目);正文不另放選項表(手機會摺疊呼叫工具之前的文字)。做了決策頁也一樣:頁面給 user 看,選擇仍用這個工具收。為什麼:選項與 user 選的那一個會一起進對話紀錄,核准對得到是哪一題。這個環境沒有選擇題工具時,才用文字列選項,寫法照上面「中文人話」的 Format 與下面各節。

### 題目交給 user 之前必過四道篩(原 Sub-rule 6)
**規則**:任何一題要列給 user 決定前,逐題回答四問,任一題答「是」就**不准問**,改成直接照答案做或直接收掉:(1) user 已經說過的原則推得出答案嗎?(例:「點擊範圍跟看得到的範圍對齊」→ 按鈕之間的空隙不可能算點到;手機寬的樣子不出題,照 `node_modules/@qijenchen/design-system/ds-canonical/rules/ui-development.md`「以桌機為準,不為手機另做」;顏色與對比的題,用到的 token 正確就維持現狀、不問,token 用錯才修 —— user 2026-12-30「有正確使用 token的情況下以後就不要再問此類問題」);(2) 世界級其實一致嗎?(一致就照做,不叫選擇題;例:選單按下就開 —— Radix 與 React Aria 同為按下開,React Aria 原始碼註解 "For consistency with native, open the menu on mouse/key down");(3) 現行規格已經寫明而且沒壞嗎?(例:側欄列按下不變化,規格明文);(4) 是已經發版、跟這次任務無關的舊事嗎?規格跟 user 說過的話相反 → 照「引原話或規格行當依據前…」最後一段判,查不出先後才問。**研究清單上的題目 ≠ 要問的題目**,轉交前必過篩;題目也要寫成「畫面上看得到什麼 → 要你選什麼」,禁止只給代號。理由:一題假議題的代價是 user 對所有決策的信任。 第 (1) 問含「這一題 user 已經回答過」:多台同時工作時,答覆可能在別台、或送出了還沒進到對話,出題前先讀各台的訊息清點 —— DS repo 專用:先請各台重跑 `scripts/lib/session-asks.mjs --out=`(那份檔只收到產生的那一刻,user 之後又說的話不在裡面,所以每次出題前都重跑),再跑 `node scripts/lib/session-asks.mjs --before-asking=<BL 編號> <各台的 user-asks.json>`,決策頁產生器用 `--asks=` 走同一支判定;user 問「你還沒回我的有哪些」、或批次收尾時,跑同一支的 `--ledger=`,把列在「有問句,還沒回他」的逐則先回;使用端自己翻各台對話。(2026-12-22,BL-839)

### 提「建 token」前先貼判斷流程(原 Sub-rule 5)
**規則**(DS repo 專用):提案或回覆出現「建 token / 立成 token / 新 token」,先逐題貼出 `node_modules/@qijenchen/design-system/src/tokens/token-system.spec.md`「判斷流程」的答案(第 0 題 (a)(b)(c) 哪一條成立、第二個讀者是誰,第 1、2 題分類,命名照 `node_modules/@qijenchen/design-system/ds-canonical/rules/ui-development.md`「Token 命名 4 條硬規則」)。沒貼就撤回。M17「三處以上要抽出來」是 token / 共用元件 / 工具函式三選一,不預設成 token。

### 改規則必附「具體情境 → 具體結果」表(原 Sub-rule 4)
**規則**:任何版位／互動規則的改動,**不得只寫機制**。必須同時附一張表:**列出具體情境,逐格寫出直接答案**(會不會 X / 會不會 Y / 使用者看到什麼 / 關掉回到哪)。寫完機制就交出去 = 逼 user 自己推,而且推不出來就得一題一題戳。
**做法**:改規則 → 立刻自己跑 6-10 個具體情境 → 每格寫**直接答案**(會/不會,不是「依 X 而定」)→ 表放在規則正上方或正下方。**表跑不出來 = 規則還沒定完,不准交。** **數值寫畫面上看到的(2026-11-28)**:講間距 / 尺寸給 user 時,寫畫面上量得到的值,連清單、元件自帶的內距一起算,不只寫改到的那一層。

### token 只花在 user 要的任務上(原 Sub-rule 9)
**規則**:每項先標來源(user 要的 / 交付必需 / AI 自己發現的)。AI 自己發現的再分三類:
1. 已實測或重現、違反既有規格、看得到的錯或讓 CI 誤判 → 做;能擴既有檢查就擴,不每項新寫一支。
2. 已經做完而且理由成立 → 保留,不為了省 token 全砍。
3. 只是待查、核對、讀回,沒證明出過問題的工具改良 → 不動工,只在待辦 `governance/backlog/items.json` 記一列(DS repo 專用:`valueGate` 填 `recordOnly`)。

程式跟規格對不上就照修,不管多舊。user 拍板過的設計本身好不好,只在 user 要求深度稽核或指定研究那一塊時才重開。某些地方的對比度檢查先從寬(例:有色 Tag 淡底字),仍追蹤、不忽視。列題給 user 前先查 user 是否說過「先忽略 / 維持 / 照你建議」。新檢查或新量到的數字跟 user 已定的事衝突 → 照定案登記成已知,不重問(檢查變紅不算新事實);有新事實才問,題目第一句寫「你之前定過…」,不擴大原定的範圍。AI 自己發現、不改產品／UI／UX SSOT 的工程項自己做完,不列給 user。

### user 看過的頁要改就出新的成品(原 Sub-rule 10)
**規則**:user 已經看過的頁面(決策頁、說明頁、研究成品、確認頁)只要內容要改,一律出**新的成品(新網址)**,不在舊頁上改、不沿用舊網址重新發布;要 user 用眼睛判斷的畫面,直接截圖放進那份新成品,不叫 user 自己開預覽站去找。例外:他正在看的那一頁,已定案的題在原頁拿掉(下面「給 user 的決策頁」),只准拿掉題目,留下的題目一字不改(標題裡的件數照改)。「給 user 的決策頁」那一節管「決策頁放什麼」,本條管「改的時候用哪一份」,兩條一起用。
**做法**:發布前先問「這個網址 user 看過嗎」—— 看過就換新檔路徑;截圖只放這次要 user 看的那幾張(範圍照下面「給 user 的決策頁」第 2 點「要你看」),頁上寫明是哪一份舊頁的後續。拿掉定案的題(DS repo 專用):重跑產生器時加 `--removes-from=<上一份頁檔> --same-url=<那一頁的網址>`,再帶同一個網址發布;多一題、改到內容,或題目以外的字多了(件數除外),產生器不出頁、發布時也擋。

### 問句必正面回答,禁虛構矛盾(原 Sub-rule 3)
**規則**:user 訊息以「好不好 / 行不行 / 可以嗎 / 對吧 / 是不是 / 不是更 X 嗎」結尾 = 要一個裁決,不是要一段分析。第一句先給「是 / 不是 / 有條件的是(條件是什麼)」,再展開理由與代價;鋪陳分析卻不表態、或反問回去 = 違反。要查證才答得出的,這一句放在查完那一次答覆的開頭,查證前只說怎麼查(下一節第 2 點)。禁自己虛構一個矛盾再自己否掉(「這看起來衝突…其實不衝突」):有疑問直接問,沒疑問就別提。
**做法**:真的無法表態,明說「我還缺什麼才能判」,不用分析填充。表態成立的結論當場登記進總帳(meta-patterns M10「自檢不得只做單句層級」)。
**寫的當下自查(機器不判;字樣判不準,2026-12-20 退場,BL-760)**:送出前看回覆第一句 —— user 問的是「是不是 / 可不可以 / 好了沒」,第一句就要讀得出是、不是或有條件的是(「還沒,…」「部分是」「你說得對」都算);寫 user「拍板 / 決定 / 看過」當依據的句子,同段要引得出原話(meta-patterns M36(a)),請 user 決定的句子(「要你拍板」)不算歸因。

### 一題只答一次:不先給沒查過的結論、不查完再補、不答完原地等(2026-12-09,BL-331)
**規則**:同一個問題只給一次答覆;兩段說法不同,user 不知道該信哪一段。
1. 答得出的直接答,第一句就是答案。
2. 要查證才答得出的:第一句只說要怎麼查,不先給結論;查完再一次給答案。
3. 答完就結束這一輪,不再重述已答過的內容。還在跑的背景工作(CI、子代理、背景指令)完成時平台會叫醒你,那時只報新的結果;不在答完之後原地等(例:Yield 這類等待工具)、等完回來再寫一次。
4. 被結束前檢查擋下時,只送改過的那幾句,開頭標明是更正(例:「更正上一則第 2 點:…」);沒有要更正的,只寫「同上一則。」。沒改到的句子不重送:被擋那一則 user 已經看到了。推播分兩種:
   - 檢查擋下、說你少了一則推播:被要求推播時只呼叫推播。回覆不重寫。
   - 平常自己要推播:推播一律放在回覆最後:先寫完回覆再推播,推播之後只留一句(不超過一行),不再接一段重述。(2026-12-16,0.1.0-beta.168)
**機械面(只在 DS 作者 repo;產品 repo 不裝這幾支檢查,四點都靠寫的當下自查)**:`check_propose_without_benchmark` 在 user 問句注入前三點;`stop_self_audit` Mechanism 15 記下第 3 點的原地等、下一回合注入,16 擋逐行重送、17 擋推播或被擋下之後接的長段(門檻與例外只寫在那支 hook)。機器看不到、要照四點自查的:開頭有沒有表態、有沒有先給沒查過的結論、等完回來寫的是不是重述、推播之後做了事再重講、被擋那一則很短時的重講。

### 給 user 的決策頁:開新頁,只放「要你決定」與「要你看」(原 Sub-rule 7)
**規則**:批次收尾要 user 拍板 / 檢視時,做一份全新 artifact(新路徑 = 新網址),不在舊確認頁或總覽頁追加。頁面給 user 看,選擇仍用選擇題工具收。內容只有兩類:真的需要 user 決策的題目(附原話、選項、前後圖;先過上面四道篩)、需要 user 用眼睛判斷的東西(前後圖、要說「可以改」的基準圖、預覽站)。只知會、過程紀錄一律不放;還在查原因的也不放,查完才上頁(user 2027-01-01「所有還在查的到底為何要現在問我？」);已定案、下一版做的只准各一行,不放圖與選項。**他正在看的那一頁,題目一定案當下就拿掉**,不等下一份;上一句的「各一行」只用在另開新頁時。標題裡的件數一起改【AI 推導】(user 2026-12-29、2026-12-31 各講過一次;原話在 `governance/memory/feedback_propose_discipline.md` Sub-rule 7,DS repo 專用)。**題目備妥就先送**:一題的圖、選項、查證齊了就給 user,不為了湊齊整批讓 user 等;同時備妥的合成一份,同一題不重送(user 2026-12-16「準備好可以讓我決定的就趕快先讓我決定」)。整庫稽核例外:全掃完再一次給(design-system-audit)。
**做法**:
1. user 的判讀照四類分(選定 / 有條件同意 / 提問要回答 / 未回應),只有「提問要回答」「未回應」與新產生的真取捨進新頁。檢視頁與決策頁的「要你決定」每一題標目標版本(這一版的改動由它代表 = 這一版;其餘照待辦那一項排程欄的「排 版號」;都沒有 = 沒標目標版本),頁上可以有別版的題目。「由它代表」= 這一版有一項改動不另外列給 user 看,由這一題一起問(變更帳本那一列的 `reviewPage` 欄指到這一題)。user 問「某一版有哪些要確認 / 決策」時只轉述目標是那一版的題目,別版的、沒標版本的不列;每題先寫出它改的規格(產生器印的「它改的規格」),寫不出的 AI 自查、不轉述。依據:user 2026-12-15「我要你給我當版的內容你他媽就給我當版的內容不要給我其他版的」「我他媽沒有說成品頁只能放當版的內容」(待辦正本 BL-540 source[2])。DS repo 專用:逐題的目標版本與「它改的規格」由產生器 user-review-page.mjs 印出,「排 版號」是 DS 待辦正本排程欄(`orderReason`)的寫法;使用端(產品 repo)沒有這支產生器,由 AI 逐題標目標版本(`governance/backlog/items.json` 那一列寫了哪一版就標哪一版,沒寫 = 沒標目標版本)、自己寫出它改的規格(規格的 檔:行,或範例畫面的變化),轉述時同樣只列目標是那一版的題目。
2. 「要你看」只放元件畫面 / 互動、範例 UI 結構有變的項目。純文字改動、說明頁(非範例)版寬 / 間距小調整:不截圖、不產對照圖,只做規格一致性檢查(描述跟規格與其他頁沒有矛盾);文字的意思變了 → 改列決策題。元件畫面或互動有變、依據是 AI 從原話推的(不是 user 直接說的,也不是上一版就有的規則)→ 一定放進「要你看」,寫明「這是推的」與推的那一句。新的範例頁也要跟上一版同一個元件比,有變就寫出來。依據:user 2026-12-22 在頁上問主頁首「收合按鈕右側的分隔線的高度不是撐滿容器」,那條線改成撐滿是 AI 推的、沒列給他看。候選與分類由 `perform the equivalent check described in the common product instruction (user-review-page.mjs is DS-author-only)` 從 PR 對上一個發布 tag 的差異機器算出,不給看的理由寫在帳本條目 `reviewPage` 欄、驗得過才不上頁(欄位 → `references/props-naming.md`「相容政策」發版說明登記規則第 6 條)。那份檔的完整路徑:`node_modules/@qijenchen/design-system/ds-canonical/references/props-naming.md`(DS repo 專用)。
3. 每一項帶脈絡(在哪一頁、為什麼改、改前改後各是什麼),禁止只丟代號;每張「之後」圖附量到的數字對規則(【AI 推導】,查無 user 原話,出處見 memory 同條;例「間距量到 12 = 規則 tight 12」)。圖只從讀者看得到的正式範例拍,圖旁寫是哪一則範例;正式範例拍不到的不放圖,只寫一句文字。不另外做畫面來拍,也不拿只給自動檢查用的畫面:那些沒人照規範審過。選項還沒做的,拿正式範例改成那個樣子拍。零件拍它真正出現的畫面,不單獨擺。依據:user 2026-12-22 在頁上問「我們ds按照規範要放的是我們建議的用法 你隨便給一個亂排的」(待辦正本 BL-889)。圖從哪裡拍的照下面做:
   - 圖只用 `perform the equivalent check described in the common product instruction (shoot-review-pictures.mjs is DS-author-only)` 拍(DS repo 專用;產品 repo 自己拍、照同一條寫明),裁切也在拍的時候做。它把範例、哪一版、做了什麼操作、圖的雜湊寫成紀錄;產生器拿紀錄對每一張圖,對不上就不出頁。
   - 為了拍圖改過範例,只准改那一則自己的檔,頁上寫改了什麼。
   - 「現在」寫的每一種操作,先在還沒改的那一版真的做一次、記下看到什麼;沒看到的結果不寫。依據:選擇頁第 2 題的「現在」沒操作過就寫,寫錯後重問(2026-12-24)。
   - 題目點名了畫面就要有圖,不拿「畫面不會變」當沒有圖的理由。依據:user 2026-12-24 在頁上問「平台和首頁的圓形和說明用的頁面，具體指的是什麼東西？」。
   - 附在對話裡的圖同一條,但沒有檢查擋得到:送出前由沒參與做圖的代理跑 `perform the equivalent check described in the common product instruction (shoot-review-pictures.mjs is DS-author-only)`,再打開圖看一眼;有一張對不上就不送。
4. 查證頁 / 對照頁 / 研究頁同一條範圍:只放這次因新規則或新決定而畫面改變、user 還沒看過成品的項目;畫面沒變、照舊規則修的錯、user 看過同一張圖、同一件事第二次出現的一律不放(完整清單留在交接資料夾或前一份頁)。這幾種頁與檢視頁同樣由 `perform the equivalent check described in the common product instruction (user-review-page.mjs is DS-author-only)` 產生骨架、AI 只填說明區塊;同一個原因的多項要併成一張看時加 `--cards=<json>`(一張卡一件事;沒放上卡片又改到元件程式的項目,要逐項寫不放的理由與依據:user 原話,或上一版就有的規則;沒寫、或依據是推的就紅);手寫的頁發布時被 hook the installed immutable governance checker 擋;用傳檔工具送頁也擋(手機的檔案檢視只顯示原始碼,圖也帶不過去)。派代理做頁時,派工單直接寫這條產生器指令,不讓代理自己手刻。發布後在 artifact 網址用手機寬度看一次,不拿桌面瀏覽器或本機檔代替。
5. 基準圖審核頁:只放這次 PR 裡元件、範例或規格有變的那幾張,裁出變了的那一塊並附依據(哪次決策 / 哪條規格);已拍板決定造成、歸因只來自該決定 commit 的圖,AI 依決定自動套用,不放進審核頁(證不出只來自該決定的照舊放進來;決定沒講到、由 AI 推的細節照第 2 點給看);「這次改了什麼」用同一台機器拍 main 與 PR 頭比對,不用審核包的舊基準圖。Storybook 說明文字、規格頁間距、舊基準圖落後、字型邊緣差異由 AI 逐張自查後自己換,不放上頁、不問 user、也不請 user 順便一起答應。自查 = 同一台機器拍兩版,範例的樣子與結構都沒變才算;範例裡的元件變了就放上頁。依據:user 2026-12-22 在頁上問說明文字造成的畫面變動「按照規範不需要給我看吧？」(待辦正本 BL-540)。這些圖本機同機比對、不等 CI:合回點建置完就拍、就給 user,CI 同時在背景跑;修 CI 動到畫面才補那幾張重看。基準圖候選也由同一支 `perform the equivalent check described in the common product instruction (user-review-page.mjs is DS-author-only)` 算(上一個發布 tag 以來有變的每一張),不給看的理由同樣寫帳本 `reviewPage`。只有說明字變的圖,逐像素確認元件本身沒變就不出題,比圖工具要一句「可以改」也一樣:說明字跟元件的距離不要跟著動,元件留在原位,差異通常不超過 0.5%;真的避不開,才列待辦替工具加一路,不拿去問 user。
6. 整頁的字(產生器寫死的字與 AI 填的說明都算)照 DS 規範寫言簡意賅、具體的中文人話,不用術語,讓人一看就懂;非寫不可的識別碼(檔名、編號、指令)緊跟中文解釋。頁面要有手機版面:在手機上照螢幕寬度排版,不是把桌面寬度縮小顯示,長字(路徑、網址、識別碼)要換行,不撐出橫向捲動。字要夠大:內文至少 16px,圖說與出處等小字至少 14px。圖照手機寬度畫,圖裡的字在手機上顯示時至少 14px,不畫寬了再縮小。這裡的手機是他看這一頁的裝置:圖裡拍的設計系統與產品畫面一律是桌機,視窗最窄 500(拍圖工具擋更窄的)。重點要一眼看得到:決策題的「要你回」放進醒目的黃底區塊。其餘照「現在 → 改成 → 為什麼不用你選」分區塊,現在用灰底、改成用左邊色條,不整頁同一種純文字。一段只講一件事;「改成」寫的每一件,旁邊那張圖都要看得到,拍不到的照第 3 點寫一句【AI 推導】(user 2027-01-01 在頁上「你成品上寫的’改成’讓人很看不懂欸」)。交件前由沒參與做頁的代理看手機(375 寬)與桌機兩種截圖,照本段逐條判做到或沒做到並附位置,有沒做到的先改再交。依據:user 2026-12-07「而且檢視頁還沒有RWD,然後有按照ds規範言簡意賅具體中文且沒有術語的人話確保人類可以容易理解看得懂嗎？」(待辦正本 BL-328 evidence[0])。

### 給 user 看的待辦視圖:只列要你做與要你拍板的,寫人話(2026-12-20,BL-328)
**規則**:給 user 看的待辦視圖只列 user 交代過要做的與要 user 拍板的,照建議順序排;AI 自己處理的只印一行總數,user 說先不用管的不列進表格、只在最後一行列編號。產生器寫死的字照 DS 規範寫言簡意賅、具體的中文人話,不用術語;檔名、指令、查證版本只放最後的出處摺疊段,待辦編號只當每一項的名字,放在「編號」欄與「先不用管」那一行。
**做法**:表格裡「這件事」「為什麼排這裡」「暫停理由」照抄待辦正本裡 AI 寫的欄位,AI 寫那幾欄時就照 DS 規範寫言簡意賅、具體的中文人話,不用術語,非寫不可的識別碼緊跟中文解釋。DS repo 專用:這一頁(`governance/backlog/user-view.md`)由 `perform the equivalent check described in the common product instruction (backlog.mjs is DS-author-only)` 從待辦正本產生、不手改,寫死的字由 `--check` 擋;使用端沒有這支產生器,由 AI 照本段整理給 user 看的待辦。依據:user 2026-12-07 對檢視頁說的「請確保所有此類情況都要修正好」(待辦正本 BL-328 source[0])。

### 引原話或規格行當依據前,先比原題與所在段落(原 Sub-rule 8)
**規則**:拿 user 舊話當理由去擋 / 撤回 / 擴大這次的工作時,先寫一行「原題:」(原話回答的是哪一題:哪個元件、誰蓋在誰上面、在解什麼問題)再對照這次情境;條件不同就不准當依據,改從規格推,推不出就問 user。原話只用來證明「user 定過這件事」,不用來替新情境找撐腰;拿原話當範圍 / 限制時,範圍只從原話字面 + 它回答的那一題推,AI 解讀欄、帳本摘要、交接轉述都不是範圍;「不要改壞 X」≠「不要改 X」。規格行(spec / rules / references)當理由去建議 / 擋 / 撤回 / 擴大時同一套:主線自己讀原文,把該行放回它所在的段落(何時用 / 何時不用 / 適用對象)比對,對象不同就不准拿它當理由。子代理的引文或待決題,主線轉述給 user(含寫進題目或選項說明)前必親自核對;待決題先 grep DS 既有裁示,立場外的不問、照立場收掉,剩下的才過上面「題目交給 user 之前必過四道篩」。
**做法(效率版)**:
1. 只有拿原話去擋 / 撤回 / 擴大工作時才查,只查原話回答的那一題,回覆寫一行「原題:…」;其他引用不查。
2. 範圍取最窄的字面讀法。
3. 讀完仍不確定原話適不適用這次:動作可逆 → 照規格做、回覆一行說明;不可逆 → 問 user 一句(誰拍板仍以共同 bootstrap `canonical-decision-authority` 為準)。規格跟原話相反的不走這一點,照本節最後一段判。
4. 規格行:只有拿它當依據時才查,只讀那一行和它所在段落(上方最近段標題到下一個段標題),回覆寫出該行在哪一段、適用對象跟這次是不是同一種。
5. 子代理待決題:只在要轉成問 user 的題目時 grep 一次既有裁示。
不為了證明沒讀錯而派代理、開查證 workflow、寫長報告。規格行優先於原話:規格已寫明這個情境就引規格行,不另找原話。兩者講同一題卻相反 → 規格那行是照更晚的 user 決定改的,就以規格為準;不是,就以原話為準並把規格改對;查不出先後才問 user【AI 推導 2026-12-23】。機械(DS repo 專用):the installed immutable governance checker Mechanism 8b(引原話 + 同句或下一句拿它當不動 / 撤回 / 擱置等理由 + 整段沒有「原題:」→ BLOCKER);規格行這一款不做機械檢查。

---

## Self-improvement capture

提案送出前,逐題對一次上面幾題的結果,漏答的補上;user 質疑提案品質時,找出該抓沒抓到的是哪一題,改那一題的判準(本檔;跨題的改 `node_modules/@qijenchen/design-system/ds-canonical/rules/meta-patterns.md` M18)。

## 機械面

DS repo 專用(使用端不裝這幾支檢查,照本檔自查):寫進 planning / report / handoff 開頭資料夾的 `.md` 提案,這一輪寫的內容沒附出處(`檔名:行號`、`L42`、官方文件網址、反引號路徑)就由 the installed immutable governance checker r3 在 Stop 端擋,不適合放出處的在檔案前 3 行寫 `<!-- @propose-pre-verified: 理由 -->`;同一支的 r1 擋以英文為主的回覆與中途文字、要拍板卻有一行只列內部代號,r2 擋回覆說「規定 / 必配 / 強制」這類話卻沒附出處;產品取捨題沒寫「DS 查過」由 the installed immutable governance checker Mechanism 13 擋。其他都沒有機器檢查(例:中文句子裡夾術語、選項不到 3 家對照)。
