<!-- Authority/status: governance/planning/registry.json -->
# 多包 / 多步工作流程 v26 的證據(2026-12-20)

> 用途:`packages/design-system/ds-canonical/rules/work-process.md` v26 —— 在「適用」之後加「派工單」一段:每次派工的 prompt 或它指到的派工檔寫一行「共用規則:work-process.md「派工單」」,共用規則只住這一段;途中新發現預設只記錄、排下一版。
> 證據類別:這一版(0.1.0-beta.168)實際發生的事 + user 原話 + 兩面對照 + 開場檔實測 bytes。AI 判讀,不是 user 決定。
> 待辦:BL-782 (4)(同一項的 (1)–(3) 落在 `scripts/lib/schedule-deferral.mjs`、`scripts/generators/backlog.mjs`、`scripts/gates/static/merge-point.mjs`,不是流程規則,不在本檔)。

## 1. user 原話(逐字;出處 = `governance/backlog/items.json` BL-782 source[0] / source[1])

- 2026-12-20T08:21:12.871Z(session 9ad80e37):「到底是有什麼毛病？有夠誇張欸，這樣根本就是違規浪費token啊，幹⏎Root cause到底是什麼？為何可以正事不做跑去幹一些無關緊要的事情，然後又跟我說做很久都是有理由的」
- 2026-12-20T08:29:33.381Z(session 9ad80e37):「為何他媽每次都要我耳提面命？我問你root cuase之後又還是重蹈覆徹沒有按照規範，你他媽是有病嗎？⏎此外，會影響畫面的都優先處理完再來才是不影響畫面的」

(⏎ = 原訊息兩段之間的空行。)

## 2. 這一版實際發生的事

### 2.1 不該做的項塞進這一版

協調者 08:20 全掃(BL-782 evidence[1]):這一版未結 110 項中 **44 項**標成 ③(user 明確要求),卻找不到 user 針對該項的原話 —— 3 項原話確實在講它、35 項只引一般目標句、6 項連一句原話都沒有;已結 131 項中同類 30 項。

本包把「③ 要有這一項自己的原話」寫成檢查(`backlog.mjs` `ownQuoteProblems`)後,對同一份正本(6c8cf94e6)實跑:**37 項**未結的 ③ 沒有自己的原話、也沒有別項的逐句覆蓋表點名接手一句不是目標句的原話。跟 08:20 的 44 項逐筆對:9 項之後已結(BL-028 / 561 / 664 / 688 / 689 / 694 / 731 / 740 / 768,已結不判);3 項有別項覆蓋表點名接手(BL-046 / 338 / 501);其餘 32 項都紅(含 BL-760:原話在講它,但沒登記進它自己的 source);另多出 5 項 08:20 沒數到的(BL-424 / 592 / 711 / 715 / 722)。0.1.0-beta.168 照分兩段生效不擋(編號大於 BL-796 的才擋),0.1.0-beta.169 起與合回工具全擋。

### 2.2 答完根因又重犯

- 08:27 協調者自查 4 件違反工作規範的做法(BL-782 evidence[2]):叫代理在本機建 storybook、跑瀏覽器(work-process.md「本機檢查」),同一個錯第二次;派了沒過 AGENTS.md「分診與預算」的項;同一台機器同時開 6 到 9 個代理搶同一把檢查鎖(work-process.md「本機檢查」重檢查排隊);派工單沒寫「不用 rm」「完整路徑不先 cd」,**一天被擋 4 次**(cdocs、lg2、hdr、dsrc 各多一個來回)。
- 08:31 協調者把 7 條共用規則寫在交接夾的 brief-common.md 最上面,派工改成「先讀 brief-common.md 照做」。
- 協調者之後仍有兩次派工指示寫錯(交接檔 checks1 修正輪):「生成檔取整合分支那一邊」(實際依據是 `scripts/gates/static/merge-point.mjs` 第 44 行)、「照報告的建議寫」(報告裡沒有這段建議)。

### 2.3 根因

教訓只住在交接夾的 brief-common.md 與協調者自己的 context。work-process.md「適用」寫明交接資料夾「只放那一批的狀態與指向本檔,不另寫流程規則」—— 共用規則住在交接夾本身就違反住處規則;它不在 repo,下一個帳號、下一版、別的協調者讀不到,也沒有任何機器檢查派工單有沒有帶到它。

## 3. 住處判定(M29 三欄)

| 候選住處 | 正本句 | 衝突 |
|---|---|---|
| `packages/design-system/ds-canonical/rules/work-process.md`「適用」 | 「流程與工具都住在 repo;某一批工作的交接資料夾只放那一批的狀態與指向本檔,不另寫流程規則」 | brief-common.md 第 1–5、7 條是流程規則,住在交接夾 → 搬進本檔「派工單」;第 6 條(整合分支從哪個副本取)是這一批的狀態,留交接檔 |
| 同檔「本機檢查」 | 「有 CI → … 慢的、跨包的、要瀏覽器的交唯一 PR 的 GitHub CI」、重檢查排隊「先拿號,排第一而且拿到鎖才跑」 | brief-common.md 第 1、2 條是它的重述 →「派工單」只寫指向 |
| 同檔「每一包」第 2、6 點 | 第 2 點「實作者同一個 commit 有紀錄的引用、不重跑」;第 6 點非必修發現交草稿 | brief-common.md 第 5 條是第 2 點的重述,不搬;第 4 條「預設只記錄」是新的,寫進「派工單」並由 merge-point 擋 |
| `governance/memory/reference_auto_mode_sandbox_boundaries.md` 第 34 行 | `rm -rf` 等破壞性指令被擋、「要「還原」改用 Edit 工具」 | 是實測邊界的記憶,不是派工規則;「派工單」只寫一句結論 |
| AGENTS.md「分診與預算」 | 「只開工 ① user/產品看得到的錯 ② CI 紅或弄壞已做好的 ③ user 明確要求(附原話 檔:行);其餘記一行進追蹤」 | 不改;「派工單」與 merge-point 的訊息都指向它 |

## 4. 兩面對照

- 派工 hook(`packages/design-system/ds-canonical/hooks/check_audit_sample_escape.sh`「派工單要帶共用規則」段;測試 `hooks/tests/test_check_audit_sample_escape.sh` DR1–DR9):prompt 與它指到的 tmp/ 派工檔都沒有那一行 → 擋(DR1 / DR4 / DR5 / DR7);寫在 prompt、寫在派工檔、寫在 Workflow script → 放行(DR2 / DR3 / DR6);子代理輸出不判(DR8);正本有「## 派工單」段、段裡那一行跟 hook 認的同一串(DR9)。弄壞(判定改成恆不擋)→ 127 格裡 5 格紅(DR1、DR4、DR4b、DR5、DR7);還原 → 127 / 127 綠。
- 合回工具(`scripts/gates/static/merge-point.mjs` `newItemTriageProblem`):新項排這一版沒寫分診依據 → 紅、寫「②:<依據>」→ 綠、依據的閘跟 valueGate 不同 → 紅、只記錄卻排這一版 → 紅、只記錄排下一版 → 綠;只在 orderReason 引一般目標句的 ③ → 紅(`ownQuoteProblems` 全擋)。

## 5. 開場固定載入檔實測

- 上限 84034 是 goal 包(086db4803,v25)釘的實量。本包基底 6c8cf94e6 的開場四檔(AGENTS.md 20119 + CLAUDE.md 3857 + rules/meta-patterns.md 46177 + rules/work-process.md 13990)實量已是 84143 bytes,超過上限 109:hook3b 包(b190e86ae,合回 52e5763c2)改 meta-patterns.md 一行 +109,沒改上限 —— 基底這一格 A6 本來就紅。
- 本包 work-process.md +784(「派工單」一段 622、版本紀錄 v26 一列 162;檔頭 v25 → v26 位元組不變)。「派工單」先寫成五句長版時四檔 85137;收成一句說明加四條指向後 84927。
- 84927 = 84143(基底實量)+ 784(本包)。
- **合回點前(0.1.0-beta.168 pkg/b168-bl782,v26 改後)開場固定載入上限 = 84927 bytes**(`scripts/gates/static/check-agents-bootstrap.mjs` `OPENING_FILES_MAX_BYTES`)。
- 合回點 mp-v3b(整合分支 stage7/mp56,合進 vis3、bl782 之後)實量:上一個合回點 mp-ci5(2a45d7cb2)已把 meta-patterns.md M20 那一列的兩個沿革括號拿掉(−133),整合分支實量 84010(上限 84034),上面那 +109 在合回時已不存在;合回後四檔 = AGENTS.md 20119 + CLAUDE.md 3857 + rules/meta-patterns.md 46044 + rules/work-process.md 14774 = 84794 = 84010 + 784(本包)。
- **合回點 mp-v3b 合進整合分支後(0.1.0-beta.168,v26)開場固定載入上限 = 84794 bytes**(照實量釘回,餘 0;合回後再加任何字要照實量重算)。

## 6. 改了什麼(只當出處)

- `work-process.md`:檔頭 v26、「適用」之後加「派工單」、版本紀錄一列。
- `check_audit_sample_escape.sh`:派工前擋沒帶共用規則一行的派工(不分代理種類;沒有逐行豁免,理由寫在 hook 該段)。
- `check-agents-bootstrap.mjs`:`OPENING_FILES_MAX_BYTES` 照第 5 節。
- 協調者交接夾的 brief-common.md 改成只寫那一行與這一批的狀態(交接夾不進 repo,由協調者改)。
