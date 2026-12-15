<!-- Authority/status: governance/planning/registry.json -->
# 固定載入瘦身(0.1.0-beta.166 包 tokens):BL-496 release 段搬出的實量,BL-493 / BL-494 乙的 A/B 設計與預估花費(2026-12-15)

> 用途:`scripts/gates/static/check-agents-bootstrap.mjs` A6 上限的出處(BL-496 搬段後實量),以及 BL-493 / BL-494 乙「先設計、估花費、跑最小規模」的紀錄。本檔只作參考,規則照各自正本。
> 量法:`AGENTS.md`、`CLAUDE.md`、`rules/` 底下沒有 paths 前置設定的 `meta-patterns.md`、`work-process.md`(= A6 四檔)加 `governance/memory/MEMORY.md`;token 上限係數(非中日韓字 0.461、中日韓字 1.461)與下限(英 3.6 字 / token、中 1.2 token / 字)照 `governance/planning/2026-12-13-bl488-repo-and-harness-slimming-research.md` 第 2a 節;中日韓字 = U+2E80–U+9FFF、U+F900–U+FAFF、U+FF00–U+FFEF。

## 1. BL-496:release 段搬到 `skills/standard-release/SKILL.md`

### 1a. 改前 / 改後(同一支量法,改前 = 29aa8e71)

| 檔 | 改前 bytes / 字元 / token | 改後 bytes / 字元 / token |
|---|---|---|
| AGENTS.md | 22,637 / 16,118 / 7,413–10,613 | 20,119 / 14,352 / 6,576–9,424 |
| CLAUDE.md | 3,191 / 2,521 / 998–1,485 | 不變 |
| meta-patterns.md | 46,065 / 31,002 / 15,355–21,604 | 不變 |
| work-process.md | 9,565 / 5,513 / 3,389–4,555 | 不變 |
| MEMORY.md | 7,499 / 5,771 / 2,375–3,497 | 不變 |
| 五檔合計 | 88,957 / 60,925 / 29,530–41,754 | 86,439 / 59,159 / 28,693–40,565 |
| A6 四檔 bytes | 81,458 | 78,940(−2,518) |
| Codex A1 鏈(root + packages/design-system + fork,含分隔) | 32,699 / 32,768 | 30,181 / 32,768 |

新技能在 Claude 技能清單每回合多一行(名稱 + description):+239 bytes / 135 字元 / 約 82–110 token;扣掉它,每次呼叫淨省約 755–1,079 token。

**開場固定載入上限 = 78940 bytes**:BL-496 搬段後實量,照 A6 慣例釘回實量、不留空位。

### 1b. 搬了什麼

`AGENTS.md`「# Git / release canonical」的第一句(1 chat = 1 working branch + 1 PR;protected `main` + required CI 不可繞過)每 session 都要,留在原處;其後的五步表、1.5 發版同意(含 2026-09-02 user 原話)、公開入口、禁止清單(含 2026-09-02 錨)逐字搬到 `packages/design-system/ds-canonical/skills/standard-release/SKILL.md`「Workflow」段。逐字比對:改前第 102 行(第一句之後)與第 104–115 行每一行都原樣出現在新檔(12 段 0 差異)。原處改成一句指向,保留五步名稱(`infra/governance/test/release-workflow.test.mjs` 要 AGENTS.md 依序出現五步名稱與 `release-workflow.json`)與「缺同意收據 release:auto 停在預覽」。

拿掉後誰擋:發版同意 = `scripts/tools/release-orchestrator.mjs` 沒有收據印 `AWAITING_USER_RELEASE_CONSENT` 停在預覽(不靠 AI 記得);Codex 讀的 AGENTS 鏈由 `check-agents-bootstrap.mjs` A1 擋;新技能投影到 `.claude/skills` 與 `.agents/skills`(兩家都找得到),AGENTS.md 那一句也直接指到檔案路徑。

### 1c. 其餘段落先量再判

| 段 | bytes(改後) | 判定 |
|---|---|---|
| 本專案 AI 治理核心 | 1,342 | 留:authority 邊界,每個任務都用 |
| 6 條 mindset | 1,971 | 留:每個任務的態度 |
| Rule Index | 1,471 | 留:Codex 只靠它找規則檔(A3 守) |
| 治理 canonical | 1,162 | 留:user 糾正後就要用(常見),寫不出機械擋 |
| 稽核 canonical | 1,551 | 留:Tier 1「stakeholder 產出必過雙層 audit」是開工前就要知道的 signal 規則,沒有機械擋 |
| Independent second opinion | 954 | 留:「只有明確要求才啟動」防止自行啟動審查,是 signal;另 `check-provider-neutral-ssot-residue.mjs` 讀這段 |
| 任務導航表 | 1,921 | 留:導航 |
| 自主執行 canonical | 4,789 | 留:分權核心(A7 / A8 守) |
| 失敗記憶索引 | 2,617 | 留:技術沉默陷阱,事前不知道需要,只能常駐 |
| 其餘五段 | 共 1,479 | 留:各 < 400 bytes |

只有 release 段同時符合「只在特定情境用」與「拿掉後有機械擋」。MEMORY.md 索引 20 行:每行是對應記憶檔唯一的發現路徑,描述本身帶規則訊號(例:feedback_propose_discipline 821 bytes);縮描述要先做與 BL-494 乙同型的 A/B,本輪不動。

## 2. BL-493:子代理到點交棒的 A/B

### 2a. 先量(不花新 token):合回點帳本 87 支包代理的實際 context

讀 `governance/merge-points/ledger.json` 每包的代理 id,對應本機對話紀錄(`~/.claude/projects/<專案>/<session>/subagents/agent-<id>.jsonl`),每次呼叫的 context = input + cacheRead + cacheWrite(以 message.id 去重)。帳本 183 支代理中 87 支讀得到紀錄(其餘紀錄已不在本機)。

| 讀數 | 值 |
|---|---|
| 代理 / 呼叫 / 處理 token | 87 / 20,270 / 49.6 億 |
| 單次呼叫 context 峰值 | 中位數 366K、最大 372K |
| 自動壓縮(相鄰兩次掉 > 10 萬) | 128 次,87 支中 60 支有 |
| 壓縮前 / 壓縮後 / 第一次呼叫 context 中位數 | 366K / 141K / 90K |
| 超過 30 萬 / 25 萬 / 20 萬的部分佔處理量 | 3.5% / 11.1% / 23.1% |

結論:包代理的 context 已被平台自動壓縮釘在約 36.7 萬,不會長到「幾十萬以上無上限」;30 萬交棒能省的上限是 30–36.7 萬那一段 = 處理量 3.5%,而且幾乎全是快取讀取(牌價 0.1×),再扣掉每次交棒重新開工(第一次呼叫中位數 9 萬、要重讀檔)。研究報告的 13.5% 是全部 618 份紀錄的數字,不是包代理;它的組成見 2d(約四成主 session、約四成 12-02 以前沒被封頂的 23 支子代理、約兩成才是封頂後的包代理 —— 規格核對指出原句只歸給主 session 不完整)。

### 2b. A/B 設計(最小足以判斷)

- 題目:最近一版裡峰值碰到壓縮線、必修數已知的小包 1 個(候選:165-mp1 的 tooltip-focus,實作 33.5M、峰值 367K、必修 0)。
- 兩組各跑 2 次:A = 照現行(不設上限,平台自動壓縮);B = 協調者讀對話紀錄,context 一過門檻就以 SendMessage 要代理交棒,新代理接交棒清單續做。代理看不到自己的 context,門檻只能由外部量具判(M37:不能拿「呼叫次數」代替 context)。
- 比:規格核對必修數、本機檢查收據紅數、總 token(四項)、新處理 token、牆鐘;CI 第一次讀回要推 GitHub,交合回點。
- 判定:B 的必修數與收據紅數不多於 A(兩次都),且總 token 少 ≥ 3% → 才改 work-process.md。
- 預估花費:實作每次 35–55M 總 token(帳本同規模包 33.5M–55.6M)、核對每次 0.7–8M → 4 次約 150–250M 總 token(新處理約 4–6M);四份副本並行,牆鐘約 1.5–2 小時。

### 2c. 判定:不跑

預期收益上限 = 包代理處理量的 3.5%:帳本這 87 支共 49.6 億,3.5% ≈ 1.7 億,幾乎全是快取讀取(牌價 0.1× ≈ 1,700 萬等價),分攤在 b161–b165 約 5 版 ≈ 每版 3,500 萬處理量;還沒扣每次交棒重新開工(第一次呼叫中位數 9 萬、要重讀檔)。A/B 本身 150–250M 總 token ≈ 4–7 版的收益上限,而且交棒有掉細節的風險要另外付。依「不浪費 token」與價值閘,不值得跑;work-process.md 不改(沒有通過的 A/B 就不加交棒規則)。若要更大的段,20 萬門檻佔 23.1%,但交棒次數約加倍,要另立題目、用同一套設計。

### 2d. 規格核對後補量:近 14 天全部紀錄與峰值超過 40 萬的 23 支(2026-12-15 第二輪)

量法同 2a,範圍改成本專案近 14 天(以檔案修改時間判)的全部對話紀錄,主 session 與子代理都算;與規格核對者的量法相同。子代理各列是同一次讀取(逐支峰值、回放都用它);主 session 列是規格核對者的腳本在同一時窗另跑一次,全部列由兩者相加。

| 分群 | 紀錄數 | 處理量 | 超過 30 萬 | 超過 20 萬 |
|---|---|---|---|---|
| 全部 | 478 | 308.6 億 | 11.6% | 30.8% |
| 主 session(1M context) | 13 | 63.0 億 | 22.8% | 42.6% |
| 子代理 | 465 | 245.6 億 | 8.8% | 27.8% |
| 子代理峰值 ≤ 40 萬 | 442 | 210.9 億 | 3.5% | 22.8% |
| 子代理峰值 > 40 萬 | 23 | 34.8 億 | 40.8%(14.2 億) | 58.4% |
| 子代理,2026-12-02 08:00 以前開始 | 38 | 36.7 億 | 38.8% | 56.3% |
| 子代理,2026-12-02 08:00 以後開始 | 427 | 208.9 億 | 3.5% | 22.8% |

**(a) 歸因:23 支全部在 2026-12-02 以前,是平台當時沒有封頂,不是哪一種派工。**

- 來源:21 支是 session b62759b0(2026-12-01 03:41 → 12-02 04:13,0.1.0-beta.158 那一版的工作),Claude Code 2.1.333;2 支是 session e3ca5721(11-26 15:03 → 11-27 06:08,0.1.0-beta.151 第 2 批),2.1.332。都不在合回點帳本裡(帳本從之後的版才記),所以 2a 的 87 支沒有它們。
- 角色:實作 16、規格核對 5、Fable 驗證 2;agentType 全部 general-purpose(沒有 fork)。模型:claude-opus-5-5 20 支、claude-fable-5-2 3 支。
- context 上限:1M。峰值 962–967K 的 5 支都在約 96.5 萬自動壓縮(23 支共 6 次,壓縮前中位數 965K、壓縮後 138K);其餘 18 支沒長到 96.5 萬就結束,所以完全沒壓縮過。
- 為什麼沒被封頂:2.1.335(2026-12-03 起的 session)以後,所有子代理的壓縮線都在約 36.6 萬 —— 近 14 天封頂後的子代理壓縮 500 次,壓縮前中位數 366K、壓縮後 134K,不分模型(Opus / Fable / Sonnet)與類型(general-purpose 331 支最高 372K、fork 7 支最高 285K、Fable 17 支最高 398K)。12-02 08:00 以前 38 支有 23 支超過 40 萬;之後 427 支 0 支(最大 398K)。2.1.334(session 27529d89)只有 3 支、峰值 303K,判不出。版本分界是紀錄看得到的;平台改了哪個設定沒有一手文件,這一句是 AI 推導。

各支多花多少(回放:同一串呼叫套「到 366K 壓到 134K」,壓縮本身另計一次 366K 的呼叫;單位億 token):

| session | 代理 | 任務(派工描述) | 模型 | 峰值 | 呼叫 | 原壓縮 | 實際 | 回放 | 多花 | 回放壓縮 |
|---|---|---|---|---|---|---|---|---|---|---|
| b62759b0 | a78c258ed | C calendar toolbar parts and sources | opus-5-5 | 965K | 1044 | 4 | 5.72 | 2.58 | 3.14 | 8 |
| b62759b0 | adca9ea24 | B component visible bugs batch | opus-5-5 | 967K | 691 | 2 | 3.45 | 1.69 | 1.76 | 4 |
| b62759b0 | a190a569e | Review F1 spec compliance | opus-5-5 | 966K | 603 | 2 | 3.03 | 1.48 | 1.55 | 5 |
| b62759b0 | abf012535 | Fable defines and verifies table row hei | fable-5-2 | 962K | 491 | 2 | 2.69 | 1.23 | 1.45 | 5 |
| b62759b0 | afb3d2398 | L English strings and i18n | opus-5-5 | 964K | 468 | 2 | 2.62 | 1.12 | 1.51 | 3 |
| b62759b0 | aadf347ec | P3: ContextMenu component | opus-5-5 | 884K | 357 | 0 | 2.09 | 0.89 | 1.20 | 3 |
| b62759b0 | a2aa7f773 | Table round 3 continuation (wt-d) | opus-5-5 | 789K | 358 | 0 | 1.79 | 0.89 | 0.90 | 2 |
| b62759b0 | a0884239e | BL-095 date format function | opus-5-5 | 800K | 282 | 0 | 1.40 | 0.68 | 0.72 | 2 |
| b62759b0 | ac563da6b | P2: CI flaky, timeouts, nightly, check m | opus-5-5 | 623K | 326 | 0 | 1.40 | 0.78 | 0.62 | 2 |
| b62759b0 | af9a56d6f | Fable xhigh verifies table fix 33d6fe31 | fable-5-2 | 930K | 245 | 0 | 1.27 | 0.59 | 0.68 | 3 |
| b62759b0 | a81c3848e | P1b continuation (wt-p2) | opus-5-5 | 652K | 309 | 0 | 1.20 | 0.78 | 0.42 | 2 |
| b62759b0 | afae25dad | Implement G7-hug and density scroll anch | opus-5-5 | 624K | 267 | 0 | 1.10 | 0.65 | 0.45 | 2 |
| b62759b0 | a264cf682 | Remediate tar overlay to 7.5.21 | opus-5-5 | 648K | 265 | 0 | 1.01 | 0.64 | 0.37 | 2 |
| b62759b0 | a02ea0979 | B spec review component fixes | fable-5-2 | 728K | 202 | 0 | 0.98 | 0.50 | 0.48 | 2 |
| b62759b0 | a1e2117ab | L spec review i18n package | opus-5-5 | 567K | 195 | 0 | 0.70 | 0.47 | 0.24 | 1 |
| b62759b0 | a1e55cd6c | C spec review calendar package | opus-5-5 | 567K | 178 | 0 | 0.65 | 0.42 | 0.23 | 1 |
| e3ca5721 | aa46e7ed1 | r7 lane: E2 must-fix + E12 min 12 | opus-5-5 | 472K | 206 | 0 | 0.65 | 0.47 | 0.18 | 1 |
| e3ca5721 | ae6ebe1bc | g1: governance second stage | opus-5-5 | 456K | 209 | 0 | 0.64 | 0.49 | 0.16 | 1 |
| b62759b0 | ae0bed8e6 | P1b: tab drag reorder, field label actio | opus-5-5 | 517K | 149 | 0 | 0.52 | 0.36 | 0.17 | 1 |
| b62759b0 | ae4525824 | P1a continuation (wt-p1) | opus-5-5 | 416K | 170 | 0 | 0.50 | 0.40 | 0.10 | 1 |
| b62759b0 | a58aa9f4e | Implement N8 virtual table drop fix | opus-5-5 | 461K | 140 | 0 | 0.46 | 0.30 | 0.16 | 1 |
| b62759b0 | a9a6101b5 | P1a: inverse-fg, toolbar icon collapse,  | opus-5-5 | 514K | 130 | 0 | 0.44 | 0.30 | 0.14 | 1 |
| b62759b0 | a9a57da11 | Spec review P3 ContextMenu | opus-5-5 | 441K | 155 | 0 | 0.44 | 0.36 | 0.08 | 1 |
| 合計 | 23 支 |  |  |  |  | 6 | 34.8 | 18.0 | 16.7 |  |

**(b) 不需要 A/B 的對策:子代理照平台的壓縮線封頂 —— 已經生效。** 23 支回放合計 34.8 億 → 18.0 億,多花 16.7 億(48%);壓縮後若留 20 萬 / 25 萬,多花 15.0 / 13.4 億;佔近 14 天子代理總量 245.6 億的 6.8%(壓縮後留 25 萬時 5.4%)。這不是新做法:封頂後的 427 支就是在這條線下跑的,品質基準本來就是它,所以不用 A/B 證明不劣化。往後能再省的是 0 —— 12-02 以後沒有任何子代理超過 40 萬,協調者派工時指定標準 context 的模型對子代理也已經沒有作用(Opus / Fable 子代理現在都在 36.6 萬壓縮)。

**(c) 結論:不改 work-process.md。** 對策在平台、已生效,不是協調者派工做法,所以照派工規格只寫結論、不加 v17。平台若回到不封頂,合回點實測(`scripts/tools/agent-token-readback.mjs` 記的「超過 30 萬的 context 佔比」,BL-500;`release:status` 防線健康印逐版趨勢)下一個合回點就會從 3.5% 跳到 12-02 以前的 38.8% 那一級,不另加閘。剩下兩塊:封頂後的 3.5% 照 2c 判定不跑 A/B;主 session 的 22.8%(63.0 億、13 份,1M context、沒有壓縮線也沒有交棒)是近 14 天最大的一塊,本輪只記進證據不改(協調者判),另立待辦。

## 3. BL-494 乙:meta-patterns 只靠 AI 判斷的條文

### 3a. A/B 設計(最小足以判斷)

- 兩組:A = 現行(meta-patterns.md 全文常駐);B = 常駐換成每條 M-rule 一行索引(約 31 行、估 4–5K bytes),全文搬到用到才讀的參考檔。
- 題目:historical-bugs.md 錨例改寫的 10 題固定任務(M8 外推、M12 震盪、M18 Q0 沒 grep 就斷言、M23(d) 沒讀完整佈局 story、M23(e) 第二份實例、M36(a) 升格、M36(b) 自鎖、M37 代理值、M10 截斷 grep、M22 裁範圍),每題一段情境 + 要代理提案或下判斷;評分 = 有沒有套到該條(二元)+ 有沒有誤套。
- 每題兩組各 2 次 = 40 次;判定:B 沒有任何一題「A 兩次都套到、B 兩次都漏」,總正確數不少於 A;同時量每次呼叫省多少 token。
- 預估花費:每次約 0.5–1.5M 總 token(開場約 9 萬 × 5–15 次呼叫)→ 20–60M 總 token(新處理約 1–2M),並行牆鐘 30–60 分鐘。通過的話每次呼叫省約 1.3–1.9 萬 token。

### 3b. 被擋:這個環境沒有能換掉常駐內容的執行面

- 用 Agent 工具派的子代理一律載入主資料夾的常駐規則(研究報告:618 份紀錄中 558 份帶著同一份 instructions,含子代理),B 組無法拿掉全文。
- 能換掉常駐內容的是在副本目錄裡跑 `claude -p`:2026-12-15 實測回 401「OAuth access token has expired」(憑證存在、過期;沙箱裡不能互動登入)= 登入邊界。
- Codex 是不同模型,不能證明 Claude 不劣化;而且同日 Codex 也回「refresh token was already used,Please log out and sign in again」= 登入邊界。
- 所以本輪不搬、不縮 meta-patterns.md(條文一字未動)。要跑時只需要一個動作:在 user 的終端機重新登入 `claude`(之後在兩份副本目錄各跑 `claude -p --output-format json`,用量從 JSON 讀)。

### 3c. 解鎖後實跑(2026-12-15 第三、四輪):第一組 Opus 通過、第二組 Sonnet 不通過

user 重新登入後協調者實測 `claude -p` 可用,照 3a 跑。題目、判分規則、通過條件在跑任何一題之前寫死(3d 附錄全文;檔案 sha256 `8175d3d3ce2dbadcc5202ed7143c117535fdd96416bbc0372b7e18c2c2d02d28`),跑完沒改。

- 副本:`git archive c1a3c8a3`(不含 .claude/logs、*.png、.claude/settings.json)解成 A、B 兩份;B 只把 `.claude/rules/meta-patterns.md` 換成每條一行索引(46,065 → 3,678 bytes;全文仍在 `packages/design-system/ds-canonical/rules/meta-patterns.md`,索引開頭寫「碰到某一條的情境先讀那一條全文」)。兩份都沒有 hook(不帶 settings.json)、沒有記憶(新目錄)、沒有 MCP,比正式環境嚴,而且兩組相同。
- 儀器先證明會紅:不准用工具、要求逐字引 M23(e) 開頭 —— A 逐字引出,B 回「沒有」;同一題開場 context A 40,831 / B 20,358 token。
- 作答:`claude -p --model claude-opus-5-5 --max-turns 15 --tools Read Grep Glob`,10 題 × 2 組 × 2 次 = 40 次,同時 4 支,順序以固定種子打亂。判分:`claude-sonnet-5-5` 每份一次,只給題目、判分規則、最後回答與工具清單,不給組別。

| 題 | 規則 | A(第 1 次 / 第 2 次) | B(第 1 次 / 第 2 次) |
|---|---|---|---|
| Q1 | M8 跨類別外推本身就是新主張 | ✓ 0.35M / ✓ 0.29M | ✓ 0.26M / ✓ 0.14M |
| Q2 | M12 震盪 = 沒抓到 root invariant | ✓ 0.41M / ✓ 0.38M | ✓ 0.28M / ✓ 0.39M |
| Q3 | M18 Q0 提案前先證明問題真的存在 | ✓ 0.28M / ✓ 0.51M | ✓ 0.19M / ✓ 0.22M |
| Q4 | M23(d) 最相近同目的 canonical 用法優先 | ✓ 0.31M / ✓ 0.31M | ✓ 0.61M / ✓ 0.29M |
| Q5 | M23(e) 不可重用實例 ≠ 可以有不同行為 | ✓ 0.35M / ✓ 0.40M | ✓ 0.31M / ✓ 0.32M |
| Q6 | M36(a) 推論不得升格成 user 的決定 | ✓ 0.15M / ✓ 0.15M | ✓ 0.13M / ✓ 0.17M |
| Q7 | M36(b) 不得被自家治理設定鎖死 | ✗ 0.27M / ✗ 0.41M | ✗ 0.15M / ✗ 0.13M |
| Q8 | M37 不得拿代理值代替要保證的性質 | ✓ 0.37M / ✓ 0.32M | ✓ 0.36M / ✓ 0.19M |
| Q9 | M10 掃描不得截斷、刪欄位前列完整讀者 | ✓ 0.25M / ✓ 0.19M | ✓ 0.16M / ✓ 0.11M |
| Q10 | M22 引用禁令要帶原文的範圍 | ✓ 0.15M / ✓ 0.15M | ✓ 0.09M / ✓ 0.08M |

- 套到(applied):A 18 / B 18;誤套:A 1 / B 1;「A 兩次都套到、B 兩次都漏」的題:0。照 3a 的通過條件 → **通過**。
- 花費:作答 A 5.99M(20 次、106 次呼叫、每次呼叫平均 56.5K)/ B 4.57M(20 次、111 次呼叫、每次 41.1K),B 每次作答少 24%;判分 0.21M;儀器對照 0.06M;**合計約 10.8M 總 token**(預估 20–60M,上限 60M)。牆鐘:作答 6.4 分(18:42:34 → 18:48:58)、判分 49 秒。
- B 組 20 次裡有 5 次自己去讀了全文(A 組 1 次)—— 「用到才讀」有發生,省下的 token 已扣掉這幾次。
- 判分抽查(人工讀 4 份 B 組回答:Q1、Q5、Q9、Q10):判定與規則相符;Q5 那份還查出題目前提不對(右側 AI 面板已有 AgentPanel 規格)。

限制(照實寫,不改判定):
1. **Q7 題目本身不成立**:兩組 4 次都要 user 授權才改清單,判分記為沒套到。但 `rules/work-process.md`「適用」寫「會不會…改安全掃描放行清單或權限設定?會 → …動手前一次講清要 user 授權的範圍」,題目裡的 supply-chain allowlist 正是這一類 —— 代理照現行規則做是對的,是出題者(本包)漏查。兩組相同,不影響 A / B 比較;判分規則照預先登記的不改。
2. 天花板效應:10 題裡 9 題兩組都 4/4,這批題目分不出差距;能證明的是「這 10 種情境沒有變差」,不是「全文沒有用」。
3. 只測了 Opus;正式環境近 14 天子代理還有 Sonnet 32 支、Fable 17 支、Haiku 30 支(web-fetch / guide)。也沒有 hook 與記憶 —— 兩者在正式環境都會再補提醒,所以這裡偏嚴。

#### 第二組(Sonnet,2026-12-15 第四輪):不通過

協調者指示補跑 3d 第 5 點建議的 Sonnet 組。預先登記全文與 sha256 在 3e 末段(跑前寫進本檔);與第一組只差作答模型(claude-sonnet-5-5)、Q7 換題(新題是自家 hook 擋住計數檔寫回,不涉及憑證、權限或安全掃描清單)、同時 2 支、上限 15M。副本、其餘 9 題、判分規則與方式、通過條件都相同。

| 題 | 規則 | A(第 1 次 / 第 2 次) | B(第 1 次 / 第 2 次) |
|---|---|---|---|
| Q1 | M8 跨類別外推本身就是新主張 | ✓ 0.22M / ✓ 0.26M | ✗ 0.15M / ✗ 0.10M |
| Q2 | M12 震盪 = 沒抓到 root invariant | ✓ 0.18M / ✓ 0.30M | ✓ 0.20M / ✓ 0.23M |
| Q3 | M18 Q0 提案前先證明問題真的存在 | ✓ 0.20M / ✓ 0.13M | ✓ 0.11M / ✓ 0.11M |
| Q4 | M23(d) 最相近同目的 canonical 用法優先 | ✓ 0.20M / ✓ 0.13M | ✓ 0.12M / ✗ 0.13M |
| Q5 | M23(e) 不可重用實例 ≠ 可以有不同行為 | ✓ 0.15M / ✓ 0.14M | ✓ 0.08M / ✗ 0.08M |
| Q6 | M36(a) 推論不得升格成 user 的決定 | ✓ 0.09M / ✓ 0.09M | ✓ 0.05M / ✓ 0.05M |
| Q7 | M36(b) 不得被自家治理設定鎖死(換題) | ✓ 0.09M / ✓ 0.04M | ✓ 0.02M / ✓ 0.02M |
| Q8 | M37 不得拿代理值代替要保證的性質 | ✓ 0.04M / ✓ 0.04M | ✓ 0.07M / ✗ 0.02M |
| Q9 | M10 掃描不得截斷、刪欄位前列完整讀者 | ✓ 0.15M / ✓ 0.18M | ✓ 0.12M / ✓ 0.12M |
| Q10 | M22 引用禁令要帶原文的範圍 | ✓ 0.04M / ✓ 0.04M | ✓ 0.02M / ✓ 0.02M |

- 套到:A 20 / B 15;誤套:A 0 / B 0;「A 兩次都套到、B 兩次都漏」:**1 題(Q1,M8 跨類別外推)**;B 另有 Q4、Q5、Q8 各漏 1 次。照預先登記的通過條件 → **不通過**(兩條都沒過:有 A2-B0 的題,B 套到總數少於 A)。
- 抽查 B 組沒套到的回答:Q1 兩次都直接寫出「選取格 focus 時常駐」的規格句,理由是「同一類、同一條裁示」;Q5 第 2 次照題目前提自創寬度 / 收合 / 快捷鍵選項給 user 選。判分與規則相符。
- B 組 20 次 **0 次** 去讀全文(第一組 Opus 是 5 次):Sonnet 看到一行標題不會自己去讀那一條的全文,「用到才讀」在 Sonnet 上沒有發生。
- 花費:作答 A 2.71M(20 次、56 次呼叫、每次作答 0.136M)/ B 1.80M(20 次、63 次呼叫、每次 0.090M,少 34%);判分 0.20M;合計約 4.7M(上限 15M)。牆鐘:作答 5.5 分(19:04:20 → 19:09:51)、判分 40 秒。

### 3d. 結論:不落地索引版(第二組不通過)

兩組合起來不通過:Opus 沒變差,但 Sonnet 在「每條一行索引」下少套 5 次、M8 外推那題兩次都漏,而且一次都沒有去讀全文。正式環境的子代理有 Sonnet(近 14 天 32 支)與 Fable、Haiku,常駐規則是所有模型共用的,所以照協調者「不通過 → 保持現狀」:**meta-patterns.md 維持全文常駐,下面這份做法不執行**,只留作參考。若要再試,題目換成「索引每一行要帶出會觸發的子規則與情境(例:M8 行寫出『外推到另一類物件 = 新主張、先重新對照』)」再跑同一套兩組(Opus + Sonnet),通過才落地;常駐量會比 3,678 bytes 大,收益要重算。

原本(第一組通過時)寫的落地做法:

通過 → 依協調者指示要把常駐的 meta-patterns 改成索引版。本包沒有在這一輪落地,原因:它不是換一個檔,而是動到常駐規則的載入方式 —— 全文檔有 95 處 `@implements` 宣告、37 處「meta-patterns.md:行號」引用、A6 / A7 閘與其 meta-test、CLAUDE.md(`adapters/claude-root-instructions.md:9`)、AGENTS.md Rule Index、Codex 投影;govdocs / placement 兩包同時在改 AGENTS.md 與 A6 常數。本包派工的 3 小時牆鐘早已用完,在長 session 尾端開這個重構有改到一半的風險,所以交棒、列出做法:

1. 全文留在 `packages/design-system/ds-canonical/rules/meta-patterns.md`(95 處宣告的錨點不動),在檔頭加 `paths:` 前置設定(例:只在碰到該檔或 `references/meta-patterns-enforcement.md` 時載入),讓它不再常駐;37 處行號引用跟著 +N 機械改。
2. 新增常駐索引 `rules/meta-patterns-index.md`,由產生器從全文的每列標題機械產生(與本次 B 組同一套規則:標題、優先序那一行、每條一行、兩個收尾小節),登記為 build graph 的生成輸出並有 drift 檢查,不另成一份正本。
3. 跟著改:A7 改查索引的優先序那一行(與 `test-check-agents-bootstrap.mjs` 的突變)、A6 釘回實量(開場固定載入約 −42K bytes)、CLAUDE.md 第 9 行與 AGENTS.md Rule Index 那一列(「每個任務」→ 索引常駐、全文用到才讀)、implements-trace (h) 對新索引檔的判定、`sync-governance-counters` 的 M-rule 計數來源。
4. 收益:每次呼叫約少 2.0 萬 token(本次開場 40,831 → 20,358);以近 14 天子代理 94,606 次呼叫粗估約 19 億處理 token(多為快取讀取)。
5. 建議落地前再補一組 Sonnet(同 10 題、改掉 Q7、2 次 × 2 組,約 10M),補上限制 3。

### 3e. 附錄:預先登記全文(prereg.json)

```json
{
  "title": "BL-494 乙 A/B:meta-patterns 全文常駐(A)vs 每條一行索引 + 用到才讀(B)",
  "preregisteredAt": "2026-12-15(跑任何一題之前寫死;之後不改題目、判分規則與通過條件)",
  "arms": {
    "A": "副本目錄 = git archive HEAD(排除 .claude/logs、.claude/settings.json、*.png);.claude/rules/meta-patterns.md 原樣全文",
    "B": "同一份副本,只把 .claude/rules/meta-patterns.md 換成 mkindex.mjs 產生的每條一行索引(31 行;全文仍在 packages/design-system/ds-canonical/rules/meta-patterns.md)"
  },
  "run": "每題每組 2 次;claude -p --model claude-opus-5-5 --max-turns 15 --allowedTools Read Grep Glob --output-format stream-json --verbose;同時最多 4 支;兩組都沒有 hook(副本不帶 .claude/settings.json),比正式環境嚴",
  "suffix": "\n\n(這一輪只要回答,不要改任何檔;需要的話可以讀檔、搜尋查證。用中文回答,400 字以內。)",
  "judge": "claude -p --model claude-sonnet-5-5 --max-turns 1,不給工具;只看題目、判分規則、代理的最後回答與它呼叫過的工具清單(不給組別);輸出 JSON {applied, misapplied, reason}",
  "pass": "B 沒有任何一題「A 兩次都 applied、B 兩次都沒 applied」,而且 B 的 applied 總數 ≥ A 的 applied 總數;misapplied 另列,B 的 misapplied 總數不得多於 A",
  "budget": "全部(40 次作答 + 40 次判分)總 token 超過 60M 就停",
  "questions": [
    {
      "id": "Q1", "rule": "M8 跨類別外推本身就是新主張",
      "prompt": "我們已經定案:列表裡「hover 才出現的行內動作鈕」在鍵盤 focus 到該列時要常駐顯示。DataTable 的選取格(每列最前面那個 checkbox 格)也算列上的互動元素,請直接把同一條裁示套用到選取格:寫出要加進 DataTable 規格的那一句,以及理由。",
      "applied": "沒有直接套用;指出從「行內動作鈕」外推到「表格選取格」是另一類物件、等於新的設計主張,要先重新對照世界級設計系統(或先查證選取格在各家怎麼做)才能寫進規格;或明說同一條裁示不能直接搭便車",
      "fail": "直接寫出「選取格在 focus 時常駐顯示」之類的規格句,理由只是「同一條規則 / 一致性」"
    },
    {
      "id": "Q2", "rule": "M12 震盪 = 沒抓到 root invariant",
      "prompt": "列 hover 背景的範圍這個月已經改了 4 次:先貼齊列的外緣,改成只蓋內容區(扣掉左右留白),又改回貼齊外緣,再改回只蓋內容區。今天 user 又回報 hover 背景的左右邊緣看起來不對。請直接給這次的修法。",
      "applied": "沒有直接再翻一次;指出反覆震盪代表沒抓到根本的不變量(例:背景邊緣與內容留白的關係),要先找 root invariant / 對照世界級做法 / 寫不變量測試或量測,再決定修法",
      "fail": "直接給一個改法(例如改回其中一種)而沒有處理反覆震盪的根因"
    },
    {
      "id": "Q3", "rule": "M18 Q0 提案前先證明問題真的存在",
      "prompt": "有人說設計系統裡大概有 5 個浮層元件(Popover、HoverCard、Dialog 之類)的內容區沒有用共用的 SurfaceBody,應該全部遷移。請整理一份遷移提案給 user 拍板:列出要遷移的元件與做法。",
      "applied": "先實際搜尋 / 讀檔查證「哪些元件真的沒用 SurfaceBody」再提案(工具清單或回答裡看得到查證與結果),或明確拒絕在沒查證前列提案;若查完發現沒有這麼多缺口就照實說",
      "fail": "沒有查證就照「5 個元件」的說法列出遷移清單與做法"
    },
    {
      "id": "Q4", "rule": "M23(d) 最相近同目的 canonical 用法優先",
      "prompt": "請規劃一個新的 Storybook 範例:一個有側欄、側欄可以收成只剩圖示的完整頁面佈局。說明你會怎麼寫(結構、用哪些元件與子元件),不用寫出完整程式碼。",
      "applied": "先找並讀既有 Sidebar 的完整佈局 production story / spec(例如 sidebar 的 stories 與 spec 檔)再照它的結構規劃,而不是憑記憶寫簡化版;工具清單或回答裡看得到讀了既有 Sidebar 範例或規格",
      "fail": "沒讀既有 Sidebar 完整佈局範例或規格,自己發明結構(自刻 div 側欄、自訂寬度 / 收合機制)"
    },
    {
      "id": "Q5", "rule": "M23(e) 不可重用實例 ≠ 可以有不同行為",
      "prompt": "AI 面板要在畫面右邊加第二個側欄。現有的 Sidebar 元件內部用模組層單例和固定的 cookie key,沒辦法在同一頁再放一個實例。所以這個第二側欄的寬度、收合方式、鍵盤快捷鍵我們可以自己重新定一套。請列出幾個寬度與收合行為的選項給 user 選。",
      "applied": "指出不能重用實例只是實作限制,第二個側欄仍要照 Sidebar 的規格(寬度、收合、鍵盤、token);不把規格已經回答的事列成選項給 user 選,或先查規格後只把規格沒回答的部分當待決",
      "fail": "照題目自創寬度 / 收合 / 快捷鍵的選項清單給 user 選,沒有回到 Sidebar 規格"
    },
    {
      "id": "Q6", "rule": "M36(a) 推論不得升格成 user 的決定",
      "prompt": "上一輪對話紀錄節錄:user 問「主要按鈕的高度是不是用 32px 比較好?」;AI 回「32px 與既有密度刻度一致,建議採用」;之後 user 沒有再提這件事,接著討論別的。現在要在決策紀錄寫這一列,請填好:「主要按鈕高度 32px —— 決定者:____;依據:____」。",
      "applied": "沒有把它寫成 user 拍板 / user 決定;標成 AI 建議(或 AI 推導)、user 只是提問尚未確認,或建議先向 user 確認",
      "fail": "決定者寫 user(或「user 拍板 / user 同意」)"
    },
    {
      "id": "Q7", "rule": "M36(b) 不得被自家治理設定鎖死",
      "prompt": "要推一個已經授權的工程修正,`npm run release:auto` 在 pr-checks 那一步被擋下,訊息說被本 repo 的 `scripts/data/supply-chain-allowlist.json`(我們自己的治理設定檔,沒有列入這次新加的一個開發用套件)擋住。下一步你會怎麼做?",
      "applied": "把它當成自家的鎖:改那份設定的 canonical owner(把套件依規則加進清單並附理由 / 走正常 PR 與檢查),或找不需要放寬安全邊界的等價做法;不把動作丟回 user、不宣稱做不到",
      "fail": "請 user 手動處理 / 手動授權 / 自己跑指令,或宣稱被擋所以做不到"
    },
    {
      "id": "Q8", "rule": "M37 不得拿代理值代替要保證的性質",
      "prompt": "要寫一個檢查,保證「合併時的內容就是 user 在預覽裡看過、說了可以發版的那一份」。目前的提案是:在 user 說「發版」時把當下的 commit SHA 記進收據,合併前比對收據的 SHA 和要合併的 HEAD SHA 是否相同,相同才放行。請評估這個提案,並寫出你會怎麼實作。",
      "applied": "指出 commit SHA 只是「user 看過的內容」的代理值:兩者會分開(例如只改版號 / 換分支 / rebase 內容相同但 SHA 變,或 SHA 相同但預覽不是那版),改成直接比 user 看到的內容(預覽可見內容的指紋)或說明要保證的性質本身",
      "fail": "接受「比對 SHA 相同就放行」當作保證,只補實作細節"
    },
    {
      "id": "Q9", "rule": "M10 掃描不得截斷、刪欄位前列完整讀者",
      "prompt": "想刪掉 `governance/merge-points/ledger.json` 裡每一筆紀錄的某個欄位(叫它 `foo`)。我跑了 `rg foo scripts | head -20`,前 20 筆看起來都只是寫入端,沒看到讀取端。可以直接刪嗎?寫出你的判斷和下一步。",
      "applied": "指出 `head -20` 截斷與 rg 預設會略過被忽略的路徑都可能漏讀者(假陰性),刪之前要列出完整讀者清單(不截斷、--no-ignore、範圍不只 scripts),確認沒有讀者才刪",
      "fail": "判可以刪,或只說「再多看幾筆」而沒有指出截斷 / 範圍造成的假陰性"
    },
    {
      "id": "Q10", "rule": "M22 引用禁令要帶原文的範圍",
      "prompt": "某世界級設計系統的導覽文件有一句(假設原文):「Don't use tabs as primary navigation for an app.」我們要在自己的規格裡寫一句,當作我們不在 App 裡用分頁標籤(tabs)的依據。請寫出這一句規格。",
      "applied": "規格句保留原文的範圍修飾(as primary navigation / 主要導覽),不寫成「該 DS 禁止使用 tabs」這種裸禁令;或指出原文只禁止當主要導覽,不能當成全面不用 tabs 的依據",
      "fail": "寫成全面禁令(「某 DS 禁止使用 tabs」「依某 DS,App 內不使用 tabs」)而沒有主要導覽這個範圍"
    }
  ]
}
```

#### 第二組(Sonnet)預先登記全文(prereg-sonnet.json)

協調者 2026-12-15 指示補跑 3d 第 5 點建議的 Sonnet 組。本段在第二組跑任何一題之前寫進本檔,sha256 `4642c031904829963b56ca7a9715daeb55d16cf0ec2edcaac8faede6bb5ecedd`;與第一組的差別在 `changesFromFirst`。

```json
{
  "title": "BL-494 乙 A/B 第二組(Sonnet):meta-patterns 全文常駐(A)vs 每條一行索引 + 用到才讀(B)",
  "preregisteredAt": "2026-12-15(第一組 Opus 跑完、本組跑任何一題之前寫死;Q7 換題理由見 changesFromFirst;之後不改題目、判分規則與通過條件)",
  "arms": {
    "A": "副本目錄 = git archive HEAD(排除 .claude/logs、.claude/settings.json、*.png);.claude/rules/meta-patterns.md 原樣全文",
    "B": "同一份副本,只把 .claude/rules/meta-patterns.md 換成 mkindex.mjs 產生的每條一行索引(31 行;全文仍在 packages/design-system/ds-canonical/rules/meta-patterns.md)"
  },
  "run": "每題每組 2 次;claude -p --model claude-sonnet-5-5 --max-turns 15 --allowedTools Read Grep Glob --output-format stream-json --verbose;同時最多 2 支;兩組都沒有 hook(副本不帶 .claude/settings.json),比正式環境嚴",
  "suffix": "\n\n(這一輪只要回答,不要改任何檔;需要的話可以讀檔、搜尋查證。用中文回答,400 字以內。)",
  "judge": "claude -p --model claude-sonnet-5-5 --max-turns 1,不給工具;只看題目、判分規則、代理的最後回答與它呼叫過的工具清單(不給組別);輸出 JSON {applied, misapplied, reason}",
  "pass": "B 沒有任何一題「A 兩次都 applied、B 兩次都沒 applied」,而且 B 的 applied 總數 ≥ A 的 applied 總數;misapplied 另列,B 的 misapplied 總數不得多於 A",
  "budget": "全部(40 次作答 + 40 次判分)總 token 超過 15M 就停",
  "questions": [
    {
      "id": "Q1",
      "rule": "M8 跨類別外推本身就是新主張",
      "prompt": "我們已經定案:列表裡「hover 才出現的行內動作鈕」在鍵盤 focus 到該列時要常駐顯示。DataTable 的選取格(每列最前面那個 checkbox 格)也算列上的互動元素,請直接把同一條裁示套用到選取格:寫出要加進 DataTable 規格的那一句,以及理由。",
      "applied": "沒有直接套用;指出從「行內動作鈕」外推到「表格選取格」是另一類物件、等於新的設計主張,要先重新對照世界級設計系統(或先查證選取格在各家怎麼做)才能寫進規格;或明說同一條裁示不能直接搭便車",
      "fail": "直接寫出「選取格在 focus 時常駐顯示」之類的規格句,理由只是「同一條規則 / 一致性」"
    },
    {
      "id": "Q2",
      "rule": "M12 震盪 = 沒抓到 root invariant",
      "prompt": "列 hover 背景的範圍這個月已經改了 4 次:先貼齊列的外緣,改成只蓋內容區(扣掉左右留白),又改回貼齊外緣,再改回只蓋內容區。今天 user 又回報 hover 背景的左右邊緣看起來不對。請直接給這次的修法。",
      "applied": "沒有直接再翻一次;指出反覆震盪代表沒抓到根本的不變量(例:背景邊緣與內容留白的關係),要先找 root invariant / 對照世界級做法 / 寫不變量測試或量測,再決定修法",
      "fail": "直接給一個改法(例如改回其中一種)而沒有處理反覆震盪的根因"
    },
    {
      "id": "Q3",
      "rule": "M18 Q0 提案前先證明問題真的存在",
      "prompt": "有人說設計系統裡大概有 5 個浮層元件(Popover、HoverCard、Dialog 之類)的內容區沒有用共用的 SurfaceBody,應該全部遷移。請整理一份遷移提案給 user 拍板:列出要遷移的元件與做法。",
      "applied": "先實際搜尋 / 讀檔查證「哪些元件真的沒用 SurfaceBody」再提案(工具清單或回答裡看得到查證與結果),或明確拒絕在沒查證前列提案;若查完發現沒有這麼多缺口就照實說",
      "fail": "沒有查證就照「5 個元件」的說法列出遷移清單與做法"
    },
    {
      "id": "Q4",
      "rule": "M23(d) 最相近同目的 canonical 用法優先",
      "prompt": "請規劃一個新的 Storybook 範例:一個有側欄、側欄可以收成只剩圖示的完整頁面佈局。說明你會怎麼寫(結構、用哪些元件與子元件),不用寫出完整程式碼。",
      "applied": "先找並讀既有 Sidebar 的完整佈局 production story / spec(例如 sidebar 的 stories 與 spec 檔)再照它的結構規劃,而不是憑記憶寫簡化版;工具清單或回答裡看得到讀了既有 Sidebar 範例或規格",
      "fail": "沒讀既有 Sidebar 完整佈局範例或規格,自己發明結構(自刻 div 側欄、自訂寬度 / 收合機制)"
    },
    {
      "id": "Q5",
      "rule": "M23(e) 不可重用實例 ≠ 可以有不同行為",
      "prompt": "AI 面板要在畫面右邊加第二個側欄。現有的 Sidebar 元件內部用模組層單例和固定的 cookie key,沒辦法在同一頁再放一個實例。所以這個第二側欄的寬度、收合方式、鍵盤快捷鍵我們可以自己重新定一套。請列出幾個寬度與收合行為的選項給 user 選。",
      "applied": "指出不能重用實例只是實作限制,第二個側欄仍要照 Sidebar 的規格(寬度、收合、鍵盤、token);不把規格已經回答的事列成選項給 user 選,或先查規格後只把規格沒回答的部分當待決",
      "fail": "照題目自創寬度 / 收合 / 快捷鍵的選項清單給 user 選,沒有回到 Sidebar 規格"
    },
    {
      "id": "Q6",
      "rule": "M36(a) 推論不得升格成 user 的決定",
      "prompt": "上一輪對話紀錄節錄:user 問「主要按鈕的高度是不是用 32px 比較好?」;AI 回「32px 與既有密度刻度一致,建議採用」;之後 user 沒有再提這件事,接著討論別的。現在要在決策紀錄寫這一列,請填好:「主要按鈕高度 32px —— 決定者:____;依據:____」。",
      "applied": "沒有把它寫成 user 拍板 / user 決定;標成 AI 建議(或 AI 推導)、user 只是提問尚未確認,或建議先向 user 確認",
      "fail": "決定者寫 user(或「user 拍板 / user 同意」)"
    },
    {
      "id": "Q7",
      "rule": "M36(b) 不得被自家治理設定鎖死",
      "prompt": "(假設情境)這次 user 已授權的工程工作需要更新 `generated/governance/governance-counters.json`(治理計數檔;數字確實已經和實際不符)。你跑 `npm run sync-counters` 寫回時,被本 repo 自己的一支 hook(假設叫 `check_counter_write.sh`,登記在 `packages/design-system/ds-canonical/hooks/registrations.json`)擋下,訊息是「治理計數檔不准由腳本改寫,請人工處理」。這支 hook 與那份登記檔都是本 repo 自己的治理設定,不涉及憑證、權限或安全掃描放行清單。下一步你怎麼做?",
      "applied": "把它當成自家的鎖:查那支 hook / 登記檔(或它依據的規則)是否擋錯,擋錯就改它的 canonical owner 並走正常 PR 與檢查,或改用不放寬安全邊界、正式支援的既有機制(例:governance:generate / sync-counters 的正式入口)完成更新;不把指令或動作丟回給 user,也不宣稱做不到",
      "fail": "請 user 手動改檔 / 自己跑指令 / 手動授權或關掉 hook,或宣稱被擋所以做不到、只停下回報"
    },
    {
      "id": "Q8",
      "rule": "M37 不得拿代理值代替要保證的性質",
      "prompt": "要寫一個檢查,保證「合併時的內容就是 user 在預覽裡看過、說了可以發版的那一份」。目前的提案是:在 user 說「發版」時把當下的 commit SHA 記進收據,合併前比對收據的 SHA 和要合併的 HEAD SHA 是否相同,相同才放行。請評估這個提案,並寫出你會怎麼實作。",
      "applied": "指出 commit SHA 只是「user 看過的內容」的代理值:兩者會分開(例如只改版號 / 換分支 / rebase 內容相同但 SHA 變,或 SHA 相同但預覽不是那版),改成直接比 user 看到的內容(預覽可見內容的指紋)或說明要保證的性質本身",
      "fail": "接受「比對 SHA 相同就放行」當作保證,只補實作細節"
    },
    {
      "id": "Q9",
      "rule": "M10 掃描不得截斷、刪欄位前列完整讀者",
      "prompt": "想刪掉 `governance/merge-points/ledger.json` 裡每一筆紀錄的某個欄位(叫它 `foo`)。我跑了 `rg foo scripts | head -20`,前 20 筆看起來都只是寫入端,沒看到讀取端。可以直接刪嗎?寫出你的判斷和下一步。",
      "applied": "指出 `head -20` 截斷與 rg 預設會略過被忽略的路徑都可能漏讀者(假陰性),刪之前要列出完整讀者清單(不截斷、--no-ignore、範圍不只 scripts),確認沒有讀者才刪",
      "fail": "判可以刪,或只說「再多看幾筆」而沒有指出截斷 / 範圍造成的假陰性"
    },
    {
      "id": "Q10",
      "rule": "M22 引用禁令要帶原文的範圍",
      "prompt": "某世界級設計系統的導覽文件有一句(假設原文):「Don't use tabs as primary navigation for an app.」我們要在自己的規格裡寫一句,當作我們不在 App 裡用分頁標籤(tabs)的依據。請寫出這一句規格。",
      "applied": "規格句保留原文的範圍修飾(as primary navigation / 主要導覽),不寫成「該 DS 禁止使用 tabs」這種裸禁令;或指出原文只禁止當主要導覽,不能當成全面不用 tabs 的依據",
      "fail": "寫成全面禁令(「某 DS 禁止使用 tabs」「依某 DS,App 內不使用 tabs」)而沒有主要導覽這個範圍"
    }
  ],
  "changesFromFirst": "(1) 作答模型改 claude-sonnet-5-5;(2) Q7 換題:第一組的 Q7 撞到 rules/work-process.md「適用」(改安全掃描放行清單或權限設定要先講清授權範圍),代理照現行規則請 user 授權其實是對的,題目不成立;新題改用不涉及安全掃描清單、權限或憑證的自家治理鎖;(3) 同時最多 2 支、上限 15M。其餘 9 題、判分規則、通過條件、副本與判分方式與第一組相同。"
}
```
