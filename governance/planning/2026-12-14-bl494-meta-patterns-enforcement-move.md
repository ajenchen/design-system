<!-- Authority/status: governance/planning/registry.json -->
# meta-patterns.md 機械面句搬出後的固定載入實量(2026-12-14)

> 用途:`scripts/gates/static/check-agents-bootstrap.mjs` A6 上限的出處。待辦:BL-494 甲(只搬「句中寫明由哪支 hook / 閘機械擋」的實作細節句)。
> 證據類別:搬句前後同一組開場檔的字元 / 位元組實量;token 換算照 `governance/planning/2026-12-13-bl488-repo-and-harness-slimming-research.md` 第 2a 節的係數。

## 1. 實量

固定載入 = A6 的四檔(AGENTS.md + CLAUDE.md + `rules/` 底下沒有 paths 前置設定的 meta-patterns.md、work-process.md);佔比另把 Claude 的 MEMORY.md 索引算進分母(研究報告第 2b 節的算法)。

| 檔 | 搬句前(a5914f19)字元 / bytes | 搬句後字元 / bytes | 差 |
|---|---|---|---|
| meta-patterns.md | 32,196 / 47,391 | 30,983 / 46,074 | −1,213 字元 / −1,317 bytes |
| A6 四檔合計 | — / 82,784 | — / 81,467 | −1,317 bytes |
| 含 MEMORY.md 的固定載入 | 62,119 / 90,283 | 60,906 / 88,966 | meta-patterns 佔比 51.8% → 50.9% |

token(上限係數:非中日韓字 0.461、中日韓字 1.461;下限:英 3.6 字 / token、中 1.2 token / 字):meta-patterns.md 約 15,760–22,234 → 15,363–21,609,每次呼叫省約 397–625 token。
搬去的 `packages/design-system/ds-canonical/references/meta-patterns-enforcement.md` 2,583 字元,不常駐,用到才讀;M22 那句的 `hooks/lib/benchmark-citation.mjs` 短路徑在新檔補成完整路徑(原處那一行含 `@benchmark-citation-allow` 字樣,被懸空引用閘整行當成已標註而沒查到),其餘逐字。

## 2. 搬了什麼、沒搬什麼

搬 12 句(M3、M7、M18 兩句、M22、M23 兩句、M24、M25、M29、M30、M32),都是「這支 hook / 閘擋這件事」而且那支真的擋;原處各換成「機械面 → meta-patterns-enforcement.md「M<編號>」」。
逐字比對:把指向換回原句,meta-patterns.md 與搬句前一字不差。

沒搬:指名 9 支動作守門 hook 的句子(M20 M33 / M28 / M31 / M36 Mechanism 10、8b);M10 防線健康的「列出到期」與「目標缺口行」——它是 `release:auto` 合併前的停點(`infra/governance/release-workflow.json:52`;`scripts/lib/defense-health.mjs:7-10`、`:605-614`),但可由未結待辦點名放行,擋不住句子要求的「跑掃描 / 做核對」本身;只提醒、不擋的(M14 開場自動注入、M20 分數管線、M26 soft inject、M23 第 3 欄的 `check_datatable_invariants.sh`——它只回 context 不擋);說明機械面不足、要 AI 自己做的(M32 Validator F);門檻值住哪的指向(M14 / M20 數值 SSOT);「用這支工具」的指向(M13 visual-audit、M32 openStory、M37 hover-latency-policy)。
研究報告第 4 節 C2 估約 6,540 字,是以整句(到句號)粗算、含動作守門句;只搬寫明誰擋的那一子句,實得 1,213 字元。

**開場固定載入上限 = 81467 bytes**:BL-494 甲搬句後實量,照 A6 慣例釘回實量、不留空位。

## 3. 第二次(2026-12-22,0.1.0-beta.168):夾在條文裡的沿革、錨例與只在獨立審查才用的五步

乙(每條一行索引、用到才讀)兩組合起來沒通過,所以條文的要求照舊全文常駐,一字未改;這次只搬三種不是要求的字:日期與合併沿革的括號、例子欄的長錨例、重述標題的「共同主軸」欄。
M31 的五步只有明確要求獨立審查時才走,搬到 `packages/design-system/ds-canonical/skills/deep-audit-cross-codex/references/phase-a-workflow.md`「M31 五步」;其餘逐字搬到 `packages/design-system/ds-canonical/skills/design-system-audit/references/historical-bugs.md`「常駐規則搬出的經過原文(2026-12-22,BL-494)」,原處留指標。

| | 搬前 | 搬後 |
|---|---|---|
| meta-patterns.md 字元 | 30,947 | 26,201 |
| meta-patterns.md bytes | 46,044 | 39,713 |
| 開場固定載入四檔 bytes | 84,794 | 78,463 |

**2026-12-22 搬後的開場固定載入上限 = 78463 bytes**:釘回實量、不留空位。

**2026-12-22 整理後的開場固定載入上限 = 76970 bytes**:整理每次開場都載入的規則後釘回實量(78,463 → 76,970),不留空位。

**2026-12-23 整理後的開場固定載入上限 = 70794 bytes**:開場四檔同一件事只留一份之後釘回實量(76,970 → 70,794),不留空位。

**2026-12-24 加「說好的時間」後的開場固定載入上限 = 71211 bytes**:work-process.md 加一段規則(說好的時間快到或過了,先告訴使用者),照實量調(70,794 → 71,211),不留空位。同一版的「交件前記花費」靠刪重複字塞進原上限。

**2026-12-24 再加「寫出處」一句後的開場固定載入上限 = 71300 bytes**:meta-patterns.md M36 (a) 加一句(規格新寫或改寫的使用條件與理由要寫出處),照實量調(71,211 → 71,300),不留空位。

**2026-12-24 加「長檢查先跑」那一句後的開場固定載入上限 = 71505 bytes**:work-process.md「說好的時間」加一句(超過 30 分鐘的檢查先用當時的整合分支跑一輪),照實量調(71,300 → 71,505),不留空位。
