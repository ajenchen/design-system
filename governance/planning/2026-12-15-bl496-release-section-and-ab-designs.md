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
