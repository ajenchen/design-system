---
name: product-ui-audit
description: Audit product UI code (not the design system itself) for correct design-system use — wrong component or variant, hand-rolled layout, escaped tokens, missing names, placeholder content. Invoke via /product-ui-audit when user says「audit 這個 UI」「檢查 X feature 用對 DS 嗎」「這段 code 符合設計原則嗎」,or auto-invoked by /prototype Phase 3.5 gate.
---

<!-- _generated: canonical provider skill projection; source: skills/product-ui-audit/SKILL.md; provider: claude; do not edit this adapter view. -->

> **Product-role projection(build 自動)**:本 skill 的執行步驟已只保留本 product repo 實際存在的指令。DS-author-only executor 會被改寫為 browser/manual/product-CI 等價驗證,不得在 product 中嘗試不存在的腳本。
<!-- @implements AGENTS.md#稽核 canonical 「| 1 Stakeholder-gate(強制)| 新元件 merge / prototype / demo | artifact-scoped | `/component-quality-gate` / `/prototype` P3.5 / `/product-ui-audit` P5 |」 -->
<!-- @implements AGENTS.md#稽核 canonical 「**Stakeholder-visible artifact**(prototype / 元件 merge / 產品 demo)**必過 code + visual 雙層 audit**(搭配 M6+M10)」 -->

# Product UI Audit — 產品畫面有沒有用對 DS

查「使用 DS 的那一邊」的程式:產品 app、原型、功能頁。DS 自己的規格、token、元件歸 `/design-system-audit`。只是要補 story 就直接補。送 PR 之前也自己先跑一次。不查業務邏輯對不對,也不取代程式審查。

## 同一個問題誰報

同一個問題幾支稽核都看得到時,只由一支報,其他支寫一行指過去。照順序問,第一個「是」就由那一支報【順序是 AI 推導 2026-12-23】:

| 順序 | 問 | 誰報 |
|---|---|---|
| 1 | 寫入時的檢查、`lint:imports` 或 CI 已經紅了? | 引用那個結果,不再手查 |
| 2 | 讀程式就判得出?(用錯元件、少名稱、寫死的值、原生捲動、少一種狀態) | 產品與原型 → 本技能;DS 本身 → `/design-system-audit` |
| 3 | 要操作才看得出?(鍵盤、焦點、讀屏、動效、狀態之間怎麼變) | `/ux-audit` |
| 4 | 要量畫面才看得出?(對稱、間距、遮擋、對比) | `/visual-audit` |
| 5 | 要量重畫次數或檔案大小? | `/performance-audit` |

例:圖示按鈕沒有名稱,讀程式就知道 → 本技能;按下去焦點跑掉,要操作才知道 → `/ux-audit`;徽章壓到圖示,要看畫面才知道 → `/visual-audit`。

## Preconditions

- 只查網頁;別的平台的畫面與程式交給那個平台元件庫附的技能,怎麼認照 `/ui-flow`「先認要做哪個平台」。
- 目標是用 DS 的程式:`src/app/**`、`src/pages/**`、`src/features/**`、`apps/**`(create-app 產物;DS repo 專用:DS repo 自家的 `apps/template` 也算)、`governance/shared-workspaces.json` 已登記的共用層。**不掃 `node_modules/@qijenchen/design-system/src/`**。
- 7 維都以開場就載入的共同規則為準。

---

## 7-Dimension Audit

每一維的查法、嚴重度、修法只住 [references/audit-checks.md](references/audit-checks.md);誤用的對照例子住 [references/common-misuses.md](references/common-misuses.md)。這裡只寫每一維管什麼。

**先讀機器結果**:產品 repo 讀同一個 commit 的 `npm run verify:consumer`,機器判過的只引用結果。DS repo 的探索稿沒有這支指令,照 `references/audit-checks.md` 的查法全部自己查。

### Full-repository preflight(release / full or deep audit only)

只查一個功能時不做這一步。發版、全庫或深度稽核要先照 `node_modules/@qijenchen/design-system/ds-canonical/references/repository-hygiene.md` 把 Git 追蹤的檔與沒被忽略的工作樹檔全部列過一次。有 `perform the equivalent check described in the common product instruction (repository-hygiene-invariant.mjs is DS-author-only)` 就跑它,沒有就照那份規則手動分類。該一起看、但這次的工作環境裡沒有的 repo,寫「沒看到」,不寫通過。

### Dim 1 — Token 紀律(token hygiene)

硬寫的色值、陰影、字級與尺寸,shadcn 舊別名,寫了不會生效的 `[--foo]` 簡寫。

### Dim 2 — Layout primitive 消費(清單 SSOT = `node_modules/@qijenchen/design-system/ds-canonical/references/build-ui-canonicals.md`「Layout primitive 特別子集」)

「該用 primitive 卻整段手刻」只在本維判讀:寫入時的檢查判不出有沒有現成的 primitive 可用。逐段對那份清單,寫出「對應哪個 primitive、為什麼沒用」。真的沒有可用的 → 記成 pattern 缺口,不算違規。

### Dim 3 — 元件使用正確性

元件選對了沒、參數組合合不合理、組法對不對。例:一個操作區只有一個主要按鈕;輸入框有欄位外殼;對話框有標題;表單多到一層浮層放不下、又疊一層浮層 → 改 Dialog / Sheet(`popover.spec.md`「禁止事項」;篩選條件、閱讀為主的詳情不算);選單不拿來當選擇器。

### Dim 4 — Mindset adherence

對共同規則的工作原則:範例用真的業務內容、新數值先查過既有的、新 pattern 找得到依據、程式裡沒有留「待確認」。

### Dim 5 — 視覺幾何(`node_modules/@qijenchen/design-system/ds-canonical/references/ui-dev-rules.md`「同 flex 列的互動 slot 幾何鐵律」)

讀程式就看得出的幾何問題:同一列可互動元素的外框高不一致、滑過底色會超出外框。要量畫面才知道的歸 `/visual-audit`。

### Dim 6 — A11y

圖示按鈕有名稱、可點的東西是按鈕、狀態不只靠顏色。鍵盤與焦點走一遍歸 `/ux-audit`。

### Dim 7 — D6 設計原則自檢(consumer 是否牴觸 DS canonical)

照 `node_modules/@qijenchen/design-system/ds-canonical/skills/design-system-audit/references/principle-audit-protocol.md` 的子維查產品程式:

- **D6a 合理性**:為什麼這樣用 DS 元件,講得出理由。
- **D6b 一致性**:同一個概念在不同功能處理得一樣(兩頁的關閉不該兩種做法)。
- **D6c 無矛盾**:沒有牴觸 DS 規格寫的(例:拿一般按鈕當關閉鈕,違反 item-anatomy)。
- **D6d 完整性**:錯誤、載入、沒有資料的狀態都有。
- **D6e predicate 自測**:產品自己的規格有決策樹加範例表時,拿每個範例走一次決策樹,對不上就是 finding。

---

## Workflow

### Phase 0 — Scope

從使用者的話、這次改到的檔與功能負責的範圍找出要查的資料夾。範圍不清楚時,選「剛好包住這次改動」的那一塊,寫下理由,不問使用者;只有不同範圍會導致產品／UI／UX 真取捨時才問。功能稽核不掃整個 repo;發版、全庫、深度稽核全部掃完,不能因為發現太多就縮小。

### Phase 1 — 逐維查

7 維各查各的,可以同時做。判斷類先逐個元件對規格,再逐類判(`references/audit-checks.md`「判斷類逐類判」)。兩維的建議互相打架時兩個都列出來,不自己挑一個。

### Phase 2 — Report

照 [references/report-template.md](references/report-template.md) 寫:每條要有檔案與行號、嚴重度、怎麼修。

### Checkpoint 1 — Triage evidence receipt

先分類再動手。嚴重度與「誰決定」是兩件事,兩個都照 [references/report-template.md](references/report-template.md)「Severity 分類」。P2E 自己修,P2H 交使用者決定。

**產品端結束前收據**(2026-12-19 BL-714 (a)):產品 repo 改到畫面檔時,出貨的 the installed immutable governance checker 在結束前擋一次、要綁這次改動的收據(本技能在產品端的機械觸發);範圍、逐類判的判斷類與收據格式 → `references/audit-checks.md`「判斷類逐類判」。

### Phase 3 — Fix

一維一批,每批都能單獨驗證。P2H 在決定之前只提案,不改。

### Phase 4 — Verify

- 產品 repo 跑 `npm run verify:consumer`;DS repo 的探索稿先跑 `npm run build`,再到 `apps/{app}` 跑 `npm run build`(根目錄那支不看 `apps/`,檢查不到探索稿)(DS repo 專用)。
- 對原本列出的問題再查一次,確認修好、也沒弄壞別的。

### Phase 5 — Visual audit(stakeholder-gate,mandatory on stakeholder-visible work)

程式與規格都對,畫面仍可能錯(對比不夠、浮層壓到字、捲軸吃掉寬度)。要給 stakeholder 或使用者看的畫面,程式與畫面兩層都過才能給人看。要不要跑、只給內部看時能縮多少,照 `../visual-audit/SKILL.md`「要不要跑」。

1. 從這次改到的頁面列出網址;有 story 就用 story。不等使用者給清單。
2. 第一層:`use the active browser/Storybook screenshot workflow and preserve visual evidence`,有 story 就用 `--scope=component:<名稱>`(DS repo 專用;使用端跑 `npm run audit:a11y`,再用自己的瀏覽器把每個網址截成圖)。
3. 第二層:`/visual-audit` 讀第一層的截圖與結果。
4. 對比或幾何斷言不過 = P0,看圖判斷的照嚴重度分。有 P0 就先修,不給人看。
5. 從頭到尾只用鍵盤走完整個流程(`/ux-audit`),給人看之前必做。

## References

- [references/audit-checks.md](references/audit-checks.md):7 維的查法、嚴重度、修法,與產品端收據的判斷類
- [references/common-misuses.md](references/common-misuses.md):常見誤用與正解
- [references/report-template.md](references/report-template.md):嚴重度、誰決定、報告格式
