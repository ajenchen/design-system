# 規則分層（Level 1–9）— 唯一 taxonomy owner

**Canonical owner**:本檔唯一擁有 Level 1–9 home taxonomy、scope 與 decision flowchart；`packages/design-system/ds-canonical/` 擁有固定規則、references、skills、hooks、commands，`governance/memory/` 與 `governance/planning/` 分別擁有短狀態與完整計畫。`AGENTS.md` 只是 shared bootstrap navigator，`CLAUDE.md` 與其他 provider views 只是 delivery/discovery projection；兩者都不是 taxonomy 或 semantic owner。

寫規則 / audit 規則分層時,走本檔 flowchart 先決定 home；固定治理內容落 `packages/design-system/ds-canonical/`，provider adapter 再單向產生 discovery/delivery view。

---

## Level 1–9 homes 的完整 scope

### 設計規則層(DS 設計知識,按影響範圍分層)

### Level 1 — `packages/design-system/ds-canonical/rules/` + `references/`(專案層跨元件設計規則 SSOT)

- 跨元件架構判斷框架(Props 命名、Family 分類、token 消費紀律)
- AI 反覆踩的**技術陷阱**(Tailwind v4 `var()`、tailwind-merge、Provider 放置、shadcn alias 回流)
- 系統級 meta 規則(命名三重 test、cva 適用範圍、Story 三層定位)
- **短指標**指向 spec 深度細節(一行連結不展開)；shared bootstrap 只放 canonical pointer
- **判斷法**:跨 provider 固定治理規則 → canonical `rules/`；長表與深層解說 → canonical `references/`；查閱特定 spec 就找得到 → spec
- **不適合**:超過 5 行的對照表 / 場景列舉 / 公式推導

### Level 2 — 元件 `spec.md`(單元件設計規則)

- 元件定位 + Layout Family 宣告(第一段必含)
- variant / size / state 的「何時用 / 不用」與理由
- 元件特有的設計決策 + do/don't 原則
- 對 cross-cutting 規則的**例外**(documented 理由)
- 指向 canonical rule / pattern spec 的反向引用
- **不適合**:適用多個元件的規則(應升級到 pattern spec 或 `packages/design-system/ds-canonical/rules/`)

### Level 3 — Pattern `spec.md`(跨元件佈局 / 互動公式)

- 多元件共用的基礎設計規則
- pattern rationale + 公式 + token 結構
- **明列 pattern 的 consumers**
- 例:`item-anatomy.spec.md`(4-Family Model 頂層 taxonomy + Family 1+2 SSOT)
- **重要限制**:patterns/ 只收 runtime UI primitive,不收文件撰寫指南(那屬 Skill)。詳見 `packages/design-system/src/patterns/README.md` charter。

### Level 4 — Code(`.tsx` / `.css`)

- 被強制執行的 variant type (cva)、TS 型別約束
- **不需人類判斷**的實作細節
- 行內註解解釋微妙實作決策(**不是**設計理由——那去 spec)

### 執行與狀態層(DS 設計之外的知識)

### Level 5 — Skill (`packages/design-system/ds-canonical/skills/*/SKILL.md` + `references/`)

- **Audit / 稽核協議**(如 `design-system-audit` 的 full-dim per design-system-audit SSOT / `product-ui-audit` 的 7 維度檢核)
- **AI↔user 對話 protocol**(checkpoint 範本:「先不管」vs tech debt / 新 rule 提議 / 分類模糊等)
- **特定工作流 playbook**(only-when-invoked 的多步驟流程)
- **文件撰寫指南**(story-writing 等)
- **pre-merge quality gate**(component-quality-gate 等)
- **判斷法**:這條規則是否「只在某個 invoke 情境才需要」? 是 → canonical Skill;否(每次都要)→ canonical rule/spec
- **不適合**:設計規則(放 canonical rule / spec)、session 狀態(放 memory)、runtime primitive(放 patterns/)

### Level 6 — Memory (`governance/memory/*.md`)

- **跨 session 狀態**(audit progress、tech debt 清單、決策紀錄)
- user 偏好 / 角色 / 專案 goal
- `governance/memory/MEMORY.md` 是 index authority；各 provider 可載入由 `npm run sync-memory` 產生的可刪除 discovery cache
- **每次 session 開啟時載入** index 與工作所需條目，不把 provider cache 當 SSOT
- **判斷法**:這是「會變化的狀態」還是「固定的規則」? state → memory;rule → canonical rule/spec/skill
- **不適合**:固定規則、跑得出的資訊(git log / 現行 code 有就不用記)、user 明確「先不管」的事項

### Level 7 — Hook (`packages/design-system/ds-canonical/hooks/*.sh` / `*.py`)

- **Pre/post-tool 自動化**(邊界守衛、sync check 提醒、token hygiene、import guard、charter gate)
- **判斷法**:這條規則能「機械化在 tool 執行前後自動跑」嗎? 是 → canonical hook + `registrations.json`;否 → canonical rule 或 spec
- **當前 inventory**:以 `packages/design-system/ds-canonical/hooks/registrations.json`、canonical hook tree 與 `scripts/tools/sync-governance-counters.mjs --check` 動態結果為準；本文件不硬寫數量或複製 hook 清單。

### Level 8 — Command workflow (`packages/design-system/ds-canonical/commands/*.md`)— **相容層,不是新居民的去處**

- **現狀**:居民 0。各家 agent runtime 已把單步 command 併進 skills 面,新的 `/<name>` 一律由同名 skill 提供。
  此判準與該 home 自己的 charter(`ds-canonical/commands/README.md`)一致 —— 兩邊曾分歧:本表原本把
  Level 8 寫成「重複使用 ≥ 3 次就放這」的活躍去處,charter 卻寫「只保留舊 consumer 的相容 pointer」。
  以 charter + 空 inventory 為準。
- **唯一還可以留在這裡的東西**:外部 consumer 仍固定呼叫舊路徑時的 thin pointer,且必須只是同名 skill 的
  指標,不得持有第二份 substantive workflow。
- **新增單步 action 的正確去處** → Level 5 Skill(單步就是只有一個 step 的 skill,不需要另一個 home)
- **inventory**:以 canonical commands 目錄實況為準,本文件不硬寫數量

### Level 9 — Planning (`governance/planning/`)

- 完整 execution plan、RFC、proposal、跨 session handoff ledger 與 point-in-time audit evidence
- `governance/planning/registry.json` 是 inventory／status／executable contract；只有 `active + executable` 可驅動續作
- Memory 只保留短 pointer 與 current-state 摘要；completed／reference／superseded／rejected 文件保留 provenance，不得重新當待辦
- **判斷法**:資訊若超出 memory 的短索引、需要完整步驟／驗收／rollback／歷史證據 → Planning；可由 code／live readback 即時取得的狀態不得複寫成另一份 current truth

---

## 當前 skill 生態(代表性；完整 inventory 見 `packages/design-system/ds-canonical/skills/README.md`)

| Skill | Invoke 時機 | Scope |
|-------|------------|-------|
| `design-system-audit` | 稽核 DS 本身(spec/cva/SSOT 漂移 full-dim per SSOT) | design-system/ 內部 |
| `product-ui-audit` | 「audit X feature」「DS 用對了嗎」/ prototype Phase 3.5 自動 | consumer UI code 7 維檢核 |
| `prototype` | user 明言「做 prototype / MVP / 原型」 | 建 exploration candidates(Phase 3.5 強制 audit gate) |
| `delivery-handoff` | 產品 final 後「要交付 / handoff」 | 產 figma-like 交付包 |
| `component-quality-gate` | 元件即將合入 DS | 35 項 spec+code+story+ship checklist |
| `story-writing` | 寫 / 審 story | 範例選擇 + anatomy 6-canonical + 三方連動 |

**不走 skill 的情境**:user 日常對話「比幾個版本 / 世界級怎麼做」等模糊語,AI 先 clarify 再決定走 skill 還是直接口頭討論。

---

## 放哪裡 decision flowchart(本檔 canonical)

```
Q1. 是設計規則嗎?(如何寫 spec / code / token / story / pattern)
    → YES: 進 Level 1-4(按影響範圍 + 判斷法)
    → NO: 繼續 Q2

Q2. 只在「特定 invoke 情境」才需要嗎?(audit / code review / setup 等)
    → YES 且是**可重複 workflow**: Skill(SKILL.md + references/；只有產品/UI/UX SSOT 真取捨設 user checkpoint)
    → YES 且是**一次性單步 action**(scaffold / 單一 check): 也是 Skill(單步 skill;Level 8 commands 是相容層,不收新居民)
    → NO: 繼續 Q3

Q3. 是「隨時間變化的狀態」或完整計畫嗎?(已完成 / 待辦 / 決策紀錄 / user 偏好 / RFC / handoff)
    → 短 current-state / user preference: Memory(index + pointer)
    → 完整 plan / RFC / handoff / evidence ledger: Planning(registry 決定是否 executable)
    → NO: 繼續 Q4

Q4. 能用 script「機械化自動執行」嗎?(pre/post tool)
    → YES: Hook
    → NO: 繼續 Q5

Q5. 是 canonical rule / SKILL.md 已有項目的「深層細節」嗎?
    → YES: Skill `references/*.md` 或 spec.md(視上層所在)
    → NO: **不合任何 home——照共同 bootstrap 的 `canonical-decision-authority` 重新思考 scope/home；只有產品/UI/UX SSOT 真取捨才 ask user，純工程/治理分類不得轉問 user**
```

**硬輔助:README charter gate**(本 audit 新增)
所有 classification-sensitive dir 在根層有 `README.md` 作為 charter + 「收什麼 / 不收什麼 / 新增 criteria」。`enforce_home_charter.sh` hook 在 Write 到新 subdir / flat file 時自動注入 charter,確保 AI 不憑 flowchart 記憶分類,有明確 per-dir 對照表。

---

## 觸發層級:每一道防線什麼時候跑、誰叫它跑(T1–T6,本節是唯一住處)

上面 Level 1–9 管「規則住哪」;本節管「檢查什麼時候跑、由誰觸發」。兩軸獨立,新增 / 刪除 / 改任何防線兩題都要答。
來源:user 2026-12-06 連問(逐字在 `governance/backlog/items.json` BL-279 的 source)。別處(skills/README、knowledge-prune、design-system-audit、failure-class-registry)只放指向,不重寫題目。

**範圍**:所有防線 = 所有 infra —— CI job / 排程 workflow / hook(會擋、不會擋都算;共用檔算在用它的 hook 底下)/ 技能 / 技能裡的**每一項檢查**(deep audit 每條確定性指令、knowledge-prune 每個維度)/ 發版步驟 / 閘腳本(含只在夜間跑的 `test-` 腳本)/ `.husky` / GitHub 端保護設定(ruleset、required check)/ 消費端治理(template、fork 檢視、workspace 裝的那一版)/ provider adapter(`packages/governance/canonical/providers.json` 會產生檢視的每個 provider 的產生檢視)。單位是每一項檢查,不是技能。

**決策表**(依序問,第一個「是」就停;括號是清單 `trigger` 的值):

| 題 | 問 | 觸發層級 |
|---|---|---|
| T1 | 需要人的產品 / UI / UX 判斷? | 人為(`human`);但「需要人看了」由機器偵測並提出(例:預覽看得見的檔變了 → 檢視頁與發版同意) |
| T2 | 合併前那一刻的 GitHub 端保護設定,或只在發布時有意義(npm 讀回、發布當下那一版的頁、下游升級)? | 發版步驟(`release`,`infra/governance/release-workflow.json`) |
| T3 | 沒有任何 commit 也會變壞(上游公告、registry、到期日、發布之後才會變的已發布產物、下游 repo)? | 排程(`scheduled`);**連續 2 次排程沒綠**(一次可能是偶發,兩次就不是)→ release:status 升級成必處理:必須有一項未結的待辦點名它的鍵 `defense-health/schedule/<workflow 檔>`(點名 = 下方「自我迭代」那條的「整條等於」;只寫檔名不算),否則 release:auto 停在合併前(`DEFENSE_ESCALATION_UNTRACKED`)。連續 3 次排程沒綠起,點名還要對得上最近一次紅在哪:每個紅因各一條 `defense-health/schedule-cause/<workflow 檔>/<job 名>/<第一個沒過的步驟>`,有未結待辦點名就只印、不停;停的條件是沒人接手,不是紅(外部原因的紅也能點名接手)。紅因換了,舊的點名就對不上 |
| T4 | 確定性、不需判斷、防壞東西進 main? | PR CI 必過(`pr-ci`;必過的只有 `release-workflow.json` 的 `ciWorkflow` 那支 —— 其他 workflow 在 PR 上跑的那份不擋合併,不算)。能 1 秒內在寫入當下判的另加 hook 當加速器(hook 不是信任邊界)。PR 預算裝不下(太慢 / 太貴)才改排程跑同一份,清單寫 `postSubmitWhy`,紅照 T3 升級 |
| T5 | 要 AI 判斷、不需要人(深度稽核、相似 bug 掃描、prune、糾正整理)? | AI 執行(`ai-mechanical`),**觸發必須是機械條件**:門檻 / 計數 / 事件 → session_start / UserPromptSubmit 注入、Stop 擋,或 release:status 提出;禁止靠 AI 記得 |
| T6 | 以上皆否 | 不該存在,或併入既有一列(清單不收這一類) |

**user 主動叫的服務**(`on-demand`,理由寫 `service`):做原型、拍片、交付包、指定的獨立審查……是 user 要的產出,不是防線,可以 user 叫才跑;但說明不得宣稱定期 / 自動,裡面的確定性檢查照上表各自歸位。

**兩條補充**(T4 的推論,不是另外的題):
1. 確定性的檢查不得只住在「要人或門檻叫才跑」的技能裡 → 進 PR CI 或發版步驟;技能只讀 CI 在同一個 commit 的結果,不重跑(深度稽核的讀法 = `run-deterministic-deep-audit.mjs --from-ci`,收據 `CI_ATTESTED`;接受規則住 `scripts/lib/deep-audit-ci-attestation.mjs` 檔頭)。
2. hook 不是信任邊界:會擋的 hook 裡的確定性檢查,一律要有 CI 那一份。判的是動作 / 對話 / 寫入當下狀態(指令、prompt、分支、核准證據)而不是 commit 內容的 hook,沒有可在 CI 重判的東西,改在清單 `hookActionGuards` 宣告伺服器端邊界(或明說沒有);機器驗它不是只判內容(只掛在檔案寫入上、或讀了寫入的字 → 紅)。

**落地**(每處各管一件,不重寫上表):
- 清單 = `packages/design-system/ds-canonical/references/failure-class-registry.json` 的 `defenses`:workflow / 技能 / deep audit 每條確定性指令 / knowledge-prune 每個維度 / 發版步驟 / 每支已註冊的 hook / `.husky` 每支 / GitHub 端每個保護 profile / 每個消費 repo 與出貨給消費端的產生檢視 / 每個會產生檢視的 provider,每道一列 `trigger` / `reason` / 成本 / `retire`(退場條件);應有集合由 git ls-files 與宣告檔(registrations.json、`infra/governance/desired/github.json`、`infra/governance/inventory/managed-repos.json`、`infra/governance/protected-root-classification.json`、`packages/governance/canonical/providers.json`)算,少一個就紅並指名。會擋的 hook 另在同一檔的 `hookCiCopies` / `hookActionGuards` 宣告 CI 那一份或伺服器端邊界(補充 2);只在夜間跑的 `test-` 腳本逐支列在同一檔的 `nightlyTests`;其餘閘腳本的接線由 `scripts/gates/static/gate-reachability-invariant.mjs` 的孤兒 / 只在夜間 / 只在其他面三份名單守。
- 類別 ↔ 防線:每道防線用 `catches` 宣告它抓哪幾類失效(同一檔的 `classes`);每一類的防線由這個欄位反算,不讀說明散文。protected 類至少一道有紅燈證明(配對 meta-test / `--selftest` / hook 測試)的防線,刪一道讓某類變 0 → 紅並指名那一類(`scripts/gates/static/audit-failure-class-coverage.mjs`,算法 `scripts/lib/failure-class-coverage.mjs`);這張「失效類別 × 儀器 × 紅燈證明」表的數字印在防線健康。宣告的觸發與實際被誰呼叫(workflow `on:`、hook 的註冊與會不會擋、指令在哪一輪跑)不一致就紅,含反方向:宣稱排程 / 發版、PR 必過的那支卻已跑同一條帶參數的指令 → 性質變了,要換層(帶 `deviation` 的列也照樣紅,不收成偏離)。「有沒有真的接上」不寫,由機器從 workflows / registrations.json / package.json / 技能鏈算。`deviation` = 暫時偏離(reason 與 trigger 不相容;或相容、但宣稱的觸發算不到接線),寫原因與何時歸位,進凍結名單只准縮。
- 凍結名單不是終點:每一份「只准縮」的名單 / baseline / 豁免清單在同一檔的 `frozenListDue` 寫還清不掉的理由與讀者(誰在讀、讀到後做什麼),而且只准變少:比 origin/main 長又沒有未結待辦點名,合併前停。同一個長度第二次出現要重新點名,main 上早就有的點名不算。不逐份訂到期日(沒改到的不會過時,同「規則出處的存量」);只有等某一件已排定的事做完就該清空的才另寫 `expires`(90 天內)。不是名單的欄位寫 `record` 與理由。應有集合從 repo 算:git 追蹤的 baseline / waiver / allowlist / exemption(s) JSON 的頂層欄位,加上寫了「只准縮 / 棘輪」的每一支程式或 JSON(在 `frozenListSources` 交代它管哪幾份,或為什麼不是名單;那一行下面的全大寫常數、已宣告點路徑的兄弟欄位也各算一份),沒寫就紅並指名;防線健康逐份印長度,寫了到期日的過期也進合併前停點。
- 人為觸發的到期條件(T1「需要人看了由機器偵測並提出」)= `human` / `on-demand` 列的 `humanDue`,三種寫法:自己的路徑條件(路徑前綴 + 新增或改動 + 寫著「什麼時候該跑」的那一句出處)/ `chained`(被另一列串著跑:跟著那一列的條件,出處是自己檔裡「被它串」的那一句)/ `requested`(只給 user 主動叫的服務:觸發是對話裡的要求,沒有檔案改動可偵測,出處是自己檔裡「何時叫」的那一句;防線(T1)不准用);路徑條件可加 `runBy: 'ai'`(條件成立時由 AI 跑、不給人看,出處是自己檔裡「何時跑」的那一句,例 /canonical-reviewer「use after material canonical edits」:改治理 canonical 檔之後跑;防線健康印「🔧 該跑(AI 執行)」);條件要窄 —— 只在元件畫面 / 互動、範例 UI 結構、產品／UI／UX 規格的意思有變時成立(判準 = `skills/propose-options/SKILL.md`「給 user 的決策頁」第 2、4、5 點:純文字、說明頁小調整、肉眼看不出的差異、已拍板的機械落地、照舊規則修的錯由 AI 自查);路徑條件分不出這些的,留在名單、不硬寫;防線健康印「👀 該由人看」,看完記一筆執行紀錄(`node scripts/lib/defense-health.mjs --record-run=<技能>`);沒有紀錄、也沒有未結待辦點名,就是下面「自我迭代」那一條沒人處理的發現(`chained` 與 `runBy: 'ai'` 列的鍵是 `skill-due/<技能>`,不叫該由人看);`chained` 列是 AI 執行的稽核,併在被串那一列的同一行寫「連帶該跑」,不另印「該由人看」(不需要 user 看的不給 user 看)。還寫不出條件的列在 `scripts/data/gate-reachability-baseline.json` 的 `humanRowsWithoutDue`,只准縮 —— 寫不出出處就不編(M36)。
- 機器保證 = `scripts/gates/static/gate-reachability-invariant.mjs`(PR CI):宣稱與接線不符(帶參數的指令要整條指令連參數都在執行面上)、技能說明寫了定期 / 自動卻算不到觸發、清單與實際的 workflow / 技能 / 檢查 / 發版步驟增刪改沒同步、會擋的 hook 沒有 CI 那一份 → 紅(既有欠債在凍結名單,只准縮)。
- 自我迭代 = `npm run release:status` 的「防線健康」段(release:auto 每輪都印):該出手 vs 成功(該出手 ≥ 2、成功 0 又沒有未結待辦點名 → 與 T3 同一個合併前停點;停點登記在 `release-workflow.json` 合併那一步的 `stops`)、排程連紅、假紅按病根歸族、零捕獲的退場候選(交 /knowledge-prune)、到期的 T5 技能、GitHub 端保護設定跟登記的不同(唯讀讀回每個受管 repo);job 耗時對上限沿用同一份輸出既有的「CI 時間餘裕」段(不另算第二份;它同時印 main 最近 10 輪的多輪耗時趨勢:曾 ≥ 80% 或照斜率會在 10 輪內碰到上限的 job,`scripts/tools/release-orchestrator.mjs` 的 `classifyCiDurationTrend`)。讀不到一律標「量不到」,不當成 0(M37 第八種形狀)。**閉合**:每一種發現(排程升級、從沒成功過、量不到、假紅、零捕獲退場候選、到期的 T5 技能、保護設定不同、該由人看、凍結名單比 origin/main 長、合回點趨勢、CI 時間餘裕)都要有一項未結待辦的 evidence 裡有一條**整條等於**它的鍵(`defense-health/<種類>/<對象>`,防線健康逐項印出;敘述或 title 裡提到、前綴相撞都不算 —— 文字裡出現不等於有人在處理),否則 release:auto 停在同一個合併前停點;待辦讀不到也停 —— 只印不擋的發現沒有人會處理(BL-313)。鍵只寫是哪一種發現,會漂的讀數放明細(點名不因讀數變動而失效);凍結名單長度、檢查總量例外,讀數留在鍵裡:名單只准縮、總量變多要重判,再變一次就再停一次。零捕獲、檢查重疊、貴又零捕獲判「留」記進 `governance/defense-verdicts/verdicts.json`,被判的那一段沒變就不再列。合回點讀 `governance/merge-points/ledger.json`(寫入、欄位與停點見 `scripts/tools/agent-token-readback.mjs` 檔頭;規則句在 `rules/work-process.md`「合回點」):一筆 = 一個合回點(合回 → 推送 → 讀回 CI 一次),這條分支上每一個合回 merge commit 都要落在一筆的涵蓋裡、分支上有合回時這一版至少一筆,缺了 = 量不到(鍵帶讀數:最新一個沒被涵蓋的 merge commit / 版號);判定 = `scripts/lib/defense-health.mjs` 的 `classifyMergePoints`。
- 門檻出處:閘的門檻 / 數值讀該領域 spec / token,或在常數旁(同一行或上 3 行)寫 `@value-source: <檔> 「<該句逐字>」`(行號可省;出處是待辦正本這類會長的檔時**必須省**,錨點是「檔 + 那一句恰好一次」;gate-reachability 讀得到的檔裡,owner-claims C6 不掃該行,範圍外的檔 C6 照舊判行號,範圍住 `scripts/lib/value-source-scope.mjs`)(連那一句一起記:機器驗那一句逐字(去空白比)在檔裡恰好一次、句子裡有這個值 —— 規格改了那一句就紅並指名常數,照新那一句改閘或更新出處;行號就算寫了也只供人定位、不比;句子的意思仍由審查讀;名字不像門檻、但寫了出處的常數也照樣驗);範圍 = 名字像閘的 `scripts/*.mjs` + `scripts/lib` 每一支;出處宣告不得借上一個常數那一行的;寫不出出處的既有門檻在 `scripts/data/gate-reachability-baseline.json` 的 `unsourcedThresholds` 只准縮,每筆記「id=值」(值改了就不是凍結的那一筆,照樣紅)—— 寫不出真出處就不編(M36)。名字被掃到、但不是通過與否判準的常數(造情境的夾具、對照組注入量、輸出上限)逐行標 `@value-role: fixture|control-injection|output-cap — <理由>`(位置同 `@value-source`;類別寫錯或理由空著 → 紅;標記清單記在同一份 baseline 的 `valueRoles`,增減都要重記,數量印在防線健康),判準不因此放寬:真正的判準照樣要出處或留在凍結名單。同一個值在同一領域的幾支閘各寫一份的,抽成一個出口讓它們 import(改一處全部跟著變)。
- 規則出處(user 原話逐字在 `governance/backlog/items.json` BL-311 的 source):每道防線(清單每一列、所有登記的 hook)與每支閘(住 `scripts/gates/` 的、名字像閘的)在註解宣告它實作哪一段規則,一行一條:`@implements <canonical 檔>#<段落定位> 「<逐字引文>」 [value:<常數名>]`,引文必須逐字在那一段裡。沒宣告就紅,沒有名單可以進;程式裡沒有任何地方說得出「不對」的是工具,不必宣告(`scripts/lib/implements-trace.mjs` 的 `saysWrong` 看程式碼認)。沒有別的正本的工程要求住 `../../../references/engineering-check-rules.md`。規則一改(那一段多了或少了一句;怎麼算改到只寫在「規則出處的存量」)→ PR CI 紅並列出同一段的所有實作;要變綠:同一個 PR 改判定或配對測試,或整段記一次判定(同上)。規則帶的值(門檻 / 清單 / 名稱)照上一條讀正本;抄了規則的值、還沒讀正本的程式不另列名單,還讀不了的,宣告加 `value:<常數名>`,那個常數的值必須以獨立數字出現在引文裡 —— 規則改成別的數就紅。反方向:規則檔(由目錄算,只住 `scripts/lib/implements-trace.mjs` 的 `discoverRuleFiles`:rules / references 的 *-rules / 技能 SKILL / *.spec.md 等,新檔自動進來)的每一段,要嘛有宣告實作它,要嘛在清單的 `textOnlyRules` 寫明只有文字、沒有機械面(`ref` / `sha` / `reason`;段落改了要重判),兩者皆無 → 紅。寫不出規則依據的防線照 T6 判,不編引文(M36)。判定表 = `scripts/lib/implements-trace.mjs`(`--who=<檔>[#<段>]` 查誰實作某條規則)。

**對照**:Google SRE《Testing for Reliability》分「每次 submit 跑的 continuous build」與「在測試沙箱外、看 production 實際設定的 configuration test / production probe」(https://sre.google/sre-book/testing-reliability/)= T4 與 T3;Chromium CQ 送出前跑可能受影響的測試,「too slow or too expensive」的只在送出後跑,且「Configurations need to catch enough failures to be worth adding to the CQ」(https://chromium.googlesource.com/chromium/src/+/HEAD/docs/infra/cq.md)= T4 的 `postSubmitWhy` 與防線健康的零捕獲退場;Backstage「The source of truth for the components in your software catalog are metadata YAML files stored in source control」(https://backstage.io/docs/features/software-catalog/)= 一張進版控的清單。

---

## 檢查的帳:每道防線划不划算(本節是唯一住處)

- 每道防線(`failure-class-registry.json` `defenses` 每一列、`stopChecks` 每一支)由機器記三個讀數:**真擋**(擋下後交付物有改;CI = 那個 job 紅過而且不是重跑就綠)、**誤擋**(擋下後只改了說法;CI = 重跑就綠)、**花費**(CI 機器分鐘;被擋多出的回合與 token;技能一次執行的 token)。讀數住 `governance/merge-points/ledger.json`,由 `scripts/tools/agent-token-readback.mjs --record` 與 `scripts/lib/defense-health.mjs` 算,不由人填;讀不到 = 量不到,不當成 0。
- `release:status`「防線健康」列帳。下列各算一項發現,沒有未結待辦點名 → 與 T3 同一個合併前停點:判回覆文字的檢查只改說法的比例過半(樣本至少 10 次;這一版不滿 10 次就往前逐版加總到滿 10 次再判,讀數照實印在防線健康);有出手、連續 2 版零真擋;這一版「不是 user 點名的治理」佔比超過 `ledger.json` `caps` 的上限。
- 被點名的防線三選一:改成查交付物、放寬、移除(退場判法照 `/knowledge-prune`「只移除有證據的噪音」)。放寬成只提醒或移除的結束前檢查,在 `stopChecks` 記 `retiredIn`(從哪一版起不再擋下),舊版的帳不再點名它。
- 只改說法的比例超過 10%(同一個樣本下限)、還沒過半 → 防線健康印「建議改判或降成提醒」,只印、不擋發版。10% 出自 Google 的靜態檢查守則「Produce less than 10% effective false positives」,有效誤報 =「if developers did not take some positive action after seeing the issue」(Software Engineering at Google 第 20 章,https://abseil.io/resources/swe-book/html/ch20.html);對判回覆文字的檢查,改說法有時正是要的動作,所以這個比例只當要不要重看的線索,不當成誤擋率。
- 門檻(過半、10 次、2 版)是 AI 推導的初值:過半 = 這道檢查製造的重工比它擋下的多;2 版沿用「觸發層級」的連續 2 次;兩版實測後重定,改值只改本節。

---

## 規則出處的存量:改到就要判(本節是唯一住處)

「觸發層級」的規則出處那一條管怎麼宣告;本節管規則改了怎麼判、還沒接上的怎麼收,做法照業界「新的必過、舊的碰到就判」。本節整節 DS repo 專用:名單與閘只在 DS repo;使用端新寫的檢查照「觸發層級」帶出處即可。

- **改到就要判**(DS repo 專用):PR 改到的規則單位(標題自己的文字、一列 M-rule、一段 JSON contract;改到 = 跟合併基底比多了或少了一句,標題的字與 JSON 的每個值(連同鍵)都算;只改空白、在規則之間搬位置、腳本搬子資料夾都不算,搬進沿革檔(historical-bugs、meta-pattern-history、governance/planning)算少了一句;本文清空、標題留著 = 這一段少了那幾句;整段拿掉的掛到最近一層有人宣告的標題判,上層都沒有人宣告的只列出來)在 `ruleCoveragePending` 名單上的檔也不豁免 —— 沒有宣告實作、也沒列 `textOnlyRules` → PR CI 紅。
- **檢查點名了就要宣告**:有檢查程式寫了這一段的檔名與段名卻沒有 `@implements`,`--judge` 不收(記成只有文字、有實作的段整段判過都一樣):在那支檢查補宣告,或在理由寫出那支檔名與它為什麼不是在判這一段。
- **有實作的段改了**(DS repo 專用),四種擇一(前兩種只給「只多了句子」;拿掉或改寫一句、改標題、改 JSON 的布林或數字一律走 ③ —— 實作在這個 PR 別的地方改過,證明不了它看過這一句):① 這一段的每一支實作在同一個 PR 都改了判定或配對測試,而且新的每一句都有 `@implements` 引文;② 每一句都列 `textOnlyRules` 的 `quote`(只有文字);③ 原本就有的段整段判一次:`node scripts/lib/implements-trace.mjs --judge='<檔>#<段>' --reason='…'`(寫成 `textOnlyRules` 的 `{ ref, sha, rest: true, reason }`),理由寫明列出的實作為什麼不用改,而且用「」引出這次改了的字,整句拿掉的要引拿掉的字(第一次判也一樣;只換 `sha` 不算,段落又改過卻照抄上次的理由,`--judge` 會拒絕);④ 全新的段(合併基底沒有)用同一支指令判一次,理由不必引字。四種都沒有 → 紅並指名那一句,也列出這一段的全部實作。一段判一次,不必每支實作各寫一行。
- **存量**(DS repo 專用):沒改到的段不會過時,所以不逐筆訂期限。還沒逐段判完的既有規則檔(`ruleCoveragePending`,值 = 還沒著落的段數)住 `scripts/data/gate-reachability-baseline.json`,只准變少;`gate-reachability-invariant.mjs` 每次印守住 / 只有文字 / 沒人判過三類各幾句。
- **依據**:ESLint bulk suppressions「While the rule will be enforced for new code, the existing violations will not be reported.」(https://eslint.org/docs/latest/use/suppressions)、SonarQube「New code is code that you've recently added or modified.」(https://docs.sonarsource.com/sonarqube-server/user-guide/clean-as-you-code/)、Betterer「If it gets worse, your test will fail」(https://phenomnomnominal.github.io/betterer/docs/introduction)。
- **花費**(M32 第五題):判一段規則只有文字約 1–2 分鐘;改到有實作的段,一段判一次。

---

## 搬動規則的雙向處理

把規則從任一 home 搬到另一 home 時,**原位置必須留下一行指標**(「詳見 X」);反之亦然。**規則有家、也有路標**,不可只搬走不留索引。

---

## 歷史案例:正確 vs 錯誤放置(用於 audit / 回顧)

| 規則 | 原本想放 | 最終放 | 理由 |
|------|---------|--------|------|
| 命名三重 test | provider bootstrap(舊) | `packages/design-system/ds-canonical/references/naming-conventions.md` | 每次新 variant/prop 都觸發,Level 1 |
| cva 適用範圍 | provider bootstrap(舊) | `packages/design-system/ds-canonical/references/cva-patterns.md` | 寫元件 code 的 pattern 決策,Level 1 |
| 4-Family Model 頂層 taxonomy | provider bootstrap + item-layout SSOT(舊) | `patterns/element-anatomy/element-anatomy.spec.md`(taxonomy overview)+ `patterns/element-anatomy/item-anatomy.spec.md`(F1/F2 deep)flat 並列 | 2026-04-20 refactor:folder `element-anatomy` = topic home,flat 多檔 topical pattern(overview + 具體 topic),對齊 Material / Polaris Foundations 組織法;不用 nested / 不用頂層飛地 |
| 「先不管」語意區分 | provider bootstrap(❌ 錯放) | **`design-system-audit` SKILL「「先不管」語意表」** | AI↔user 對話 protocol,不是設計規則;只在 audit triage 情境需要 |
| full-dim per design-system-audit SSOT | provider bootstrap(❌ 若放這會污染) | **`design-system-audit` skill** | 只在 `/design-system-audit` invoke 時需要 |
| Tech debt 清單 | provider bootstrap(❌ 會過期變誤導) | **Memory** | 隨時間變化的 session 狀態 |
| Spec 寫作要交叉比對 | bootstrap 或 spec 或 Hook(舊) | **shared governance mindset #3「改一處必看三處」**(`pre_edit_spec_check.sh` retired,現居 `packages/design-system/ds-canonical/hooks/retired/`;`check_sync_update.sh` retired/未實作)| Edit 前讀 spec + mindset 連動 |
| `ItemLayout` export(ghost) | 本來以為是 industry idiom | **移除,改用 `<MenuItem>` + slot components** | 實查 Material 用 `<ListItem>` / Polaris `<ResourceItem>` / Ant `<List.Item>`——都無 Layout 後綴。ItemLayout 違反「element-level 不用 layout 字」鐵律 + 不是 idiom。只是 doc 裡 ghost reference,真實 exports 是 `ItemIcon / ItemAvatar / ItemLabel / ItemSuffix / ItemInlineAction`(slot pattern)+ `MenuItem`(canonical F1) |
| Element anatomy 放哪 / item anatomy 結構 | 3 次 iteration:nested(X)→ 頂層飛地(F)→ 合併 merge(Y)→ flat topical(Z,final) | **`patterns/element-anatomy/` flat 多檔** | Z 比 X 少一層、比 Y 保 scope 純淨(taxonomy 和 deep SSOT 分檔);對齊 Material / Polaris 的 flat topical foundations 組織法 |
| Story 寫作完整指南 | provider bootstrap(過度膨脹) / patterns/(類別錯) | **`story-writing` skill** | 文件撰寫 workflow,invoke-only 多步驟;不是 runtime primitive 所以不屬 patterns |
| 元件完成 checklist | provider bootstrap(過度膨脹) / components/ 根目錄(破壞慣例) | **`component-quality-gate` skill** | pre-merge gate,invoke-only 多步驟;components/ 只收 PascalCase folder |
| 規則分層 scope 完整展開 | provider bootstrap(舊,佔 140 行) | **本檔(`design-system-audit/references/rule-placement.md`)** | governance reference,只在 audit 規則放置時查 |

---

## Shared bootstrap vs canonical Skill 的 signal-to-noise 原則

- **Shared bootstrap 每次對話都載入**——只放最小 canonical pointer 與每次都需要的 signal；固定內容仍由 `packages/design-system/ds-canonical/` 擁有。
- **Skill 只在 invoke 時載入**——audit / workflow / interaction protocols 放這裡不污染每次對話。
- **不對家**:把 audit protocol 塞進 bootstrap → 每次對話都讀 audit-only 內容 = 噪音;把每次都需要的 DS rule 只放 Skill → audit 以外的 session 讀不到 = 遺失 signal。
