<!-- Authority/status: governance/planning/registry.json -->
> 2026-12-13 協調者存檔:BL-488 研究代理交件全文(子代理不寫報告檔,由協調者原樣存入);規格核對結果另記於 BL-488 evidence。本檔只作參考,規則照各自正本。

# BL-488 研究報告：哪些可以拿掉、harness 是否都必要、怎麼自動跟上(0.1.0-beta.163)

資料讀取日期：2026-12-13。repo 讀自 `/private/tmp/claude-501/ds163`(分支 pkg/b163)與主資料夾的 `.git/governance-runtime`。對話紀錄取 12/2–12/13 的 6 個 session,共 618 份 transcript(6 個主 session + 612 個子代理)、109,178 次 API 呼叫。分析腳本與結果都放在 `/private/tmp/claude-501/s/576194899253/scratchpad/bl488/`(analyze*.mjs、ctxhist.mjs、excess.mjs、persist.mjs、noise.mjs、failby.mjs、after.mjs、result*.json)。

---

## 1. 一段話結論

- **花錢的不是「repo 裡有多少檔」,而是「每次呼叫都要再讀一次的 context」。**
  - 12 天共處理 299 億 token,98% 是重讀已快取的 context。
  - 子代理佔 88%(264 億)。每次呼叫平均帶著約 27 萬 token。
  - 我們自己控制的固定載入(AGENTS.md、兩份常駐規則、MEMORY、技能清單)每次約 3.5–4.5 萬 token,約佔總處理量 11–15%。其中光 `meta-patterns.md` 一檔就約 1.5–2.1 萬。
  - context 超過 30 萬的部分佔 13.5%(40 億),超過 20 萬的佔 32%。
- **最大的省量不在刪檔，在三件事。**
  - 子代理不要長跑到幾十萬 token。
  - meta-patterns 從「全文常駐」改成「常駐索引 + 用到才載入」。
  - 冗長輸出(日誌、grep)先摘要再進 context。
- **第 2 題「harness 都必要嗎」**:證據分三級。
  - **證實必要**:規格核對(92 包抓到 193 個必修)、CI 必過閘(零捕獲 127 步判留 126 步)、17 類有紅燈證明的失效類別、發版同意閘、protected main。
  - **證據不足**:52 支寫入當下的 hook。遙測沒開，等於全盲；每支會擋的 hook 都有 CI 那一份，所以它們的角色是提早回饋，不是最後防線。
  - **已有證據顯示代價偏高、但要先補帳才能判**:結束前檢查。約 329 次擋下中約 35% 只是改了說法；另有大量純資訊的 hook 輸出。
  - **目前沒有任何一支 harness 有足夠證據可以直接列「可拿掉」。** 照派工規矩(寫不出拿掉後誰擋就不能列),本報告不列任何直接刪除，只列「改載入方式 / 降噪 / 先量再判」。
- **12/07–12/13 的「hook 入口出錯、整批放行」洪水已在 12-13 19:07 歸零**(主資料夾更新到新 main 之後,332 次 hook 輸出中 0 次失效)。但它暴露了結構風險：主資料夾的 `.claude/settings.json` 是平台保護、標了 skip-worktree 的 11-25 舊版，少了 PreToolUse 第 8 群 → `check_substantive_edit_approval_preflight.sh` 在主資料夾的 session 完全不會跑。
- **第 3 題(自動跟上)**:不新建機制，接上既有的三樣：
  - `/governance-health` 月度。
  - `governance/benchmarks/fetch.sh`(已有抓 Claude Code release notes 的段落，但主資料夾從沒抓過，網址也已轉址兩次)。
  - `defense-health.mjs` 的防線健康。

  加上「context 成本讀數」與「新模型上線時跑同任務對照」,產出候選交 `/knowledge-prune` 判，不自動刪。

---

## 2. 盤點表

### 2a. 估法
- **(a) AI token**
  - **固定載入**:取協調者 session 第一個 turn 的 attachment 字元數實測。換算用 119 筆單一 Read 的 context 增量做迴歸：非中日韓字元約 0.461 token/字，中日韓約 1.461 token/字(Read 輸出含行號，可能偏高)。下限用啟發式(英文 3.6 字/token、中文 1.2 token/字)。
  - **任務中讀到**:618 份 transcript 的工具結果(非圖片共 221.5M 字元),依路徑歸類。grep 輸出 88% 抓不到路徑，所以 grep 單列。
- **(b) 維護**:近 30 天(11-13 起,68 個 commit)變動行數的佔比。

### 2b. 固定載入(每次呼叫都重讀)
| 項目 | 字元 | 約 token | 載入時機 |
|---|---|---|---|
| CLAUDE.md + AGENTS.md | 18,811 | 9–12K | 每次 |
| meta-patterns.md | 31,422(中文 6,988) | 15–21.5K | 每次 |
| work-process.md | 4,671 | 2–3K | 每次 |
| MEMORY.md | 5,994 | 3–4K | 每次 |
| **以上 instructions 合計** | **61,111** | **29–41K** | 558/618 份 transcript 都有 |
| 專案技能清單(24 個進清單) | 9,531 | 3–6K | 每次 |
| SessionStart / UserPromptSubmit 注入 | 2,074 / 434 | 約 1.5K | 開場 / 每個 user turn |
| self-verify.md(paths `**/*`) | 5,812 | 2.4–3.5K | 碰任何檔就載 = 工作中幾乎常駐 |
| ui-development / story-rules / spec-rules | 12,428 / 15,616 / 1,281 | 5–7.6K / 7–10.4K / 0.7–0.9K | 碰對應檔才載 |
| 平台本身(不是我們的):system 33.7K、88 個工具 176.7K、MCP 說明 13.9K、延遲工具 7.8K、沙箱 7.6K 字元 | — | — | 每次 |

- 第一個 turn 的 context 中位數：主 session 101K、子代理 80K。我們能控制的部分約佔一半。
- 總量 299.4 億:cache 重讀 293.0 億、cache 寫入 5.47 億、輸出 0.95 億。
- 依 API 牌價權重(重讀 0.1×、1 小時快取寫入 2×、輸出 5×)折算約 45 億等價 token:重讀佔 65%、寫入 24%、輸出 11%。

### 2c. 全 repo 各類
4,838 個追蹤檔，共 98.6MB。

| 類 | 檔數 / 大小 | 任務中讀到(佔 221.5M) | 30 天變動 | 本報告判定 |
|---|---|---|---|---|
| 元件原始碼 | 361 / 5.7MB(70 個元件) | 4.0%(data-table.tsx 讀 186 次) | 7% | 產品本體，留 |
| spec.md | 106 / 4.0MB / 31K 行 | 1.9% | 2% | 留 |
| stories | 222 / 4.4MB(另有 225 個 .stories.tsx 中 43 個 test-only;explorations 0) | 0.7% | 4% | 留 |
| scripts/gates | 271 / 10.7MB(static 118、browser 153) | 跑閘輸出 2.3% | 3% | 留(D6 判過) |
| scripts/tests | 351 / 4.4MB | 0.07% | 含在 scripts | 留 |
| scripts/lib + tools / generators + data | 297 / 約 5.5MB | 7.9%(另 release:status 1.1%、backlog 工具 0.8%) | 20% | 留；輸出要摘要化(結論 C3) |
| 治理 rules / skills / references / memory | 7 / 153 / 約 620 / 22 | 合計約 1.1% | 治理正本 4% | 留；改載入方式(C2、C4) |
| hooks | 221 / 3.1MB(52 支、89 個測試、49 個 retired 共 236KB) | 0.65% | 5% | 留(全盲);輸出與延遲改(C5、C7) |
| historical-bugs.md | 1 / 337K 字元 | 約 0%(12 天只讀 1 次) | — | 留(不讀就不花) |
| planning / archive / backlog | 76 + 43 / 3.3MB;items.json 2.3MB(489 項) | 0.4%(grep 命中多) | 3% | 留 |
| 生成鏡像 `.claude` / `.agents` / generated | 356 / 約 4.9MB | 1.7%(Read 139 次，平均 26K) | 15% | 必留(provider 讀的是這份) |
| `.claude/logs` | 502 / 15.9MB | 0.2% | — | 已排 2027-06-05 review(低優先) |
| fork 副本 | 578 / 7.2MB | 0.3% | 14% | 留(下游要) |
| 範本副本三份 | 238 + 281 + 10 / 2.7MB | 0.36% | 16% | 待查能否合一(低優先) |
| CI workflow | 16 / 540KB(ci.yml 4,610 行、49 個 job) | 0.6% | — | 留；建置改共用(C8) |
| infra / packages/governance | 153 / 56 | 0.05% | — | 留 |
| 圖片、夾具、基準 | 240 + 116 / 10MB | 圖片 Read 1,290 次(token 量不到) | — | 留 |
| repo 外(日誌、暫存、交接筆記) | — | 16.2% + 交接 2.6% + scratch 2.2% | — | 輸出要摘要化(C3) |
| grep(無法逐檔歸類) / git 讀取 | — | 28.4% / 14.1% | — | 見 C3 |

- **副本噪音實測**:工具輸出中提到副本路徑的行合計 4.7M 字元(planning 1.39M、backlog 0.80M、範本 0.79M、fork 0.66M、logs 0.42M、.claude 鏡像 0.41M、.agents 0.22M),只佔 2.1%。之前以 `git grep -c` 抽樣得到的 54% 只是上限，實際任務沒有那麼多噪音。
- **維護成本**:副本與生成物合計約 45% 的變動行數，但都是機器產生(由 governance:check 擋漂移),人工成本低。主要代價是 diff 變大、審查時要讀的東西變多。

---

## 3. Claude 產品能力對照(一手來源，讀取日期 2026-12-13,全部改述)

| 類 | 官方怎麼說 | 我們現況 | 落差 |
|---|---|---|---|
| 常駐指示 | CLAUDE.md 建議 200 行內；越長越佔 context、遵循度越低；它不是強制設定;@import 不省 context;path-scoped rules 只在碰到符合路徑的檔時載入 [MEM]。另建議把 CLAUDE.md 的說明搬去 skills [COST] | bootstrap 209 行接近目標，但 meta-patterns(4.7 萬字)常駐，是固定載入的六成 | 「常駐」標記在 meta-patterns,不在 bootstrap |
| 強調語 | 新模型受訓精準遵循；強烈語氣可能造成過度套用，應放軟並說明理由 [PROMPT][BP] | 大量「必／禁／BLOCKER／鐵律」;結束前檢查約 35% 只改說法 | 是否因果未證，列為要 A/B 的假設 |
| hook | 每次都必須發生的事做成 hook [BP];注入的 context 有 10,000 字上限；有 `async` 背景執行;`if` 欄位可依權限規則語法過濾(例如只對某類 Bash 指令或路徑跑);同事件平行跑 [HK] | 52 支單一入口;`if` 0 處、`async` 0 處;每次工具呼叫 hook 平均約 1.0 秒;PreToolUse:Bash 6.2 萬次 | 官方的過濾與背景執行都沒用到 |
| skills | 清單中的每個 skill 每個 turn 都佔 context;description + when_to_use 截在 1,536 字;設 `disable-model-invocation: true` 的 description **不進 context**,只有 user 叫用才載入 [SK] | 28 個 skill,0 個設這個旗標;prototype 自己的描述寫「只在 user 明講時才用」 | 可機械化執行該描述，並省清單 |
| 子代理 | 每個子代理有獨立 context,可限工具、可指定模型 [SA];把冗長操作交給子代理 [COST] | 612 個子代理佔 88% token;每個中位數 104 次呼叫、p90 377、最多 3,019 | 長跑子代理是最大成本 |
| 成本觀測 | `/usage` 依 skills / 子代理 / plugin / MCP 歸因並給建議(v2.1.305+);`/context` 看分類;快取統計列(v2.1.251+) [COST][CTX] | 自建 agent-token-readback.mjs 讀 transcript;本 session 版本 2.1.345 已可用 | 沒接進 governance-health |
| 沙箱 / 權限 | OS 層沙箱不是安全邊界,Read / Edit 工具不受沙箱限制 [SB];auto mode 由獨立分類器在動作前審查 [PM] | 真邊界是 protected main + required CI,與 AGENTS.md 一致 | 無 |
| context 工程 | context 是有限資源、邊際效益遞減；要最小的高訊號集合、用到才載入 [CE];skills 啟動只預載名稱與描述 [AS] | 見 C1–C3 | 同上 |
| 模型 | Fable 5.2 / Opus 5.5 / Sonnet 5.5 / Haiku 5.5 都是 1M context、最大輸出 128K [MODELS];Opus 5.5 等的思考無法關閉 [COST] | context 出現到約 1M;壓縮 487 次 | 1M 讓長跑變成可能，也讓成本變高 |
| 更新紀錄 | CHANGELOG 版本標題沒有日期;可見最新 2.1.346 [CL] | fetch.sh 指向 docs.claude.com 的 release notes,實測 301 → platform.claude.com → 307 → GitHub CHANGELOG | 要用版本號當游標 |

來源:
- [MEM] https://code.claude.com/docs/en/memory
- [BP] https://code.claude.com/docs/en/best-practices
- [HK] https://code.claude.com/docs/en/hooks-guide 與 https://code.claude.com/docs/en/hooks(後者只讀到 30.5 萬字元中的前 10 萬)
- [SK] https://code.claude.com/docs/en/skills
- [COST] https://code.claude.com/docs/en/costs
- [CTX] https://code.claude.com/docs/en/context-window
- [SA] https://code.claude.com/docs/en/sub-agents
- [SB] https://code.claude.com/docs/en/sandboxing
- [PM] https://code.claude.com/docs/en/permission-modes
- [PROMPT] https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
- [MODELS] https://platform.claude.com/docs/en/models/overview
- [CE] https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
- [AS] https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills
- [CL] https://github.com/anthropics/claude-code/blob/main/CHANGELOG.md

SA、SB、PM 三則沒有逐字核對。

---

## 4. 結論清單(依省量排序)

### C1 子代理長跑 → 設 context 上限、到點交棒(判定：改流程，不是拿掉)
- **依據**:context 超過 30 萬的部分 40.4 億(13.5%)、超過 20 萬 95.8 億(32%)[excess.mjs];官方建議用子代理隔離冗長操作 [COST][CE]。
- **省量**:上限 40 億 token。扣掉交棒重新啟動(每次約 8–13 萬)後估 20–30 億(7–10%);依權重約 2–3 億等價。
- **牆鐘**:交棒多一次啟動，約 +1 分鐘；長 context 每次呼叫較慢，但幅度量不到。
- **拿掉後誰擋**:沒有拿掉任何東西；品質仍由規格核對與 CI 擋。
- **風險**:交棒會掉細節 → 重工。
- **驗證**:同任務 A/B。最近 2 包各跑兩次(不設上限 vs 30 萬交棒),比必修數、CI 第一次讀回、總 token、牆鐘。
- **分權**:AUTO。改 work-process.md 要照它的「迭代」附證據檔並加版本紀錄。

### C2 meta-patterns 改成「常駐一行索引 + 全文用到才載入」(判定：改載入位置，條文不變)
- **依據**:[MEM] path-scoped rules、[COST] 把說明搬到 skills、[CE] 用到才載入。查不到 user 原話要求它常駐(在 governance/memory 與 rule-placement 中 grep「always loads / 常駐」都沒有 user 原話)。
- **省量**:每次省 1.2–1.85 萬 × 10.9 萬次 ≈ 13–20 億 token(4–7%),依權重約 1.3–2 億等價。
- **牆鐘**:≈0。
- **拿掉後誰擋**:每條 M-rule 的觸發條件仍常駐(索引);已機械化的子規則照舊由 hook 與閘擋，例如：
  - M22 → `check_benchmark_citation.sh` 加 `benchmark-citation-invariant.mjs`
  - M23 → `check_story_invariants.sh` R8 / R9
  - M24 → `check_field_family_invariants.sh` A.4
  - M25 → `check_pattern_invariants.sh` C.1
  - M28 → `check_solo_workflow.sh`
  - M29 → `check_ds_anchor_preflight.sh`
  - M30 → `check_wrapper_primitive_schema_drift.sh`
  - M7 → `gate-reachability-invariant.mjs`

  都見 `.claude/rules/meta-patterns.md` 各列。只靠 AI 判斷的部分(例如 M18 propose 自檢)由對應 skill 載入全文。
- **風險**:模型沒看到全文就漏套某條 M-rule。
- **驗證**:同 C1 的 A/B,另加一組「把 M-rule 違反當題目」的固定任務(用 historical-bugs.md 的錨例)。
- **分權**:搬位置、不改條文 → AUTO;要刪減或改寫條文 → 另案。

### C3 冗長輸出先摘要再進 context(判定：改輸出，不是拿掉)
- **依據**:非圖片工具輸出中，讀 repo 外日誌 16.2%、grep 28.4%、git 讀取 14.1%;官方建議用 hook 前處理(PreToolUse 的 `updatedInput` 可改寫指令，例如只留失敗)[COST]。
- **做法**:
  - release:status、閘、測試 runner 預設只印失敗摘要加全文檔路徑。
  - 對「生成輸出」(依 `protected-root-classification.json`)加 `.ignore`,讓 rg 預設略過。
  - M10 的「誰在讀」盤點一律加 `--no-ignore`,並把這句寫進 M10 子規則。
- **省量**:粗估 5–10 億 token。依「每個工具輸出字元會被後續約百次呼叫重讀」的模型估算，沒有實測。
- **牆鐘**:小幅縮短。
- **拿掉後誰擋**:exit code 與判定不變，全文仍在檔裡。
- **風險**:把真錯誤摘要掉；把仍有讀者的檔從 grep 結果中藏起來(M10 假陰性)。
- **驗證**:對 20 筆已知紅的歷史輸出跑摘要器，必須全部保住失敗行；對 M10 盤點跑 `--no-ignore` 與預設兩面比對。
- **分權**:AUTO(M10 加一句屬治理工程)。

### C4 AGENTS.md / MEMORY 把只在特定情境用的段落搬到 skill 或 path-scoped(判定：改位置)
- **例子**:release 五步表只在發版時需要 → 可搬進 release 相關 skill,AGENTS.md 留一行指向。
- **省量**:每次 3–5K → 3–5 億 token(1–1.7%)。
- **牆鐘**:≈0。
- **拿掉後誰擋**:發版同意由 `release:auto` 的 `AWAITING_USER_RELEASE_CONSENT` 機械擋，不靠 AI 記得。
- **風險**:Codex 讀 AGENTS.md 整條鏈有 32KiB 上限(`check-agents-bootstrap.mjs` A1 守),搬出後 Codex 也要找得到。
- **驗證**:governance:check、check-agents-bootstrap,加 Codex 同任務一次。
- **分權**:搬位置 AUTO;含 user 原話的段落(2026-09-02 發版同意原話)**逐字搬、不改語意**;若要刪改 → 要 user 同意。

### C5 hook 注入的文字(判定：失效洪水已修；資訊輸出可降成靜默)
- **事實**:
  - 12 天 hook 注入約 800 萬 token,後續被重讀 5.2 億 [persist.mjs]。其中「入口出錯、整批放行」的警告佔 3.6 億。
  - 失效以 event/group payload mismatch 為主：12-10 有 6,657 次、12-11 有 13,503 次、12-12 有 3,013 次、12-13 有 2,728 次。
  - 主資料夾 12-13 19:07 從 84eb821f7(161)更新到 908917564 之後，失效數為 0(332 次 hook 輸出)。所以 BL-349 的程式已生效，未來不再省這筆。
- **仍可省**:
  - 純資訊輸出約 1.6 億(重讀量)。來源：barrel 自動重生 805K 字元 / 2,084 次、SessionStart「AI 必 AUTO-RUN /knowledge-prune」499K / 483 次、「既有違規，不擋」419K / 537 次、spec 行數警告 126K、emulate sh 提示 105K / 626 次。
  - SessionStart 的 prune 指令連子代理都收到(本子代理這次也收到了，我沒有照做，因為不在派工範圍)。
- **做法**:只在「擋下」或「新違規」時輸出；既有違規移到 release:status;SessionStart 指令只給協調者 session。
- **牆鐘**:≈0;少一些被帶偏的回合。
- **拿掉後誰擋**:擋下的路徑不變；既有違規由 release:status 防線健康列帳。
- **驗證**:hook 測試加輸出快照的兩面對照(新違規仍輸出、既有違規不輸出)。
- **分權**:AUTO。

### C6 結束前檢查(Stop)的誤擋(判定：先補標籤、再依既有規則判)
- **事實**:
  - 合回點帳本:316 次擋下沒有標籤(只改說法 107 次);有標籤的 M13 / M12 各 4 次，其中只改說法各 3 次。
  - self-audit 警告 17 天 2,152 筆，重複最多的：data-table.spec 807/800 共 868 次(12-06 止)、PushNotification gap 460 次、「該不該問」457 次、「問句未正面回答」418 次、「Topic hook」379 次、trigger-phrase 240 次(後五項都持續到 12-13)。
- **省量**:約 1–1.5 億 token,加約 115 個多出來的回合。
- **牆鐘**:Stop p50 4.3 秒、p90 58 秒，每次擋下再加一個模型回合；12 天約 2 小時。
- **既有規則**:`rule-placement.md:179` 已定「只改說法過半(樣本 ≥10)→ 發現」,但沒有標籤就判不了。
- **拿掉後誰擋**:目前不拿掉；判完要降級的那幾條，要逐條寫出交付物層的替代檢查。
- **風險**:有幾條源自 user 原話(見第 6 節),不能自行降級。
- **驗證**:BL-338 補標籤後讀一版的帳。
- **分權**:補標籤 AUTO;PushNotification 警告是否在「沒有該工具的子代理」也照發 → AUTO 查 bug(記憶檔說能力缺席不阻擋)。

### C7 hook 延遲(判定：用官方 `if` / `async`,不拿掉)
- **事實**:hook 時間(同階段平行 hook 取最大值)合計約 12.5 小時，分攤在 44,252 次工具呼叫上，平均約 1.0 秒；PreToolUse:Bash 62,345 次，p50 277ms、p90 1.95 秒；PostToolUse:Edit p50 1.29 秒、p90 6.5 秒。
- **做法**:
  - 逐支看 Bash hook 實際檢查哪類指令，用 `if` 只對相關指令跑(要保留攔「用 shell 寫檔」的那幾支)。
  - 只記錄、不擋的 hook(例如 passive logging)改 `async`。
- **省量**:token ≈0;牆鐘估省 30–50% hook 時間(12 天約 4–6 代理小時)。這是估計。
- **拿掉後誰擋**:判定邏輯不變。
- **驗證**:拿一批歷史 Bash 指令，新舊設定各重播一次，擋下決定必須一致(兩面)。
- **分權**:AUTO。

### C8 CI 瀏覽器閘重複建置(判定：改成建一次共用)
- **事實**:
  - 一次完整 PR CI 約 920–980 機器分鐘、牆鐘約 35 分；瀏覽器閘佔 92%(940 分中的 864 分，佔 92 格中的 73 格)。
  - ci.yml 中「Build the Storybook the browser gates load」出現 30 次、build:lib 33 次。
  - 一個 PR 在 43 小時內跑了 50 次、20,137 機器分鐘。
- **省量**:每次完整 run 約 30–240 機器分鐘。CI 步驟計時量不到(gh 被沙箱 TLS 擋),這是假設；本機 Storybook 的 Vite 建置約 23 秒。
- **牆鐘**:關鍵路徑大致不變，可能多 1–2 分鐘上傳 / 下載；若有併行上限，排隊會變短(方案上限量不到)。
- **拿掉後誰擋**:同一 commit 建一次，下游 job 驗 artifact 的 commit 等於 head;保留 stale-build guard;另建參考(main)Storybook 的 job 照舊。
- **驗證**:3 次 run 前後比機器分鐘，並故意給舊 artifact 看會不會紅。
- **分權**:AUTO。backlog 目前沒有這項。

### C9 排程 workflow 6 支全紅(判定：修根因)
- **事實**:Governance harnesses nightly 自 08-11 起連續 120 次沒全綠，大多卡在安裝步驟。每晚燒機器時間，卻沒有訊號。
- **分權**:AUTO,已有 BL-055(進行中)。

### C10 技能清單(判定：2 個改成只能由 user 叫用)
- **候選**:prototype(描述自己就寫只在 user 明講才用)、delivery-handoff(只在產品定案後)。
- **省量**:約 0.7–1K token/次 → 約 1 億 token(0.3%)。
- **牆鐘**:0。
- **注意**:會被其他 skill 串接叫用的(例如 product-ui-audit)不能設。
- **分權**:改變 user 的叫用方式(之後要打 `/prototype`)→ **要 user 同意**(第 6 節)。

### C11 其他：省量小，記錄、不建議現在做
- historical-bugs.md 拆檔:12 天只讀 1 次。
- `.claude/logs` 提早歸檔：佔工具輸出 0.2%,已有 2027-06-05 review。
- 三份範本副本能否合一：要先查 build graph 的 owner。
- hooks/retired 搬出：還有 16 個檔引用這個路徑。
- 價值閘：都不是 user 看得到的錯，也不是 CI 紅 → 只記追蹤。

### C12 必須留(及理由)
- **規格核對**:92 包抓到 193 個必修;53 包花 48.3M 新處理 token、抓到 134 個必修。
- **CI 必過閘**:零捕獲候選 127 步判留 126 步、合併 1 步，見 prune-bl482。
- **有紅燈證明的閘**:17 類有故意弄壞會紅的證明。
- **發版同意閘**:user 2026-09-02 原話。
- **protected main + required CI**:官方說沙箱不是安全邊界 [SB],真邊界在這裡。
- **52 支寫入當下的 hook**:暫留。`gate-reachability-baseline.json` 的 `hooksWithoutCiCopy = []`,也就是每支會擋的都有 CI 那一份(ci.yml:4247 Hook CI replay)。要退場得先開遙測量擋下次數。12/07–12/13 hook 幾乎沒跑是天然對照，但同期 b162 有 42/94 次 CI 紅、混雜因素多，**不能據此下「hook 沒用」的結論**。

---

## 5. 第 3 題：自動跟上機制(接既有的，不新建工具)

1. **觸發**:沿用 `/governance-health` 月度到期(`defense-health.mjs` `dueAiSkills`,超過 30 天列「到期」)。
2. **外部訊號**:修 `governance/benchmarks/fetch.sh`。
   - 網址改成實測最後的落點(GitHub CHANGELOG),並加官方文件頁清單(memory、best-practices、hooks、skills、costs、sub-agents、models overview)。
   - 因為 CHANGELOG 沒有日期，以「上次讀到的版本號」當游標(本次 2.1.346)。
   - 主資料夾目前沒有 `last-fetch.txt`,等於從沒抓過，`/knowledge-prune` Phase 0.5 讀的 `claude-code-features.md` 也不存在。
3. **內部讀數**:進防線健康，和既有的零捕獲、重疊、檢查的帳並列。新增：
   - 固定載入 token(每版量一次第一個 turn 的 attachment)
   - 每次呼叫的 context 分佈與 >30 萬的佔比
   - 子代理佔比
   - hook 注入字元
   - hook 入口失效數(`adapter-failures` 已在 162 有寫入端;主資料夾目前沒有這個資料夾，要讀回確認真的會寫)
   - hook 延遲 p90
   - 主資料夾落後 origin/main 的天數

   門檻(AI 推導的初值，兩版後重定):比上一版 +10% 就點名。可用 `/usage`、`/context`(v2.1.305+)交叉驗。
4. **遙測窗**:每季開兩週 `GOVERNANCE_TELEMETRY_OPT_IN=1`,跑 `npm run audit:hook-quality` 產生 hook 擋下 / 零擋下名單，交 `/knowledge-prune` D2。
5. **新模型上線**:由 `goal-coverage.json` 的 `reviewerModel` 跑「同任務有 / 沒有某類 harness」對照，抽 2 包，比必修數與 CI 第一次讀回。
6. **判與退場**:產出只是候選，交 `/knowledge-prune` 判，照 rule-placement 退場程序；判「留」要有地方記(BL-490 open);源自 user 原話的規則 → 問 user。**不自動刪。**
7. **成本**:
   - 每月一次約一個代理(讀 8 頁約 10 萬字元，處理量約 1–3M token)。
   - 遙測：只寫本機檔。
   - 對照：每次新模型約 2 包的實作加核對花費(以 53 包 48.3M 推算，核對約 0.9M 新處理 token/包)。
8. **缺的**:
   - fetch.sh 的網址與游標
   - governance-health 讀官方頁的步驟
   - 防線健康的 context 成本列
   - adapter-failures 寫入的讀回
   - 對照實驗的步驟(住 knowledge-prune references,不另建工具)

---

## 6. 要 user 決定的

- **沒有產品 / UI / UX SSOT 的真取捨**,所以沒有 `product-ui-ux-decision` 項。
- 以下因為動到 user 原話定過的規則，或要 user 的授權動作，標「要 user 同意」:
  1. **更新主資料夾 `.claude/settings.json`**(平台保護檔、標了 skip-worktree、11-25 舊版):少了 PreToolUse 第 8 群(`check_substantive_edit_approval_preflight.sh` 在主資料夾的 session 不會跑)、群組沒帶 `--group-id`。需要 user 在 Claude Code 權限提示中核准一次寫入。這是授權動作，不是把指令交給 user 跑。關聯 BL-349(已 done,這是殘留)。
  2. **prototype / delivery-handoff 設 `disable-model-invocation`**:之後要由 user 打 `/prototype` 才會啟動(C10)。
  3. **有條件**:等 C6 的帳顯示下列檢查「只改說法過半」時，降級前要 user 同意。
     - PushNotification:user 2026-05-17「通知都先強制推，等到我覺得不好用再調整」,出處 `governance/memory/feedback_push_always_call.md:3`。
     - 問句必正面回答:user 2026-08-09,出處 `feedback_propose_discipline.md:46`。
     - SSOT 必 P0 不得降成提醒：user 2026-05-27「那為何不全部 ssot 都要強制吻合?」,出處 `feedback_ssot_mechanical_p0_not_p1_warn_2026_05_27.md:12`,AGENTS.md「分診與預算」明列為例外。

  任何「降成提醒」若碰到 SSOT 機械強制的檢查，都受第三條約束。

---

## 7. 量不到或查不到的

- **hook 擋下次數**:遙測沒開，`audit:hook-quality` 回報 blind=true、fire log 0 筆，登記的 52 支中 48 支 unknown。
- **CI 步驟計時**:gh 被沙箱 TLS 擋(x509 OSStatus -26276),沒有繞過。
- 結束前檢查有 316 次擋下沒有標籤。
- 治理佔總花費的比例(BL-338 尚未定上限)。
- CHANGELOG 各版本的日期，以及 2026 下半年哪些功能何時推出。
- auto mode 分類器的完整判準。
- 圖片的 token(1,290 次 Read)。
- grep 輸出逐行歸屬(88% 抓不到路徑)。
- C3 / C7 / C8 的省量是模型估計，要靠對照組實測。
- 子代理能不能不載入 CLAUDE.md:官方文件中查不到。
- auto-compact 門檻可否調整：本次沒查證。
- skills 實際叫用次數(沒有 skill-invokes.jsonl)。
- 主資料夾 GitHub Actions 的併行上限(方案)。
- hooks 頁只讀到前 10 萬字元,Stop 連續擋下上限未逐字核對。

### 揭露
- 沒有改任何 repo 追蹤檔。
- `npm run audit:hook-quality` 在 ds163 的 `.git/governance-runtime/evidence/audit/hook-quality-report.json` 寫了一份報告(執行期資料、非追蹤檔)。
- 中途誤以無參數跑過一次 analyze3.mjs,沒有影響。

---

## 8. 建議拆成的可派工待辦

| # | 待辦 | 分權 | 完成條件 |
|---|---|---|---|
| T1 | 子代理 context 上限 + 交棒的同任務 A/B(C1) | AUTO(證據檔進 governance/planning,work-process 加版本紀錄) | 2 包 × 2 組的必修數、CI 第一次讀回、token、牆鐘 |
| T2 | meta-patterns 改「常駐索引 + 用到才載入」(C2) | AUTO(條文不改) | A/B 不劣化；governance:generate / check、work-process-ssot-invariant、check-agents-bootstrap 綠 |
| T3 | 冗長輸出摘要化 + 生成輸出 `.ignore` + M10 加 `--no-ignore`(C3) | AUTO | 20 筆已知紅輸出摘要後全保留；M10 兩面比對 |
| T4 | AGENTS.md / MEMORY 情境段落搬位置(C4) | AUTO(原話逐字搬) | Codex 32KiB 閘綠 + 一次 Codex 同任務 |
| T5 | hook 純資訊輸出靜音、SessionStart 指令只給協調者(C5) | AUTO | 輸出快照兩面測試 |
| T6 | Bash / Edit hook 加 `if` 過濾、log 類改 `async`(C7) | AUTO | 歷史指令重播，擋下決定一致 |
| T7 | CI 建一次 Storybook / build:lib 共用 artifact(C8) | AUTO(新開) | 3 次 run 機器分鐘前後比；舊 artifact 會紅 |
| T8 | 排程 workflow 安裝步驟根因(C9) | AUTO(併入 BL-055) | nightly 連續綠 |
| T9 | Stop 標籤補齊後依 rule-placement:179 判；查 PushNotification 警告在沒有該工具時是否誤發(C6) | AUTO(併入 BL-338) | 一版的帳；誤發確認或排除 |
| T10 | 自動跟上：修 fetch.sh 網址與版本游標、governance-health 讀官方頁、防線健康加 context 成本與 hook 失效 / 延遲列、主資料夾落後天數(第 5 節) | AUTO | 一次月度跑出候選清單並交 /knowledge-prune |
| T11 | 開兩週遙測窗 + audit:hook-quality(第 5 節第 4 點) | AUTO | 52 支 hook 都有擋下次數 |
| T12 | 主資料夾 `.claude/settings.json` 更新到現行版 | **要 user 授權一次寫入**(第 6 節第 1 點) | 第 8 群有入口、每群帶 group-id;SessionStart 不再報缺 |
| T13 | prototype / delivery-handoff 設 disable-model-invocation | **要 user 同意**(第 6 節第 2 點) | 清單少 2 項 |
| T14 | C11 低優先項只記追蹤 | AUTO(價值閘：不修) | — |

建議順序:T12(需要 user 的一次核准，且影響 hook 覆蓋)→ T1、T2(最大省量，可平行)→ T3、T5、T6、T7 → T10、T11 → T9、T8 依既有待辦。
