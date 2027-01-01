# Phase 5 報告範本(knowledge-prune SKILL.md「Phase 5」extract)

Phase 5 報告格式只有這一個住所。SKILL.md「Phase 5」只留指標;`scripts/gates/static/validate-knowledge-prune-run.mjs` 直接讀本檔,段名不在 validator 裡另存一份。

## 報告範本

```markdown
## Prune report(N 日期) <!-- id: report -->

### Metric delta <!-- id: metric-delta -->
- Bootstrap instructions: B → A(-X 行)
- MEMORY.md: B → A(-Y 條目 / -Z 檔)
- Total spec.md: B → A(-Z 行)
- Hooks: B → A(-N 個 hook retired)
- Skills: B → A(-N 個 skill retired)
- 固定載入(DS 端): B → A 字元
- 固定載入(產品端): B → A 字元
- 改一個元件要讀(中位數): B → A 字元
- 檢查總量: B → A(job + .mjs + hook)
- **Retire rate: X% = retired N / total M**(target ≥ 5%)
  - 公式套用見 SKILL.md「Phase 5」頂部
  - 若 < 5% 必附 rationale(成熟 / 無冗贅 / deferred 等)

### 處置總表 <!-- id: dispositions -->
| 處置 | 項數 | 依據(擋什麼、之後誰擋;合併或改寫的附四個案例結果,近似情境寫「盲讀 答對/題數」與題目答案存在哪) |
|---|---|---|
| {保留 / 合併 / 移動 / 降成提醒 / 退場} | {N} | {…} |

### 常讀的大塊 <!-- id: big-blocks -->
| 檔 | 字元 前 → 後 | 處置與理由 |
|---|---|---|
| {`--inventory <起點>` 列的「常讀的大塊」與「叫到才讀的大塊」,一檔一列,寫完整路徑} | {B → A} | {五種處置之一:為什麼} |

### 機器時間與 token <!-- id: cost -->
- {一輪 PR CI 的機器分鐘與牆鐘、代表性小任務的 token:前 → 後;量不到的寫量不到與原因。品質、完整與交期都守住才算省;一邊省一邊變多的,兩邊都寫}

### Retired(實際) <!-- id: retired -->
- {list of retired items + why + grep 確認無 reference}

### 沒掉東西的證明 <!-- id: losses -->
- {引文「…」:為什麼它不是 user 原話} OR {讀者 `路徑` → `刪掉的檔名`:為什麼可以留著} OR 無

### 未達 retire target rationale(若 < 5%) <!-- id: rationale -->
- {e.g. "governance ecosystem stable, 上季已大幅 prune,本季無重大冗贅"}

### 逐維三選一(D1–D10) <!-- id: dimensions -->
| 維 | 判定 | 已做(commit) | 沒做(理由寫在「逐項結局」) |
|---|---|---|---|
| D1 | {有候選 N / 無候選 / 儀器全盲} | | |
| D2 | {有候選 N / 無候選 / 儀器全盲} | | |
| D3 | {有候選 N / 無候選 / 儀器全盲} | | |
| D4 | {有候選 N / 無候選 / 儀器全盲} | | |
| D5 | {有候選 N / 無候選 / 儀器全盲} | | |
| D6 | {有候選 N / 無候選 / 儀器全盲} | | |
| D7 | {有候選 N / 無候選 / 儀器全盲} | | |
| D8 | {有候選 N / 無候選 / 儀器全盲} | | |
| D9 | {有候選 N / 無候選 / 儀器全盲} | | |
| D10 | {有候選 N / 無候選 / 儀器全盲} | | |

### 逐項結局(Phase 1 每個 ID 一列) <!-- id: outcomes -->
- {ID}:{commit sha} OR {ID}:沒做 —— {理由;沒做但仍該做的,要附待辦編號}

### Human-only pending(只限產品／UI／UX SSOT 真取捨) <!-- id: human-only -->
- {list or 無}

### 被擋的指令(原指令 + 訊息 + 影響) <!-- id: blocked -->
- {原指令:`…`;訊息:…(逐字);影響:…} OR 無

## Self-improvement capture <!-- id: self-improvement -->
- 新發現 prune pattern: {...} OR "無"
- 新確立 anti-bloat rule: {...} OR "無"
- 下次 prune trigger 建議: {...}
```

## validator 怎麼讀上面這段

- **必備段落** = 範本裡的每一個標題。標題尾端的 `<!-- id: … -->` 是 validator 用的代號,報告不必抄。報告的標題去掉前面的編號、後面的括號說明之後,開頭跟範本段名相同就算數(例:`## 3. Retired(實際)` 對得到 `### Retired(實際)`),標題層級不比。「未達 retire target rationale」只在 Retire rate 低於 target 時必備,而且那時不得是空的。
- **Metric delta 各列** = Metric delta 段裡寫 `B → A` 的每一列。報告每一列都要寫出「前 → 後」的數字;寫成條列或表格都可以,列名開頭要相同。
- **Retire rate** = 報告裡寫著 `Retire rate`、同時有 `N / M` 和百分比的那一行;百分比要等於 N / M(容許照小數位四捨五入)。target 從上面那一行的 `target ≥ 5%` 讀。
- **逐維三選一** = 表格每一列的維度代號。報告裡每一維的「判定」欄恰好一個:`有候選 N`(N 要寫數字)/ `無候選` / `儀器全盲`。SKILL.md D2 寫的「儀器全盲、無候選」視同 `儀器全盲`。子項的說明寫在其他欄,不要再用這三個詞。
- **Retired** 每一項都要附一條 grep 指令(反引號包住的 `git grep …` / `grep …` / `rg …`),證明刪掉後沒有斷鏈。沒有退場就寫「無」;但 Retire rate 的 N 大於 0 時不得寫「無」。
  指令截斷輸出(`head`、`tail`、`-m`)或用 `rg` 卻沒帶 `-uu` 也紅;列出的項數不得少於 Retire rate 的 N。
- **沒掉東西的證明**:validator 自己比 `<base>..HEAD`。治理檔裡被刪、那一行或帶出它的上一行提到 user 的「引文」,在 HEAD 任何檔都找不到就紅;被刪或搬走的檔,HEAD 還有別的檔提到它也紅(產生的檢視算讀者,紀錄類不算);起點找得到、HEAD 找不到的「檔名「段名」」指標也紅(起點就斷的不算這一輪)。可以接受的逐筆照上面格式寫理由。
- **處置總表** 至少一列、每列有項數;合併的那一列要寫出舊錯例、合法例外、無關案例、近似情境四個結果,還要有「盲讀 N/M」:M 至少 2,N 要等於 M。**機器時間與 token** 不得是空段。
- **常讀的大塊**:validator 自己從 `--base` 算出那兩份清單(各前 10【AI 推導的初值】),每一檔都要有一列寫著完整路徑與五種處置之一。
- **逐項結局**:Phase 1 清單的每個 ID 一列,開頭就是 ID。後面要嘛是 `<base>..HEAD` 裡真的有的 commit sha,要嘛是「沒做」加理由。理由寫「下次再做」「時間不夠」「下個 session」「省工」「context budget」或只寫「無」直接紅(共同 bootstrap 的「# 自主執行 canonical」把延後列為反 pattern)。
  - 引用的 commit 若在本規則生效之後,它的 `Prune-Items` 必須列了這個 ID;不是 prune commit(沒有 `Prune-Items`)也紅。只看「sha 在區間裡」的話,同一個 sha 貼給所有 ID 也會全綠。早於本規則的 commit 沒有 `Prune-Items` 可對,只核對在區間內,並逐一印出。
  - ID 後面一開頭就寫「沒做」的列,一律當「沒做 + 理由」驗;理由裡提到的 sha 只是參考,不當成結局。
- **Human-only pending**、**被擋的指令** 不得是空段;沒有就寫「無」。
- **Self-improvement capture** 的三個小項(上面每一個 `- 名稱:` 列)都要有。

## 另外三份輸入

### phase1-findings.md(Phase 1 落檔,session-local,不 commit)

- 每個 finding 一列,開頭是 ID:`- D4-02 [P2E]:一句話說明`。ID 形如 `D4-02`、`H-M3`、`SI-1`;一列只寫一個 ID。
- 方括號裡的優先度可省略;標了 `[P2E]` / `[P2H]` 的 ID,commit 檢查會要求它單獨一個 commit(SKILL.md Phase 4)。
- 讀不到任何 ID 會紅:回 0 筆要先證明量具拿得到資料(meta-patterns M32「臨時查詢也是量具」)。

### metric-snapshots.jsonl(`${GOVERNANCE_STATE_DIR}`,預設 `<git dir>/governance-runtime/`)

- 比對的是**最後一筆 `"tag":"knowledge-prune"`** 的行(舊寫法 `"source":"knowledge-prune"` 也認),不是檔案最後一行:開遙測時 `stop_passive_logging.sh` R3 每天會追加 `"tag":"auto-daily"` 的行,「最後一行」會被它頂掉。
- 那一行要有 `base`(這輪起點 commit 的 sha,短的也行),而且和 `--base` 是同一個 commit;`retired`、`total_before`、`retire_rate` 要和報告的 Retire rate 行一致。
- `ts` 不比:snapshot 的 ts 是 UTC(`stop_passive_logging.sh` 用 `date -u`),報告標題是本地日期,台灣 00:00–08:00 兩者必然差一天。要確認的是「這一筆是這一輪寫的」,認的是 base。

### prune commit 訊息

- 哪些 commit 算 prune commit:subject 的 type 是 `prune`,或括號 scope 含 `knowledge-prune`(例:`prune(knowledge-prune D5-02): …`、`fix(knowledge-prune 反駁 #1): …`)。只在內文提到 knowledge-prune 的不算。
- 從本規則生效起才檢查:那個 commit 自己的 tree 裡已經有 `scripts/gates/static/validate-knowledge-prune-run.mjs`。更早的 commit 會逐一印出「早於本規則」再略過,不默默放行。
- 每個 prune commit 要各有一行 `Prune-Items: <ID>, <ID>` 和 `Phase0-After: <bootstrap 行數>/<hook 數>/<meta-patterns 字數>/<memory 索引條數>`。這兩行不必在 git 的 trailer 區塊裡(和 `Co-Authored-By` 之間隔一個空行也讀得到);同一個鍵出現多次,以最後一行為準。`Phase0-After` 只驗格式,數值不重算;第二格是 session_start Check 7 的 hook 數增量基準,必須在 commit 改完後用 `hooks/lib/_hook_count.sh` 同一數法量;第四格是 Check 8 的 memory 索引增量基準,用 `node scripts/tools/validate-memory-contract.mjs --index-budget` 的 `entries` 量。第四格從範本寫進這個佔位字的 commit 起必填、四格後面不得接字;更早的 commit 照三格驗(第四格的生效點看那個 commit 自己 tree 裡的本範本,不看日期)。
- 全盤輪的收尾 commit 再帶一行 `Prune-Scope: full`(完整模式沒有這一行就紅;值只准 `full`)。session_start Check 2 的 180 天只認它;局部輪不寫。
- 推最後一輪前的 D1、D4(SKILL.md「When to run」)做完,收尾 commit 帶一行 `Prune-Release: <版號>`。防線健康拿那個 commit 當時的待辦正本比:它還看不到的項,之後做完照樣點名(`scripts/lib/defense-health.mjs` `releasePruneDue`)。
- `Prune-Items` 只能是 ID 清單:ID 之間用空白、逗號、頓號或斜線分隔都可以,但除此之外不得有別的字(例 `見內文`,或 `D4-03 / 04` 這種縮寫裡的 `04`),也不得一個 ID 都沒有。
- `Prune-Items` 裡有 P2 項(用一行 `Prune-Priority: P2E` 宣告,或 findings 把該 ID 標成 `[P2E]` / `[P2H]`)時,只准 1 個 ID;數的是抽出來的不重複 ID,跟用哪種分隔符無關。

## 怎麼跑

```sh
node scripts/gates/static/validate-knowledge-prune-run.mjs --inventory <commit> [--limit 0]   # 列候選與量;前後各跑一次
node scripts/gates/static/validate-knowledge-prune-run.mjs \
  --report <prune-report.md> --findings <phase1-findings.md> \
  --snapshot <metric-snapshots.jsonl> --base <這輪起點 commit>
node scripts/gates/static/validate-knowledge-prune-run.mjs --commits-only <base>..<head>   # 只看 commit 訊息
node scripts/gates/static/validate-knowledge-prune-run.mjs --commits-only auto            # ci.yml verify-static 每支 PR 跑這個
```

- 結束碼:0 = 綠;1 = 紅,逐項印出缺什麼;2 = 量具讀不到東西(範本、git、參數,或 `--commits-only` 的區間是空的、`auto` 找不到 base)。2 不是綠。
- `auto` 的 base 跟 `story-layer-drift-invariant.mjs` 的 `resolveBase` 同一條規則:PR = `origin/<GITHUB_BASE_REF>` 的 merge-base、CI 上的 push = `HEAD^`、本機依序 `origin/main` → `main`;區間 = `<base>..HEAD`。
- `--commits-only` 的區間裡,標記 commit(驗證器的 `COMMITS_ONLY_MARKER`,b0296c96)與它之前的 commit 不檢查,並印出略過幾個:那之前已合回的 prune commit 訊息不合格、歷史又不改寫。標記不在 HEAD 的祖先鏈(squash 合併進 main 之後)就照原區間檢查。
- 完整模式在 git repo 裡跑(sha 與 commit 都從目前目錄的 repo 讀),一併檢查 `<base>..HEAD` 的 prune commit。
- 兩面對照組:`scripts/tests/gates/static/test-validate-knowledge-prune-run.mjs`。
