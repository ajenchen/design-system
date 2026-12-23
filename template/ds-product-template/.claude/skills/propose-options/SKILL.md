---
name: propose-options
description: Auto-invoke when listing options / 建議 / 候選方案. Forces an inline self-check per option BEFORE listing(problem 真存在 / DS 既有寫法 / M8 benchmark / M17 SSOT / Rule-of-3 / M10 subsumption / 議題全對應). Failures filtered or labeled.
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

**目的**:Claude 對 user 提建議 / 列 option list 時,**先跑下面的自檢題**,通過才寫進回覆。Reject 的不列 OR 列出時標 fail 原因。依據:user 質問「為什麼會給錯誤建議?如果我答應了會直接執行嗎?」—— 平台沒有「回覆送出前」的事件可掛 hook,所以靠本 skill 在提案當下跑。

**對齊**:
- AGENTS.md mindset #1(不取巧)+ #2(消費既有)+ #5(先證據、再分權)+ #6(meta 抽象)
- M8 benchmark / M17 SSOT / M12 binary rule / 治理「加規則前 3 題」
- 本 skill 是上述 meta 的**propose-time 落地** — meta 寫成文字不夠,要 mechanical workflow 釘住

## When to invoke

**強制 invoke** 在以下情境(不靠 user 提醒):
- 寫「Option A / B / C」「選 A / B」「3 個方向」 類列表
- 寫「建議做」「該做」「提議」 類 verb
- 寫「c. d. e.」 候選清單
- 任何「if you sign-off, I'll do X」 提案

**不 invoke**:
- User 已明示要做 X(只是 execute,不 propose)
- 純資訊回答(描述現況,不選擇)
- Bug fix 的 surgical solution(無 option,直接修)

---

## Workflow(每題必過,缺一就 reject 此 option)

每個 candidate option 過以下每一題,inline 寫進回覆:

### Q0 — **Pre-ASK self-verify problem 真存在**(2026-05-18 加,absorbs Sheet/inline-action/SurfaceBody 三題誤判事件)

**問**:propose 給 user 拍板前,是否已**grep DS-wide + Read 相關 spec.md / tsx + Read consumer usage** 確認 problem **真存在**?

**為何**:M18 / M23 / M29 都管「決策過程紀律」,但**propose 給 user 前的「problem 真存在?」基本判斷**沒 codify。本 session 我 propose 3 題(Sheet 補 / 5 元件 migrate inline-action / 5 元件 migrate SurfaceBody)**全部不是真 problem** — Sheet spec 已完整、inline-action 已全消費、SurfaceBody 有意設計不該動 — 但我 propose 給 user 拍板浪費 user 時間 + 動搖 user 信任。

**強制檢查**:
1. **grep 既有 code DS-wide** — 「該 migrate 的 X 元件」真沒消費 primitive?(`rg "<primitive>" node_modules/@qijenchen/design-system/src/components/<X>`)
2. **Read 相關 spec.md** — spec 有沒有明文 codify 該設計是有意 / 例外 / 合法分支?(本 session 例:Tag inline-action colored host 例外是 spec L52-54 明寫的)
3. **Read consumer usage** — 該 pattern 已在 N 處 work fine?N ≥ 3 → 該 pattern 是 working canonical,不是 problem
4. **反問**:「如果 user 答 A,我會做什麼?該動 K 個 file?那 K 個 file 真有問題嗎?還是我假設的?」

**Fail criteria**(任一命中 → reject propose,不丟給 user):
- 沒 grep 既有就斷言「N 元件缺 X」
- 沒讀 spec 就斷言「現況違反 canonical」
- 「我推 A 因 X 比較統一」但 X 已是合法分支(spec 明文)
- propose 是 mass-migration 但沒列具體哪 K file file:line 需動

**Pass criteria**(全過才能 propose):
- ✅ 列具體 file:line 證據 problem 存在
- ✅ 列 spec.md 段落 cite 證明「現況違反 spec」
- ✅ counter-example scan 跑過:DS 其他元件用一樣 pattern → 反證「這不是 problem」
- ✅ 給 user 的 option list 含「C. 不動(理由)」且 C 經 grep verify 不是 cheap escape
- ✅ 問 user 的 product-ui-ux-decision 題,同段寫「DS 查過:<spec 檔>:<行>」,列出查過、確認沒有答案的 owner spec(查到答案就照它做,不問)。機械面:the installed immutable governance checker Mechanism 13(同目錄 `lib/ask-route.mjs` 的 `dsCheckProblem`,只驗列了、檔與行指得到;那幾行是不是真的沒答案仍要自己讀)。(2026-12-16,0.1.0-beta.168;錨例:Toast 與使用端疊在遮罩上的元素能不能點,答案早在 `dialog.spec.md`「並存」與 `toast.spec.md`,卻兩次丟給 user)

**例**:
- ✅ "grep 結果 Input/NumberInput/LinkInput 3 file 都未消費 ItemInlineAction(file:line)+ spec.md L60 表格列為 expected consumer → 真 gap"
- ❌ "5 元件應該 migrate"(沒 grep / 沒 cite spec / 不知道 K 元件已 migrate / 是 colored host 合法例外)

**對應 hook**:the installed immutable governance checker 的 r3_planning_doc_cite(Stop;2026-05-18 原是一支 PreToolUse 只警告、模型看不到的獨立 hook,2026-11-18 併入並改成擋)— 本輪寫進「任一層目錄名以 planning / report / handoff 開頭」的 `.md`,內容含「請拍板 / 決策 N / 選項」等 propose keyword,而本輪寫進去的內容裡沒有可查證的出處(文件別處原有的不算;被拒絕 / 失敗的寫入不算寫入;出處寫法:`檔名:行號` / `L42` / `line 42` / 官方文件網址,或反引號包起來的 .tsx / .ts / .css / .md 路徑)→ exit 2 擋下,補出處或拿掉提案才放行;escape:檔案前 3 行 `<!-- @propose-pre-verified: 理由 -->`(理由必填,本輪寫進去才算)。chat reply 裡的 propose 字眼無 hook 覆蓋,靠本 skill Q0 自律(回覆裡「規定 / 必配」類斷言另由同一支的 r2 擋)

### Q1 — M8 World-class benchmark
**問**:本 option ≥ 3 家 world-class DS / framework / canonical 有對照嗎?
**列**:具體實作名 / API 指向 / docs URL
**Fail**:< 3 家對照 → option 未成熟,不該 propose
**例**:
- ✅ "Polaris IconButton padding-free / Atlassian button-iconOnly p:0 / Material UI MuiSvgIcon flex-shrink:0"
- ❌ "感覺合理 / 可能對 / 沒查"

### Q1' — **M23 DS internal canonical 優先 grep**(2026-05-03 加,chevron 事件後)
**先 grep DS 既有 token / variant / pattern 命中?有 → 必對齊,Q1 外部 benchmark 只是輔證。**
**問**:propose 的 visual decision(color / size / spacing / typography / state)是否已 grep `node_modules/@qijenchen/design-system/src/tokens/` + 近親 component spec/tsx 確認沒命中既有?
**Fail**:跳過 grep 直接搬 world-class → M23 違反(本 conv chevron 用 Ant 5 家 muted 覆蓋 DS 內 icon-only Button = neutral-9 canonical → user 4 輪糾正)
**例**:
- ✅ "grep `text-foreground` 已是 icon-only Button 預設(neutral-9 實色)→ 對齊;Ant cite 為輔證"
- ❌ "Ant / Material muted → 直接套(沒 grep 內部 canonical)"

### Q2 — M17 SSOT 必可傳播
**問**:本 option 動到的 canonical 有真正可執行 SSOT 嗎(token / primitive / utility)?還是只在 markdown 文字?
**Fail**:只增加 markdown 文字、沒提供 mechanical enforcement → 假 SSOT
**例**:
- ✅ "新 utility class `ICON_ONLY_BASE` 共用,2 host import"
- ❌ "spec 寫一行 rule,未來誰記得就好"

### Q3 — Rule-of-3 SSOT placement
**問**:本概念在現有 home 已 ≥ 3 處出現?該選 SSOT,其他 pointer。新加的話,SSOT 該住哪 home?
**Fail**:concept 已 ≥ 3 處仍要新增 home / 重複描述 → 違 Rule-of-3
**例**:
- ✅ "uiSize.spec.md 是 SSOT,button.spec.md / segmented-control.spec.md 1 行 pointer"
- ❌ "每個 spec 各自寫一份"

### Q4 — M10 下游吸收
**問**:本 option 加入後,既有哪些 rule / memory / bug case 被吸收可刪?
**Fail**:純 append 沒 retire,違反「上游加 = 下游減」 + 治理 anti-bloat
**例**:
- ✅ "M18 加,M12 部分 overlap 但 scope 不同共存(說明)"
- ❌ "新加 M18,既有 M-row 全保留(沒檢查)"

### Q5 — Issue list 100% mapped(2026-05-05 anti-drift,user trigger 第 5 次後新增)
**問**:plan iteration / option list 改版時,user 提的**所有** raised issue 是否 100% mapped 到本版的 step / option / 評估?**未 mapped 的逐條 explicit 標**:`done` / `folded into Step X` / `informational(無實作)` / `dropped(原因)` / `pending`。
**Fail**:silent drop / 沒 mapping table / fold 進 step 沒 trace
**例**:
- ✅ "Issue 1-14 列 mapping table,Issue 3+13 標 informational,其他 11 條 mapped"
- ❌ "改版只列新 Step,沒 walk-through user 之前提的 issue list"

---

## Workflow Output Format

對 user 回覆中的 option list 必含 **inline 自檢表 + Issue mapping**(plan iteration 場景):

```markdown
| 選項 | M23 DS grep | M8 benchmark | M17 SSOT | Rule-of-3 | M10 下游 | Issue cover | 結論 |
|---|---|---|---|---|---|---|---|
| A | DS 已有 X token,對齊 | Polaris/Atlassian/Material 輔證 | 抽 utility 共用 | 0 處 SSOT 新增 OK | 可刪 X 條冗餘 | covers 8/14 | **PASS,推薦** |
| B | 沒 grep | 只查 1 家 | 純 markdown rule | 已 3 處,無新 SSOT 動 | 純 append 沒 retire | covers 4/14 | **REJECT(M23+M8 雙 fail + Q5 不全)** |
```

**Plan iteration 必含 Issue ↔ Step 完整 mapping table**(不可只列新 step 表,user 看不到原 issue trace):
```markdown
| # | Issue (按 user 提出順序) | 處理 |
|---|---|---|
| 1 | <user 原文 issue> | Step X / informational / dropped(reason) |
| ... | ... | ... |
```

**所有自檢沒過的 option 必明示 reject + 原因**,不只 list 不過的。User 看見 reject 過程才能信 propose 過原則。

---

## Edge cases

### 緊急 / surgical bug fix
不需走自檢題(沒 option list,直接修)。但 commit message 仍應簡述「修法已知 root cause + 不取巧」(對齊 mindset #1)。

### Option 內含 sub-option(nested)
每層各自跑自檢題。Skill 不限深度但實作上 ≥ 3 層 nested 已是設計問題,user 該停下重整。

### User 已明示要 X(非 propose)
不跑 skill。直接執行。

---

## 回覆與決策頁紀律(固定子規則;user 原話與錨例住 governance/memory/feedback_propose_discipline.md 同名 Sub-rule,DS repo 專用;使用端照本段做即可)

### 中文人話(原 Sub-rule 1)
**規則**:propose 給 user 拍板的決策必用中文具體人話講,禁術語 jargon。**2026-05-31 擴大**:不只 propose —— **所有給 user 的 reply / 清單 / summary** 都必繁中人話。User 看不懂英文,整段/整句英文 = reply 對 user 無效 = 白做。唯一例外:不可避免的識別碼(檔名 / token 名 / commit hash / 指令)出現時必緊跟中文解釋。工具輸出(CI log / git output)要引用 → 摘成中文重點,禁貼原始英文 dump。**做事中途插的文字 user 都看得到**(2026-11-15):只寫 user 需要知道的(發現的問題、要 user 決定的、做完的結果),一律中文;沒有必要的進度句不寫。
**必翻對照**:
- tsc/build/typecheck →「程式碼(型別)檢查」;preflight →「發版前總檢查」;smoke →「頁面實跑測試」
- commit/tree clean/merge/branch →「存進版本紀錄/沒有未存改動/合併回主線/分支」
- grep/rg/playwright/screenshot/gate/verified/done →「全庫搜尋/自動化瀏覽器測試/截圖/把關/驗過了/做完了」
**Format**:`### 決策 N:<一句話標題>` → **現況**(目前行為,人話)→ **影響**(不改/改了會怎樣)→ **選項** A/B/C 各附後果 → **我推** X 因 Y。
**禁止**:`L1-L7` / `canonical` / `primitive` / `SSOT` / `consume` / `traits` / `M-rule` / `cva` / `tier` / `tokens` / `wrapper` 等內部術語 propose 內裸用。翻譯:canonical/primitive/SSOT/spec →「主檔或標準寫法/共用零件/單一資料源/規格檔」;consume/traits/tier →「沿用/行為類型/層級」;tokens/wrapper →「設計變數/外殼」。

### 說「有規定」必附 檔:行(原 Sub-rule 2)
**規則**:propose 含 claim「規定 / 必配 / canonical 寫 / spec 說 / 文件規定」必附 inline file:line cite。沒 cite = 視為瞎掰,自動撤回。
**Format**:`**現況 + cite**:per <file>:<line> 「<逐字引文>」 → <推論>`
**禁止**:「DS canonical 規定 X」/「spec 寫 Y」/「per 規範 Z」沒 cite;「per memory」也不算 cite(memory 不是 SSOT,需指向 spec.md / code)。

### 選項題的最後一則訊息必自包含
**規則**:turn 的「最後一條訊息」若要 user 拍板選項,必須**完整重述每個選項的人話說明 + 建議 + 理由**,禁止「選 (a) 還是 (b)」引用前文 — 手機 app 會摺疊訊息中段(tool call 之間的文字),user 只看得到最後一條。

### 網址獨立成行
**規則**:任何 URL 一律單獨一行、行內只有 URL 本身;說明文字放上一行或下一行。Markdown link 形式 `[文字](url)` 也行,但裸 URL 絕不與其他字元同行。

### 要 user 在選項間拍板,用結構化選擇題工具
**規則**:凡要 user 在產品選項間拍板,一律結構化選擇題(題目裡寫 target 名),不用散文列選項再等 user 打字。為什麼:選項與 user 選的那一個會一起進對話紀錄,核准對得到是哪一題。這個環境沒有選擇題工具時,才照本段各節寫成文字。

### 題目交給 user 之前必過四道篩(原 Sub-rule 6)
**規則**:任何一題要列給 user 決定前,逐題回答四問,任一題答「是」就**不准問**,改成直接照答案做或直接收掉:(1) user 已經說過的原則推得出答案嗎?(例:「點擊範圍跟看得到的範圍對齊」→ 按鈕之間的空隙不可能算點到);(2) 世界級其實一致嗎?(一致就照做,不叫選擇題;例:選單按下就開 —— Radix 與 React Aria 同為按下開,React Aria 原始碼註解 "For consistency with native, open the menu on mouse/key down");(3) 現行規格已經寫明而且沒壞嗎?(例:側欄列按下不變化,規格明文);(4) 是已經發版、跟這次任務無關的舊事嗎?**研究清單上的題目 ≠ 要問的題目**,轉交前必過篩;題目也要寫成「畫面上看得到什麼 → 要你選什麼」,禁止只給代號。理由:一題假議題的代價是 user 對所有決策的信任。 第 (1) 問含「這一題 user 已經回答過」:多台同時工作時,答覆可能在別台、或送出了還沒進到對話,出題前先讀各台的訊息清點 —— DS repo 專用:先請各台重跑 `scripts/lib/session-asks.mjs --out=`(檔案之後說的話不在裡面),再跑 `node scripts/lib/session-asks.mjs --before-asking=<BL 編號> <各台的 user-asks.json>`,決策頁產生器用 `--asks=` 走同一支判定;使用端自己翻各台對話。(2026-12-22,BL-839)

### 改規則必附「具體情境 → 具體結果」表(原 Sub-rule 4)
**規則**:任何版位／互動規則的改動,**不得只寫機制**。必須同時附一張表:**列出具體情境,逐格寫出直接答案**(會不會 X / 會不會 Y / 使用者看到什麼 / 關掉回到哪)。寫完機制就交出去 = 逼 user 自己推,而且推不出來就得一題一題戳。
**做法**:改規則 → 立刻自己跑 6-10 個具體情境 → 每格寫**直接答案**(會/不會,不是「依 X 而定」)→ 表放在規則正上方或正下方。**表跑不出來 = 規則還沒定完,不准交。** **數值寫畫面上看到的(2026-11-28)**:講間距 / 尺寸給 user 時,寫畫面上量得到的值,連清單、元件自帶的內距一起算,不只寫改到的那一層。

### user 看過的頁要改就出新的成品(原 Sub-rule 10)
**規則**:user 已經看過的頁面(決策頁、說明頁、研究成品、確認頁)只要內容要改,一律出**新的成品(新網址)**,不在舊頁上改、不沿用舊網址重新發布;要 user 用眼睛判斷的畫面,直接截圖放進那份新成品,不叫 user 自己開預覽站去找。「給 user 的決策頁」那一節管「決策頁放什麼」,本條管「改的時候用哪一份」,兩條一起用。
**做法**:發布前先問「這個網址 user 看過嗎」—— 看過就換新檔路徑;截圖只放這次要 user 看的那幾張(範圍照下面「給 user 的決策頁」第 2 點「要你看」),頁上寫明是哪一份舊頁的後續。

### 問句必正面回答,禁虛構矛盾(原 Sub-rule 3)
**規則**:user 訊息以「好不好 / 行不行 / 可以嗎 / 對吧 / 是不是 / 不是更 X 嗎」結尾 = 要一個裁決,不是要一段分析。第一句先給「是 / 不是 / 有條件的是(條件是什麼)」,再展開理由與代價;鋪陳分析卻不表態、或反問回去 = 違反。要查證才答得出的,這一句放在查完那一次答覆的開頭,查證前只說怎麼查(下一節第 2 點)。禁自己虛構一個矛盾再自己否掉(「這看起來衝突…其實不衝突」):有疑問直接問,沒疑問就別提。
**做法**:答覆開頭一句表態;真的無法表態,明說「我還缺什麼才能判」,不用分析填充。表態成立的結論當場登記進總帳(meta-patterns M10「自檢不得只做單句層級」)。
**寫的當下自查(機器不判)**:送出前看回覆第一句 —— user 問的是「是不是 / 可不可以 / 好了沒」,第一句就要讀得出是、不是或有條件的是(「還沒,…」「部分是」「你說得對」都算);寫 user「拍板 / 決定 / 看過」當依據的句子,同段要引得出原話(meta-patterns M36(a)),請 user 決定的句子(「要你拍板」)不算歸因。2026-12-20 起這兩項不設結束前檢查:原本的提醒(`stop_self_audit` Mechanism 8 / 9)判字樣,重播本機對話紀錄,Mechanism 9 的 237 則徵詢句有 159 則會提醒、抽讀幾乎都已正面回答;Mechanism 8 的 7 則命中 0 則是真升格,改不準,照 `hooks/README.md` 第 5 條退場(BL-760)。

### 一題只答一次:不先給沒查過的結論、不查完再補、不答完原地等(2026-12-09,BL-331)
**規則**:同一個問題只給一次答覆;兩段說法不同,user 不知道該信哪一段。
1. 答得出的直接答,第一句就是答案。
2. 要查證才答得出的:第一句只說要怎麼查,不先給結論;查完再一次給答案。不先答一個沒查過的結論、查完再補一段或更正。
3. 答完就結束這一輪,不再重述已答過的內容。還在跑的背景工作(CI、子代理、背景指令)完成時平台會叫醒你,那時只報新的結果;不在答完之後原地等(例:Yield 這類等待工具)、等完回來再寫一次;答完之後的推播也不再接一段重述。
4. 被結束前檢查擋下時,只送改過的那幾句,開頭標明是更正(例:「更正上一則第 2 點:…」);沒改到的句子不重送 —— 被擋那一則 user 已經看到了,整則重送等於同一個內容給兩次。被要求推播時只呼叫推播。推播一律放在回覆最後:先寫完回覆再推播,推播之後只留一句(不超過一行),不再接一段重述。沒有要更正的,只寫「同上一則。」。(2026-12-16,0.1.0-beta.168)
**機械面(只在 DS 作者 repo;產品 repo 不裝這幾支檢查,四點都靠寫的當下自查)**:問句注入檢查 `check_propose_without_benchmark` 在 user 問句注入前三點;第 1、2 點的答覆開頭不設結束前檢查(原本的 `stop_self_audit` Mechanism 9 判開頭表態字樣,2026-12-20 退場,理由見上一節「寫的當下自查」),寫的當下自查;Mechanism 15 記下第 3 點的「答完之後原地等」(工具呼叫的先後)、下一回合注入。回來寫的那一段是不是重述,機器不判,由寫的當下照第 3 點自查。第 4 點:每一則擋下訊息尾端都帶「只補改的那幾句、不重送整則」(加在擋下的唯一出口,所有結束前檢查共用);`stop_self_audit` 的 Mechanism 16 擋真的重送了的 —— 被擋下或推播之後的這一則,與這一回合先前給過的實質行逐行相同的有 3 行以上或過半就擋;Mechanism 17 不比字、只量長短 —— 推播或被擋下之後沒再做事就接的那段文字,推播之後(含被要求推播之後)超過一行或 40 字、其他擋下之後(補出處那一種除外)3 行以上而且超過 600 字或長到被擋那一則的七成,就擋(推播之後做了事再重講、被擋那一則很短時的重講,機器看不到,照第 4 點自查);Mechanism 9 不拿被擋下之後的補正那一則判「開頭沒表態」。

### 給 user 的決策頁:開新頁,只放「要你決定」與「要你看」(原 Sub-rule 7)
**規則**:批次收尾要 user 拍板 / 檢視時,做一份全新 artifact(新路徑 = 新網址),不在舊確認頁或總覽頁追加。內容只有兩類:真的需要 user 決策的題目(附原話、選項、前後圖;先過 memory 同檔 Sub-rule 6 四道篩)、需要 user 用眼睛判斷的東西(前後圖、要說「可以改」的基準圖、預覽站)。只知會、過程紀錄一律不放;已定案、下一版做的只准各一行,不放圖與選項。**題目備妥就先送**:一題的圖、選項、查證齊了就給 user,不為了湊齊整批讓 user 等;同時備妥的合成一份,同一題不重送(user 2026-12-16「準備好可以讓我決定的就趕快先讓我決定」)。整庫稽核例外:全掃完再一次給(design-system-audit)。
**做法**:
1. user 的判讀照四類分(選定 / 有條件同意 / 提問要回答 / 未回應),只有「提問要回答」「未回應」與新產生的真取捨進新頁。檢視頁與決策頁的「要你決定」每一題標目標版本(這一版的改動由它代表 = 這一版;其餘照待辦那一項排程欄的「排 版號」;都沒有 = 沒標目標版本),頁上可以有別版的題目。user 問「某一版有哪些要確認 / 決策」時只轉述目標是那一版的題目,別版的、沒標版本的不列;每題先寫出它改的規格(產生器印的「它改的規格」),寫不出的 AI 自查、不轉述。依據:user 2026-12-15「我要你給我當版的內容你他媽就給我當版的內容不要給我其他版的」「我他媽沒有說成品頁只能放當版的內容」(待辦正本 BL-540 source[2])。DS repo 專用:逐題的目標版本與「它改的規格」由產生器 user-review-page.mjs 印出,「排 版號」是 DS 待辦正本排程欄(`orderReason`)的寫法;使用端(產品 repo)沒有這支產生器,由 AI 逐題標目標版本(`governance/backlog/items.json` 那一列寫了哪一版就標哪一版,沒寫 = 沒標目標版本)、自己寫出它改的規格(規格的 檔:行,或範例畫面的變化),轉述時同樣只列目標是那一版的題目。
2. 「要你看」只放元件畫面 / 互動、範例 UI 結構有變的項目。純文字改動、說明頁(非範例)版寬 / 間距小調整:不截圖、不產對照圖,只做規格一致性檢查(描述跟規格與其他頁沒有矛盾);文字的意思變了 → 改列決策題。元件畫面或互動有變、依據是 AI 從原話推的(不是 user 直接說的,也不是上一版就有的規則)→ 一定放進「要你看」,寫明「這是推的」與推的那一句。新的範例頁也要跟上一版同一個元件比,有變就寫出來。依據:user 2026-12-22 在頁上問主頁首「收合按鈕右側的分隔線的高度不是撐滿容器」,那條線改成撐滿是 AI 推的、沒列給他看。候選與分類由 `perform the equivalent check described in the common product instruction (user-review-page.mjs is DS-author-only)` 從 PR 對上一個發布 tag 的差異機器算出,不給看的理由寫在帳本條目 `reviewPage` 欄、驗得過才不上頁(欄位 → `references/props-naming.md`「相容政策」發版說明登記規則第 6 條)。
3. 每一項帶脈絡(在哪一頁、為什麼改、改前改後各是什麼),禁止只丟代號;每張「之後」圖附量到的數字對規則(【AI 推導】,查無 user 原話,出處見 memory 同條;例「間距量到 12 = 規則 tight 12」)。圖只從讀者看得到的正式範例拍,圖旁寫是哪一則範例;正式範例拍不到的不放圖,只寫一句文字。不另外做畫面來拍,也不拿只給自動檢查用的畫面:那些沒人照規範審過。選項還沒做的,拿正式範例改成那個樣子拍。附在對話裡的圖同一條。零件拍它真正出現的畫面,不單獨擺。依據:user 2026-12-22 在頁上問「我們ds按照規範要放的是我們建議的用法 你隨便給一個亂排的」(待辦正本 BL-889)。
4. 查證頁 / 對照頁 / 研究頁同一條範圍:只放這次因新規則或新決定而畫面改變、user 還沒看過成品的項目;畫面沒變、照舊規則修的錯、user 看過同一張圖、同一件事第二次出現的一律不放(完整清單留在交接資料夾或前一份頁)。這幾種頁與檢視頁同樣由 `perform the equivalent check described in the common product instruction (user-review-page.mjs is DS-author-only)` 產生骨架、AI 只填說明區塊;同一個原因的多項要併成一張看時加 `--cards=<json>`(一張卡一件事;沒放上卡片又改到元件程式的項目,要逐項寫不放的理由與依據:user 原話,或上一版就有的規則;沒寫、或依據是推的就紅);手寫的頁發布時被 hook the installed immutable governance checker 擋;用傳檔工具送頁也擋(手機的檔案檢視只顯示原始碼,圖也帶不過去)。派代理做頁時,派工單直接寫這條產生器指令,不讓代理自己手刻。發布後在 artifact 網址用手機寬度看一次,不拿桌面瀏覽器或本機檔代替。
5. 基準圖審核頁:只放這次 PR 裡元件、範例或規格有變的那幾張,裁出變了的那一塊並附依據(哪次決策 / 哪條規格);已拍板決定造成、歸因只來自該決定 commit 的圖,AI 依決定自動套用,不放進審核頁(證不出只來自該決定的照舊放進來;決定沒講到、由 AI 推的細節照第 2 點給看);「這次改了什麼」用同一台機器拍 main 與 PR 頭比對,不用審核包的舊基準圖。Storybook 說明文字、規格頁間距、舊基準圖落後、字型邊緣差異由 AI 逐張自查後自己換,不放上頁、不問 user、也不請 user 順便一起答應。自查 = 同一台機器拍兩版,範例的樣子與結構都沒變才算;範例裡的元件變了就放上頁。依據:user 2026-12-22 在頁上問說明文字造成的畫面變動「按照規範不需要給我看吧？」(待辦正本 BL-540)。這些圖本機同機比對、不等 CI:合回點建置完就拍、就給 user,CI 同時在背景跑;修 CI 動到畫面才補那幾張重看。基準圖候選也由同一支 `perform the equivalent check described in the common product instruction (user-review-page.mjs is DS-author-only)` 算(上一個發布 tag 以來有變的每一張),不給看的理由同樣寫帳本 `reviewPage`。
6. 整頁的字(產生器寫死的字與 AI 填的說明都算)照 DS 規範寫言簡意賅、具體的中文人話,不用術語,讓人一看就懂;非寫不可的識別碼(檔名、編號、指令)緊跟中文解釋(memory 同檔 Sub-rule 1)。頁面要有手機版面:在手機上照螢幕寬度排版,不是把桌面寬度縮小顯示,長字(路徑、網址、識別碼)要換行,不撐出橫向捲動。字要夠大:內文至少 16px,圖說與出處等小字至少 14px。圖照手機寬度畫,圖裡的字在手機上顯示時至少 14px,不畫寬了再縮小。重點要一眼看得到:決策題的「要你回」放進醒目的黃底區塊。其餘照「現在 → 改成 → 為什麼不用你選」分區塊,現在用灰底、改成用左邊色條,不整頁同一種純文字。交件前由沒參與做頁的代理看手機(375 寬)與桌機兩種截圖,照本段逐條判做到或沒做到並附位置,有沒做到的先改再交。依據:user 2026-12-07「而且檢視頁還沒有RWD,然後有按照ds規範言簡意賅具體中文且沒有術語的人話確保人類可以容易理解看得懂嗎？」(待辦正本 BL-328 evidence[0])。

### 給 user 看的待辦視圖:只列要你做與要你拍板的,寫人話(2026-12-20,BL-328)
**規則**:給 user 看的待辦視圖只列 user 交代過要做的與要 user 拍板的,照建議順序排;AI 自己處理的只印一行總數,user 說先不用管的不列進表格、只在最後一行列編號。產生器寫死的字照 DS 規範寫言簡意賅、具體的中文人話,不用術語;檔名、指令、查證版本只放最後的出處摺疊段,待辦編號只當每一項的名字,放在「編號」欄與「先不用管」那一行。
**做法**:表格裡「這件事」「為什麼排這裡」「暫停理由」照抄待辦正本裡 AI 寫的欄位,AI 寫那幾欄時就照 DS 規範寫言簡意賅、具體的中文人話,不用術語,非寫不可的識別碼緊跟中文解釋。DS repo 專用:這一頁(`governance/backlog/user-view.md`)由 `perform the equivalent check described in the common product instruction (backlog.mjs is DS-author-only)` 從待辦正本產生、不手改,寫死的字由 `--check` 擋;使用端沒有這支產生器,由 AI 照本段整理給 user 看的待辦。依據:user 2026-12-07 對檢視頁說的「請確保所有此類情況都要修正好」(待辦正本 BL-328 source[0])。

### 引原話或規格行當依據前,先比原題與所在段落(原 Sub-rule 8)
**規則**:拿 user 舊話當理由去擋 / 撤回 / 擴大這次的工作時,先寫一行「原題:」(原話回答的是哪一題:哪個元件、誰蓋在誰上面、在解什麼問題)再對照這次情境;條件不同就不准當依據,改從規格推,推不出就問 user。原話只用來證明「user 定過這件事」,不用來替新情境找撐腰;拿原話當範圍 / 限制時,範圍只從原話字面 + 它回答的那一題推,AI 解讀欄、帳本摘要、交接轉述都不是範圍;「不要改壞 X」≠「不要改 X」。規格行(spec / rules / references)當理由去建議 / 擋 / 撤回 / 擴大時同一套:主線自己讀原文,把該行放回它所在的段落(何時用 / 何時不用 / 適用對象)比對,對象不同就不准拿它當理由。子代理的引文或待決題,主線轉述給 user(含寫進題目或選項說明)前必親自核對;待決題先 grep DS 既有裁示,立場外的不問、照立場收掉,剩下的才過 memory 同檔 Sub-rule 6 四道篩。
**做法(效率版)**:
1. 只有拿原話去擋 / 撤回 / 擴大工作時才查,只查原話回答的那一題,回覆寫一行「原題:…」;其他引用不查。
2. 範圍取最窄的字面讀法。
3. 讀完仍不確定:動作可逆 → 照規格做、回覆一行說明;不可逆 → 問 user 一句(誰拍板仍以共同 bootstrap `canonical-decision-authority` 為準)。
4. 規格行:只有拿它當依據時才查,只讀那一行和它所在段落(上方最近段標題到下一個段標題),回覆寫出該行在哪一段、適用對象跟這次是不是同一種。
5. 子代理待決題:只在要轉成問 user 的題目時 grep 一次既有裁示。
不為了證明沒讀錯而派代理、開查證 workflow、寫長報告。規格行優先於原話。機械:the installed immutable governance checker Mechanism 8b(引原話 + 同句或下一句拿它當不動 / 撤回 / 擱置等理由 + 整段沒有「原題:」→ BLOCKER);規格行這一款不做機械檢查。

---

## Self-improvement capture

每次 invoke 完,session 結束前自問:
- (a) 是否每個 option 真跑了自檢題還是糊弄填表?
- (b) 是否有 reject option 曾被 list?(reject 不該被列出)
- (c) 是否 user 仍質疑 propose 品質?(若是 → 找出哪一題該抓沒抓到,改那一題的判準)

回填到本 SKILL.md 或 `node_modules/@qijenchen/design-system/ds-canonical/rules/meta-patterns.md` M18(若需 escalate)。

---

## 機械面

寫進規劃 / 報告 / 交接文件的提案由 the installed immutable governance checker r3 在 Stop 端擋(沒附出處不能結束這一輪);對話裡的提案沒有機器檢查,靠本 skill。
