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

結論:包代理的 context 已被平台自動壓縮釘在約 36.7 萬,不會長到「幾十萬以上無上限」;30 萬交棒能省的上限是 30–36.7 萬那一段 = 處理量 3.5%,而且幾乎全是快取讀取(牌價 0.1×),再扣掉每次交棒重新開工(第一次呼叫中位數 9 萬、要重讀檔)。研究報告的 13.5% 是全部 618 份紀錄(含 1M context 的主 session)的數字,不是包代理。

### 2b. A/B 設計(最小足以判斷)

- 題目:最近一版裡峰值碰到壓縮線、必修數已知的小包 1 個(候選:165-mp1 的 tooltip-focus,實作 33.5M、峰值 367K、必修 0)。
- 兩組各跑 2 次:A = 照現行(不設上限,平台自動壓縮);B = 協調者讀對話紀錄,context 一過門檻就以 SendMessage 要代理交棒,新代理接交棒清單續做。代理看不到自己的 context,門檻只能由外部量具判(M37:不能拿「呼叫次數」代替 context)。
- 比:規格核對必修數、本機檢查收據紅數、總 token(四項)、新處理 token、牆鐘;CI 第一次讀回要推 GitHub,交合回點。
- 判定:B 的必修數與收據紅數不多於 A(兩次都),且總 token 少 ≥ 3% → 才改 work-process.md。
- 預估花費:實作每次 35–55M 總 token(帳本同規模包 33.5M–55.6M)、核對每次 0.7–8M → 4 次約 150–250M 總 token(新處理約 4–6M);四份副本並行,牆鐘約 1.5–2 小時。

### 2c. 判定:不跑

預期收益上限 = 包代理處理量的 3.5%:帳本這 87 支共 49.6 億,3.5% ≈ 1.7 億,幾乎全是快取讀取(牌價 0.1× ≈ 1,700 萬等價),分攤在 b161–b165 約 5 版 ≈ 每版 3,500 萬處理量;還沒扣每次交棒重新開工(第一次呼叫中位數 9 萬、要重讀檔)。A/B 本身 150–250M 總 token ≈ 4–7 版的收益上限,而且交棒有掉細節的風險要另外付。依「不浪費 token」與價值閘,不值得跑;work-process.md 不改(沒有通過的 A/B 就不加交棒規則)。若要更大的段,20 萬門檻佔 23.1%,但交棒次數約加倍,要另立題目、用同一套設計。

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
